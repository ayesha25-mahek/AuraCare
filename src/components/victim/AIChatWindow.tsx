import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, 
  Sparkles, 
  ShieldAlert, 
  BookOpen, 
  Globe,
  CornerDownLeft,
  Info,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  AlertCircle,
  X,
  RotateCcw,
  PhoneCall,
  PhoneOff,
  Radio,
  Activity
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { apiService, ChatStreamMeta } from '../../services/api';
import { safetyRiskService } from '../../services/safetyRiskService';
import { 
  speechRecognitionInstance, 
  speechSynthesisInstance, 
  isSpeechRecognitionSupported, 
  isSpeechSynthesisSupported, 
  cleanSpeechTranscript,
  SupportedLanguage 
} from '../../services/speechService';
import { SupportActivityRecommendation } from './SupportActivityRecommendation';
import { SupportActivityRecommendationService } from '../../services/recommendationService';
import { victimActivityService } from '../../services/victimActivityService';
import { SuggestedActivity } from '../../types';

interface MessageItem {
  id: string;
  sender: 'user' | 'aura';
  text: string;
  timestamp: string;
  groundedSource?: string;
  isEmergencyAlert?: boolean;
  options?: { label: string; action: string }[];
  suggestedActivity?: SuggestedActivity;
}

interface StreamingState {
  id: string;
  text: string;
  isThinking: boolean;
  groundedSource?: string;
  isEmergencyAlert?: boolean;
  options?: { label: string; action: string }[];
  suggestedActivity?: SuggestedActivity;
}

export type VoiceCallStatus = 'idle' | 'greeting' | 'listening' | 'processing' | 'speaking';

const VOICE_GREETINGS: Record<SupportedLanguage, string> = {
  en: "Hello, I am here with you. How are you feeling right now?",
  hi: "नमस्ते, मैं आपके साथ हूँ। आप अभी कैसा महसूस कर रहे हैं?",
  te: "నమస్కారం, నేను మీతో ఉన్నాను. మీరు ఇప్పుడు ఎలా ఉన్నారు?",
  ur: "ہیلو، میں آپ کے ساتھ ہوں۔ آپ اس وقت کیسا محسوس کر رہے ہیں؟"
};

export const AIChatWindow: React.FC = () => {
  const { 
    currentUser, 
    consents,
    checkIns,
    activityFeedback,
    activities,
    setActiveTab, 
    setEmergencyModalOpen,
    triggerSafeExit,
    launchActivity
  } = useApp();
  const { session } = useAuth();

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState<StreamingState | null>(null);
  const [chatError, setChatError] = useState<{ failedMessage: string; errorMessage: string } | null>(null);
  const [language, setLanguage] = useState<SupportedLanguage>((currentUser.language as SupportedLanguage) || 'en');
  const [isListening, setIsListening] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [chatContextNotice, setChatContextNotice] = useState<string | null>(() => {
    return typeof window !== 'undefined' ? sessionStorage.getItem('aura_chat_context') : null;
  });

  useEffect(() => {
    const ctx = sessionStorage.getItem('aura_chat_context');
    if (ctx) {
      setChatContextNotice(ctx);
      sessionStorage.removeItem('aura_chat_context');
    }
  }, []);

  // AI Voice Call State
  const [isVoiceCallActive, setIsVoiceCallActive] = useState<boolean>(false);
  const [callStatus, setCallStatus] = useState<VoiceCallStatus>('idle');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Initial welcome message or restored chat history for this authenticated victim
  const [messages, setMessages] = useState<MessageItem[]>(() => {
    return victimActivityService.getChatMessages(currentUser.id) as MessageItem[];
  });

  // Reload chat history whenever authenticated victim user changes
  useEffect(() => {
    const loaded = victimActivityService.getChatMessages(currentUser.id);
    if (loaded && loaded.length > 0) {
      setMessages(loaded as MessageItem[]);
    }
  }, [currentUser.id]);

  // Refs for consistent access in asynchronous callbacks
  const messagesRef = useRef<MessageItem[]>(messages);
  const languageRef = useRef<SupportedLanguage>(language);
  const isVoiceCallActiveRef = useRef<boolean>(false);
  const handleSendRef = useRef<(userText: string) => Promise<void>>(null as any);
  const restartListeningTimeoutRef = useRef<any>(null);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, streaming, loading]);

  // Cleanup speech synthesis, recognition and ongoing streams on unmount
  useEffect(() => {
    return () => {
      isVoiceCallActiveRef.current = false;
      if (restartListeningTimeoutRef.current) {
        clearTimeout(restartListeningTimeoutRef.current);
      }
      speechRecognitionInstance.stop();
      speechSynthesisInstance.stop();
      abortControllerRef.current?.abort();
    };
  }, []);

  // ==========================================
  // Browser AI Voice Call Loop Management
  // ==========================================

  const startVoiceCallListening = () => {
    if (!isVoiceCallActiveRef.current) return;
    if (!isSpeechRecognitionSupported()) {
      setVoiceError('Speech recognition is not supported in this browser. Please use Google Chrome, Microsoft Edge, or Safari.');
      endAICall();
      return;
    }

    // Ensure audio playback is fully halted before microphone opens (Echo Prevention)
    speechSynthesisInstance.stop();
    setSpeakingMessageId(null);
    setVoiceError(null);
    setCallStatus('listening');

    let capturedTranscript = '';

    const started = speechRecognitionInstance.start(languageRef.current, {
      onStart: () => {
        setIsListening(true);
        setCallStatus('listening');
        setVoiceError(null);
      },
      onResult: (transcript, isFinal) => {
        const cleaned = cleanSpeechTranscript(transcript);
        capturedTranscript = cleaned;
        setInput(cleaned);
        if (inputRef.current) {
          inputRef.current.focus();
        }
      },
      onError: (errMessage, isPermissionDenied) => {
        setIsListening(false);
        if (isPermissionDenied) {
          endAICall();
          setVoiceError('Microphone permission was denied. Please allow microphone access in your browser settings to use AI Voice Call.');
          return;
        }

        // On temporary pause or no-speech, retry listening if voice call is still active
        if (isVoiceCallActiveRef.current && (errMessage.includes('No speech') || errMessage.includes('detected'))) {
          restartListeningTimeoutRef.current = setTimeout(() => {
            if (isVoiceCallActiveRef.current && !speechSynthesisInstance.isSpeaking()) {
              startVoiceCallListening();
            }
          }, 300);
        } else {
          setVoiceError(errMessage);
          if (isVoiceCallActiveRef.current) {
            restartListeningTimeoutRef.current = setTimeout(() => {
              if (isVoiceCallActiveRef.current && !speechSynthesisInstance.isSpeaking()) {
                startVoiceCallListening();
              }
            }, 800);
          }
        }
      },
      onEnd: () => {
        setIsListening(false);
        const textToSend = cleanSpeechTranscript(capturedTranscript).trim();
        if (isVoiceCallActiveRef.current && textToSend) {
          setCallStatus('processing');
          void handleSendRef.current?.(textToSend);
        } else if (isVoiceCallActiveRef.current) {
          // If no transcript was captured (e.g. natural brief pause), resume listening
          restartListeningTimeoutRef.current = setTimeout(() => {
            if (isVoiceCallActiveRef.current && !speechSynthesisInstance.isSpeaking()) {
              startVoiceCallListening();
            }
          }, 300);
        }
      }
    });

    if (!started) {
      setIsListening(false);
    }
  };

  const startVoiceCallSpeech = (msgId: string, text: string) => {
    if (!isVoiceCallActiveRef.current) return;

    // Ensure speech recognition is halted during TTS to prevent audio loopback echo
    speechRecognitionInstance.stop();
    setIsListening(false);
    setCallStatus('speaking');

    if (!isSpeechSynthesisSupported()) {
      if (isVoiceCallActiveRef.current) {
        startVoiceCallListening();
      }
      return;
    }

    // Clean text: strip markdown formatting & links so speech sounds conversational and clean
    const speechCleanText = text
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[*_~#`]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    setSpeakingMessageId(msgId);

    speechSynthesisInstance.speak(speechCleanText, languageRef.current, {
      onStart: () => {
        setSpeakingMessageId(msgId);
        setCallStatus('speaking');
      },
      onEnd: () => {
        setSpeakingMessageId(null);
        if (isVoiceCallActiveRef.current) {
          setCallStatus('listening');
          restartListeningTimeoutRef.current = setTimeout(() => {
            if (isVoiceCallActiveRef.current) {
              startVoiceCallListening();
            }
          }, 300);
        }
      },
      onError: () => {
        setSpeakingMessageId(null);
        if (isVoiceCallActiveRef.current) {
          setCallStatus('listening');
          restartListeningTimeoutRef.current = setTimeout(() => {
            if (isVoiceCallActiveRef.current) {
              startVoiceCallListening();
            }
          }, 300);
        }
      }
    });
  };

  const startAICall = () => {
    // Check browser speech compatibility
    if (!isSpeechRecognitionSupported() || !isSpeechSynthesisSupported()) {
      setVoiceError('AI Voice Call requires browser Speech Recognition and Speech Synthesis support (available in Chrome, Edge, Safari). You can continue via text chat.');
      return;
    }

    // Clear any previous ongoing speech/recognition
    speechRecognitionInstance.stop();
    speechSynthesisInstance.stop();
    if (restartListeningTimeoutRef.current) {
      clearTimeout(restartListeningTimeoutRef.current);
    }

    setVoiceError(null);
    setIsVoiceCallActive(true);
    isVoiceCallActiveRef.current = true;
    setCallStatus('greeting');

    const greetingText = VOICE_GREETINGS[languageRef.current] || VOICE_GREETINGS.en;

    const greetingMsg: MessageItem = {
      id: `call-greet-${Date.now()}`,
      sender: 'aura',
      text: greetingText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      groundedSource: 'Live In-Browser AI Voice Support'
    };

    setMessages(prev => {
      const updated = [...prev, greetingMsg];
      messagesRef.current = updated;
      victimActivityService.saveChatMessage(currentUser.id, greetingMsg);
      return updated;
    });

    // Speak initial AI greeting, then automatically begin continuous voice loop
    startVoiceCallSpeech(greetingMsg.id, greetingText);
  };

  const endAICall = () => {
    isVoiceCallActiveRef.current = false;
    setIsVoiceCallActive(false);
    setCallStatus('idle');
    setIsListening(false);
    setSpeakingMessageId(null);

    if (restartListeningTimeoutRef.current) {
      clearTimeout(restartListeningTimeoutRef.current);
    }

    speechRecognitionInstance.stop();
    speechSynthesisInstance.stop();
    abortControllerRef.current?.abort();
    setStreaming(null);
    setLoading(false);
  };

  // Handle manual Speech Recognition Toggle (Standard Mic Button in Chat Input)
  const handleToggleVoiceInput = () => {
    setVoiceError(null);

    if (isListening) {
      if (isVoiceCallActiveRef.current) {
        endAICall();
      } else {
        speechRecognitionInstance.stop();
        setIsListening(false);
      }
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      setVoiceError(
        'Speech recognition is not supported in this browser. You can type freely instead.'
      );
      return;
    }

    const basePrefix = input.trim();

    const started = speechRecognitionInstance.start(language, {
      onStart: () => {
        setIsListening(true);
        setVoiceError(null);
      },
      onResult: (transcript, isFinal) => {
        const cleaned = cleanSpeechTranscript(transcript);
        const fullText = basePrefix ? `${basePrefix} ${cleaned}` : cleaned;
        setInput(fullText);
        if (inputRef.current) {
          inputRef.current.focus();
        }
      },
      onError: (errMessage) => {
        setIsListening(false);
        setVoiceError(errMessage);
      },
      onEnd: () => {
        setIsListening(false);
      }
    });

    if (!started && !voiceError) {
      setIsListening(false);
    }
  };

  // Handle individual message Speech Synthesis Toggle (Read Aloud)
  const handleToggleSpeak = (msgId: string, text: string) => {
    if (speakingMessageId === msgId) {
      speechSynthesisInstance.stop();
      setSpeakingMessageId(null);
      return;
    }

    if (!isSpeechSynthesisSupported()) {
      setVoiceError('Speech synthesis playback is not supported on this browser.');
      return;
    }

    speechSynthesisInstance.speak(text, language, {
      onStart: () => {
        setSpeakingMessageId(msgId);
      },
      onEnd: () => {
        setSpeakingMessageId(null);
      },
      onError: () => {
        setSpeakingMessageId(null);
      }
    });
  };

  // Conversational message dispatch to Groq streaming backend
  const handleSend = async (userText: string) => {
    const trimmed = cleanSpeechTranscript(userText).trim();
    if (!trimmed || loading) return;

    // Reset error banner
    setChatError(null);

    // Stop listening while dispatching
    if (isListening) {
      speechRecognitionInstance.stop();
      setIsListening(false);
    }

    // Stop any ongoing individual speech playback
    if (speakingMessageId) {
      speechSynthesisInstance.stop();
      setSpeakingMessageId(null);
    }

    const userMessage: MessageItem = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => {
      const updated = [...prev, userMessage];
      messagesRef.current = updated;
      victimActivityService.saveChatMessage(currentUser.id, userMessage);
      return updated;
    });
    setInput('');
    setLoading(true);

    if (isVoiceCallActiveRef.current) {
      setCallStatus('processing');
    }

    // Initialize streaming state: starts with "isThinking: true"
    const pendingStreamingId = `msg-${Date.now() + 1}`;
    setStreaming({
      id: pendingStreamingId,
      text: '',
      isThinking: true
    });

    // Abort any prior in-flight stream
    abortControllerRef.current?.abort();
    abortControllerRef.current = new AbortController();

    // Sliding window of recent context (last 6 messages) to maintain multi-turn memory
    const currentMessages = messagesRef.current;
    const recentHistory = currentMessages
      .slice(-6)
      .filter(m => m.text && m.text.trim())
      .map(m => ({
        role: m.sender === 'user' ? ('user' as const) : ('assistant' as const),
        content: m.text.length > 300 ? m.text.slice(0, 300) + '...' : m.text
      }));

    let streamMeta: ChatStreamMeta | null = null;
    let accumulatedText = '';

    const userContext = consents?.aiAnalysis ? {
      userName: currentUser.name?.split(' ')[0] || '',
      recentMood: checkIns && checkIns.length > 0 ? (
        checkIns[checkIns.length - 1].mood <= 3 ? 'navigating heavier feelings recently' :
        checkIns[checkIns.length - 1].mood <= 5 ? 'navigating some ups and downs' : 'feeling relatively steady'
      ) : undefined,
      helpfulActivities: activityFeedback?.filter(f => f.helpful === 'yes').map(f => f.activityTitle).slice(-2)
    } : undefined;

    // Evaluate safety risk and detect high risk (HIGH_RISK_SELF_HARM or IMMEDIATE_DANGER)
    const recentContextText = recentHistory.map(h => h.content).join(' ');
    const safetyRisk = safetyRiskService.classifySafetyRisk(trimmed, recentContextText);
    const isHighRisk = safetyRisk.riskLevel === 'HIGH_RISK_SELF_HARM' || safetyRisk.riskLevel === 'IMMEDIATE_DANGER';

    if (isHighRisk && !isVoiceCallActiveRef.current) {
      setIsVoiceCallActive(true);
      isVoiceCallActiveRef.current = true;
      setCallStatus('processing');
    }

    // Fail-safe persistent high-risk safety event tracking
    const effectiveUserId = session?.user?.id || (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(currentUser.id) ? currentUser.id : undefined);
    void safetyRiskService.evaluateAndRecordSafetyEvent({
      message: trimmed,
      userId: effectiveUserId,
      recentContext: recentContextText,
      sourceType: 'chat',
      voiceCallStatus: isHighRisk ? 'connected' : (isVoiceCallActiveRef.current ? 'connected' : 'not_initiated')
    }).catch(err => {
      console.warn('[AIChatWindow] Safety event persistent tracking error:', err);
    });

    await apiService.sendChatMessageStream(
      trimmed,
      language,
      recentHistory,
      {
        onMeta: (meta) => {
          streamMeta = meta;
          setStreaming(prev => prev ? {
            ...prev,
            groundedSource: meta.groundedSource,
            isEmergencyAlert: meta.isEmergencyAlert,
            options: meta.options,
            suggestedActivity: meta.suggestedActivity
          } : null);
        },
        onChunk: (chunk) => {
          accumulatedText += chunk;
          setStreaming(prev => prev ? {
            ...prev,
            text: prev.text + chunk,
            isThinking: false
          } : null);
        },
        onComplete: (fullText) => {
          const finalReplyText = (fullText || accumulatedText).trim();

          // Client-side activity recommendation fallback if not attached by server
          let finalSuggestedActivity = streamMeta?.suggestedActivity;
          if (!finalSuggestedActivity && !streamMeta?.isEmergencyAlert) {
            const clientRec = SupportActivityRecommendationService.getRecommendedActivity(
              trimmed,
              activityFeedback,
              activities
            );
            if (clientRec) {
              finalSuggestedActivity = clientRec;
            }
          }

          const completedReply: MessageItem = {
            id: pendingStreamingId,
            sender: 'aura',
            text: finalReplyText || "I'm here with you. Please take all the time you need.",
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            groundedSource: streamMeta?.groundedSource || "Approved National Complainant Support Guidelines",
            isEmergencyAlert: streamMeta?.isEmergencyAlert,
            options: streamMeta?.options,
            suggestedActivity: finalSuggestedActivity
          };

          setMessages(prev => {
            const updated = [...prev, completedReply];
            messagesRef.current = updated;
            victimActivityService.saveChatMessage(currentUser.id, completedReply);
            return updated;
          });
          setStreaming(null);
          setLoading(false);

          // Automatically speak AI response and resume listening if voice call is active
          if (isHighRisk || isVoiceCallActiveRef.current) {
            setIsVoiceCallActive(true);
            isVoiceCallActiveRef.current = true;
            startVoiceCallSpeech(pendingStreamingId, finalReplyText || completedReply.text);
          }
        },
        onError: (err) => {
          console.warn('Streaming error occurred:', err);
          setStreaming(null);
          setLoading(false);
          setChatError({
            failedMessage: trimmed,
            errorMessage: "We encountered a temporary connection delay. Tap retry to continue smoothly."
          });
          if (isVoiceCallActiveRef.current) {
            setCallStatus('listening');
            restartListeningTimeoutRef.current = setTimeout(() => {
              if (isVoiceCallActiveRef.current) {
                startVoiceCallListening();
              }
            }, 1000);
          }
        }
      },
      abortControllerRef.current.signal,
      userContext
    );
  };

  useEffect(() => {
    handleSendRef.current = handleSend;
  });

  const handleDismissActivity = (msgId: string) => {
    setMessages(prev =>
      prev.map(msg => {
        if (msg.id === msgId) {
          return { ...msg, suggestedActivity: undefined };
        }
        return msg;
      })
    );
  };

  const handleActionClick = (action: string) => {
    // If voice call is active and user chooses a structured activity, pause voice call
    if (isVoiceCallActiveRef.current) {
      endAICall();
    } else {
      if (speakingMessageId) {
        speechSynthesisInstance.stop();
        setSpeakingMessageId(null);
      }
      if (isListening) {
        speechRecognitionInstance.stop();
        setIsListening(false);
      }
    }

    // Activity launching actions
    if (action === 'start_breathing') {
      launchActivity('act-01');
    } else if (action === 'start_grounding') {
      launchActivity('act-02');
    } else if (action === 'start_relaxation') {
      launchActivity('act-03');
    } else if (action === 'start_memory_match' || action === 'start_memory') {
      launchActivity('act-04');
    } else if (action === 'start_remember_sequence') {
      launchActivity('act-05');
    } else if (action === 'start_remember_objects') {
      launchActivity('act-06');
    } else if (action === 'start_simple_pattern' || action === 'start_puzzle') {
      launchActivity('act-07');
    } else if (action === 'start_word_memory') {
      launchActivity('act-08');
    } else if (action === 'start_simple_puzzle') {
      launchActivity('act-09');
    } else if (action === 'start_color_focus' || action === 'start_coloring') {
      launchActivity('act-10');
    } else if (action === 'contact_counselor') {
      setEmergencyModalOpen(true);
    } else if (action === 'safe_exit') {
      triggerSafeExit();
    } else if (action === 'call_14416' || action === 'call_112') {
      setEmergencyModalOpen(true);
    } else if (action === 'open_journal') {
      setActiveTab('journal');
    } else if (action === 'send_overwhelmed') {
      handleSend("I'm feeling overwhelmed today.");
    } else {
      const cleanAction = action.replace('start_', '');
      const matched = activities.find(a => a.type === cleanAction || a.id === cleanAction);
      if (matched) {
        launchActivity(matched.id);
      } else {
        setActiveTab('mood_support');
      }
    }
  };

  return (
    <div className="max-w-4xl mx-auto w-full flex flex-col h-[calc(100vh-8.5rem)] bg-white rounded-2xl border border-slate-300 shadow-xs overflow-hidden">
      {/* Top Chat Header */}
      <div className="bg-slate-900 text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold">AURA Care Supportive AI</h2>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-800 font-mono flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                Real-Time Stream
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Trauma-Informed • Non-Diagnostic • Free In-Browser Voice & Text
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Start / End AI Voice Call Button */}
          {!isVoiceCallActive ? (
            <button
              type="button"
              onClick={startAICall}
              aria-label="Start AI Voice Call"
              title="Start continuous hands-free voice conversation with AURA Care"
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all focus:ring-2 focus:ring-emerald-400 focus:outline-hidden"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Start AI Call</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={endAICall}
              aria-label="End AI Voice Call"
              title="Hang up AI Voice Call and return to normal text chat"
              className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all focus:ring-2 focus:ring-rose-400 focus:outline-hidden animate-pulse"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              <span>End Call</span>
            </button>
          )}

          {/* Language Selection */}
          <div className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded-lg px-2 py-1">
            <Globe className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={language}
              onChange={(e) => {
                const nextLang = e.target.value as SupportedLanguage;
                setLanguage(nextLang);
                if (speakingMessageId) {
                  speechSynthesisInstance.stop();
                  setSpeakingMessageId(null);
                }
              }}
              aria-label="Select voice and text language"
              className="bg-transparent text-xs text-slate-200 focus:outline-hidden cursor-pointer"
            >
              <option value="en" className="bg-slate-900">English (IN)</option>
              <option value="hi" className="bg-slate-900">हिंदी (Hindi)</option>
              <option value="te" className="bg-slate-900">తెలుగు (Telugu)</option>
              <option value="ur" className="bg-slate-900">اردو (Urdu)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Active AI Voice Call Banner (Live Status & Controls) */}
      {isVoiceCallActive && (
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border-b border-indigo-800 text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 animate-fade-in shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-3 w-3">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                callStatus === 'listening' ? 'bg-emerald-400' :
                callStatus === 'speaking' ? 'bg-blue-400' :
                callStatus === 'processing' ? 'bg-amber-400' : 'bg-indigo-400'
              }`} />
              <span className={`relative inline-flex rounded-full h-3 w-3 ${
                callStatus === 'listening' ? 'bg-emerald-500' :
                callStatus === 'speaking' ? 'bg-blue-500' :
                callStatus === 'processing' ? 'bg-amber-500' : 'bg-indigo-500'
              }`} />
            </span>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-100">
                AI Call Active
              </span>
              <span className="text-slate-400">•</span>
              
              {/* Dynamic Sub-State Indicator */}
              {callStatus === 'greeting' && (
                <span className="text-xs font-medium text-indigo-200 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
                  AI Starting Call...
                </span>
              )}

              {callStatus === 'listening' && (
                <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  <Mic className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                  Listening to you ({language.toUpperCase()})... Speak naturally
                </span>
              )}

              {callStatus === 'processing' && (
                <span className="text-xs font-medium text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-spin" />
                  Processing your speech...
                </span>
              )}

              {callStatus === 'speaking' && (
                <span className="text-xs font-medium text-blue-300 flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-blue-400 animate-pulse" />
                  AI Speaking aloud...
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] text-slate-400 hidden sm:inline">
              Hands-free continuous conversation
            </span>
            <button
              type="button"
              onClick={endAICall}
              className="px-3 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-bold flex items-center gap-1 shadow-xs transition-colors"
            >
              <PhoneOff className="w-3 h-3" />
              <span>End Call</span>
            </button>
          </div>
        </div>
      )}

      {/* Safety & Grounding Notice Banner */}
      <div className="bg-blue-50/70 border-b border-blue-100 px-4 py-2 text-[11px] text-blue-900 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span>Responses are grounded in authorized well-being guidelines. Non-clinical support.</span>
        </div>
        <button
          onClick={() => setEmergencyModalOpen(true)}
          className="text-rose-700 font-semibold hover:underline flex items-center gap-1"
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>Need Crisis Help?</span>
        </button>
      </div>

      {/* Voice Error Notification */}
      {voiceError && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex items-center justify-between animate-fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{voiceError}</span>
          </div>
          <button
            onClick={() => setVoiceError(null)}
            className="text-amber-700 hover:text-amber-900 p-1"
            title="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Chat Messages Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-slate-50/40">
        {/* Counselor Check-In Safe Context Notice */}
        {chatContextNotice && (
          <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-blue-950 shadow-xs animate-in fade-in">
            <div className="flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <strong className="block text-blue-900 font-bold">Counselor Check-In Context</strong>
                <span>{chatContextNotice}</span>
              </div>
            </div>
            <button
              onClick={() => setChatContextNotice(null)}
              className="text-xs font-semibold text-blue-700 hover:text-blue-900 px-2.5 py-1 rounded-lg bg-blue-100/70 hover:bg-blue-200 self-start sm:self-center transition-colors shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {messages.map((msg) => (
          <div 
            key={msg.id} 
            className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div 
              className={`max-w-[85%] sm:max-w-[75%] rounded-2xl p-4 shadow-xs text-xs sm:text-sm leading-relaxed ${
                msg.sender === 'user' 
                  ? 'bg-slate-900 text-white rounded-br-none' 
                  : msg.isEmergencyAlert
                    ? 'bg-rose-50 border border-rose-300 text-rose-950 rounded-bl-none'
                    : 'bg-white border border-slate-200 text-slate-900 rounded-bl-none'
              }`}
            >
              {/* AI Voice Read-Aloud Button in header */}
              {msg.sender === 'aura' && (
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    AURA Care Response
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleSpeak(msg.id, msg.text)}
                    aria-label={speakingMessageId === msg.id ? "Stop reading response aloud" : "Read response aloud"}
                    title={speakingMessageId === msg.id ? "Stop reading aloud" : `Read aloud (${language.toUpperCase()})`}
                    className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium transition-colors focus:ring-2 focus:ring-blue-500 focus:outline-hidden ${
                      speakingMessageId === msg.id
                        ? 'bg-blue-600 text-white animate-pulse'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    {speakingMessageId === msg.id ? (
                      <>
                        <VolumeX className="w-3 h-3" />
                        <span>Stop Speaking</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3 h-3 text-blue-600" />
                        <span>Read Aloud</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              <div className="font-sans whitespace-pre-wrap">{msg.text}</div>

              {/* RAG Citation */}
              {msg.groundedSource && (
                <div className="mt-2.5 pt-2 border-t border-slate-100 text-[10px] text-slate-400 flex items-center gap-1">
                  <BookOpen className="w-3 h-3 text-blue-500" />
                  <span>Based on: {msg.groundedSource}</span>
                </div>
              )}

              {/* Structured AI Suggested Activity Card */}
              {msg.suggestedActivity && (
                <SupportActivityRecommendation
                  activity={msg.suggestedActivity}
                  onAccept={(actId) => {
                    launchActivity(actId);
                  }}
                  onDecline={() => handleDismissActivity(msg.id)}
                />
              )}

              {/* Interactive options buttons */}
              {msg.options && msg.options.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap gap-1.5">
                  {msg.options.map((opt, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleActionClick(opt.action)}
                      className={`text-[11px] font-medium px-3 py-1.5 rounded-lg border transition-colors ${
                        msg.isEmergencyAlert 
                          ? 'bg-rose-600 text-white border-rose-700 hover:bg-rose-700 font-bold'
                          : 'bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border-slate-200 hover:border-blue-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <span className="text-[10px] text-slate-400 mt-1 px-1">{msg.timestamp}</span>
          </div>
        ))}

        {/* Real-time Streaming Response State */}
        {streaming && (
          <div className="flex flex-col items-start">
            {streaming.isThinking ? (
              <div className="flex items-center gap-2.5 text-xs text-slate-600 bg-white border border-slate-200 rounded-2xl px-4 py-3 w-fit shadow-xs animate-fade-in">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-600"></span>
                </span>
                <span className="font-medium text-[11px] text-slate-700">AURA CARE is thinking...</span>
              </div>
            ) : (
              <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl p-4 shadow-xs text-xs sm:text-sm leading-relaxed bg-white border border-slate-200 text-slate-900 rounded-bl-none">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 animate-spin" />
                    Streaming Response...
                  </span>
                </div>
                <div className="font-sans whitespace-pre-wrap">
                  {streaming.text}
                  <span className="inline-block w-1.5 h-3.5 bg-blue-600 ml-1 animate-pulse align-middle" />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Gentle Error & Retry Banner */}
        {chatError && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 max-w-md text-xs text-rose-900 shadow-xs space-y-2.5">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="font-semibold">{chatError.errorMessage}</span>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleSend(chatError.failedMessage)}
                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Retry</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setInput(chatError.failedMessage);
                  setChatError(null);
                  inputRef.current?.focus();
                }}
                className="px-3 py-1.5 bg-white hover:bg-rose-100 text-rose-800 border border-rose-300 rounded-lg font-medium transition-colors"
              >
                Edit Message
              </button>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Listening State Banner for Standard Manual Voice Input */}
      {isListening && !isVoiceCallActive && (
        <div className="bg-rose-50 border-t border-rose-200 px-4 py-2 flex items-center justify-between text-xs text-rose-900 animate-fade-in">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping" />
            <span className="font-semibold">Listening in {language.toUpperCase()}... Speak naturally</span>
          </div>
          <button
            type="button"
            onClick={handleToggleVoiceInput}
            aria-label="Stop recording speech"
            className="px-2.5 py-1 bg-rose-600 text-white rounded-md text-[11px] font-bold hover:bg-rose-700"
          >
            Stop Listening
          </button>
        </div>
      )}

      {/* Suggested Quick Prompts Bar */}
      <div className="bg-white border-t border-slate-200 px-4 py-2 flex items-center gap-2 overflow-x-auto text-[11px]">
        <span className="text-slate-400 shrink-0 font-medium">Quick options:</span>
        <button
          onClick={() => handleSend("I'm feeling overwhelmed.")}
          className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 shrink-0 transition-colors"
        >
          "I'm feeling overwhelmed"
        </button>
        <button
          onClick={() => handleSend("I don't want to talk right now.")}
          className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 shrink-0 transition-colors"
        >
          "I don't want to talk"
        </button>
        <button
          onClick={() => handleSend("Can we try a short memory game?")}
          className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 shrink-0 transition-colors"
        >
          "Try a memory game"
        </button>
        <button
          onClick={() => handleSend("Can we do a short breathing exercise?")}
          className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 shrink-0 transition-colors"
        >
          "Breathing exercise"
        </button>
      </div>

      {/* Chat Input Bar with Voice Microphone and AI Call Quick Launcher */}
      <form 
        onSubmit={(e) => {
          e.preventDefault();
          handleSend(input);
        }}
        className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
      >
        {/* Voice Input Microphone Button */}
        <button
          type="button"
          onClick={handleToggleVoiceInput}
          aria-label={isListening ? "Stop voice input recording" : "Start voice speech input"}
          title={isListening ? "Stop listening" : `Record speech (${language.toUpperCase()})`}
          className={`h-10 w-10 rounded-xl flex items-center justify-center transition-all shrink-0 focus:ring-2 focus:ring-blue-500 focus:outline-hidden ${
            isListening 
              ? 'bg-rose-600 text-white shadow-md animate-pulse' 
              : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
          }`}
        >
          {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>

        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={isVoiceCallActive ? (callStatus === 'speaking' ? "AI is speaking aloud..." : callStatus === 'processing' ? "Processing speech with AI..." : "Listening to your voice... speak freely...") : (isListening ? "Listening... your words will appear here to review..." : "Share what is on your mind or speak...")}
          disabled={loading}
          className="flex-1 px-4 py-2.5 text-xs rounded-xl border border-slate-300 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-hidden transition-colors"
        />

        <button
          type="submit"
          disabled={!input.trim() || loading}
          aria-label="Send message"
          className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs"
        >
          <span>Send</span>
          <CornerDownLeft className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
