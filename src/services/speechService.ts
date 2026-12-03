// Web Speech API wrapper for Voice Input & Voice Output with multilingual support

export type SupportedLanguage = 'en' | 'hi' | 'te' | 'ur';

export const LANGUAGE_BCP47_MAP: Record<SupportedLanguage, string[]> = {
  en: ['en-IN', 'en-US', 'en-GB'],
  hi: ['hi-IN', 'hi'],
  te: ['te-IN', 'te'],
  ur: ['ur-IN', 'ur-PK', 'ur']
};

export const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  en: 'English',
  hi: 'हिंदी (Hindi)',
  te: 'తెలుగు (Telugu)',
  ur: 'اردو (Urdu)'
};

// Check browser support
export const isSpeechRecognitionSupported = (): boolean => {
  if (typeof window === 'undefined') return false;
  return 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;
};

export const isSpeechSynthesisSupported = (): boolean => {
  if (typeof window === 'undefined') return false;
  return 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
};

// Recognition Controller
export interface RecognitionCallbacks {
  onStart?: () => void;
  onResult: (transcript: string, isFinal: boolean) => void;
  onError?: (errorMessage: string, isPermissionDenied: boolean) => void;
  onEnd?: () => void;
}

// Helper to clean accidental speech recognition chunk duplication without modifying legitimate expressive speech
export function cleanSpeechTranscript(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  let text = raw.trim().replace(/\s+/g, ' ');

  // 1. Check if the entire multi-word utterance is doubled: 'phrase phrase'
  const words = text.split(' ');
  if (words.length >= 4 && words.length % 2 === 0) {
    const half = words.length / 2;
    const firstHalf = words.slice(0, half).join(' ');
    const secondHalf = words.slice(half).join(' ');
    if (firstHalf.toLowerCase() === secondHalf.toLowerCase()) {
      text = firstHalf;
    }
  }

  // 2. Check for consecutive multi-word phrase duplication (phrase of length 2..half of remaining)
  const currentWords = text.split(' ');
  const cleanedWords: string[] = [];
  let i = 0;
  while (i < currentWords.length) {
    let matchedPhraseLength = 0;
    const maxPhraseLen = Math.floor((currentWords.length - i) / 2);
    for (let len = maxPhraseLen; len >= 2; len--) {
      const phrase1 = currentWords.slice(i, i + len).join(' ').toLowerCase();
      const phrase2 = currentWords.slice(i + len, i + 2 * len).join(' ').toLowerCase();
      if (phrase1 === phrase2) {
        matchedPhraseLength = len;
        break;
      }
    }

    if (matchedPhraseLength > 0) {
      for (let j = 0; j < matchedPhraseLength; j++) {
        cleanedWords.push(currentWords[i + j]);
      }
      i += matchedPhraseLength * 2;
    } else {
      cleanedWords.push(currentWords[i]);
      i++;
    }
  }

  // 3. Check for pattern where multiple distinct words are doubled sequentially: 'w1 w1 w2 w2 w3 w3'
  let consecutiveDoubledCount = 0;
  for (let k = 0; k < cleanedWords.length - 1; k++) {
    const w = cleanedWords[k];
    const nextW = cleanedWords[k + 1];
    if (nextW && w.toLowerCase() === nextW.toLowerCase()) {
      consecutiveDoubledCount++;
    }
  }

  const deduplicatedWords: string[] = [];
  if (consecutiveDoubledCount >= 2) {
    let k = 0;
    while (k < cleanedWords.length) {
      const w = cleanedWords[k];
      const nextW = cleanedWords[k + 1];
      deduplicatedWords.push(w);
      if (nextW && w.toLowerCase() === nextW.toLowerCase()) {
        k += 2;
      } else {
        k += 1;
      }
    }
  } else {
    deduplicatedWords.push(...cleanedWords);
  }

  // 4. Collapse 3+ identical consecutive words: 'w w w' -> 'w' (leaves legitimate 2x words like 'no no' intact)
  const finalWords: string[] = [];
  for (let m = 0; m < deduplicatedWords.length; m++) {
    const w = deduplicatedWords[m];
    const prev1 = finalWords[finalWords.length - 1];
    const prev2 = finalWords[finalWords.length - 2];
    if (prev1 && prev2 && w.toLowerCase() === prev1.toLowerCase() && prev1.toLowerCase() === prev2.toLowerCase()) {
      continue;
    }
    finalWords.push(w);
  }

  return finalWords.join(' ');
}

export class SpeechRecognitionService {
  private recognition: any = null;
  private isListening: boolean = false;

  constructor() {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        this.recognition = new SpeechRecognition();
        this.recognition.continuous = false;
        this.recognition.interimResults = true;
        this.recognition.maxAlternatives = 1;
      }
    }
  }

  public start(lang: SupportedLanguage, callbacks: RecognitionCallbacks): boolean {
    if (!this.recognition) {
      callbacks.onError?.('Voice input is not supported in this browser. You can type your message instead.', false);
      return false;
    }

    try {
      // Abort any existing active recognition before starting fresh
      if (this.isListening) {
        this.recognition.abort();
      }

      const bcpCode = LANGUAGE_BCP47_MAP[lang]?.[0] || 'en-IN';
      this.recognition.lang = bcpCode;

      this.recognition.onstart = () => {
        this.isListening = true;
        callbacks.onStart?.();
      };

      this.recognition.onresult = (event: any) => {
        let finalTranscript = '';
        let interimTranscript = '';

        for (let i = 0; i < event.results.length; ++i) {
          const result = event.results[i];
          const transcriptChunk = result[0]?.transcript || '';
          if (result.isFinal) {
            finalTranscript += (finalTranscript ? ' ' : '') + transcriptChunk.trim();
          } else {
            interimTranscript += (interimTranscript ? ' ' : '') + transcriptChunk.trim();
          }
        }

        const rawCombined = (finalTranscript + (interimTranscript ? (finalTranscript ? ' ' : '') + interimTranscript : '')).trim();
        const cleanedText = cleanSpeechTranscript(rawCombined);

        if (cleanedText) {
          callbacks.onResult(cleanedText, Boolean(finalTranscript && !interimTranscript));
        }
      };

      this.recognition.onerror = (event: any) => {
        this.isListening = false;
        const err = event.error;
        let message = 'Speech recognition encountered a problem.';
        let isPermissionDenied = false;

        if (err === 'not-allowed' || err === 'service-not-allowed') {
          message = 'Microphone permission was denied. Please allow microphone access in browser settings or type your message.';
          isPermissionDenied = true;
        } else if (err === 'no-speech') {
          message = 'No speech was detected. Tap the microphone and try speaking again.';
        } else if (err === 'audio-capture') {
          message = 'No microphone was found on this device.';
        } else if (err === 'network') {
          message = 'Network issue during speech recognition. Please check connection or type.';
        }

        callbacks.onError?.(message, isPermissionDenied);
      };

      this.recognition.onend = () => {
        this.isListening = false;
        callbacks.onEnd?.();
      };

      this.recognition.start();
      return true;
    } catch (e: any) {
      this.isListening = false;
      callbacks.onError?.('Could not start microphone. Please type your message.', false);
      return false;
    }
  }

  public stop() {
    if (this.recognition && this.isListening) {
      try {
        this.recognition.stop();
      } catch (e) {
        // ignore
      }
      this.isListening = false;
    }
  }

  public getListeningState(): boolean {
    return this.isListening;
  }
}

export const speechRecognitionInstance = new SpeechRecognitionService();

// Speech Synthesis Controller
export interface SynthesisCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (error: string) => void;
}

export class SpeechSynthesisService {
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private voices: SpeechSynthesisVoice[] = [];

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.loadVoices();
      if (window.speechSynthesis.onvoiceschanged !== undefined) {
        window.speechSynthesis.onvoiceschanged = () => this.loadVoices();
      }
    }
  }

  private loadVoices() {
    try {
      this.voices = window.speechSynthesis.getVoices() || [];
    } catch (e) {
      this.voices = [];
    }
  }

  private findVoiceForLanguage(lang: SupportedLanguage): SpeechSynthesisVoice | null {
    if (!this.voices.length) {
      this.loadVoices();
    }

    const candidateCodes = LANGUAGE_BCP47_MAP[lang] || ['en-IN'];
    
    // First try exact match
    for (const code of candidateCodes) {
      const match = this.voices.find(v => v.lang.toLowerCase() === code.toLowerCase());
      if (match) return match;
    }

    // Then try language prefix (e.g. "hi" or "te" or "ur")
    const primaryPrefix = candidateCodes[0].split('-')[0].toLowerCase();
    const prefixMatch = this.voices.find(v => v.lang.toLowerCase().startsWith(primaryPrefix));
    if (prefixMatch) return prefixMatch;

    // Fallback: any voice matching default lang
    return this.voices[0] || null;
  }

  public speak(text: string, lang: SupportedLanguage, callbacks?: SynthesisCallbacks) {
    if (!isSpeechSynthesisSupported()) {
      callbacks?.onError?.('Speech playback is not supported on this browser.');
      return;
    }

    try {
      // Cancel ongoing speech
      this.stop();

      const utterance = new SpeechSynthesisUtterance(text);
      const bcpCodes = LANGUAGE_BCP47_MAP[lang] || ['en-IN'];
      utterance.lang = bcpCodes[0];
      utterance.rate = 0.95; // Gentle, calm pacing for well-being
      utterance.pitch = 1.0;

      const matchingVoice = this.findVoiceForLanguage(lang);
      if (matchingVoice) {
        utterance.voice = matchingVoice;
      }

      utterance.onstart = () => {
        callbacks?.onStart?.();
      };

      utterance.onend = () => {
        this.currentUtterance = null;
        callbacks?.onEnd?.();
      };

      utterance.onerror = (event) => {
        this.currentUtterance = null;
        if (event.error !== 'canceled' && event.error !== 'interrupted') {
          callbacks?.onError?.('Speech playback stopped or encountered an issue.');
        } else {
          callbacks?.onEnd?.();
        }
      };

      this.currentUtterance = utterance;
      window.speechSynthesis.speak(utterance);
    } catch (e: any) {
      this.currentUtterance = null;
      callbacks?.onError?.('Could not play speech.');
    }
  }

  public stop() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (e) {
        // ignore
      }
      this.currentUtterance = null;
    }
  }

  public isSpeaking(): boolean {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
    return window.speechSynthesis.speaking;
  }
}

export const speechSynthesisInstance = new SpeechSynthesisService();
