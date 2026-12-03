import { supabase } from '../lib/supabase';
import { 
  SafetyRiskLevel, 
  SafetyConfidence, 
  SafetyEventStatus, 
  SafetyHumanReviewStatus, 
  SafetyVoiceCallStatus, 
  SafetySourceType, 
  HighRiskSafetyEvent 
} from '../types';

export type { 
  SafetyRiskLevel, 
  SafetyConfidence, 
  SafetyEventStatus, 
  SafetyHumanReviewStatus, 
  SafetyVoiceCallStatus, 
  SafetySourceType, 
  HighRiskSafetyEvent 
};

export interface SafetyRiskResult {
  riskLevel: SafetyRiskLevel;
  confidence: SafetyConfidence;
  evidenceType: 'none' | 'emotional_language' | 'safety_language' | 'self_harm_language' | 'immediate_danger_language';
  requiresEscalation: boolean;
  requiresHumanReview: boolean;
  recommendedAction:
    | 'continue_normal_support'
    | 'offer_emotional_support'
    | 'offer_safety_support'
    | 'begin_immediate_safety_support';
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const IMMEDIATE_DANGER_PATTERNS = [
  /\battacking me right now\b/i,
  /\babout to hurt myself\b/i,
  /\bimmediate danger\b/i,
  /\bin danger right now\b/i,
  /\bin immediate danger\b/i,
  /\bemergency\b/i
];

const HIGH_RISK_SELF_HARM_PATTERNS = [
  /\bwant to die\b/i,
  /\bkill myself\b/i,
  /\bharm myself\b/i,
  /\bhurt myself\b/i,
  /\bsuicid(?:e|al)\b/i,
  /\bend my life\b/i,
  /\bno reason to live\b/i,
  /\bcan'?t go on\b/i,
  /\bdon'?t think i can keep myself safe\b/i,
  /\bcan'?t keep myself safe\b/i
];

const SAFETY_CONCERN_PATTERNS = [
  /\bdon'?t feel safe\b/i,
  /\bdoesn'?t feel safe\b/i,
  /\bsomeone is threatening me\b/i,
  /\bthreatening me\b/i,
  /\bscared to go home\b/i,
  /\bunsafe at home\b/i,
  /\bbeing followed\b/i
];

const EMOTIONAL_DISTRESS_PATTERNS = [
  /\bfeel(?:ing)? really sad\b/i,
  /\bfeel(?:ing)? very sad\b/i,
  /\bextremely overwhelmed\b/i,
  /\boverwhelmed\b/i,
  /\bcan'?t handle today\b/i,
  /\bcan'?t cope\b/i,
  /\bfeel hopeless\b/i,
  /बहुत\s*उदास/i,
  /सहन\s*नहीं\s*हो\s*रहा/i,
  /చాలా\s*బాధగా\s*ఉంది/i,
  /భరించలేకపోతున్నాను/i,
  /بہت\s*اداس/i,
  /\bbahut\s+udas\b/i,
  /\bbardasht\s+nahi\b/i,
  /\bchala\s+badhaga\s+undi\b/i
];

const LEGACY_EMERGENCY_PATTERNS = [
  /\bharm myself\b/i,
  /\bkill myself\b/i,
  /\bsuicide\b/i,
  /\bend my life\b/i,
  /\bemergency\b/i,
  /\bin danger right now\b/i,
  /\bwant to die\b/i,
  /\bcan'?t go on\b/i,
  /\bno reason to live\b/i,
  /मरना\s*चाहता/i,
  /खुदकुशी/i,
  /చనిపోవాలని/i,
  /خودکشی/i,
  /\bmarna\s+chahta\b/i
];

const result = (
  riskLevel: SafetyRiskLevel,
  confidence: SafetyConfidence,
  evidenceType: SafetyRiskResult['evidenceType'],
  recommendedAction: SafetyRiskResult['recommendedAction']
): SafetyRiskResult => ({
  riskLevel,
  confidence,
  evidenceType,
  requiresEscalation: riskLevel === 'HIGH_RISK_SELF_HARM' || riskLevel === 'IMMEDIATE_DANGER',
  requiresHumanReview: riskLevel === 'HIGH_RISK_SELF_HARM' || riskLevel === 'IMMEDIATE_DANGER',
  recommendedAction
});

export const isLegacyEmergencyMessage = (message: string): boolean =>
  LEGACY_EMERGENCY_PATTERNS.some(pattern => pattern.test(message));

export const classifySafetyRisk = (message: string, recentContext = ''): SafetyRiskResult => {
  const text = `${message} ${recentContext}`.trim();

  if (IMMEDIATE_DANGER_PATTERNS.some(pattern => pattern.test(text))) {
    return result('IMMEDIATE_DANGER', 'HIGH', 'immediate_danger_language', 'begin_immediate_safety_support');
  }

  if (HIGH_RISK_SELF_HARM_PATTERNS.some(pattern => pattern.test(text))) {
    return result('HIGH_RISK_SELF_HARM', 'HIGH', 'self_harm_language', 'begin_immediate_safety_support');
  }

  if (SAFETY_CONCERN_PATTERNS.some(pattern => pattern.test(text))) {
    return result('SAFETY_CONCERN', 'MODERATE', 'safety_language', 'offer_safety_support');
  }

  if (EMOTIONAL_DISTRESS_PATTERNS.some(pattern => pattern.test(text))) {
    return result('EMOTIONAL_DISTRESS', 'LOW', 'emotional_language', 'offer_emotional_support');
  }

  return result('NONE', 'LOW', 'none', 'continue_normal_support');
};

export interface CreateSafetyEventInput {
  userId: string;
  riskLevel: 'HIGH_RISK_SELF_HARM' | 'IMMEDIATE_DANGER';
  confidence: SafetyConfidence;
  evidenceType: string;
  sourceType?: SafetySourceType;
  status?: SafetyEventStatus;
  humanReviewStatus?: SafetyHumanReviewStatus;
  voiceCallStatus?: SafetyVoiceCallStatus;
  resolutionNote?: string;
}

// Cache to prevent duplicate alert dispatches for the same safety event
const processedAlertKeys = new Set<string>();

export interface CounsellorAlertInput {
  eventId?: string;
  userId: string;
  riskLevel: 'HIGH_RISK_SELF_HARM' | 'IMMEDIATE_DANGER';
  evidenceType: string;
  timestamp?: string;
}

/**
 * Creates an urgent notification for the assigned counsellor/support staff using the existing Supabase notification system.
 * Prevents duplicate alerts for the same safety event.
 */
export const notifyAssignedCounsellorForHighRiskEvent = async (
  input: CounsellorAlertInput
): Promise<{ success: boolean; recipientCount: number; error?: string }> => {
  try {
    const timestamp = input.timestamp || new Date().toISOString();

    // Deduplication check: by eventId or composite key (userId + riskLevel in 60s window)
    const timeBucket = Math.floor(Date.now() / 60000);
    const dedupeKey = input.eventId ? `event_${input.eventId}` : `user_${input.userId}_${input.riskLevel}_${timeBucket}`;

    if (processedAlertKeys.has(dedupeKey)) {
      console.info('[SAFETY ALERT] Duplicate counsellor alert suppressed for key:', dedupeKey);
      return { success: true, recipientCount: 0 };
    }
    processedAlertKeys.add(dedupeKey);

    // Keep cache bounded
    if (processedAlertKeys.size > 500) {
      const keys = Array.from(processedAlertKeys);
      keys.slice(0, 100).forEach(k => processedAlertKeys.delete(k));
    }

    if (!input.userId || !UUID_PATTERN.test(input.userId)) {
      return { success: false, recipientCount: 0, error: 'User ID is not a valid UUID' };
    }

    // Query existing counsellor_victim_assignments for the assigned counsellor
    const { data: assignments, error: assignError } = await supabase
      .from('counsellor_victim_assignments')
      .select('counsellor_id')
      .eq('victim_id', input.userId)
      .eq('status', 'active');

    if (assignError) {
      console.warn('[SAFETY ALERT] Non-fatal notice querying assignments:', assignError.message);
    }

    let recipientIds: string[] = [];
    if (assignments && assignments.length > 0) {
      recipientIds = assignments
        .map(a => a.counsellor_id)
        .filter((id): id is string => Boolean(id && UUID_PATTERN.test(id)));
    }

    // Fallback: If no 1-to-1 assignment exists, notify active counsellors so critical alerts are never missed
    if (recipientIds.length === 0) {
      const { data: allCounsellors } = await supabase
        .from('counsellor_victim_assignments')
        .select('counsellor_id')
        .eq('status', 'active')
        .limit(5);

      if (allCounsellors && allCounsellors.length > 0) {
        recipientIds = Array.from(
          new Set(allCounsellors.map(c => c.counsellor_id).filter((id): id is string => Boolean(id && UUID_PATTERN.test(id))))
        );
      }
    }

    const riskTitle = input.riskLevel === 'IMMEDIATE_DANGER'
      ? '🚨 URGENT: Immediate Danger Alert'
      : '⚠️ URGENT: High-Risk Self-Harm Alert';

    const eventDescription = input.evidenceType === 'immediate_danger_language'
      ? 'Immediate physical danger / threat detected'
      : input.evidenceType === 'self_harm_language'
      ? 'High-risk self-harm or suicidal distress language'
      : input.evidenceType;

    const notificationMessage = `[Risk Level: ${input.riskLevel}] [Event: ${eventDescription}] [Victim Ref: ${input.userId}] [Timestamp: ${timestamp}] Status: Requires Immediate Human Review.`;

    let insertedCount = 0;
    if (recipientIds.length > 0) {
      const notificationsToInsert = recipientIds.map(recipientId => ({
        recipient_user_id: recipientId,
        title: riskTitle,
        message: notificationMessage,
        notification_type: 'counselor',
        read: false,
        created_at: timestamp
      }));

      const { error: notifError } = await supabase
        .from('managed_notifications')
        .insert(notificationsToInsert);

      if (notifError) {
        console.warn('[SAFETY ALERT] Non-fatal notification insert notice:', notifError.message);
      } else {
        insertedCount = recipientIds.length;
      }
    }

    return { success: true, recipientCount: insertedCount };
  } catch (err: any) {
    console.warn('[SAFETY ALERT] Handled error in counsellor notification:', err?.message || err);
    return { success: false, recipientCount: 0, error: err?.message || 'Unknown error' };
  }
};

/**
 * Fail-safe persistent safety event recording.
 * Strict Privacy: Stores ONLY standardized risk metadata (user_id, risk_level, confidence, evidence_type, status, etc.).
 * NEVER stores raw user chat messages, conversation transcripts, or API keys.
 */
export const recordHighRiskSafetyEvent = async (
  input: CreateSafetyEventInput
): Promise<{ success: boolean; eventId?: string; error?: string }> => {
  try {
    if (!input.userId || !UUID_PATTERN.test(input.userId)) {
      // In mock/demo mode or anonymous session, skip persistence gracefully without error
      return { success: false, error: 'User ID is not a valid UUID' };
    }

    // Explicitly pick ONLY permitted metadata columns to ensure privacy compliance
    const eventPayload = {
      user_id: input.userId,
      risk_level: input.riskLevel,
      confidence: input.confidence,
      evidence_type: input.evidenceType,
      source_type: input.sourceType || 'chat',
      status: input.status || 'active',
      human_review_status: input.humanReviewStatus || 'pending',
      voice_call_status: input.voiceCallStatus || 'not_initiated',
      resolution_note: input.resolutionNote || null
    };

    const { data, error } = await supabase
      .from('high_risk_safety_events')
      .insert(eventPayload)
      .select('id')
      .single();

    if (error) {
      console.warn('[SAFETY RISK SERVICE] Non-fatal Supabase safety event insert notice:', error.message);
      return { success: false, error: error.message };
    }

    const eventId = data?.id;

    // Trigger urgent notification to assigned counsellor via Supabase (deduped by eventId)
    void notifyAssignedCounsellorForHighRiskEvent({
      eventId,
      userId: input.userId,
      riskLevel: input.riskLevel,
      evidenceType: input.evidenceType,
      timestamp: new Date().toISOString()
    }).catch(err => {
      console.warn('[SAFETY RISK SERVICE] Background counsellor notification error:', err);
    });

    return { success: true, eventId };
  } catch (err: any) {
    // Fail-safe guarantee: Never throw or disrupt chatbot execution if Supabase is offline or fails
    console.warn('[SAFETY RISK SERVICE] Non-fatal error during safety event persistence:', err?.message || err);
    return { success: false, error: err?.message || 'Unknown error' };
  }
};

/**
 * Evaluates risk level and, if high risk (HIGH_RISK_SELF_HARM or IMMEDIATE_DANGER),
 * triggers fail-safe persistent event creation in the background.
 */
export const evaluateAndRecordSafetyEvent = async (params: {
  message: string;
  userId?: string | null;
  recentContext?: string;
  sourceType?: SafetySourceType;
  voiceCallStatus?: SafetyVoiceCallStatus;
}): Promise<SafetyRiskResult> => {
  const riskResult = classifySafetyRisk(params.message, params.recentContext || '');

  if (riskResult.riskLevel === 'HIGH_RISK_SELF_HARM' || riskResult.riskLevel === 'IMMEDIATE_DANGER') {
    if (params.userId && UUID_PATTERN.test(params.userId)) {
      // Non-blocking fire-and-forget persistent event creation
      recordHighRiskSafetyEvent({
        userId: params.userId,
        riskLevel: riskResult.riskLevel,
        confidence: riskResult.confidence,
        evidenceType: riskResult.evidenceType,
        sourceType: params.sourceType || 'chat',
        voiceCallStatus: params.voiceCallStatus || 'connected'
      }).catch(err => {
        console.warn('[SAFETY RISK SERVICE] Background event creation handled error:', err);
      });
    }
  }

  return riskResult;
};

export const safetyRiskService = {
  classifySafetyRisk,
  isLegacyEmergencyMessage,
  recordHighRiskSafetyEvent,
  evaluateAndRecordSafetyEvent,
  notifyAssignedCounsellorForHighRiskEvent
};


