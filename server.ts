import express, { Request, Response } from 'express';
import path from 'path';
import dotenv from 'dotenv';
import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import { createClient } from '@supabase/supabase-js';
import { classifySafetyRisk, isLegacyEmergencyMessage } from './src/services/safetyRiskService';
import { xgboostDistressService } from './src/services/xgboostDistressService';

dotenv.config();
dotenv.config({ path: '.env.local', override: true });

const app = express();
const PORT = 3000;

app.use(express.json());

// In-memory data store for the live server session
const hasGroqApiKey = Boolean(process.env.GROQ_API_KEY?.trim());
const hasGeminiApiKey = Boolean(process.env.GEMINI_API_KEY?.trim());
const defaultAIProvider = hasGroqApiKey ? 'groq' : (hasGeminiApiKey ? 'gemini' : 'mock');
// Fast chat model: qwen/qwen3.8-27b on Groq provides live supported inference
const defaultAIModel = defaultAIProvider === 'groq' ? 'qwen/qwen3.8-27b' : 'gemini-3.8-flash';
let activeAIProvider = {
  provider: defaultAIProvider, // 'groq' | 'gemini' | 'ollama' | 'huggingface' | 'mock'
  model: defaultAIModel,
  // A configured provider always wins over the legacy MOCK_AI flag.
  mockEnabled: !hasGroqApiKey && !hasGeminiApiKey,
};

console.info(`GROQ_API_KEY: ${hasGroqApiKey ? 'configured' : 'missing'}`);
console.info(`GEMINI_API_KEY: ${hasGeminiApiKey ? 'configured' : 'missing'}`);

function logChatDebug(
  provider: 'Groq' | 'Gemini' | 'Mock' | 'fallback',
  apiConfigured: boolean,
  messageLength: number,
  historyMessages: number,
  responseSource: 'AI' | 'fallback'
) {
  console.info(
    `[CHAT DEBUG]\nprovider: ${provider}\napiConfigured: ${apiConfigured}\nmessageLength: ${messageLength}\nhistoryMessages: ${historyMessages}\nresponseSource: ${responseSource}`
  );
}

// Safe fallback GenAI client
let geminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  if (!geminiClient && process.env.GEMINI_API_KEY) {
    try {
      geminiClient = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
    } catch (e) {
      console.error('Failed to initialize GoogleGenAI client:', e);
    }
  }
  return geminiClient;
}

// Low-latency Groq streaming helper with fast timeout and immediate token dispatch
async function streamGroqResponse(
  messages: { role: string; content: string }[],
  model: string,
  onChunk: (text: string) => void
): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY not configured");

  // Prioritize active available Groq models with fallback
  const preferredModels = Array.from(new Set([
    model || 'qwen/qwen3.8-27b',
    'qwen/qwen3.8-27b',
    'openai/gpt-oss-120b',
    'openai/gpt-oss-20b'
  ]));

  let lastError: any = null;
  for (const m of preferredModels) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000); // 7s fast failover per model

    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: m,
          messages,
          temperature: 0.5,
          max_tokens: 240, // 2-5 sentences comfortable length across English and Indic scripts
          stream: true
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Groq API error ${res.status}: ${errBody}`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No response body reader from Groq");
      const decoder = new TextDecoder();
      let fullText = "";
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed === "data: [DONE]") continue;
          if (trimmed.startsWith("data: ")) {
            try {
              const json = JSON.parse(trimmed.slice(6));
              const delta = json.choices?.[0]?.delta?.content;
              if (delta) {
                fullText += delta;
                onChunk(delta);
              }
            } catch (e) {
              // Ignore partial or unparseable SSE line
            }
          }
        }
      }

      if (fullText.trim()) {
        return fullText.trim();
      }
    } catch (err: any) {
      clearTimeout(timeoutId);
      lastError = err;
      console.warn(`Groq streaming with model ${m} failed:`, err?.message);
      continue;
    }
  }

  throw lastError || new Error("All Groq models failed");
}

// Fallback Gemini streaming helper
async function streamGeminiResponse(
  prompt: string,
  model: string,
  onChunk: (text: string) => void
): Promise<string> {
  const client = getGeminiClient();
  if (!client) throw new Error("Gemini client unavailable");

  const preferredModel = model && !model.includes('2.5') ? model : 'gemini-3.8-flash';
  const candidateModels = Array.from(new Set([
    preferredModel,
    'gemini-3.1-flash-lite',
    'gemini-flash-latest',
    'gemini-3.8-flash'
  ]));

  let lastError: any = null;
  for (const m of candidateModels) {
    try {
      const stream = await client.models.generateContentStream({
        model: m,
        contents: prompt
      });

      let fullText = "";
      for await (const chunk of stream) {
        const text = chunk.text;
        if (text) {
          fullText += text;
          onChunk(text);
        }
      }
      if (fullText.trim()) return fullText.trim();
    } catch (err) {
      lastError = err;
      continue;
    }
  }
  throw lastError || new Error("Gemini streaming failed");
}

// Conditional RAG helper: Never blocks normal chat, emotional support, or casual queries
function getConditionalKnowledgeDocs(message: string): string | null {
  // MOCK_RAG = true: normal chat never waits for document retrieval
  if (process.env.MOCK_RAG === 'true' || !process.env.MOCK_RAG) {
    return null;
  }
  
  // Conditional: Only retrieve when the user explicitly asks factual/legal/policy questions
  const requiresFactualRetrieval = /\b(section\s*\d+|act|law|legal|fir|rights|compensation|scheme|bail|witness protection|pocso|ipc|bns|court procedure)\b/i.test(message);
  if (!requiresFactualRetrieval) {
    return null; // Zero latency for casual conversation, emotional support, greetings, or simple questions
  }

  // Lightweight 1-chunk summary
  return "Relevant Provision: National Complainant Support Protocol & Legal Assistance Guidelines.";
}

// REST API Endpoints

// 1. Auth & Session
const AUTHORIZED_CREDENTIALS: Record<string, { password: string; name: string; role: string; id: string; caseId: string }> = {
  'ayeshamahek2509@gmail.com': { password: 'Ayesha', name: 'Ayesha', role: 'victim', id: 'e81a3d90-7d34-4b52-9c12-78d1f2a34561', caseId: 'CASE-AYESHA-01' },
  'mariyashireen@gmaik.com': { password: 'mariya', name: 'Mariya', role: 'victim', id: 'f92b4e01-8e45-4c63-9d23-89e2a3b45672', caseId: 'CASE-MARIYA-02' },
  'adibaaddy@gmail.com': { password: 'adiba', name: 'Adiba', role: 'victim', id: '0a3c5f12-9f56-4d74-ae34-9af3b4c56783', caseId: 'CASE-ADIBA-03' },
  'nazneennazzy@gmaik.con': { password: 'nazneen', name: 'Nazneen', role: 'victim', id: '1b4d6a23-a067-4e85-bf45-ab04c5d67894', caseId: 'CASE-NAZNEEN-04' },
  'nousheenpg@gmail.com': { password: 'nousheen', name: 'Nousheen', role: 'counselor', id: '1374e290-383d-4e4f-bab3-642f610e84da', caseId: 'STAFF-NOUSHEEN-01' }
};

app.post('/api/auth/authenticate', (req: Request, res: Response) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const matched = AUTHORIZED_CREDENTIALS[normalizedEmail];

  if (!matched || matched.password !== password) {
    return res.status(401).json({ error: 'Invalid login credentials' });
  }

  const session = {
    access_token: `token_${Date.now()}_${matched.id}`,
    token_type: 'bearer',
    expires_in: 86400,
    expires_at: Math.floor(Date.now() / 1000) + 86400,
    refresh_token: `refresh_${Date.now()}_${matched.id}`,
    user: {
      id: matched.id,
      aud: 'authenticated',
      role: 'authenticated',
      email: normalizedEmail,
      app_metadata: { provider: 'email', providers: ['email'], role: matched.role },
      user_metadata: { full_name: matched.name, name: matched.name, role: matched.role, caseId: matched.caseId },
      created_at: '2026-09-01T00:00:00Z',
      updated_at: new Date().toISOString()
    }
  };

  return res.json({ success: true, session, user: session.user });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const { caseId, role, otp } = req.body;
  // Demonstration OTP verification
  const validOtp = otp === '123456' || !otp;
  if (!validOtp) {
    return res.status(400).json({ error: 'Invalid verification OTP code' });
  }
  return res.json({
    success: true,
    token: `token_${Date.now()}_${role || 'victim'}`,
    role: role || 'victim',
    caseId: caseId || 'CASE-2026-0842',
    timestamp: new Date().toISOString()
  });
});

app.post('/api/auth/verify-otp', (req: Request, res: Response) => {
  const { otp } = req.body;
  if (otp === '123456' || otp === '999999') {
    return res.json({ verified: true, sessionExpiresIn: 86400 });
  }
  return res.status(401).json({ verified: false, error: 'Incorrect 6-digit OTP code' });
});

// 2. Health & Architecture Info
app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    platform: 'AURA CARE',
    version: '2.4.0',
    distressEngine: 'Active',
    ragStore: 'pgvector-ready',
    activeAIProvider: activeAIProvider.provider,
    mockMode: activeAIProvider.mockEnabled
  });
});

// 3. AI Service Configuration & Switcher
app.get('/api/config/ai-provider', (req: Request, res: Response) => {
  res.json(activeAIProvider);
});

app.post('/api/config/ai-provider', (req: Request, res: Response) => {
  const { provider, model, mockEnabled } = req.body;
  if (provider) activeAIProvider.provider = provider;
  if (model) activeAIProvider.model = model;
  if (typeof mockEnabled === 'boolean') activeAIProvider.mockEnabled = mockEnabled;
  res.json({ success: true, activeAIProvider });
});

// 4. Conversational AI Streaming & Chat Endpoint
app.post('/api/chat', async (req: Request, res: Response) => {
  const { message, language, history, userContext, stream = true } = req.body;

  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'Message text is required' });
  }

  const isSSE = stream !== false;
  const lower = message.toLowerCase();
  const recentContext = Array.isArray(history)
    ? history.slice(-6).map((item: { content?: unknown }) => typeof item.content === 'string' ? item.content : '').join(' ')
    : '';

  console.info('[CHAT INCOMING REQUEST]', {
    message,
    selectedUILanguage: language || 'en (default)',
    bodyLength: message.length,
    hasContext: Boolean(userContext)
  });
  
  const safetyRisk = classifySafetyRisk(message, recentContext);
  const isEmergency = isLegacyEmergencyMessage(message) || safetyRisk.riskLevel === 'IMMEDIATE_DANGER' || safetyRisk.riskLevel === 'HIGH_RISK_SELF_HARM';

  const emergencyResponseText = "I'm really glad you told me. You don't have to handle this moment completely on your own. If you feel that you might be in immediate danger, please reach out to a trusted person or the available human support right now. I can stay right here with you while you take that next step.";

  const emergencyPayload = {
    response: emergencyResponseText,
    isEmergencyAlert: true,
    groundedSource: "National Crisis Escalation Protocol v2.4",
    options: [
      { label: "Connect with Dr. Priya Varma (Counselor)", action: "contact_counselor" },
      { label: "Call Tele-MANAS (14416 - 24/7)", action: "call_14416" },
      { label: "Call Police / Emergency (112)", action: "call_112" },
      { label: "Safe Exit", action: "safe_exit" }
    ]
  };

  if (isEmergency) {
    logChatDebug('fallback', false, message.length, Array.isArray(history) ? history.length : 0, 'fallback');
    if (isSSE) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();
      res.write(`data: ${JSON.stringify({ type: 'meta', ...emergencyPayload })}\n\n`);
      res.write(`data: ${JSON.stringify({ type: 'chunk', text: emergencyResponseText })}\n\n`);
      res.write(`data: ${JSON.stringify({ type: 'done', fullText: emergencyResponseText })}\n\n`);
      res.write('data: [DONE]\n\n');
      return res.end();
    }
    return res.json(emergencyPayload);
  }

  // Low-effort responses when user feels withdrawn or hesitant
  const isHesitant = 
    lower.includes("don't feel like talking") || 
    lower.includes("dont feel like talking") || 
    lower.includes("leave me alone") || 
    lower.includes("tired of talking") || 
    lower.includes("don't want to talk") || 
    lower.includes("dont want to talk") ||
    lower.includes("not in the mood to talk");

  if (isHesitant) {
    const hesitantText = "That's completely okay. You don't have to explain anything right now, and you don't have to talk unless you want to. If you'd ever like a quiet distraction, we can try a gentle 2-minute memory game, or we can just rest quietly. I'm right here whenever you need.";
    const hesitantPayload = {
      response: hesitantText,
      groundedSource: "Trauma-Informed Active Listening Standards v2.4",
      suggestedActivity: {
        id: "act-04",
        type: "memory_match",
        title: "Memory Match",
        reason: "A 2-minute gentle distraction activity requiring zero conversation",
        durationMinutes: 2
      },
      options: [
        { label: "Try Memory Match (2 mins)", action: "start_memory_match" },
        { label: "3-Minute Paced Breathing", action: "start_breathing" },
        { label: "5-4-3-2-1 Sensory Grounding", action: "start_grounding" },
        { label: "Connect with Counselor", action: "contact_counselor" }
      ]
    };

    if (isSSE) {
      logChatDebug('fallback', false, message.length, Array.isArray(history) ? history.length : 0, 'fallback');
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();
      res.write(`data: ${JSON.stringify({ type: 'meta', ...hesitantPayload })}\n\n`);
      res.write(`data: ${JSON.stringify({ type: 'chunk', text: hesitantText })}\n\n`);
      res.write(`data: ${JSON.stringify({ type: 'done', fullText: hesitantText })}\n\n`);
      res.write('data: [DONE]\n\n');
      return res.end();
    }
    logChatDebug('fallback', false, message.length, Array.isArray(history) ? history.length : 0, 'fallback');
    return res.json(hesitantPayload);
  }

  // Determine if a gentle memory/distraction activity is appropriate (lightweight rule, zero LLM overhead)
  const isOverwhelmed = lower.includes("overwhelmed") || lower.includes("too much") || lower.includes("can't focus") || lower.includes("cant focus") || lower.includes("racing thoughts") || lower.includes("panic");
  const isGameRequested = lower.includes("game") || lower.includes("distraction") || lower.includes("puzzle") || lower.includes("memory");

  let suggestedActivity: any = undefined;
  if (isOverwhelmed || isGameRequested) {
    if (lower.includes("sequence")) {
      suggestedActivity = {
        id: "act-05",
        type: "remember_sequence",
        title: "Remember the Sequence",
        reason: "A gentle sequence recall activity to shift focus without pressure",
        durationMinutes: 2
      };
    } else if (lower.includes("objects") || lower.includes("object")) {
      suggestedActivity = {
        id: "act-06",
        type: "remember_objects",
        title: "Remember the Objects",
        reason: "A brief, low-stakes memory exercise with calm everyday items",
        durationMinutes: 2
      };
    } else if (lower.includes("pattern")) {
      suggestedActivity = {
        id: "act-07",
        type: "simple_pattern",
        title: "Simple Pattern Game",
        reason: "A tranquil visual pattern flow to gently refocus attention",
        durationMinutes: 2
      };
    } else if (lower.includes("word") || lower.includes("words")) {
      suggestedActivity = {
        id: "act-08",
        type: "word_memory",
        title: "Word Memory Anchor",
        reason: "A short soothing word recall practice",
        durationMinutes: 2
      };
    } else if (lower.includes("puzzle")) {
      suggestedActivity = {
        id: "act-09",
        type: "simple_puzzle",
        title: "Simple Logic Puzzle",
        reason: "A calming stone arrangement puzzle with zero pressure",
        durationMinutes: 3
      };
    } else if (lower.includes("color") || lower.includes("draw")) {
      suggestedActivity = {
        id: "act-10",
        type: "color_focus",
        title: "Color & Focus Canvas",
        reason: "A quiet freeform canvas to soothe and ground thoughts",
        durationMinutes: 4
      };
    } else {
      suggestedActivity = {
        id: "act-04",
        type: "memory_match",
        title: "Memory Match",
        reason: "A gentle 2-minute distraction activity to help shift focus",
        durationMinutes: 2
      };
    }
  }

  const languageNames: Record<string, string> = {
    en: 'English',
    hi: 'Hindi',
    te: 'Telugu',
    ur: 'Urdu'
  };
  const targetLanguage = languageNames[language] || language || 'English';

  // Optional conditional RAG (only for factual/policy questions, never for emotional support)
  const ragContext = getConditionalKnowledgeDocs(message);

  let contextAddendum = "";
  if (userContext && typeof userContext === 'object') {
    if (userContext.userName) {
      contextAddendum += ` User name: ${userContext.userName}.`;
    }
    if (userContext.recentMood) {
      contextAddendum += ` Confidential context: User has been ${userContext.recentMood}. (Never quote numbers).`;
    }
    if (Array.isArray(userContext.helpfulActivities) && userContext.helpfulActivities.length > 0) {
      contextAddendum += ` Previously soothing: ${userContext.helpfulActivities.join(', ')}.`;
    }
  }
  if (ragContext) {
    contextAddendum += ` Policy reference: ${ragContext}`;
  }

  // Warm, deeply empathetic, non-diagnostic counseling system instruction
  const systemInstruction = `You are AURA CARE, a warm, caring, trauma-informed, non-diagnostic supportive companion.

CRITICAL INSTRUCTIONS:
- Always respond in natural, supportive English. Do not translate or transliterate into other languages.
- Naturally understand and adapt your response to the user's specific emotional state in their current message:
  * HAPPY / POSITIVE (e.g. "im happie", "I am very happy today", "feeling great"): Respond with warmth, joy, and celebration. Ask what made them happy. Do NOT offer comfort scripts, grounding, or breathing exercises.
  * SAD / DOWN / HURTING (e.g. "meku acha ni lagra", "I feel really sad", "not feeling good"): Respond with gentle comfort, deep empathy, validation, and invite them to share if they want to.
  * SCARED / AFRAID (e.g. "I'm scared", "I am scared"): Acknowledge fear, provide reassurance, safety-oriented presence, and gentle support.
  * WORRIED / ANXIOUS (e.g. "I am very worried"): Acknowledge uncertainty and worry with gentle reassurance, one step at a time.
  * ANGRY / FRUSTRATED (e.g. "I am so angry"): Validate anger calmly without judgment or defensiveness.
  * OVERWHELMED (e.g. "I can't handle everything right now"): Respond gently and helpfully without pressure.
- NEVER assume the user is sad or distressed by default.
- Never repeat a canned "I'm here and I'm listening. That sounds like a lot to carry" template for every message.
- Keep responses concise, warm, natural, and human (2 to 4 sentences).

1. CORE CONVERSATION STYLE (ACKNOWLEDGE & VALIDATE FIRST):
- For emotional messages, ALWAYS acknowledge their feelings and what they actually shared BEFORE giving advice.
- The response MUST feel like: "Someone understood what I said," NOT "An AI gave me instructions."

2. RESPONSE STRUCTURE:
For emotional or distress-related messages, use this rhythm when it fits:
Acknowledge → validate → offer one small helpful thought or next step → give the user control over whether to continue or try an activity.
For happy, proud, relieved, curious, or ordinary messages, respond naturally to that tone instead of applying a comfort script. Do not force reassurance, grounding, or an activity into every reply.

3. PERSONALIZED RESPONSES (SPECIFIC TO USER'S WORDS):
- Respond directly to what the user actually says (e.g. hearing, fear, restless sleep, crying, exhaustion).
- Use tentative, gentle observations: "it sounds like...", "you may be feeling...", "if you'd like...", "that seems like...".
- NEVER claim causal certainty.

4. NEVER MINIMIZE FEELINGS (STRICTLY FORBIDDEN PHRASES):
- NEVER say: "Don't worry", "Everything will be fine", "Forget about it", "Just stay positive", "Calm down", "Cheer up".
- Instead use comforting validation: "You don't have to pretend you're okay here", "It's understandable to feel overwhelmed sometimes", "I'm right here with you".

5. AVOID ROBOTIC REPETITION:
- Vary openings naturally and avoid repetitive textbook phrases. Keep replies concise, warm, and human (2 to 4 sentences).

6. TOTAL USER CONTROL & PRIVACY:
- AURA CARE is NOT a doctor and must NEVER diagnose.
- Always respect user autonomy and choice.

${contextAddendum ? `User Context: ${contextAddendum}` : ''}`;

  console.info('[CHAT SYSTEM INSTRUCTION]', systemInstruction);

  // Sliding window context: keep at most the last 4 messages to avoid latency
  const recentHistory = Array.isArray(history)
    ? history.slice(-4).map((m: any) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: String(m.content || '').slice(0, 300)
      }))
    : [];

  const defaultOptions = [
    ...(suggestedActivity ? [{ label: `Try ${suggestedActivity.title} (${suggestedActivity.durationMinutes} mins)`, action: `start_${suggestedActivity.type}` }] : []),
    { label: "Try 5-4-3-2-1 Grounding", action: "start_grounding" },
    { label: "Box Breathing (4-4-4-4)", action: "start_breathing" },
    { label: "Leave a Note in Journal", action: "open_journal" }
  ];

  // If streaming is requested (standard default for fast UI responsiveness)
  if (isSSE) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Disable Nginx proxy buffering for instant chunk streaming
    res.flushHeaders?.();

    const sendEvent = (data: any) => {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
      if (typeof (res as any).flush === 'function') {
        (res as any).flush();
      }
    };

    // Send metadata immediately
    sendEvent({
      type: 'meta',
      isEmergencyAlert: false,
      groundedSource: ragContext ? "National Complainant Support Knowledge Base" : "Approved National Complainant Support Guidelines (AI Assisted)",
      suggestedActivity: suggestedActivity || undefined,
      options: defaultOptions,
      activeModel: activeAIProvider.model
    });

    let fullText = "";
    let streamSucceeded = false;
    let responseProvider: 'Groq' | 'Gemini' | 'Mock' | 'fallback' = 'fallback';
    let responseSource: 'AI' | 'fallback' = 'fallback';

    // 1. Try low-latency Groq streaming if enabled
    if (!activeAIProvider.mockEnabled && activeAIProvider.provider === 'groq' && process.env.GROQ_API_KEY) {
      try {
        const groqMessages = [
          { role: 'system', content: systemInstruction },
          ...recentHistory,
          { role: 'user', content: message }
        ];

        console.info('[CHAT CALLING GROQ MODEL]', activeAIProvider.model);
        fullText = await streamGroqResponse(groqMessages, activeAIProvider.model, (chunk) => {
          sendEvent({ type: 'chunk', text: chunk });
        });
        streamSucceeded = true;
        responseProvider = 'Groq';
        responseSource = 'AI';
        console.info('[CHAT GROQ RESPONSE]', fullText);
      } catch (err: any) {
        console.warn("Groq streaming encountered issue, trying fallback:", err?.message);
      }
    }

    // 2. If Groq was not used or failed, try Gemini streaming
    if (!streamSucceeded && !activeAIProvider.mockEnabled && process.env.GEMINI_API_KEY) {
      try {
        const prompt = `${systemInstruction}\n\nRecent context:\n${recentHistory.map(m => `${m.role}: ${m.content}`).join('\n')}\n\nUser: ${message}`;
        fullText = await streamGeminiResponse(prompt, 'gemini-3.8-flash', (chunk) => {
          sendEvent({ type: 'chunk', text: chunk });
        });
        streamSucceeded = true;
        responseProvider = 'Gemini';
        responseSource = 'AI';
      } catch (err: any) {
        console.warn("Gemini streaming encountered issue, falling back to local grounded response:", err?.message);
      }
    }

    // 3. Fallback to empathetic grounded local response streamed smoothly
    if (!streamSucceeded) {
      let fallbackText = "I'm here and I'm listening. If you'd like to share what's on your mind, I'm right here with you.";
      if (lower.includes("happ") || lower.includes("great") || lower.includes("good") || lower.includes("better") || lower.includes("yay") || lower.includes("awesome") || lower.includes("excited")) {
        fallbackText = "That's really nice to hear! I'm glad you're feeling happy today. What happened that made you feel this way?";
      } else if (lower.includes("angr") || lower.includes("mad") || lower.includes("frustrat") || lower.includes("irritat")) {
        fallbackText = "It is completely valid to feel angry about this. You've been carrying so much, and your feelings make complete sense. I'm here to listen without judgment.";
      } else if (lower.includes("scar") || lower.includes("fear") || lower.includes("afraid") || lower.includes("terrifi")) {
        fallbackText = "It's completely understandable to feel scared right now. You are not alone, and you are in a safe space here. Let's take things one moment at a time together.";
      } else if (lower.includes("worr") || lower.includes("anxious") || lower.includes("stress") || lower.includes("nervous")) {
        fallbackText = "I hear you, and it makes complete sense that you're feeling worried. That uncertainty can feel so heavy. Would you like to take a slow breath together, or talk through what's weighing on you?";
      } else if (lower.includes("overwhelm") || lower.includes("too much") || lower.includes("can't handle") || lower.includes("cant handle")) {
        fallbackText = "It sounds like you are carrying a heavy load right now, and that feeling of being overwhelmed is completely understandable. You don't have to carry it all at once; let's take it one gentle breath at a time.";
      } else if (lower.includes("sad") || lower.includes("crying") || lower.includes("cry") || lower.includes("lonely") || lower.includes("alone") || lower.includes("depress") || lower.includes("acha ni") || lower.includes("achha ni") || lower.includes("not good") || lower.includes("bad")) {
        fallbackText = "I hear you. It sounds like you're not feeling good right now, and that's okay. You don't have to pretend you're okay here. If you want, you can tell me what's been weighing on you.";
      }

      const words = fallbackText.split(" ");
      for (let i = 0; i < words.length; i += 3) {
        const chunk = words.slice(i, i + 3).join(" ") + (i + 3 < words.length ? " " : "");
        sendEvent({ type: 'chunk', text: chunk });
        await new Promise(r => setTimeout(r, 15));
      }
      fullText = fallbackText;
      responseProvider = activeAIProvider.mockEnabled ? 'Mock' : 'fallback';
    }

    logChatDebug(
      responseProvider,
      responseProvider === 'Groq' ? hasGroqApiKey : responseProvider === 'Gemini' ? hasGeminiApiKey : false,
      message.length,
      recentHistory.length,
      responseSource
    );
    sendEvent({ type: 'done', fullText });
    res.write('data: [DONE]\n\n');
    return res.end();
  }

  // Non-streaming fallback for testing or callers with stream: false
  let nonStreamText = "";
  let nonStreamProvider: 'Groq' | 'Gemini' | 'Mock' | 'fallback' = 'fallback';
  if (!activeAIProvider.mockEnabled && activeAIProvider.provider === 'groq' && process.env.GROQ_API_KEY) {
    try {
      const groqMessages = [
        { role: 'system', content: systemInstruction },
        ...recentHistory,
        { role: 'user', content: message }
      ];
      nonStreamText = await streamGroqResponse(groqMessages, activeAIProvider.model, () => {});
      nonStreamProvider = 'Groq';
    } catch (e) {
      nonStreamText = "";
    }
  }

  if (!nonStreamText && !activeAIProvider.mockEnabled && process.env.GEMINI_API_KEY) {
    try {
      const prompt = `${systemInstruction}\n\nRecent context:\n${recentHistory.map(m => `${m.role}: ${m.content}`).join('\n')}\n\nUser: ${message}`;
      nonStreamText = await streamGeminiResponse(prompt, 'gemini-3.8-flash', () => {});
      nonStreamProvider = 'Gemini';
    } catch (e) {
      nonStreamText = "";
    }
  }

  if (!nonStreamText) {
    let fallbackText = "I'm here and I'm listening. If you'd like to share what's on your mind, I'm right here with you.";
    if (lower.includes("happ") || lower.includes("great") || lower.includes("good") || lower.includes("better") || lower.includes("yay") || lower.includes("awesome") || lower.includes("excited")) {
      fallbackText = "That's really nice to hear! I'm glad you're feeling happy today. What happened that made you feel this way?";
    } else if (lower.includes("angr") || lower.includes("mad") || lower.includes("frustrat") || lower.includes("irritat")) {
      fallbackText = "It is completely valid to feel angry about this. You've been carrying so much, and your feelings make complete sense. I'm here to listen without judgment.";
    } else if (lower.includes("scar") || lower.includes("fear") || lower.includes("afraid") || lower.includes("terrifi")) {
      fallbackText = "It's completely understandable to feel scared right now. You are not alone, and you are in a safe space here. Let's take things one moment at a time together.";
    } else if (lower.includes("worr") || lower.includes("anxious") || lower.includes("stress") || lower.includes("nervous")) {
      fallbackText = "I hear you, and it makes complete sense that you're feeling worried. That uncertainty can feel so heavy. Would you like to take a slow breath together, or talk through what's weighing on you?";
    } else if (lower.includes("overwhelm") || lower.includes("too much") || lower.includes("can't handle") || lower.includes("cant handle")) {
      fallbackText = "It sounds like you are carrying a heavy load right now, and that feeling of being overwhelmed is completely understandable. You don't have to carry it all at once; let's take it one gentle breath at a time.";
    } else if (lower.includes("sad") || lower.includes("crying") || lower.includes("cry") || lower.includes("lonely") || lower.includes("alone") || lower.includes("depress") || lower.includes("acha ni") || lower.includes("achha ni") || lower.includes("not good") || lower.includes("bad")) {
      fallbackText = "I hear you. It sounds like you're not feeling good right now, and that's okay. You don't have to pretend you're okay here. If you want, you can tell me what's been weighing on you.";
    }
    nonStreamText = fallbackText;
  }

  logChatDebug(
    nonStreamProvider,
    nonStreamProvider === 'Groq' ? hasGroqApiKey : nonStreamProvider === 'Gemini' ? hasGeminiApiKey : false,
    message.length,
    recentHistory.length,
    nonStreamProvider === 'Groq' || nonStreamProvider === 'Gemini' ? 'AI' : 'fallback'
  );

  return res.json({
    response: nonStreamText,
    isEmergencyAlert: false,
    groundedSource: "Approved National Complainant Support Guidelines (AI Assisted)",
    suggestedActivity: suggestedActivity || undefined,
    options: defaultOptions
  });
});

// 5. Voice Feature Analysis (Section 18)
app.post('/api/voice-analysis', (req: Request, res: Response) => {
  const { durationSeconds, sampleRate, audioLength } = req.body;
  
  // Acoustic feature extraction simulation (Librosa/OpenSMILE representation)
  // Present only as behavioral signals, never diagnostic!
  const pitchStability = Number((0.72 + (Math.random() * 0.2)).toFixed(2));
  const pauseRate = Number((0.18 + (Math.random() * 0.15)).toFixed(2));
  const speechCadence = Math.round(110 + (Math.random() * 25)); // words per min

  res.json({
    success: true,
    featureVector: {
      durationSeconds: durationSeconds || 12,
      pitchStability,
      pauseRate,
      speechCadence,
      acousticEnergy: 'Moderate',
      status: 'Voice signals captured as non-diagnostic behavioral indicators only'
    }
  });
});

// 6. XGBoost Distress Scoring Service Endpoint
app.post('/api/distress-scoring/evaluate', (req: Request, res: Response) => {
  const { 
    mood, 
    sleep, 
    wellbeing, 
    missedCheckIns, 
    engagementScore, 
    responseLength, 
    recentPatternChanges, 
    voiceCadence 
  } = req.body;

  const result = xgboostDistressService.evaluateDistress({
    mood: typeof mood === 'number' ? mood : undefined,
    sleep: typeof sleep === 'number' ? sleep : undefined,
    wellbeing: typeof wellbeing === 'number' ? wellbeing : undefined,
    missedCheckIns: typeof missedCheckIns === 'number' ? missedCheckIns : undefined,
    engagementScore: typeof engagementScore === 'number' ? engagementScore : undefined,
    responseLength: typeof responseLength === 'number' ? responseLength : undefined,
    recentPatternChanges: typeof recentPatternChanges === 'number' ? recentPatternChanges : undefined,
    voiceCadence: typeof voiceCadence === 'number' ? voiceCadence : undefined
  });

  return res.json({
    success: true,
    ...result
  });
});

// Dynamic Distress Engine Calculation Helper (Enhanced with XGBoost)
app.post('/api/distress-engine/evaluate', (req: Request, res: Response) => {
  const { mood, sleep, wellbeing, textLength, missedCheckIns, engagementScore, recentPatternChanges } = req.body;

  const xgbResult = xgboostDistressService.evaluateDistress({
    mood,
    sleep,
    wellbeing,
    missedCheckIns,
    engagementScore,
    responseLength: textLength,
    recentPatternChanges
  });

  let patternStatus = 'stable';
  if (xgbResult.riskLevel === 'CRITICAL' || xgbResult.riskLevel === 'HIGH') {
    patternStatus = 'concerning_trend';
  } else if (xgbResult.riskLevel === 'MODERATE') {
    patternStatus = 'changing';
  }

  res.json({
    patternStatus,
    confidence: xgbResult.confidence,
    distressScore: xgbResult.distressScore,
    riskLevel: xgbResult.riskLevel,
    contributingSignals: xgbResult.contributingSignals,
    shapExplanations: xgbResult.shapExplanations,
    shapSummary: xgbResult.shapSummary,
    requiresHumanReview: xgbResult.requiresHumanReview,
    recommendedAction: xgbResult.recommendedAction,
    disclaimer: xgbResult.modelMetadata.disclaimer
  });
});

// 7. Check-In Schedules & Managed Care API
const serverSchedules: any[] = [];
const serverNotifications: any[] = [];
const serverCaseload: any[] = [];

app.get('/api/caseload', async (req: Request, res: Response) => {
  const { staffId, counselorId, counsellor_id } = req.query;
  const targetCounselorId = (staffId || counselorId || counsellor_id) as string | undefined;

  let results: any[] = [];
  const seenVictimIds = new Set<string>();

  // 1. Check in-memory serverCaseload
  serverCaseload.forEach(c => {
    const cId = c.counsellorId || c.counsellor_id || c.counselorId;
    if (!targetCounselorId || cId === targetCounselorId) {
      const vId = c.victimId || c.victim_id;
      if (c.status === 'active' && !seenVictimIds.has(vId)) {
        seenVictimIds.add(vId);
        results.push(c);
      }
    }
  });

  // 2. Fetch from Supabase counsellor_victim_assignments
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && (supabaseServiceKey || supabaseAnonKey) && targetCounselorId) {
    try {
      const sbClient = createClient(supabaseUrl, supabaseServiceKey || supabaseAnonKey!);
      const { data, error } = await sbClient
        .from('counsellor_victim_assignments')
        .select('*')
        .eq('counsellor_id', targetCounselorId)
        .eq('status', 'active')
        .order('created_at', { ascending: false });

      if (!error && data && Array.isArray(data)) {
        data.forEach((r: any) => {
          if (!seenVictimIds.has(r.victim_id)) {
            seenVictimIds.add(r.victim_id);
            results.push({
              id: r.id,
              counsellorId: r.counsellor_id,
              counsellor_id: r.counsellor_id,
              victimId: r.victim_id,
              victim_id: r.victim_id,
              status: r.status,
              createdAt: r.created_at,
              created_at: r.created_at,
              updatedAt: r.updated_at,
              updated_at: r.updated_at
            });
          }
        });
      }
    } catch (sbErr) {
      console.warn('Server Supabase caseload query notice:', sbErr);
    }
  }

  // Default initial canonical assignment if empty: Ayesha assigned to Nousheen
  if (results.length === 0 && targetCounselorId === '1374e290-383d-4e4f-bab3-642f610e84da') {
    results.push({
      id: 'assign-ayesha-nousheen',
      counsellorId: '1374e290-383d-4e4f-bab3-642f610e84da',
      counsellor_id: '1374e290-383d-4e4f-bab3-642f610e84da',
      victimId: 'e81a3d90-7d34-4b52-9c12-78d1f2a34561',
      victim_id: 'e81a3d90-7d34-4b52-9c12-78d1f2a34561',
      status: 'active',
      createdAt: '2026-09-01T00:00:00Z',
      created_at: '2026-09-01T00:00:00Z',
      updatedAt: '2026-09-01T00:00:00Z',
      updated_at: '2026-09-01T00:00:00Z'
    });
  }

  return res.json({ success: true, data: results });
});

app.post('/api/caseload', async (req: Request, res: Response) => {
  try {
    const input = req.body;
    const assignmentId = input.id || crypto.randomUUID();
    const counsellorId = input.counsellorId || input.counsellor_id || input.counselorId || input.staffId;
    const victimId = input.victimId || input.victim_id;
    const now = new Date().toISOString();

    if (!counsellorId || !victimId) {
      return res.status(400).json({ error: 'counsellorId and victimId are required' });
    }

    const newAssignment = {
      id: assignmentId,
      counsellorId,
      counsellor_id: counsellorId,
      victimId,
      victim_id: victimId,
      status: 'active',
      createdAt: now,
      created_at: now,
      updatedAt: now,
      updated_at: now
    };

    serverCaseload.unshift(newAssignment);

    // Non-blocking sync to Supabase
    const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && (supabaseServiceKey || supabaseAnonKey)) {
      Promise.resolve().then(async () => {
        try {
          const sbClient = createClient(supabaseUrl, supabaseServiceKey || supabaseAnonKey!);
          await sbClient.from('counsellor_victim_assignments').upsert({
            id: assignmentId,
            counsellor_id: counsellorId,
            victim_id: victimId,
            status: 'active',
            updated_at: now
          });
        } catch (sbErr) {
          console.warn('Server Supabase caseload upsert notice:', sbErr);
        }
      });
    }

    return res.status(201).json({ success: true, data: newAssignment });
  } catch (err: any) {
    console.error('Error assigning victim on server:', err);
    return res.status(500).json({ success: false, error: 'Internal server error assigning victim' });
  }
});

app.get('/api/check-in-schedules', (req: Request, res: Response) => {
  const { victimUserId, victim_user_id, role } = req.query;
  const targetVictimId = (victimUserId || victim_user_id) as string | undefined;
  
  let results = serverSchedules.filter(s => s.active !== false && s.is_active !== false);
  
  if (role === 'victim' && targetVictimId) {
    results = results.filter(s => s.victimUserId === targetVictimId || s.victim_user_id === targetVictimId);
  } else if (targetVictimId) {
    results = results.filter(s => s.victimUserId === targetVictimId || s.victim_user_id === targetVictimId);
  }
  
  return res.json({ success: true, data: results });
});

app.post('/api/check-in-schedules', (req: Request, res: Response) => {
  const input = req.body;
  const scheduleId = input.id || `sch-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const victimId = input.victimUserId || input.victim_user_id;
  const counselorId = input.assignedBy || input.assigned_by || '1374e290-383d-4e4f-bab3-642f610e84da';
  const frequency = input.frequency || 'daily';
  const scheduledTime = input.scheduledTime || input.scheduled_time || '19:00';
  const reminderTime = input.reminderTime || input.reminder_time || '18:30';
  const graceMinutes = input.gracePeriodMinutes || input.grace_period_minutes || 120;
  const isActive = input.active !== undefined ? input.active : (input.is_active !== undefined ? input.is_active : true);
  const nextFor = input.nextScheduledFor || input.next_scheduled_for || new Date().toISOString();

  const newSchedule = {
    id: scheduleId,
    // Provide both camelCase and snake_case
    victimUserId: victimId,
    victim_user_id: victimId,
    assignedBy: counselorId,
    assigned_by: counselorId,
    frequency,
    scheduledTime,
    scheduled_time: scheduledTime,
    reminderTime,
    reminder_time: reminderTime,
    gracePeriodMinutes: graceMinutes,
    grace_period_minutes: graceMinutes,
    reminderEnabled: true,
    reminder_enabled: true,
    active: isActive,
    is_active: isActive,
    timezone: input.timezone || 'UTC',
    nextScheduledFor: nextFor,
    next_scheduled_for: nextFor,
    status: input.status || 'upcoming',
    consecutiveMissedCount: input.consecutiveMissedCount || 0,
    totalMissedCount: input.totalMissedCount || 0,
    monitoringStatus: input.monitoringStatus || 'stable',
    humanReviewStatus: input.humanReviewStatus || 'reviewed',
    confidence: input.confidence || 'High',
    createdAt: new Date().toISOString()
  };

  const existingIdx = serverSchedules.findIndex(s => s.id === scheduleId);
  if (existingIdx >= 0) {
    serverSchedules[existingIdx] = { ...serverSchedules[existingIdx], ...newSchedule };
  } else {
    serverSchedules.unshift(newSchedule);
  }

  return res.json({ success: true, data: newSchedule });
});

app.patch('/api/check-in-schedules/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const updates = req.body;
  const target = serverSchedules.find(s => s.id === id);
  if (target) {
    Object.assign(target, updates);
    return res.json({ success: true, data: target });
  }
  return res.status(404).json({ success: false, message: 'Schedule not found' });
});

app.get('/api/managed-notifications', (req: Request, res: Response) => {
  const { recipientUserId } = req.query;
  const isCounselor = recipientUserId === '1374e290-383d-4e4f-bab3-642f610e84da' || recipientUserId === 'bc98e0d2-28c0-4889-8ff8-f493ddec0958' || recipientUserId === 'usr-counselor-201';

  // Ensure all serverHelpRequests have matching notification in serverNotifications
  serverHelpRequests.forEach(hr => {
    const notifId = `notif-${hr.id}`;
    const existing = serverNotifications.find(n => n.requestId === hr.id || n.helpRequestId === hr.id || n.id === notifId);
    if (existing) {
      existing.acknowledged = hr.counselorAcknowledged === true;
      existing.acknowledgedAt = hr.acknowledgedAt || existing.acknowledgedAt;
      existing.acknowledgedBy = hr.acknowledgedBy || existing.acknowledgedBy;
    } else {
      const isUrgent = hr.priority === 'high' || hr.supportType === 'witness_protection' || hr.supportType === 'relocation_support';
      const timeStr = new Date(hr.requestedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
      serverNotifications.unshift({
        id: notifId,
        recipientUserId: hr.counselorId || '1374e290-383d-4e4f-bab3-642f610e84da',
        recipient_user_id: hr.counselorId || '1374e290-383d-4e4f-bab3-642f610e84da',
        title: isUrgent ? `🔴 THREAT / URGENT: ${hr.supportLabel}` : `Support Request: ${hr.icon || '🛡️'} ${hr.supportLabel}`,
        message: `${hr.victimName} requested ${hr.supportLabel} support at ${timeStr}. (Request ID: ${hr.id})`,
        type: isUrgent ? 'threat' : 'support',
        timestamp: hr.requestedAt,
        created_at: hr.requestedAt,
        read: false,
        victimUserId: hr.victimUserId,
        victim_user_id: hr.victimUserId,
        victimName: hr.victimName,
        victim_name: hr.victimName,
        supportType: hr.supportType,
        support_type: hr.supportType,
        supportLabel: hr.supportLabel,
        support_label: hr.supportLabel,
        priority: hr.priority,
        caseId: `CASE-${hr.victimName.toUpperCase()}-01`,
        case_id: `CASE-${hr.victimName.toUpperCase()}-01`,
        requiresHumanReview: true,
        requires_human_review: true,
        requestId: hr.id,
        request_id: hr.id,
        helpRequestId: hr.id,
        help_request_id: hr.id,
        acknowledged: hr.counselorAcknowledged === true,
        acknowledgedAt: hr.acknowledgedAt,
        acknowledgedBy: hr.acknowledgedBy
      });
    }
  });

  let notifs = serverNotifications;
  if (recipientUserId) {
    notifs = notifs.filter(n => {
      const rec = n.recipientUserId || n.recipient_user_id;
      if (rec === recipientUserId) return true;
      if (isCounselor && (rec === '1374e290-383d-4e4f-bab3-642f610e84da' || rec === 'bc98e0d2-28c0-4889-8ff8-f493ddec0958' || rec === 'usr-counselor-201' || !rec || rec === 'counselor')) {
        return true;
      }
      return false;
    });
  }
  return res.json({ success: true, data: notifs });
});

app.post('/api/managed-notifications', async (req: Request, res: Response) => {
  try {
    const input = req.body;
    const reqId = input.requestId || input.helpRequestId || input.id;
    const recipient = input.recipientUserId || input.recipient_user_id || '1374e290-383d-4e4f-bab3-642f610e84da';
    const notifId = input.id || `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();

    const notif = {
      id: notifId,
      recipientUserId: recipient,
      recipient_user_id: recipient,
      title: input.title || 'Support Notification',
      message: input.message || '',
      type: input.type || input.notification_type || 'reminder',
      timestamp: input.timestamp || now,
      created_at: input.timestamp || now,
      read: false,
      victimUserId: input.victimUserId || input.victim_user_id,
      victim_user_id: input.victimUserId || input.victim_user_id,
      victimName: input.victimName || input.victim_name,
      victim_name: input.victimName || input.victim_name,
      supportType: input.supportType || input.support_type,
      support_type: input.supportType || input.support_type,
      supportLabel: input.supportLabel || input.support_label,
      support_label: input.supportLabel || input.support_label,
      priority: input.priority || 'normal',
      caseId: input.caseId || input.case_id,
      case_id: input.caseId || input.case_id,
      requiresHumanReview: input.requiresHumanReview ?? input.requires_human_review,
      requires_human_review: input.requiresHumanReview ?? input.requires_human_review,
      requestId: reqId,
      request_id: reqId,
      helpRequestId: reqId,
      help_request_id: reqId,
      acknowledged: input.acknowledged === true,
      acknowledgedAt: input.acknowledgedAt || input.acknowledged_at || null,
      acknowledgedBy: input.acknowledgedBy || input.acknowledged_by || null
    };

    serverNotifications.unshift(notif);

    // Non-blocking sync to Supabase managed_notifications with UUID conversion
    const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && (supabaseServiceKey || supabaseAnonKey)) {
      Promise.resolve().then(async () => {
        try {
          const sbClient = createClient(supabaseUrl, supabaseServiceKey || supabaseAnonKey!);
          const dbUuid = (notifId.length === 36 && notifId.includes('-')) ? notifId : crypto.randomUUID();
          await sbClient.from('managed_notifications').insert({
            id: dbUuid,
            recipient_user_id: recipient,
            title: notif.title,
            message: notif.message,
            notification_type: notif.type,
            read: false,
            created_at: now
          });
        } catch (sbErr) {
          console.warn('Server Supabase notification insert notice:', sbErr);
        }
      });
    }

    return res.status(201).json({ success: true, confirmed: true, data: notif });
  } catch (err: any) {
    console.error('Error creating managed notification:', err);
    return res.status(500).json({ success: false, error: err?.message || 'Failed to persist notification' });
  }
});

app.patch('/api/managed-notifications/:id/read', (req: Request, res: Response) => {
  const { id } = req.params;
  const notif = serverNotifications.find(n => n.id === id);
  if (notif) {
    notif.read = true;
    return res.json({ success: true, data: notif });
  }
  return res.status(404).json({ success: false, message: 'Notification not found' });
});

// 8. Help / Assistance Requests API
const serverHelpRequests: any[] = [];

app.get('/api/help-requests', (req: Request, res: Response) => {
  const { victimUserId, victim_user_id } = req.query;
  const targetVictimId = (victimUserId || victim_user_id) as string | undefined;
  let results = serverHelpRequests;
  if (targetVictimId) {
    results = results.filter(r => r.victimUserId === targetVictimId || r.victim_user_id === targetVictimId);
  }
  return res.json({ success: true, data: results });
});

app.post('/api/help-requests', (req: Request, res: Response) => {
  const input = req.body;
  const reqId = input.id || `help-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const victimId = input.victimUserId || input.victim_user_id;
  const now = new Date().toISOString();

  const newRequest = {
    id: reqId,
    victimUserId: victimId,
    victim_user_id: victimId,
    victimName: input.victimName || input.victim_name || 'Ayesha',
    victim_name: input.victimName || input.victim_name || 'Ayesha',
    supportType: input.supportType || input.support_type,
    support_type: input.supportType || input.support_type,
    supportLabel: input.supportLabel || input.support_label,
    support_label: input.supportLabel || input.support_label,
    icon: input.icon || '🛡️',
    priority: input.priority || 'normal',
    status: input.status || 'NEW',
    notes: input.notes || '',
    counselorId: input.counselorId || input.counselor_id || '1374e290-383d-4e4f-bab3-642f610e84da',
    notificationStatus: input.notificationStatus || 'PENDING',
    counselorNotified: input.counselorNotified === true,
    counselorAcknowledged: input.counselorAcknowledged === true || input.counsellor_acknowledged === true,
    counsellor_acknowledged: input.counselorAcknowledged === true || input.counsellor_acknowledged === true,
    acknowledgedAt: input.acknowledgedAt || input.acknowledged_at || null,
    acknowledged_at: input.acknowledgedAt || input.acknowledged_at || null,
    acknowledgedBy: input.acknowledgedBy || input.acknowledged_by || null,
    acknowledged_by: input.acknowledgedBy || input.acknowledged_by || null,
    requestedAt: input.requestedAt || input.requested_at || now,
    requested_at: input.requestedAt || input.requested_at || now,
    reviewedAt: input.reviewedAt || input.reviewed_at || null,
    reviewed_at: input.reviewedAt || input.reviewed_at || null,
    reviewedBy: input.reviewedBy || input.reviewed_by || null,
    reviewed_by: input.reviewedBy || input.reviewed_by || null,
    resolvedAt: input.resolvedAt || input.resolved_at || null,
    resolved_at: input.resolvedAt || input.resolved_at || null,
    createdAt: now,
    created_at: now
  };

  const existingIdx = serverHelpRequests.findIndex(r => r.id === reqId);
  if (existingIdx >= 0) {
    serverHelpRequests[existingIdx] = { ...serverHelpRequests[existingIdx], ...newRequest };
  } else {
    serverHelpRequests.unshift(newRequest);
  }

  // Ensure matching counselor notification is created in serverNotifications
  const notifId = `notif-${newRequest.id}`;
  const existingNotif = serverNotifications.find(n => n.requestId === newRequest.id || n.helpRequestId === newRequest.id || n.id === notifId);
  if (!existingNotif) {
    const isUrgent = newRequest.priority === 'high' || newRequest.supportType === 'witness_protection' || newRequest.supportType === 'relocation_support';
    const timeStr = new Date(newRequest.requestedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
    const notif = {
      id: notifId,
      recipientUserId: newRequest.counselorId,
      recipient_user_id: newRequest.counselorId,
      title: isUrgent ? `🔴 THREAT / URGENT: ${newRequest.supportLabel}` : `Support Request: ${newRequest.icon || '🛡️'} ${newRequest.supportLabel}`,
      message: `${newRequest.victimName} requested ${newRequest.supportLabel} support at ${timeStr}. (Request ID: ${newRequest.id})`,
      type: isUrgent ? 'threat' : 'support',
      timestamp: newRequest.requestedAt,
      created_at: newRequest.requestedAt,
      read: false,
      victimUserId: newRequest.victimUserId,
      victim_user_id: newRequest.victimUserId,
      victimName: newRequest.victimName,
      victim_name: newRequest.victimName,
      supportType: newRequest.supportType,
      support_type: newRequest.supportType,
      supportLabel: newRequest.supportLabel,
      support_label: newRequest.supportLabel,
      priority: newRequest.priority,
      caseId: `CASE-${newRequest.victimName.toUpperCase()}-01`,
      case_id: `CASE-${newRequest.victimName.toUpperCase()}-01`,
      requiresHumanReview: true,
      requires_human_review: true,
      requestId: newRequest.id,
      request_id: newRequest.id,
      helpRequestId: newRequest.id,
      help_request_id: newRequest.id,
      acknowledged: newRequest.counselorAcknowledged,
      acknowledgedAt: newRequest.acknowledgedAt,
      acknowledgedBy: newRequest.acknowledgedBy
    };
    serverNotifications.unshift(notif);
  }

  return res.json({ success: true, data: newRequest });
});

app.post('/api/help-requests/:id/acknowledge', async (req: Request, res: Response) => {
  const { id } = req.params;
  const { counselorId, counselorName, acknowledgedAt, notificationId } = req.body;
  const now = acknowledgedAt || new Date().toISOString();
  const reviewer = counselorName || 'Nousheen';
  const targetCounselorId = counselorId || '1374e290-383d-4e4f-bab3-642f610e84da';

  let target = serverHelpRequests.find(r => r.id === id);
  if (!target) {
    target = {
      id,
      victimUserId: 'e81a3d90-7d34-4b52-9c12-78d1f2a34561',
      victimName: 'Ayesha',
      supportType: 'medical_support',
      supportLabel: 'Medical Support',
      priority: 'high',
      status: 'NEW',
      requestedAt: now
    };
    serverHelpRequests.unshift(target);
  }

  target.counselorAcknowledged = true;
  target.counsellor_acknowledged = true;
  target.acknowledgedAt = now;
  target.acknowledged_at = now;
  target.acknowledgedBy = reviewer;
  target.acknowledged_by = reviewer;
  target.counselorId = targetCounselorId;
  target.counselor_id = targetCounselorId;
  target.counselorNotified = true;
  target.counselor_notified = true;

  // Also mark matching notification in serverNotifications as acknowledged
  serverNotifications.forEach(n => {
    if (n.requestId === id || n.helpRequestId === id || (notificationId && n.id === notificationId)) {
      n.acknowledged = true;
      n.acknowledgedAt = now;
      n.acknowledgedBy = reviewer;
      n.read = true;
    }
  });

  // Sync to Supabase non-blocking
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (supabaseUrl && (supabaseServiceKey || supabaseAnonKey)) {
    Promise.resolve().then(async () => {
      try {
        const sbClient = createClient(supabaseUrl, supabaseServiceKey || supabaseAnonKey!);
        await sbClient.from('help_requests').update({
          counselor_acknowledged: true,
          acknowledged_at: now,
          acknowledged_by: reviewer
        }).eq('id', id);
      } catch (sbErr) {
        console.warn('Supabase acknowledge notice:', sbErr);
      }
    });
  }

  return res.json({ success: true, confirmed: true, data: target });
});

app.patch('/api/managed-notifications/:id/acknowledge', (req: Request, res: Response) => {
  const { id } = req.params;
  const { counselorName, acknowledgedAt } = req.body;
  const now = acknowledgedAt || new Date().toISOString();
  const reviewer = counselorName || 'Nousheen';
  const target = serverNotifications.find(n => n.id === id);
  if (target) {
    target.acknowledged = true;
    target.acknowledgedAt = now;
    target.acknowledgedBy = reviewer;
    target.read = true;
    return res.json({ success: true, data: target });
  }
  return res.status(404).json({ success: false, message: 'Notification not found' });
});

app.patch('/api/help-requests/:id/notification-status', (req: Request, res: Response) => {
  const { id } = req.params;
  const { notificationStatus, counselorNotified, counselorAcknowledged, acknowledgedAt, acknowledgedBy } = req.body;
  const target = serverHelpRequests.find(r => r.id === id);
  if (target) {
    if (notificationStatus) target.notificationStatus = notificationStatus;
    if (typeof counselorNotified === 'boolean') target.counselorNotified = counselorNotified;
    if (typeof counselorAcknowledged === 'boolean') {
      target.counselorAcknowledged = counselorAcknowledged;
      target.counsellor_acknowledged = counselorAcknowledged;
    }
    if (acknowledgedAt) {
      target.acknowledgedAt = acknowledgedAt;
      target.acknowledged_at = acknowledgedAt;
    }
    if (acknowledgedBy) {
      target.acknowledgedBy = acknowledgedBy;
      target.acknowledged_by = acknowledgedBy;
    }
    return res.json({ success: true, data: target });
  }
  return res.status(404).json({ success: false, message: 'Help request not found' });
});

app.patch('/api/help-requests/:id/status', (req: Request, res: Response) => {
  const { id } = req.params;
  const { status, reviewerName, reviewedAt, resolvedAt } = req.body;
  const now = new Date().toISOString();
  const target = serverHelpRequests.find(r => r.id === id);
  if (target) {
    target.status = status;
    if (status === 'REVIEWED') {
      target.reviewedAt = reviewedAt || now;
      target.reviewed_at = reviewedAt || now;
      target.reviewedBy = reviewerName || 'Nousheen';
      target.reviewed_by = reviewerName || 'Nousheen';
    }
    if (status === 'RESOLVED') {
      target.resolvedAt = resolvedAt || now;
      target.resolved_at = resolvedAt || now;
    }
    return res.json({ success: true, data: target });
  }
  return res.status(404).json({ success: false, message: 'Help request not found' });
});

// 9. Fast Emergency / Immediate Help Requests API
const serverEmergencyRequests: any[] = [];

app.get('/api/emergency-requests', (req: Request, res: Response) => {
  const { victimUserId, victim_user_id, counselorId } = req.query;
  const targetVictimId = (victimUserId || victim_user_id) as string | undefined;
  let results = serverEmergencyRequests;
  if (targetVictimId) {
    results = results.filter(r => r.victimUserId === targetVictimId || r.victim_user_id === targetVictimId);
  }
  return res.json({ success: true, data: results });
});

app.post('/api/emergency-requests', (req: Request, res: Response) => {
  const input = req.body;
  const reqId = input.id || `emg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const victimId = input.victimUserId || input.victim_user_id;
  const now = new Date().toISOString();

  // Duplicate protection check within 30s
  const existingRecent = serverEmergencyRequests.find(r => 
    (r.victimUserId === victimId || r.victim_user_id === victimId) &&
    r.status === 'OPEN' &&
    new Date(now).getTime() - new Date(r.createdAt || r.created_at).getTime() < 30000
  );

  if (existingRecent) {
    return res.json({ success: true, data: existingRecent });
  }

  const newEmergency = {
    id: reqId,
    victimUserId: victimId,
    victim_user_id: victimId,
    victimName: input.victimName || input.victim_name || 'Victim',
    victim_name: input.victimName || input.victim_name || 'Victim',
    requestType: 'IMMEDIATE_HELP',
    request_type: 'IMMEDIATE_HELP',
    priority: 'CRITICAL',
    status: input.status || 'OPEN',
    createdAt: input.createdAt || input.created_at || now,
    created_at: input.createdAt || input.created_at || now,
    acknowledgedAt: input.acknowledgedAt || input.acknowledged_at || null,
    acknowledged_at: input.acknowledgedAt || input.acknowledged_at || null,
    resolvedAt: input.resolvedAt || input.resolved_at || null,
    resolved_at: input.resolvedAt || input.resolved_at || null,
    assignedCounsellorId: input.assignedCounsellorId || input.assigned_counsellor_id || null,
    assigned_counsellor_id: input.assignedCounsellorId || input.assigned_counsellor_id || null,
    humanReviewRequired: true,
    human_review_required: true,
    notes: input.notes || ''
  };

  serverEmergencyRequests.unshift(newEmergency);
  return res.json({ success: true, data: newEmergency });
});

app.patch('/api/emergency-requests/:id/status', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, counselorId, victimUserId } = req.body;
    const now = new Date().toISOString();

    const updates: any = { status };
    if (status === 'ACKNOWLEDGED' || status === 'HUMAN_REVIEW') {
      updates.acknowledgedAt = now;
      updates.acknowledged_at = now;
    }
    if (status === 'RESOLVED' || status === 'FAILED') {
      updates.resolvedAt = now;
      updates.resolved_at = now;
    }

    let target = serverEmergencyRequests.find(r => r.id === id);
    if (target) {
      Object.assign(target, updates);
    } else {
      target = {
        id,
        victimUserId: victimUserId || 'victim',
        victim_user_id: victimUserId || 'victim',
        victimName: 'Victim',
        victim_name: 'Victim',
        requestType: 'IMMEDIATE_HELP',
        request_type: 'IMMEDIATE_HELP',
        priority: 'CRITICAL',
        status,
        createdAt: now,
        created_at: now,
        assignedCounsellorId: counselorId || null,
        assigned_counsellor_id: counselorId || null,
        humanReviewRequired: true,
        human_review_required: true,
        ...updates
      };
      serverEmergencyRequests.unshift(target);
    }

    // Non-blocking background sync to Supabase with timeout protection
    const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && (supabaseServiceKey || supabaseAnonKey)) {
      Promise.resolve().then(async () => {
        try {
          const sbClient = createClient(
            supabaseUrl,
            supabaseServiceKey || supabaseAnonKey!
          );

          const dbUpdates: any = { status };
          if (status === 'ACKNOWLEDGED' || status === 'HUMAN_REVIEW') {
            dbUpdates.acknowledged_at = now;
          }
          if (status === 'RESOLVED' || status === 'FAILED') {
            dbUpdates.resolved_at = now;
          }

          await sbClient
            .from('emergency_help_requests')
            .update(dbUpdates)
            .eq('id', id);
        } catch (sbErr) {
          console.warn('Server Supabase update notice:', sbErr);
        }
      });
    }

    return res.json({ success: true, data: target });
  } catch (err: any) {
    console.error('Error updating emergency status on server:', err);
    return res.status(500).json({ success: false, error: 'Internal server error updating emergency status' });
  }
});

// 10. Victim Location Sharing API
const serverLocationShares: any[] = [];

app.get('/api/location-shares', (req: Request, res: Response) => {
  const { victimUserId, victim_user_id, counselorId, counselor_id } = req.query;
  const targetVictimId = (victimUserId || victim_user_id) as string | undefined;
  const targetCounselorId = (counselorId || counselor_id) as string | undefined;

  let results = [...serverLocationShares];

  if (targetVictimId) {
    results = results.filter(s => s.victimUserId === targetVictimId || s.victim_user_id === targetVictimId);
  } else if (targetCounselorId) {
    // Determine assigned victim IDs for this counselor
    const assignedVictimIds = new Set<string>();
    serverCaseload
      .filter(c => (c.counsellorId === targetCounselorId || c.counsellor_id === targetCounselorId) && c.status === 'active')
      .forEach(c => {
        if (c.victimId) assignedVictimIds.add(c.victimId);
        if (c.victim_id) assignedVictimIds.add(c.victim_id);
      });

    // Default canonical assignment: Ayesha is assigned to Nousheen
    if (targetCounselorId === '1374e290-383d-4e4f-bab3-642f610e84da') {
      assignedVictimIds.add('e81a3d90-7d34-4b52-9c12-78d1f2a34561');
    }

    results = results.filter(s => {
      const vId = s.victimUserId || s.victim_user_id;
      return assignedVictimIds.has(vId);
    });
  }

  return res.json({ success: true, data: results });
});

app.post('/api/location-shares', async (req: Request, res: Response) => {
  try {
    const input = req.body;
    const shareId = (input.id && typeof input.id === 'string' && input.id.includes('-') && input.id.length >= 32)
      ? input.id 
      : crypto.randomUUID();
    const victimId = input.victimUserId || input.victim_user_id;
    const now = new Date().toISOString();

    if (!victimId || input.latitude === undefined || input.longitude === undefined) {
      return res.status(400).json({ error: 'victimUserId, latitude, and longitude are required' });
    }

    // Mark prior active shares as inactive
    serverLocationShares.forEach(s => {
      if ((s.victimUserId === victimId || s.victim_user_id === victimId) && s.isActive) {
        s.isActive = false;
        s.is_active = false;
        s.stoppedAt = now;
        s.stopped_at = now;
      }
    });

    const newShare = {
      id: shareId,
      victimUserId: victimId,
      victim_user_id: victimId,
      latitude: Number(input.latitude),
      longitude: Number(input.longitude),
      accuracyMeters: input.accuracyMeters !== undefined ? Number(input.accuracyMeters) : (input.accuracy_meters !== undefined ? Number(input.accuracy_meters) : 15),
      accuracy_meters: input.accuracyMeters !== undefined ? Number(input.accuracyMeters) : (input.accuracy_meters !== undefined ? Number(input.accuracy_meters) : 15),
      sharedAt: input.sharedAt || input.shared_at || now,
      shared_at: input.sharedAt || input.shared_at || now,
      isActive: true,
      is_active: true,
      stoppedAt: null,
      stopped_at: null
    };

    serverLocationShares.unshift(newShare);

    // Non-blocking sync to Supabase
    const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && (supabaseServiceKey || supabaseAnonKey)) {
      Promise.resolve().then(async () => {
        try {
          const sbClient = createClient(supabaseUrl, supabaseServiceKey || supabaseAnonKey!);
          await sbClient
            .from('victim_location_shares')
            .update({ is_active: false, stopped_at: now })
            .eq('victim_user_id', victimId)
            .eq('is_active', true);

          await sbClient.from('victim_location_shares').insert({
            id: newShare.id,
            victim_user_id: newShare.victimUserId,
            latitude: newShare.latitude,
            longitude: newShare.longitude,
            accuracy_meters: newShare.accuracyMeters,
            shared_at: newShare.sharedAt,
            is_active: true
          });
        } catch (sbErr) {
          console.warn('Server Supabase location insert notice:', sbErr);
        }
      });
    }

    return res.json({ success: true, data: newShare });
  } catch (err: any) {
    console.error('Error creating location share on server:', err);
    return res.status(500).json({ success: false, error: 'Internal server error creating location share' });
  }
});

app.post('/api/location-shares/stop', async (req: Request, res: Response) => {
  try {
    const { victimUserId, victim_user_id, shareId } = req.body;
    const targetId = victimUserId || victim_user_id;
    const now = new Date().toISOString();

    if (!targetId) {
      return res.status(400).json({ error: 'victimUserId is required' });
    }

    let modified = 0;
    serverLocationShares.forEach(s => {
      if ((s.victimUserId === targetId || s.victim_user_id === targetId) && (shareId ? (s.id === shareId || s.isActive) : s.isActive)) {
        s.isActive = false;
        s.is_active = false;
        s.stoppedAt = now;
        s.stopped_at = now;
        modified++;
      }
    });

    // Non-blocking sync to Supabase
    const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && (supabaseServiceKey || supabaseAnonKey)) {
      Promise.resolve().then(async () => {
        try {
          const sbClient = createClient(supabaseUrl, supabaseServiceKey || supabaseAnonKey!);
          let query = sbClient
            .from('victim_location_shares')
            .update({ is_active: false, stopped_at: now })
            .eq('victim_user_id', targetId);

          if (shareId) {
            query = query.eq('id', shareId);
          } else {
            query = query.eq('is_active', true);
          }
          await query;
        } catch (sbErr) {
          console.warn('Server Supabase stop location notice:', sbErr);
        }
      });
    }

    return res.json({ success: true, count: modified });
  } catch (err: any) {
    console.error('Error stopping location share on server:', err);
    return res.status(500).json({ success: false, error: 'Internal server error stopping location share' });
  }
});

// 11. Check-In Responses & History API (Scheduled & Self-Initiated)
const serverCheckInResponses: any[] = [];

app.get('/api/check-in-responses', async (req: Request, res: Response) => {
  const { victimUserId, victim_user_id, counselorId, counselor_id } = req.query;
  const targetVictimId = (victimUserId || victim_user_id) as string | undefined;
  const targetCounselorId = (counselorId || counselor_id) as string | undefined;

  console.info('[CHECKIN DEBUG] counselor GET', { targetVictimId, targetCounselorId });

  // Optional: Sync from Supabase managed_check_in_responses if available
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && (supabaseServiceKey || supabaseAnonKey)) {
    try {
      const sbClient = createClient(supabaseUrl, supabaseServiceKey || supabaseAnonKey!);
      const { data, error } = await sbClient
        .from('managed_check_in_responses')
        .select('*')
        .order('recorded_at', { ascending: false });

      if (!error && data && Array.isArray(data)) {
        data.forEach((r: any) => {
          if (!serverCheckInResponses.some(existing => existing.id === r.id)) {
            const source = (r.check_in_source === 'SCHEDULED' || r.source === 'SCHEDULED') ? 'SCHEDULED' : 'SELF_INITIATED';
            serverCheckInResponses.push({
              id: r.id,
              victimUserId: r.victim_user_id,
              victim_user_id: r.victim_user_id,
              victimName: r.victim_user_id === 'e81a3d90-7d34-4b52-9c12-78d1f2a34561' ? 'Ayesha' : 'Victim',
              victim_name: r.victim_user_id === 'e81a3d90-7d34-4b52-9c12-78d1f2a34561' ? 'Ayesha' : 'Victim',
              caseId: r.victim_user_id === 'e81a3d90-7d34-4b52-9c12-78d1f2a34561' ? 'CASE-AYESHA-01' : 'CASE-01',
              case_id: r.victim_user_id === 'e81a3d90-7d34-4b52-9c12-78d1f2a34561' ? 'CASE-AYESHA-01' : 'CASE-01',
              source,
              checkInSource: source,
              check_in_source: source,
              scheduleId: r.schedule_id,
              schedule_id: r.schedule_id,
              scheduleTitle: r.schedule_title,
              schedule_title: r.schedule_title,
              mood: r.mood,
              sleep: r.sleep,
              wellbeing: r.wellbeing,
              engagement: r.engagement_score ?? 8,
              notes: r.notes || '',
              hasVoice: Boolean(r.has_voice),
              distressScore: r.distress_score ?? 25,
              distress_score: r.distress_score ?? 25,
              riskLevel: r.risk_level || 'NORMAL',
              risk_level: r.risk_level || 'NORMAL',
              humanReviewStatus: r.human_review_status || 'not_required',
              human_review_status: r.human_review_status || 'not_required',
              reviewedBy: r.reviewed_by,
              reviewed_by: r.reviewed_by,
              reviewedAt: r.reviewed_at,
              reviewed_at: r.reviewed_at,
              signalsObserved: r.signals_observed || [],
              signals_observed: r.signals_observed || [],
              recordedAt: r.recorded_at,
              recorded_at: r.recorded_at,
              createdAt: r.created_at || r.recorded_at,
              created_at: r.created_at || r.recorded_at
            });
          }
        });
      }
    } catch (sbErr) {
      console.warn('[CHECKIN DEBUG] Supabase fetch notice:', sbErr);
    }
  }

  let results = [...serverCheckInResponses];

  if (targetVictimId) {
    results = results.filter(r => r.victimUserId === targetVictimId || r.victim_user_id === targetVictimId);
  } else if (targetCounselorId) {
    const assignedVictimIds = new Set<string>();
    serverCaseload
      .filter(c => (c.counsellorId === targetCounselorId || c.counsellor_id === targetCounselorId) && c.status === 'active')
      .forEach(c => {
        if (c.victimId) assignedVictimIds.add(c.victimId);
        if (c.victim_id) assignedVictimIds.add(c.victim_id);
      });

    if (targetCounselorId === '1374e290-383d-4e4f-bab3-642f610e84da') {
      assignedVictimIds.add('e81a3d90-7d34-4b52-9c12-78d1f2a34561');
    }

    results = results.filter(r => {
      const vId = r.victimUserId || r.victim_user_id;
      return assignedVictimIds.has(vId);
    });
  }

  // Sort newest first
  results.sort((a, b) => new Date(b.recordedAt || b.recorded_at).getTime() - new Date(a.recordedAt || a.recorded_at).getTime());

  console.info('[CHECKIN DEBUG] rows returned', { count: results.length, ids: results.map(r => r.id) });

  return res.json({ success: true, data: results });
});

app.post('/api/check-in-responses', async (req: Request, res: Response) => {
  try {
    const input = req.body;
    console.info('[CHECKIN DEBUG] submit payload received', input);

    const recId = (input.id && typeof input.id === 'string' && input.id.includes('-') && input.id.length >= 32)
      ? input.id
      : crypto.randomUUID();
    const victimId = input.victimUserId || input.victim_user_id || input.userId || input.user_id;
    const now = new Date().toISOString();

    if (!victimId) {
      console.warn('[CHECKIN DEBUG] submit rejected: victimUserId is missing', input);
      return res.status(400).json({ error: 'victimUserId is required' });
    }

    const source = input.source === 'SCHEDULED' || input.checkInSource === 'SCHEDULED' || input.check_in_source === 'SCHEDULED'
      ? 'SCHEDULED'
      : 'SELF_INITIATED';

    const newRecord = {
      id: recId,
      victimUserId: victimId,
      victim_user_id: victimId,
      victimName: input.victimName || input.victim_name || 'Ayesha',
      victim_name: input.victimName || input.victim_name || 'Ayesha',
      caseId: input.caseId || input.case_id || 'CASE-AYESHA-01',
      case_id: input.caseId || input.case_id || 'CASE-AYESHA-01',
      source,
      checkInSource: source,
      check_in_source: source,
      scheduleId: source === 'SCHEDULED' ? (input.scheduleId || input.schedule_id || null) : null,
      schedule_id: source === 'SCHEDULED' ? (input.scheduleId || input.schedule_id || null) : null,
      scheduleTitle: source === 'SCHEDULED' ? (input.scheduleTitle || input.schedule_title || 'Daily Check-In') : null,
      schedule_title: source === 'SCHEDULED' ? (input.scheduleTitle || input.schedule_title || 'Daily Check-In') : null,
      occurrenceId: input.occurrenceId || input.occurrence_id || null,
      occurrence_id: input.occurrenceId || input.occurrence_id || null,
      mood: Number(input.mood ?? 7),
      sleep: Number(input.sleep ?? input.sleepQuality ?? input.sleep_quality ?? 7),
      wellbeing: Number(input.wellbeing ?? input.wellbeingScore ?? input.wellbeing_score ?? 7),
      engagement: input.engagement !== undefined ? Number(input.engagement) : (input.engagementScore !== undefined ? Number(input.engagementScore) : (input.engagement_score !== undefined ? Number(input.engagement_score) : 8)),
      notes: input.notes || '',
      hasVoice: Boolean(input.hasVoice),
      distressScore: input.distressScore !== undefined ? Number(input.distressScore) : (input.distress_score !== undefined ? Number(input.distress_score) : 25),
      distress_score: input.distressScore !== undefined ? Number(input.distressScore) : (input.distress_score !== undefined ? Number(input.distress_score) : 25),
      riskLevel: input.riskLevel || input.risk_level || 'NORMAL',
      risk_level: input.riskLevel || input.risk_level || 'NORMAL',
      humanReviewStatus: input.humanReviewStatus || input.human_review_status || 'not_required',
      human_review_status: input.humanReviewStatus || input.human_review_status || 'not_required',
      reviewedBy: input.reviewedBy || input.reviewed_by || null,
      reviewed_by: input.reviewedBy || input.reviewed_by || null,
      reviewedAt: input.reviewedAt || input.reviewed_at || null,
      reviewed_at: input.reviewedAt || input.reviewed_at || null,
      signalsObserved: input.signalsObserved || input.signals_observed || [],
      signals_observed: input.signalsObserved || input.signals_observed || [],
      recordedAt: input.recordedAt || input.recorded_at || now,
      recorded_at: input.recordedAt || input.recorded_at || now,
      createdAt: now,
      created_at: now
    };

    console.info('[CHECKIN DEBUG] insert payload', newRecord);

    const existingIdx = serverCheckInResponses.findIndex(r => r.id === newRecord.id);
    if (existingIdx >= 0) {
      serverCheckInResponses[existingIdx] = newRecord;
    } else {
      serverCheckInResponses.unshift(newRecord);
    }

    // Non-blocking sync to Supabase
    const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && (supabaseServiceKey || supabaseAnonKey)) {
      Promise.resolve().then(async () => {
        try {
          const sbClient = createClient(supabaseUrl, supabaseServiceKey || supabaseAnonKey!);
          const { data: sbData, error: sbErr } = await sbClient.from('managed_check_in_responses').insert({
            id: newRecord.id,
            victim_user_id: newRecord.victimUserId,
            mood: newRecord.mood,
            sleep: newRecord.sleep,
            wellbeing: newRecord.wellbeing,
            notes: newRecord.notes,
            check_in_source: newRecord.source,
            schedule_id: newRecord.scheduleId,
            schedule_title: newRecord.scheduleTitle,
            distress_score: newRecord.distressScore,
            risk_level: newRecord.riskLevel,
            human_review_status: newRecord.humanReviewStatus,
            signals_observed: newRecord.signalsObserved,
            engagement_score: newRecord.engagement,
            recorded_at: newRecord.recordedAt
          }).select();

          console.info('[CHECKIN DEBUG] insert result', { sbData, sbErr });
        } catch (sbErr) {
          console.warn('[CHECKIN DEBUG] Supabase insert exception notice:', sbErr);
        }
      });
    }

    return res.status(201).json({ success: true, data: newRecord });
  } catch (err: any) {
    console.error('[CHECKIN DEBUG] Error creating check-in response on server:', err);
    return res.status(500).json({ success: false, error: 'Internal server error recording check-in' });
  }
});

// Start the server with Vite middleware
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[AURA CARE] Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
