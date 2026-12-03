import { supabase } from '../lib/supabase';
import { CaseloadAssignment, CheckInSchedule, ManagedCheckInStatus, MonitoringStatus, NotificationItem, CheckInHistoryItem, CheckInSource } from '../types';
import { findAuthorizedVictimById, AUTHORIZED_VICTIMS } from '../config/authorizedAccounts';
import { victimActivityService, AnalysisTimelineEvent } from './victimActivityService';

type ScheduleRow = {
  id: string;
  victim_user_id: string;
  assigned_by: string;
  frequency: 'daily' | 'weekly';
  scheduled_time: string;
  reminder_time: string;
  grace_period_minutes: number;
  reminder_enabled: boolean;
  active: boolean;
  timezone: string;
  next_scheduled_for: string;
  status: ManagedCheckInStatus;
  consecutive_missed_count: number;
  total_missed_count: number;
  last_completed_at?: string;
  monitoring_status: MonitoringStatus;
  human_review_status: CheckInSchedule['humanReviewStatus'];
  explanation?: string;
  confidence?: CheckInSchedule['confidence'];
};

export function formatTime12h(timeStr: string): string {
  if (!timeStr) return '';
  const parts = timeStr.split(':');
  const hours = parseInt(parts[0], 10);
  const minutes = parseInt(parts[1] || '0', 10);
  if (isNaN(hours)) return timeStr;
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 || 12;
  const mStr = minutes < 10 ? `0${minutes}` : `${minutes}`;
  return `${h12}:${mStr} ${ampm}`;
}

export function formatNextCheckInDate(nextIso?: string, scheduledTime?: string): string {
  if (nextIso) {
    const d = new Date(nextIso);
    if (!isNaN(d.getTime())) {
      const now = new Date();
      const isToday = d.toDateString() === now.toDateString();
      const timeStr = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
      if (isToday) return `Today, ${timeStr}`;
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      if (d.toDateString() === tomorrow.toDateString()) return `Tomorrow, ${timeStr}`;
      return d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
    }
  }
  if (scheduledTime) {
    return `Today, ${formatTime12h(scheduledTime)}`;
  }
  return 'Scheduled';
}

const SCHEDULES_STORAGE_KEY = 'aura_managed_schedules';
const NOTIFICATIONS_STORAGE_KEY = 'aura_managed_notifications';

function getStoredSchedules(): CheckInSchedule[] {
  try {
    const raw = localStorage.getItem(SCHEDULES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveStoredSchedules(schedules: CheckInSchedule[]) {
  try {
    localStorage.setItem(SCHEDULES_STORAGE_KEY, JSON.stringify(schedules));
  } catch {}
}

function getStoredNotifications(): { id: string; recipient_user_id: string; title: string; message: string; timestamp: string; type: string; read: boolean }[] {
  try {
    const raw = localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}


const CHECK_IN_RESPONSES_STORAGE_KEY = 'aura_check_in_responses';

function getStoredCheckIns(): any[] {
  try {
    const raw = localStorage.getItem(CHECK_IN_RESPONSES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveStoredCheckIns(checkIns: any[]) {
  try {
    localStorage.setItem(CHECK_IN_RESPONSES_STORAGE_KEY, JSON.stringify(checkIns));
  } catch {}
}

function saveStoredNotifications(notifications: { id: string; recipient_user_id: string; title: string; message: string; timestamp: string; type: string; read: boolean }[]) {
  try {
    localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(notifications));
  } catch {}
}

export function computeScheduleStatus(schedule: CheckInSchedule): ManagedCheckInStatus {
  if (!schedule.active) return 'upcoming';
  const now = new Date();
  
  if (schedule.lastCompletedAt) {
    const lastDone = new Date(schedule.lastCompletedAt);
    const isToday = lastDone.toDateString() === now.toDateString();
    if (isToday) return 'completed';
  }

  const targetDate = schedule.nextScheduledFor ? new Date(schedule.nextScheduledFor) : new Date();
  if (!schedule.nextScheduledFor && schedule.scheduledTime) {
    const [h, m] = schedule.scheduledTime.split(':').map(Number);
    targetDate.setHours(h, m, 0, 0);
  }

  const graceMs = (schedule.gracePeriodMinutes || 120) * 60 * 1000;
  const diffMs = now.getTime() - targetDate.getTime();


  if (diffMs >= -30 * 60 * 1000 && diffMs <= graceMs) {
    return 'due';
  }

  if (diffMs > graceMs) {
    return 'missed';
  }

  return 'upcoming';
}

const toSchedule = (row: any): CheckInSchedule => ({
  id: row.id || `sch-${Date.now()}`,
  victimUserId: row.victim_user_id || row.victimUserId || '',
  assignedBy: row.assigned_by || row.assignedBy || '',
  frequency: (row.frequency === 'weekly' ? 'weekly' : 'daily'),
  scheduledTime: row.scheduled_time || row.scheduledTime || '19:00',
  reminderTime: row.reminder_time || row.reminderTime || '18:30',
  gracePeriodMinutes: Number(row.grace_period_minutes ?? row.gracePeriodMinutes ?? 120),
  reminderEnabled: Boolean(row.reminder_enabled ?? row.reminderEnabled ?? true),
  active: Boolean(row.active !== undefined ? row.active : (row.is_active !== undefined ? row.is_active : true)),
  timezone: row.timezone || 'UTC',
  nextScheduledFor: row.next_scheduled_for || row.nextScheduledFor || new Date().toISOString(),
  status: (row.status || 'upcoming') as ManagedCheckInStatus,
  consecutiveMissedCount: Number(row.consecutive_missed_count ?? row.consecutiveMissedCount ?? 0),
  totalMissedCount: Number(row.total_missed_count ?? row.totalMissedCount ?? 0),
  lastCompletedAt: row.last_completed_at || row.lastCompletedAt,
  monitoringStatus: (row.monitoring_status || row.monitoringStatus || 'stable') as MonitoringStatus,
  humanReviewStatus: (row.human_review_status || row.humanReviewStatus || 'reviewed') as CheckInSchedule['humanReviewStatus'],
  explanation: row.explanation,
  confidence: row.confidence || 'High'
});

function checkAndTriggerNonResponse(schedules: CheckInSchedule[]) {
  if (typeof window === 'undefined') return;

  schedules.forEach(schedule => {
    if (schedule.status === 'missed' && schedule.active) {
      const occurrenceKey = `${schedule.id}_${schedule.nextScheduledFor ? schedule.nextScheduledFor.slice(0, 10) : 'occurrence'}`;
      const alertStorageKey = `aura_non_response_alert_${occurrenceKey}`;
      
      const alreadyTriggered = localStorage.getItem(alertStorageKey);
      if (alreadyTriggered) return;

      // Mark as triggered to prevent duplicate notifications for this scheduled occurrence
      localStorage.setItem(alertStorageKey, new Date().toISOString());

      const victimAccount = findAuthorizedVictimById(schedule.victimUserId);
      const victimName = victimAccount?.name || 'Assigned Complainant';
      const victimCaseId = victimAccount?.caseId || `CASE-${victimName.toUpperCase()}-01`;
      const counselorId = schedule.assignedBy || '1374e290-383d-4e4f-bab3-642f610e84da';
      const formattedTime = formatTime12h(schedule.scheduledTime);
      const lastCompletedStr = schedule.lastCompletedAt 
        ? new Date(schedule.lastCompletedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })
        : 'No previous response recorded';
      const consecutiveMissed = Math.max(1, schedule.consecutiveMissedCount || 1);

      // 1. Add explainable timeline event for case record
      const timelineEvent: AnalysisTimelineEvent = {
        id: `evt-nr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        time: new Date().toISOString(),
        source: 'NON_RESPONSE_REVIEW',
        riskLevel: 'MODERATE',
        distressScore: 38,
        aiSummary: `Unresponsive / Low-Engagement Pattern: Scheduled ${schedule.frequency} check-in at ${formattedTime} was missed. Expected response window elapsed. Counselor outreach recommended.`,
        urgentSupport: false,
        humanReview: true,
        nonResponseContext: {
          expectedTime: formattedTime,
          lastResponseTime: lastCompletedStr,
          consecutiveMissedCount: consecutiveMissed,
          baselineCompliance: schedule.frequency === 'daily' ? 'Routine daily check-in standard' : 'Weekly check-in cadence',
          observedSignals: [
            `Scheduled check-in at ${formattedTime} elapsed past grace period (${schedule.gracePeriodMinutes || 120}m)`,
            'No recent check-in response logged'
          ],
          reviewRecommendation: 'Counselor outreach recommended (non-diagnostic signal)'
        }
      };
      victimActivityService.saveTimelineEvent(schedule.victimUserId, timelineEvent);

      // 2. Send notification to assigned counselor only
      checkInService.createNotification({
        recipientUserId: counselorId,
        title: `Missed Check-In: ${victimName} (Unresponsive Pattern)`,
        message: `${victimName} missed their scheduled ${schedule.frequency} check-in at ${formattedTime}. Counselor review and supportive check recommended.`,
        type: 'missed',
        victimUserId: schedule.victimUserId,
        victimName,
        caseId: victimCaseId,
        requiresHumanReview: true,
        priority: 'normal'
      }).catch(err => console.warn('Failed to send non-response notification:', err));
    }
  });
}

export const checkInService = {
  async getCaseload(staffId: string) {
    const results: CaseloadAssignment[] = [];
    const seenVictimIds = new Set<string>();

    try {
      const res = await fetch(`/api/caseload?staffId=${encodeURIComponent(staffId)}`);
      if (res.ok) {
        const json = await res.json();
        if (json.data && Array.isArray(json.data)) {
          json.data.forEach((a: any) => {
            seenVictimIds.add(a.victimId);
            results.push(a);
          });
        }
      }
    } catch (e) {}

    try {
      const { data, error } = await supabase.from('counsellor_victim_assignments')
        .select('id, counsellor_id, victim_id, status, created_at, updated_at')
        .eq('counsellor_id', staffId)
        .eq('status', 'active')
        .order('created_at', { ascending: false });
      if (!error && data) {
        data.forEach(row => {
          if (!seenVictimIds.has(row.victim_id)) {
            seenVictimIds.add(row.victim_id);
            results.push({
              id: row.id,
              counsellorId: row.counsellor_id,
              victimId: row.victim_id,
              status: row.status,
              createdAt: row.created_at,
              updatedAt: row.updated_at
            } satisfies CaseloadAssignment);
          }
        });
      }
    } catch (e) {
      console.warn('Supabase getCaseload notice:', e);
    }
    return results;
  },

  async assignVictim(staffId: string, victimId: string) {
    let assignment: CaseloadAssignment | null = null;

    try {
      const res = await fetch('/api/caseload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ counsellorId: staffId, victimId })
      });
      if (res.ok) {
        const json = await res.json();
        if (json.data) assignment = json.data;
      }
    } catch (e) {}

    try {
      const { data, error } = await supabase.from('counsellor_victim_assignments')
        .insert({ counsellor_id: staffId, victim_id: victimId, status: 'active' })
        .select('id, counsellor_id, victim_id, status, created_at, updated_at')
        .single();
      if (!error && data) {
        assignment = {
          id: data.id,
          counsellorId: data.counsellor_id,
          victimId: data.victim_id,
          status: data.status,
          createdAt: data.created_at,
          updatedAt: data.updated_at
        } satisfies CaseloadAssignment;
      }
    } catch (e) {
      console.warn('Supabase assignVictim notice:', e);
    }

    return assignment || ({
      id: `assign-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      counsellorId: staffId,
      victimId: victimId,
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    } satisfies CaseloadAssignment);
  },

  async recordCheckIn(input: { 
    userId: string; 
    victimName?: string;
    caseId?: string;
    source?: CheckInSource;
    scheduleId?: string | null;
    scheduleTitle?: string | null;
    occurrenceId?: string | null;
    mood: number; 
    sleep: number; 
    wellbeing: number; 
    engagement?: number;
    notes?: string; 
    hasVoice?: boolean;
    distressScore?: number;
    riskLevel?: string;
    humanReviewStatus?: string;
    signalsObserved?: string[];
    recordedAt: string;
  }) {
    const canonicalVictim = findAuthorizedVictimById(input.userId);
    const victimName = input.victimName || canonicalVictim?.name || 'Ayesha';
    const caseId = input.caseId || canonicalVictim?.caseId || 'CASE-AYESHA-01';
    const source: CheckInSource = input.source || (input.scheduleId ? 'SCHEDULED' : 'SELF_INITIATED');

    const checkInId = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `chk-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    const payload = {
      id: checkInId,
      victimUserId: canonicalVictim?.id || input.userId,
      victim_user_id: canonicalVictim?.id || input.userId,
      victimName,
      victim_name: victimName,
      caseId,
      case_id: caseId,
      source,
      checkInSource: source,
      check_in_source: source,
      scheduleId: source === 'SCHEDULED' ? (input.scheduleId || null) : null,
      schedule_id: source === 'SCHEDULED' ? (input.scheduleId || null) : null,
      scheduleTitle: source === 'SCHEDULED' ? (input.scheduleTitle || 'Daily Check-In') : null,
      schedule_title: source === 'SCHEDULED' ? (input.scheduleTitle || 'Daily Check-In') : null,
      occurrenceId: input.occurrenceId || null,
      occurrence_id: input.occurrenceId || null,
      mood: input.mood,
      sleep: input.sleep,
      wellbeing: input.wellbeing,
      engagement: input.engagement ?? 8,
      engagement_score: input.engagement ?? 8,
      notes: input.notes || '',
      hasVoice: Boolean(input.hasVoice),
      distressScore: input.distressScore ?? 25,
      distress_score: input.distressScore ?? 25,
      riskLevel: input.riskLevel || 'NORMAL',
      risk_level: input.riskLevel || 'NORMAL',
      humanReviewStatus: input.humanReviewStatus || 'not_required',
      human_review_status: input.humanReviewStatus || 'not_required',
      signalsObserved: input.signalsObserved || [],
      signals_observed: input.signalsObserved || [],
      recordedAt: input.recordedAt,
      recorded_at: input.recordedAt,
      createdAt: input.recordedAt,
      created_at: input.recordedAt
    };

    console.info('[CHECKIN DEBUG] submit', payload);

    // 1. Save to local storage cache for immediate client-side and cross-tab availability
    try {
      const stored = getStoredCheckIns();
      const updated = [payload, ...stored.filter(item => item.id !== payload.id)];
      saveStoredCheckIns(updated);
    } catch (e) {
      console.warn('Local check-in cache notice:', e);
    }

    // 2. Sync to Express backend API
    try {
      console.info('[CHECKIN DEBUG] insert payload', payload);
      const res = await fetch('/api/check-in-responses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const json = await res.json();
        console.info('[CHECKIN DEBUG] insert result', json);
      }
    } catch (e) {
      console.warn('API check-in response sync notice:', e);
    }

    // 3. Sync to Supabase
    try {
      const { data: sbData, error: sbErr } = await supabase.from('managed_check_in_responses').insert({
        id: payload.id,
        victim_user_id: payload.victimUserId,
        mood: payload.mood,
        sleep: payload.sleep,
        wellbeing: payload.wellbeing,
        notes: payload.notes,
        check_in_source: payload.source,
        schedule_id: payload.scheduleId,
        schedule_title: payload.scheduleTitle,
        distress_score: payload.distressScore,
        risk_level: payload.riskLevel,
        human_review_status: payload.humanReviewStatus,
        signals_observed: payload.signalsObserved,
        engagement_score: payload.engagement,
        recorded_at: payload.recordedAt
      }).select();
      console.info('[CHECKIN DEBUG] Supabase direct insert result', { sbData, sbErr });
    } catch (e) {
      console.warn('Supabase recordCheckIn notice:', e);
    }

    // 4. Notify UI listeners
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('aura-care:check-in-recorded', { detail: payload }));
    }
  },

  async getCheckInHistoryForCounselor(counselorId: string): Promise<CheckInHistoryItem[]> {
    if (!counselorId) return [];
    let items: any[] = [];
    const seenIds = new Set<string>();

    console.info('[CHECKIN DEBUG] counselor GET', { counselorId });

    // 1. Try Express API
    try {
      const res = await fetch(`/api/check-in-responses?counselorId=${encodeURIComponent(counselorId)}`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          json.data.forEach((d: any) => {
            if (!seenIds.has(d.id)) {
              seenIds.add(d.id);
              items.push(d);
            }
          });
        }
      }
    } catch (e) {}

    // 2. Try Supabase with fast 1.5s timeout
    try {
      const fetchPromise = supabase
        .from('managed_check_in_responses')
        .select('*')
        .order('recorded_at', { ascending: false });

      const timeoutPromise = new Promise<{ data: null; error: Error }>((resolve) =>
        setTimeout(() => resolve({ data: null, error: new Error('Supabase timeout') }), 1500)
      );

      const { data, error } = await Promise.race([fetchPromise, timeoutPromise]);
      if (!error && data && Array.isArray(data)) {
        data.forEach((d: any) => {
          if (!seenIds.has(d.id)) {
            seenIds.add(d.id);
            items.push(d);
          }
        });
      }
    } catch (e) {}

    // 3. Merge Local Storage cache
    try {
      const stored = getStoredCheckIns();
      stored.forEach((d: any) => {
        if (!seenIds.has(d.id)) {
          seenIds.add(d.id);
          items.push(d);
        }
      });
    } catch (e) {}

    console.info('[CHECKIN DEBUG] rows returned', { count: items.length, ids: items.map(i => i.id) });

    // 4. Transform & enrich with victim account metadata
    const mapped: CheckInHistoryItem[] = items.map(r => {
      const vId = r.victim_user_id || r.victimUserId;
      const authVictim = vId ? findAuthorizedVictimById(vId) : null;
      const source: CheckInSource = (r.check_in_source === 'SCHEDULED' || r.source === 'SCHEDULED' || r.checkInSource === 'SCHEDULED')
        ? 'SCHEDULED'
        : 'SELF_INITIATED';

      return {
        id: r.id,
        victimUserId: vId,
        victimName: authVictim?.name || r.victimName || r.victim_name || 'Ayesha',
        caseId: authVictim?.caseId || r.caseId || r.case_id || 'CASE-AYESHA-01',
        source,
        scheduleId: source === 'SCHEDULED' ? (r.schedule_id || r.scheduleId || null) : null,
        scheduleTitle: source === 'SCHEDULED' ? (r.schedule_title || r.scheduleTitle || 'Daily Check-In') : null,
        occurrenceId: r.occurrence_id || r.occurrenceId || null,
        mood: Number(r.mood ?? 7),
        sleep: Number(r.sleep ?? 7),
        wellbeing: Number(r.wellbeing ?? 7),
        engagement: r.engagement_score ?? r.engagement ?? 8,
        notes: r.notes || '',
        hasVoice: Boolean(r.hasVoice),
        distressScore: r.distress_score ?? r.distressScore ?? 25,
        riskLevel: r.risk_level || r.riskLevel || 'NORMAL',
        humanReviewStatus: r.human_review_status || r.humanReviewStatus || 'not_required',
        reviewedBy: r.reviewed_by || r.reviewedBy || null,
        reviewedAt: r.reviewed_at || r.reviewedAt || null,
        signalsObserved: r.signals_observed || r.signalsObserved || [],
        recordedAt: r.recorded_at || r.recordedAt || new Date().toISOString(),
        createdAt: r.created_at || r.createdAt || r.recorded_at || r.recordedAt || new Date().toISOString()
      };
    });

    const sorted = mapped.sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime());
    console.info('[CHECKIN DEBUG] frontend history count', sorted.length);

    return sorted;
  },

  async createNotification(notification: { 
    id?: string; 
    recipientUserId: string; 
    title: string; 
    message: string; 
    type?: NotificationItem['type'] | string;
    victimUserId?: string;
    victimName?: string;
    supportType?: string;
    supportLabel?: string;
    priority?: 'high' | 'normal';
    caseId?: string;
    requiresHumanReview?: boolean;
    requestId?: string;
    helpRequestId?: string;
  }): Promise<{ confirmed: boolean; notification: NotificationItem; error?: string }> {
    const notifId = notification.id || `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const timestamp = new Date().toISOString();
    const type = (notification.type || 'reminder') as NotificationItem['type'];
    const reqId = notification.requestId || notification.helpRequestId;

    const payload: NotificationItem = {
      id: notifId,
      recipientUserId: notification.recipientUserId,
      title: notification.title,
      message: notification.message,
      timestamp,
      type,
      read: false,
      victimUserId: notification.victimUserId,
      victimName: notification.victimName,
      supportType: notification.supportType,
      supportLabel: notification.supportLabel,
      priority: notification.priority,
      caseId: notification.caseId,
      requiresHumanReview: notification.requiresHumanReview,
      requestId: reqId,
      helpRequestId: reqId
    };

    let serverConfirmed = false;
    let lastErrorMsg: string | undefined;

    // 1. Try Server API
    try {
      const res = await fetch('/api/managed-notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success || json.confirmed) {
          serverConfirmed = true;
        }
      } else {
        lastErrorMsg = `Server returned ${res.status}: ${res.statusText}`;
      }
    } catch (e: any) {
      lastErrorMsg = e?.message || 'Network error reaching notification server';
      console.warn('Server createNotification notice:', e);
    }

    // 2. Supabase
    let supabaseConfirmed = false;
    try {
      const dbUuid = (notifId.length === 36 && notifId.includes('-')) 
        ? notifId 
        : (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : undefined);

      const { error } = await supabase.from('managed_notifications').insert({
        id: dbUuid,
        recipient_user_id: notification.recipientUserId,
        title: notification.title,
        message: notification.message,
        notification_type: type,
        read: false,
        created_at: timestamp
      });
      if (!error) {
        supabaseConfirmed = true;
      }
    } catch (e: any) {
      console.warn('Supabase createNotification notice:', e);
    }

    const isConfirmed = serverConfirmed || supabaseConfirmed;

    // 3. Local storage cache
    const current = getStoredNotifications();
    const storedItem = {
      id: notifId,
      recipient_user_id: notification.recipientUserId,
      recipientUserId: notification.recipientUserId,
      title: notification.title,
      message: notification.message,
      timestamp,
      type,
      read: false,
      victim_user_id: notification.victimUserId,
      victimUserId: notification.victimUserId,
      victim_name: notification.victimName,
      victimName: notification.victimName,
      support_type: notification.supportType,
      supportType: notification.supportType,
      support_label: notification.supportLabel,
      supportLabel: notification.supportLabel,
      priority: notification.priority,
      case_id: notification.caseId,
      caseId: notification.caseId,
      requires_human_review: notification.requiresHumanReview,
      requiresHumanReview: notification.requiresHumanReview,
      request_id: reqId,
      requestId: reqId,
      help_request_id: reqId,
      helpRequestId: reqId,
      isConfirmed
    };
    const updated = [
      storedItem,
      ...current.filter(n => n.id !== notifId)
    ];
    saveStoredNotifications(updated);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('aura-care:notifications-updated'));
    }

    return {
      confirmed: isConfirmed,
      notification: payload,
      error: isConfirmed ? undefined : (lastErrorMsg || 'Unable to confirm notification storage with counselor backend')
    };
  },

  async getNotifications(userId: string): Promise<NotificationItem[]> {
    const list: NotificationItem[] = [];
    const seenIds = new Set<string>();
    const isCounselor = userId === '1374e290-383d-4e4f-bab3-642f610e84da' || userId === 'bc98e0d2-28c0-4889-8ff8-f493ddec0958' || userId === 'usr-counselor-201';

    // 1. Try Server API
    let serverCount = 0;
    try {
      const res = await fetch(`/api/managed-notifications?recipientUserId=${encodeURIComponent(userId)}`);
      if (res.ok) {
        const json = await res.json();
        if (json.data && Array.isArray(json.data)) {
          serverCount = json.data.length;
          json.data.forEach((n: any) => {
            if (!seenIds.has(n.id)) {
              seenIds.add(n.id);
              list.push({
                id: n.id,
                recipientUserId: n.recipientUserId || n.recipient_user_id || userId,
                title: n.title,
                message: n.message,
                timestamp: n.timestamp || n.created_at,
                type: (n.type || n.notification_type || 'reminder') as NotificationItem['type'],
                read: Boolean(n.read),
                victimUserId: n.victimUserId || n.victim_user_id,
                victimName: n.victimName || n.victim_name,
                supportType: n.supportType || n.support_type,
                supportLabel: n.supportLabel || n.support_label,
                priority: n.priority,
                caseId: n.caseId || n.case_id,
                requiresHumanReview: n.requiresHumanReview ?? n.requires_human_review,
                requestId: n.requestId || n.request_id || n.helpRequestId || n.help_request_id,
                helpRequestId: n.helpRequestId || n.help_request_id || n.requestId || n.request_id,
                acknowledged: Boolean(n.acknowledged || n.counselor_acknowledged),
                acknowledgedAt: n.acknowledgedAt || n.acknowledged_at,
                acknowledgedBy: n.acknowledgedBy || n.acknowledged_by
              });
            }
          });
        }
      }
    } catch (e) {}

    // 2. Try Supabase with fast timeout guard
    try {
      let query = supabase.from('managed_notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(40);
      
      if (isCounselor) {
        query = query.in('recipient_user_id', ['1374e290-383d-4e4f-bab3-642f610e84da', 'bc98e0d2-28c0-4889-8ff8-f493ddec0958', 'usr-counselor-201']);
      } else {
        query = query.eq('recipient_user_id', userId);
      }

      // 1.5s fast timeout protection to prevent browser hanging on network issues
      const timeoutPromise = new Promise<{ data: any[] | null; error: any }>((resolve) => 
        setTimeout(() => resolve({ data: null, error: 'timeout' }), 1500)
      );

      const { data, error } = await Promise.race([query, timeoutPromise]);
      if (!error && data && Array.isArray(data)) {
        data.forEach((notification: any) => {
          if (!seenIds.has(notification.id)) {
            seenIds.add(notification.id);
            list.push({
              id: notification.id,
              recipientUserId: notification.recipient_user_id || userId,
              title: notification.title,
              message: notification.message,
              timestamp: notification.created_at || notification.timestamp,
              type: (notification.notification_type || notification.type || 'reminder') as NotificationItem['type'],
              read: Boolean(notification.read),
              victimUserId: notification.victim_user_id || notification.victimUserId,
              victimName: notification.victim_name || notification.victimName,
              supportType: notification.support_type || notification.supportType,
              supportLabel: notification.support_label || notification.supportLabel,
              priority: notification.priority,
              caseId: notification.case_id || notification.caseId,
              requiresHumanReview: notification.requires_human_review ?? notification.requiresHumanReview,
              requestId: notification.request_id || notification.requestId || notification.help_request_id || notification.helpRequestId,
              helpRequestId: notification.help_request_id || notification.helpRequestId || notification.request_id || notification.requestId,
              acknowledged: Boolean(notification.acknowledged || notification.counselor_acknowledged),
              acknowledgedAt: notification.acknowledged_at || notification.acknowledgedAt,
              acknowledgedBy: notification.acknowledged_by || notification.acknowledgedBy
            });
          }
        });
      }
    } catch (e) {
      console.warn('Supabase getNotifications notice:', e);
    }

    // 3. Merge local storage
    const stored = getStoredNotifications().filter(n => {
      const recipient = n.recipient_user_id || (n as any).recipientUserId;
      if (recipient === userId) return true;
      if (isCounselor && (recipient === '1374e290-383d-4e4f-bab3-642f610e84da' || recipient === 'bc98e0d2-28c0-4889-8ff8-f493ddec0958' || recipient === 'usr-counselor-201')) {
        return true;
      }
      return false;
    });

    stored.forEach((n: any) => {
      if (!seenIds.has(n.id)) {
        seenIds.add(n.id);
        list.push({
          id: n.id,
          recipientUserId: n.recipient_user_id || n.recipientUserId,
          title: n.title,
          message: n.message,
          timestamp: n.timestamp,
          type: (n.type || 'reminder') as NotificationItem['type'],
          read: Boolean(n.read),
          victimUserId: n.victim_user_id || n.victimUserId,
          victimName: n.victim_name || n.victimName,
          supportType: n.support_type || n.supportType,
          supportLabel: n.support_label || n.supportLabel,
          priority: n.priority,
          caseId: n.case_id || n.caseId,
          requiresHumanReview: n.requires_human_review ?? n.requiresHumanReview,
          requestId: n.request_id || n.requestId || n.help_request_id || n.helpRequestId,
          helpRequestId: n.help_request_id || n.helpRequestId || n.request_id || n.requestId,
          acknowledged: Boolean(n.acknowledged || n.counselor_acknowledged),
          acknowledgedAt: n.acknowledged_at || n.acknowledgedAt,
          acknowledgedBy: n.acknowledged_by || n.acknowledgedBy
        });
      }
    });

    const sorted = list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    console.info('[AURA CARE: getNotifications]', {
      userId,
      isCounselor,
      serverCount,
      totalCount: sorted.length,
      sampleTitles: sorted.map(s => s.title)
    });

    return sorted;
  },

  async markNotificationRead(notificationId: string) {
    try {
      await fetch(`/api/managed-notifications/${encodeURIComponent(notificationId)}/read`, { method: 'PATCH' });
    } catch (e) {}

    try {
      await supabase.from('managed_notifications')
        .update({ read: true })
        .eq('id', notificationId);
    } catch (e) {
      console.warn('Supabase markNotificationRead notice:', e);
    }

    const stored = getStoredNotifications();
    const updated = stored.map(n => n.id === notificationId ? { ...n, read: true } : n);
    saveStoredNotifications(updated);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('aura-care:notifications-updated'));
    }
  },

  evaluateNonResponse(schedules: CheckInSchedule[]) {
    checkAndTriggerNonResponse(schedules);
  },

  async getSchedules(userId: string, role: string) {
    const results: CheckInSchedule[] = [];
    const seenIds = new Set<string>();

    // 1. Try Server API
    try {
      const url = role === 'victim' 
        ? `/api/check-in-schedules?victimUserId=${encodeURIComponent(userId)}&role=victim`
        : `/api/check-in-schedules`;
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        if (json.data && Array.isArray(json.data)) {
          json.data.forEach((raw: any) => {
            const s = toSchedule(raw);
            if (s.active !== false && (role !== 'victim' || s.victimUserId === userId)) {
              s.status = computeScheduleStatus(s);
              seenIds.add(s.id);
              results.push(s);
            }
          });
        }
      }
    } catch (e) {}

    // 2. Try Supabase
    try {
      let query = supabase.from('check_in_schedules').select('*').eq('active', true);
      if (role === 'victim') query = query.eq('victim_user_id', userId);
      const { data, error } = await query.order('next_scheduled_for', { ascending: true });
      if (!error && data) {
        data.forEach(row => {
          const s = toSchedule(row);
          if (!seenIds.has(s.id)) {
            s.status = computeScheduleStatus(s);
            seenIds.add(s.id);
            results.push(s);
          }
        });
      } else if (error) {
        console.warn('[CheckInSchedule Query Error]', { code: error.code, message: error.message, hint: error.hint });
      }
    } catch (e) {
      console.warn('Supabase getSchedules notice:', e);
    }

    // 3. Merge local storage
    const stored = getStoredSchedules();
    stored.forEach(raw => {
      const s = toSchedule(raw);
      if (s.active !== false && (role !== 'victim' || s.victimUserId === userId) && !seenIds.has(s.id)) {
        s.status = computeScheduleStatus(s);
        seenIds.add(s.id);
        results.push(s);
      }
    });

    console.info('[DEBUG getSchedules]', { userId, role, count: results.length });
    
    // Evaluate non-response / missed schedules and trigger deduplicated counselor notification & case timeline event
    checkAndTriggerNonResponse(results);

    return results;
  },

  async assignSchedule(input: Omit<CheckInSchedule, 'id' | 'status' | 'consecutiveMissedCount' | 'totalMissedCount' | 'monitoringStatus' | 'humanReviewStatus'>) {
    let createdSchedule: CheckInSchedule | null = null;
    const scheduleId = `sch-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    console.info('[DEBUG assignSchedule Payload]', {
      victim_user_id: input.victimUserId,
      assigned_by: input.assignedBy,
      frequency: input.frequency,
      scheduled_time: input.scheduledTime,
      active: input.active,
      next_scheduled_for: input.nextScheduledFor
    });

    // 1. Try Server API
    try {
      const res = await fetch('/api/check-in-schedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: scheduleId, ...input })
      });
      if (res.ok) {
        const json = await res.json();
        if (json.data) createdSchedule = json.data;
      }
    } catch (e) {}

    // 2. Try Supabase
    try {
      const { data, error } = await supabase.from('check_in_schedules').insert({
        victim_user_id: input.victimUserId,
        assigned_by: input.assignedBy,
        frequency: input.frequency,
        scheduled_time: input.scheduledTime,
        reminder_time: input.reminderTime,
        grace_period_minutes: input.gracePeriodMinutes,
        reminder_enabled: input.reminderEnabled,
        active: input.active,
        timezone: input.timezone,
        next_scheduled_for: input.nextScheduledFor
      }).select().single();
      if (!error && data) {
        createdSchedule = toSchedule(data);
      } else if (error) {
        console.warn('[Supabase assignSchedule Error]', error);
      }
    } catch (e) {
      console.warn('Supabase assignSchedule notice:', e);
    }

    if (!createdSchedule) {
      createdSchedule = {
        id: scheduleId,
        victimUserId: input.victimUserId,
        assignedBy: input.assignedBy,
        frequency: input.frequency,
        scheduledTime: input.scheduledTime,
        reminderTime: input.reminderTime,
        gracePeriodMinutes: input.gracePeriodMinutes,
        reminderEnabled: input.reminderEnabled,
        active: input.active,
        timezone: input.timezone,
        nextScheduledFor: input.nextScheduledFor,
        status: 'upcoming',
        consecutiveMissedCount: 0,
        totalMissedCount: 0,
        monitoringStatus: 'stable',
        humanReviewStatus: 'reviewed',
        confidence: 'High'
      };
    }

    // Save to local storage cache as well
    const stored = getStoredSchedules();
    const filtered = stored.filter(s => s.id !== createdSchedule!.id);
    saveStoredSchedules([...filtered, createdSchedule]);

    // Also create in-app notification with readable time and counselor label
    const formattedTime = formatTime12h(input.scheduledTime);
    const freqDisplay = input.frequency === 'daily' ? 'Daily' : 'Weekly';
    const timestamp = new Date().toISOString();

    // 1. Save victim notification
    const victimNotif = {
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      recipientUserId: input.victimUserId,
      recipient_user_id: input.victimUserId,
      title: 'Support Check-In Assigned',
      message: `Nousheen (Counselor) assigned you a ${freqDisplay} check-in at ${formattedTime}.`,
      timestamp,
      type: 'reminder',
      read: false
    };

    try {
      await fetch('/api/managed-notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(victimNotif)
      });
    } catch (e) {}

    const notifs = getStoredNotifications();
    saveStoredNotifications([victimNotif, ...notifs]);

    try {
      await supabase.from('managed_notifications').insert({
        id: victimNotif.id,
        recipient_user_id: input.victimUserId,
        title: victimNotif.title,
        message: victimNotif.message,
        notification_type: 'reminder',
        read: false,
        created_at: timestamp
      });
    } catch (e) {
      console.warn('Supabase notification insert notice:', e);
    }

    return createdSchedule;
  },

  async completeNextSchedule(schedule: CheckInSchedule) {
    const completedAt = new Date().toISOString();
    try {
      const { data: pending, error: selectError } = await supabase
        .from('scheduled_checkins')
        .select('id')
        .eq('victim_user_id', schedule.victimUserId)
        .eq('status', 'pending')
        .order('scheduled_for', { ascending: true })
        .limit(1);
      if (!selectError && pending?.[0]) {
        await supabase.from('scheduled_checkins')
          .update({ status: 'completed', completed_at: completedAt })
          .eq('id', pending[0].id);
      }
    } catch (e) {
      console.warn('Supabase completeNextSchedule notice:', e);
    }

    const stored = getStoredSchedules();
    const updated = stored.map(s => s.id === schedule.id ? { ...s, lastCompletedAt: completedAt, status: 'completed' as ManagedCheckInStatus, consecutiveMissedCount: 0 } : s);
    saveStoredSchedules(updated);

    return completedAt;
  },

  async updateReviewStatus(scheduleId: string, status: CheckInSchedule['humanReviewStatus'], reviewerId: string) {
    try {
      await supabase.from('check_in_schedules')
        .update({ human_review_status: status, reviewed_by: reviewerId, reviewed_at: new Date().toISOString() })
        .eq('id', scheduleId);
    } catch (e) {
      console.warn('Supabase updateReviewStatus notice:', e);
    }

    const stored = getStoredSchedules();
    const updated = stored.map(s => s.id === scheduleId ? { ...s, humanReviewStatus: status } : s);
    saveStoredSchedules(updated);
  },

  async updateSchedule(scheduleId: string, updates: Partial<Pick<CheckInSchedule, 'active' | 'frequency' | 'scheduledTime' | 'gracePeriodMinutes'>>) {
    const payload = {
      ...(updates.active === undefined ? {} : { active: updates.active }),
      ...(updates.frequency === undefined ? {} : { frequency: updates.frequency }),
      ...(updates.scheduledTime === undefined ? {} : { scheduled_time: updates.scheduledTime }),
      ...(updates.gracePeriodMinutes === undefined ? {} : { grace_period_minutes: updates.gracePeriodMinutes })
    };
    let updatedSchedule: CheckInSchedule | null = null;
    try {
      const { data, error } = await supabase.from('check_in_schedules')
        .update(payload)
        .eq('id', scheduleId)
        .select()
        .single();
      if (!error && data) {
        updatedSchedule = toSchedule(data);
      }
    } catch (e) {
      console.warn('Supabase updateSchedule notice:', e);
    }

    if (!updatedSchedule) {
      const stored = getStoredSchedules();
      const existing = stored.find(s => s.id === scheduleId);
      updatedSchedule = {
        id: scheduleId,
        victimUserId: existing?.victimUserId || '',
        assignedBy: existing?.assignedBy || '',
        frequency: updates.frequency || existing?.frequency || 'daily',
        scheduledTime: updates.scheduledTime || existing?.scheduledTime || '19:00',
        reminderTime: existing?.reminderTime || '18:30',
        gracePeriodMinutes: updates.gracePeriodMinutes || existing?.gracePeriodMinutes || 120,
        reminderEnabled: true,
        active: updates.active !== undefined ? updates.active : (existing?.active ?? true),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        nextScheduledFor: existing?.nextScheduledFor || new Date().toISOString(),
        status: existing?.status || 'upcoming',
        consecutiveMissedCount: 0,
        totalMissedCount: 0,
        monitoringStatus: 'stable',
        humanReviewStatus: 'reviewed',
        confidence: 'High'
      };
    }

    const stored = getStoredSchedules();
    const updated = stored.map(s => s.id === scheduleId ? updatedSchedule! : s);
    saveStoredSchedules(updated);

    return updatedSchedule;
  }
};
