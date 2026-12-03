import { AUTHORIZED_VICTIMS, AuthorizedVictim, findAuthorizedVictimById } from '../config/authorizedAccounts';
import { xgboostDistressService } from './xgboostDistressService';
import { XGBoostDistressScoreResult, CheckInRecord } from '../types';

export interface StoredChatMessage {
  id: string;
  sender: 'user' | 'aura';
  text: string;
  timestamp: string;
  groundedSource?: string;
  isEmergencyAlert?: boolean;
  options?: { label: string; action: string }[];
  suggestedActivity?: any;
}

export interface AnalysisTimelineEvent {
  id: string;
  time: string;
  source: 'VOICE' | 'CHAT' | 'CHECK_IN' | 'DISTRESS_EVAL' | 'NON_RESPONSE_REVIEW';
  riskLevel: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
  distressScore: number;
  aiSummary: string;
  urgentSupport: boolean;
  humanReview: boolean;
  nonResponseContext?: {
    expectedTime?: string;
    lastResponseTime?: string;
    consecutiveMissedCount?: number;
    baselineCompliance?: string;
    observedSignals?: string[];
    reviewRecommendation?: string;
  };
}

const CHAT_STORAGE_KEY_PREFIX = 'aura_victim_chat_';
const EVENTS_STORAGE_KEY_PREFIX = 'aura_victim_events_';

// Initial distinct baseline setups for each of the 4 authorized victims
const INITIAL_VICTIM_PROFILES: Record<string, {
  initialMessages: StoredChatMessage[];
  initialEvents: AnalysisTimelineEvent[];
  baselineSignals: { mood: number; sleep: number; wellbeing: number; missedCheckIns: number; recentPatternChanges: number };
}> = {
  // Ayesha (CASE-AYESHA-01)
  'e81a3d90-7d34-4b52-9c12-78d1f2a34561': {
    initialMessages: [
      {
        id: 'ayesha-msg-1',
        sender: 'aura',
        text: "Hello Ayesha. I'm here to listen, support you at your own pace, and stay with you through whatever you're experiencing today. Would you like to talk about how you're feeling, or would you prefer a quiet break?",
        timestamp: new Date(Date.now() - 3600000 * 3).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        groundedSource: 'Trauma-Informed Active Listening Standards v2.4'
      }
    ],
    initialEvents: [
      {
        id: 'evt-ayesha-01',
        time: new Date(Date.now() - 3600000 * 2).toISOString(),
        source: 'CHECK_IN',
        riskLevel: 'LOW',
        distressScore: 28,
        aiSummary: 'Morning check-in: self-reported steady mood and routine sleep.',
        urgentSupport: false,
        humanReview: false
      }
    ],
    baselineSignals: { mood: 7.2, sleep: 7.5, wellbeing: 7.0, missedCheckIns: 0, recentPatternChanges: 15 }
  },

  // Mariya (CASE-MARIYA-02)
  'f92b4e01-8e45-4c63-9d23-89e2a3b45672': {
    initialMessages: [
      {
        id: 'mariya-msg-1',
        sender: 'aura',
        text: "Hello Mariya. I'm here to support you at your own pace. You don't have to carry everything alone. How are you feeling right now?",
        timestamp: new Date(Date.now() - 3600000 * 4).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        groundedSource: 'Trauma-Informed Active Listening Standards v2.4'
      }
    ],
    initialEvents: [
      {
        id: 'evt-mariya-01',
        time: new Date(Date.now() - 3600000 * 5).toISOString(),
        source: 'CHECK_IN',
        riskLevel: 'MODERATE',
        distressScore: 52,
        aiSummary: 'Reported mild fatigue and restlessness before sleep.',
        urgentSupport: false,
        humanReview: true
      }
    ],
    baselineSignals: { mood: 5.4, sleep: 4.8, wellbeing: 5.0, missedCheckIns: 1, recentPatternChanges: 40 }
  },

  // Adiba (CASE-ADIBA-03)
  '0a3c5f12-9f56-4d74-ae34-9af3b4c56783': {
    initialMessages: [
      {
        id: 'adiba-msg-1',
        sender: 'aura',
        text: "Hello Adiba. Welcome to your safe space. I'm right here with you whenever you need.",
        timestamp: new Date(Date.now() - 3600000 * 6).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        groundedSource: 'Trauma-Informed Active Listening Standards v2.4'
      }
    ],
    initialEvents: [
      {
        id: 'evt-adiba-01',
        time: new Date(Date.now() - 3600000 * 8).toISOString(),
        source: 'CHECK_IN',
        riskLevel: 'LOW',
        distressScore: 22,
        aiSummary: 'Stable check-in with positive grounding exercise completion.',
        urgentSupport: false,
        humanReview: false
      }
    ],
    baselineSignals: { mood: 8.0, sleep: 7.8, wellbeing: 8.0, missedCheckIns: 0, recentPatternChanges: 10 }
  },

  // Nazneen (CASE-NAZNEEN-04)
  '1b4d6a23-a067-4e85-bf45-ab04c5d67894': {
    initialMessages: [
      {
        id: 'nazneen-msg-1',
        sender: 'aura',
        text: "Hello Nazneen. I'm here with you. Take all the time you need today.",
        timestamp: new Date(Date.now() - 3600000 * 12).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        groundedSource: 'Trauma-Informed Active Listening Standards v2.4'
      }
    ],
    initialEvents: [
      {
        id: 'evt-nazneen-01',
        time: new Date(Date.now() - 3600000 * 10).toISOString(),
        source: 'CHECK_IN',
        riskLevel: 'HIGH',
        distressScore: 74,
        aiSummary: 'User noted feeling overwhelmed and expressed a need for supportive check-in.',
        urgentSupport: true,
        humanReview: true
      }
    ],
    baselineSignals: { mood: 3.5, sleep: 3.8, wellbeing: 3.5, missedCheckIns: 2, recentPatternChanges: 75 }
  }
};

class VictimActivityService {
  /**
   * Retrieve chat messages for a specific victim user ID
   */
  getChatMessages(victimUserId: string): StoredChatMessage[] {
    if (!victimUserId) return [];
    try {
      const stored = localStorage.getItem(`${CHAT_STORAGE_KEY_PREFIX}${victimUserId}`);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('[VictimActivityService] Failed to read stored chat:', e);
    }

    // Default initial message if nothing in localStorage
    const defaultProfile = INITIAL_VICTIM_PROFILES[victimUserId];
    if (defaultProfile) {
      return defaultProfile.initialMessages;
    }

    const victim = findAuthorizedVictimById(victimUserId);
    const firstName = victim?.name || 'there';
    return [
      {
        id: `msg-init-${Date.now()}`,
        sender: 'aura',
        text: `Hello ${firstName}. I'm here to listen, support you at your own pace, and stay with you through whatever you're experiencing today. Would you like to talk about how you're feeling, or would you prefer a quiet break?`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        groundedSource: 'Trauma-Informed Active Listening Standards v2.4'
      }
    ];
  }

  /**
   * Save / append a chat message for a specific victim user ID
   */
  saveChatMessage(victimUserId: string, message: StoredChatMessage): void {
    if (!victimUserId) return;
    try {
      const current = this.getChatMessages(victimUserId);
      const updated = [...current, message];
      localStorage.setItem(`${CHAT_STORAGE_KEY_PREFIX}${victimUserId}`, JSON.stringify(updated));

      // Also create an analysis timeline event if it's a user message
      if (message.sender === 'user') {
        const isConcerning = message.text.length > 50;
        const newEvent: AnalysisTimelineEvent = {
          id: `evt-chat-${Date.now()}`,
          time: new Date().toISOString(),
          source: 'CHAT',
          riskLevel: isConcerning ? 'MODERATE' : 'LOW',
          distressScore: isConcerning ? 48 : 25,
          aiSummary: `User shared: "${message.text.slice(0, 75)}${message.text.length > 75 ? '…' : ''}"`,
          urgentSupport: false,
          humanReview: isConcerning
        };
        this.saveTimelineEvent(victimUserId, newEvent);
      }
    } catch (e) {
      console.warn('[VictimActivityService] Failed to persist chat message:', e);
    }
  }

  /**
   * Retrieve analysis timeline events for a victim user ID
   */
  getTimelineEvents(victimUserId: string): AnalysisTimelineEvent[] {
    if (!victimUserId) return [];
    try {
      const stored = localStorage.getItem(`${EVENTS_STORAGE_KEY_PREFIX}${victimUserId}`);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('[VictimActivityService] Failed to read stored events:', e);
    }

    const defaultProfile = INITIAL_VICTIM_PROFILES[victimUserId];
    return defaultProfile ? defaultProfile.initialEvents : [];
  }

  /**
   * Save a new timeline event for a victim user ID
   */
  saveTimelineEvent(victimUserId: string, event: AnalysisTimelineEvent): void {
    if (!victimUserId) return;
    try {
      const current = this.getTimelineEvents(victimUserId);
      const updated = [event, ...current.filter(e => e.id !== event.id)];
      localStorage.setItem(`${EVENTS_STORAGE_KEY_PREFIX}${victimUserId}`, JSON.stringify(updated));
    } catch (e) {
      console.warn('[VictimActivityService] Failed to persist timeline event:', e);
    }
  }

  /**
   * Calculate live XGBoost distress score for a victim user ID
   */
  evaluateVictimDistress(victimUserId: string): XGBoostDistressScoreResult {
    const profile = INITIAL_VICTIM_PROFILES[victimUserId];
    const signals = profile ? profile.baselineSignals : { mood: 6.0, sleep: 6.0, wellbeing: 6.0, missedCheckIns: 0, recentPatternChanges: 20 };

    return xgboostDistressService.evaluateDistress({
      mood: signals.mood,
      sleep: signals.sleep,
      wellbeing: signals.wellbeing,
      missedCheckIns: signals.missedCheckIns,
      engagementScore: 60,
      responseLength: 30,
      recentPatternChanges: signals.recentPatternChanges,
      voiceCadence: 80
    });
  }
}

export const victimActivityService = new VictimActivityService();
