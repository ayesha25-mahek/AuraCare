import { supabase } from '../lib/supabase';
import { HelpRequestItem, HelpRequestStatus, VictimSupportType, NotificationDeliveryStatus } from '../types';
import { checkInService } from './checkInService';
import { AUTHORIZED_COUNSELLOR, findAuthorizedVictimById } from '../config/authorizedAccounts';

export interface SupportOptionMeta {
  type: VictimSupportType;
  label: string;
  icon: string;
  priority: 'high' | 'normal';
  description: string;
}

export const SUPPORT_OPTIONS: SupportOptionMeta[] = [
  {
    type: 'witness_protection',
    label: 'Witness Protection',
    icon: '🛡️',
    priority: 'high',
    description: 'Immediate protective security, threat mitigation, and confidential law enforcement coordination.'
  },
  {
    type: 'relocation_support',
    label: 'Relocation Support',
    icon: '🏠',
    priority: 'high',
    description: 'Emergency safe shelter, temporary crisis housing, and secure transit relocation.'
  },
  {
    type: 'legal_aid',
    label: 'Legal Aid',
    icon: '⚖️',
    priority: 'normal',
    description: 'Free NALSA legal representation, court filing guidance, and legal counsel assistance.'
  },
  {
    type: 'financial_assistance',
    label: 'Financial Assistance',
    icon: '💰',
    priority: 'normal',
    description: 'Emergency interim compensation grants, travel allowance, and basic subsistence aid.'
  },
  {
    type: 'medical_support',
    label: 'Medical Support',
    icon: '🩺',
    priority: 'high',
    description: 'One-Stop Centre (OSC) emergency health screenings, immediate medical aid, and trauma care.'
  },
  {
    type: 'counselling',
    label: 'Counselling',
    icon: '🧑‍⚕️',
    priority: 'normal',
    description: 'Trauma-informed 1-on-1 psychological counseling and emotional well-being check-ins.'
  },
  {
    type: 'rehabilitation',
    label: 'Rehabilitation',
    icon: '♻️',
    priority: 'normal',
    description: 'Vocational training, social reintegration programs, and sustainable livelihood support.'
  }
];

const HELP_STORAGE_KEY = 'aura_help_requests';

function getStoredHelpRequests(): HelpRequestItem[] {
  try {
    const raw = localStorage.getItem(HELP_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveStoredHelpRequests(items: HelpRequestItem[]) {
  try {
    localStorage.setItem(HELP_STORAGE_KEY, JSON.stringify(items));
  } catch {}
}

const normalizeStatus = (status?: string): HelpRequestStatus => {
  if (!status) return 'NEW';
  const upper = status.toUpperCase();
  if (upper === 'NEW' || upper === 'PENDING') return 'NEW';
  if (upper === 'REVIEWED' || upper === 'ACKNOWLEDGED') return 'REVIEWED';
  if (upper === 'IN_PROGRESS') return 'IN_PROGRESS';
  if (upper === 'RESOLVED') return 'RESOLVED';
  return 'NEW';
};

export const helpRequestService = {
  getSupportOptions(): SupportOptionMeta[] {
    return SUPPORT_OPTIONS;
  },

  async submitHelpRequest(input: {
    victimUserId: string;
    victimName: string;
    supportType: VictimSupportType;
    notes?: string;
    counselorId?: string;
  }): Promise<HelpRequestItem> {
    const option = SUPPORT_OPTIONS.find(o => o.type === input.supportType) || SUPPORT_OPTIONS[0];
    const requestId = `help-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const notifId = `notif-help-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const requestedAt = new Date().toISOString();

    const requestItem: HelpRequestItem = {
      id: requestId,
      victimUserId: input.victimUserId,
      victimName: input.victimName || 'Ayesha',
      supportType: input.supportType,
      supportLabel: option.label,
      icon: option.icon,
      priority: option.priority,
      status: 'NEW',
      requestedAt,
      notes: input.notes,
      counselorId: input.counselorId || AUTHORIZED_COUNSELLOR.id,
      notificationStatus: 'PENDING',
      counselorNotified: false
    };

    // 1. Server API Help Request Creation
    try {
      await fetch('/api/help-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestItem)
      });
    } catch (e) {}

    // 2. Supabase Help Request Creation
    try {
      await supabase.from('help_requests').insert({
        id: requestId,
        victim_user_id: input.victimUserId,
        victim_name: input.victimName,
        support_type: input.supportType,
        support_label: option.label,
        icon: option.icon,
        priority: option.priority,
        status: 'NEW',
        notes: input.notes || '',
        requested_at: requestedAt
      });
    } catch (e) {
      console.warn('Supabase help_requests notice:', e);
    }

    // 3. Local Storage: Save initial record
    const current = getStoredHelpRequests();
    saveStoredHelpRequests([requestItem, ...current.filter(r => r.id !== requestId)]);

    // 4. Resolve Assigned Counselor UUID
    let counselorTargetId = input.counselorId;
    let victimCaseId: string | undefined;

    const matchedVictim = findAuthorizedVictimById(input.victimUserId);
    if (matchedVictim) {
      victimCaseId = matchedVictim.caseId;
      if (!counselorTargetId) {
        counselorTargetId = AUTHORIZED_COUNSELLOR.id;
      }
    }

    if (!counselorTargetId) {
      try {
        const { data: assignment } = await supabase
          .from('counsellor_victim_assignments')
          .select('counsellor_id')
          .eq('victim_id', input.victimUserId)
          .eq('status', 'active')
          .limit(1)
          .single();
        if (assignment?.counsellor_id) {
          counselorTargetId = assignment.counsellor_id;
        }
      } catch (e) {}
    }

    counselorTargetId = counselorTargetId || AUTHORIZED_COUNSELLOR.id;
    requestItem.counselorId = counselorTargetId;

    const timeStr = new Date(requestedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
    const isUrgentThreat = input.supportType === 'witness_protection' || input.supportType === 'relocation_support';

    const notifTitle = isUrgentThreat 
      ? `🔴 THREAT / URGENT: ${option.label}` 
      : `Support Request: ${option.icon} ${option.label}`;

    const notifMessage = isUrgentThreat
      ? `🔴 THREAT / URGENT\nVictim: ${input.victimName}\nRequested support: ${option.label}\nRequested at: ${timeStr}\nPriority: HIGH\nRequest ID: ${requestId}\nHuman Review Required`
      : `${input.victimName} requested ${option.label} support at ${timeStr}. (Request ID: ${requestId})`;

    // 5. Dispatch Notification and verify confirmed persistence
    let notificationConfirmed = false;
    try {
      const notifResult = await checkInService.createNotification({
        id: notifId,
        recipientUserId: counselorTargetId,
        title: notifTitle,
        message: notifMessage,
        type: isUrgentThreat ? 'threat' : 'support',
        victimUserId: input.victimUserId,
        victimName: input.victimName,
        supportType: input.supportType,
        supportLabel: option.label,
        priority: option.priority,
        caseId: victimCaseId || (input.victimName ? `CASE-${input.victimName.toUpperCase()}-01` : 'CASE-AYESHA-01'),
        requiresHumanReview: isUrgentThreat || option.priority === 'high',
        requestId: requestId,
        helpRequestId: requestId
      });

      if (notifResult && notifResult.confirmed) {
        notificationConfirmed = true;
      }
    } catch (e) {
      console.warn('Counselor help request notification dispatch notice:', e);
      notificationConfirmed = false;
    }

    console.info('[AURA CARE DEBUG: HELP REQUEST SUBMISSION]', {
      helpRequestId: requestId,
      victimUserId: input.victimUserId,
      victimName: input.victimName,
      assignedCounsellorId: counselorTargetId,
      notificationId: notifId,
      notificationRecipientId: counselorTargetId,
      notificationConfirmed,
      notificationStatus: notificationConfirmed ? 'DELIVERED' : 'FAILED'
    });

    // Set truthful status based on confirmation result
    requestItem.notificationStatus = notificationConfirmed ? 'DELIVERED' : 'FAILED';
    requestItem.counselorNotified = notificationConfirmed;

    // Update server API with notification confirmation status
    try {
      await fetch(`/api/help-requests/${encodeURIComponent(requestId)}/notification-status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          notificationStatus: requestItem.notificationStatus,
          counselorNotified: requestItem.counselorNotified
        })
      });
    } catch (e) {}

    // Update local cache
    const updatedCache = getStoredHelpRequests().map(r => r.id === requestId ? { ...r, ...requestItem } : r);
    saveStoredHelpRequests(updatedCache);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('aura-care:notifications-updated'));
      window.dispatchEvent(new CustomEvent('aura-care:help-requests-updated', { detail: requestItem }));
    }

    return requestItem;
  },

  async retryNotification(requestId: string): Promise<{ success: boolean; confirmed: boolean; error?: string }> {
    const list = getStoredHelpRequests();
    const item = list.find(r => r.id === requestId);
    if (!item) {
      return { success: false, confirmed: false, error: 'Help request not found' };
    }

    // Resolve assigned counselor
    let counselorTargetId = item.counselorId;
    if (!counselorTargetId) {
      const matchedVictim = findAuthorizedVictimById(item.victimUserId);
      counselorTargetId = matchedVictim ? AUTHORIZED_COUNSELLOR.id : AUTHORIZED_COUNSELLOR.id;
    }

    const notifId = `notif-help-retry-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const timeStr = new Date(item.requestedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
    const isUrgentThreat = item.supportType === 'witness_protection' || item.supportType === 'relocation_support';

    const notifTitle = isUrgentThreat 
      ? `🔴 THREAT / URGENT: ${item.supportLabel}` 
      : `Support Request: ${item.icon} ${item.supportLabel}`;

    const notifMessage = isUrgentThreat
      ? `🔴 THREAT / URGENT\nVictim: ${item.victimName}\nRequested support: ${item.supportLabel}\nRequested at: ${timeStr}\nPriority: HIGH\nRequest ID: ${item.id}\nHuman Review Required`
      : `${item.victimName} requested ${item.supportLabel} support at ${timeStr}. (Request ID: ${item.id})`;

    try {
      const result = await checkInService.createNotification({
        id: notifId,
        recipientUserId: counselorTargetId,
        title: notifTitle,
        message: notifMessage,
        type: isUrgentThreat ? 'threat' : 'support',
        victimUserId: item.victimUserId,
        victimName: item.victimName,
        supportType: item.supportType,
        supportLabel: item.supportLabel,
        priority: item.priority,
        caseId: item.victimName ? `CASE-${item.victimName.toUpperCase()}-01` : 'CASE-AYESHA-01',
        requiresHumanReview: isUrgentThreat || item.priority === 'high',
        requestId: item.id,
        helpRequestId: item.id
      });

      const confirmed = Boolean(result && result.confirmed);

      const newStatus: NotificationDeliveryStatus = confirmed ? 'DELIVERED' : 'FAILED';
      item.notificationStatus = newStatus;
      item.counselorNotified = confirmed;

      // Update server API
      try {
        await fetch(`/api/help-requests/${encodeURIComponent(item.id)}/notification-status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            notificationStatus: newStatus,
            counselorNotified: confirmed
          })
        });
      } catch (e) {}

      // Update local storage
      const updatedList = list.map(r => r.id === item.id ? { ...r, notificationStatus: newStatus, counselorNotified: confirmed } : r);
      saveStoredHelpRequests(updatedList);

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('aura-care:notifications-updated'));
        window.dispatchEvent(new CustomEvent('aura-care:help-requests-updated', { detail: item }));
      }

      return {
        success: confirmed,
        confirmed,
        error: confirmed ? undefined : (result?.error || 'Could not verify counselor notification delivery.')
      };
    } catch (err: any) {
      return {
        success: false,
        confirmed: false,
        error: err?.message || 'Failed to retry notification dispatch'
      };
    }
  },

  async updateHelpRequestStatus(
    requestId: string, 
    newStatus: HelpRequestStatus,
    reviewerName: string = 'Nousheen'
  ): Promise<void> {
    const now = new Date().toISOString();
    const normalized = normalizeStatus(newStatus);

    // 1. Server API
    try {
      await fetch(`/api/help-requests/${encodeURIComponent(requestId)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: normalized, reviewerName, reviewedAt: now })
      });
    } catch (e) {}

    // 2. Supabase
    try {
      const updates: any = { status: normalized };
      if (normalized === 'REVIEWED') {
        updates.reviewed_at = now;
        updates.reviewed_by = reviewerName;
      }
      if (normalized === 'RESOLVED') {
        updates.resolved_at = now;
      }
      await supabase.from('help_requests').update(updates).eq('id', requestId);
    } catch (e) {
      console.warn('Supabase updateHelpRequestStatus notice:', e);
    }

    // 3. LocalStorage
    const stored = getStoredHelpRequests();
    const updated = stored.map(r => {
      if (r.id === requestId) {
        return {
          ...r,
          status: normalized,
          reviewedAt: normalized === 'REVIEWED' ? now : r.reviewedAt,
          reviewedBy: normalized === 'REVIEWED' ? reviewerName : r.reviewedBy,
          resolvedAt: normalized === 'RESOLVED' ? now : r.resolvedAt
        };
      }
      return r;
    });
    saveStoredHelpRequests(updated);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('aura-care:help-requests-updated'));
    }
  },

  async acknowledgeHelpRequest(
    requestId: string,
    counselorId: string = AUTHORIZED_COUNSELLOR.id,
    counselorName: string = 'Nousheen',
    notificationId?: string
  ): Promise<{ success: boolean; data?: HelpRequestItem; error?: string }> {
    const now = new Date().toISOString();

    // 1. Server API
    try {
      await fetch(`/api/help-requests/${encodeURIComponent(requestId)}/acknowledge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          counselorId,
          counselorName,
          acknowledgedAt: now,
          notificationId
        })
      });
    } catch (e) {}

    // 2. Supabase
    try {
      await supabase.from('help_requests').update({
        counselor_acknowledged: true,
        acknowledged_at: now,
        acknowledged_by: counselorName
      }).eq('id', requestId);
    } catch (e) {
      console.warn('Supabase acknowledgeHelpRequest notice:', e);
    }

    // 3. Update LocalStorage
    const stored = getStoredHelpRequests();
    let updatedItem: HelpRequestItem | undefined;
    const updated = stored.map(r => {
      if (r.id === requestId) {
        updatedItem = {
          ...r,
          counselorAcknowledged: true,
          counselorNotified: true,
          acknowledgedAt: now,
          acknowledgedBy: counselorName,
          counselorId
        };
        return updatedItem;
      }
      return r;
    });
    saveStoredHelpRequests(updated);

    // 4. Update notification cache
    try {
      const notifs = JSON.parse(localStorage.getItem('aura_managed_notifications') || '[]');
      const updatedNotifs = notifs.map((n: any) => {
        if (n.requestId === requestId || n.helpRequestId === requestId || (notificationId && n.id === notificationId)) {
          return { ...n, acknowledged: true, acknowledgedAt: now, acknowledgedBy: counselorName, read: true };
        }
        return n;
      });
      localStorage.setItem('aura_managed_notifications', JSON.stringify(updatedNotifs));
    } catch (e) {}

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('aura-care:notifications-updated'));
      window.dispatchEvent(new CustomEvent('aura-care:help-requests-updated', { detail: updatedItem }));
    }

    return { success: true, data: updatedItem };
  },

  async getRequestsForVictim(victimUserId: string): Promise<HelpRequestItem[]> {
    const list: HelpRequestItem[] = [];
    const seenIds = new Set<string>();

    // 1. Server API
    try {
      const res = await fetch(`/api/help-requests?victimUserId=${encodeURIComponent(victimUserId)}`);
      if (res.ok) {
        const json = await res.json();
        if (json.data && Array.isArray(json.data)) {
          json.data.forEach((r: any) => {
            if (!seenIds.has(r.id)) {
              seenIds.add(r.id);
              list.push({
                id: r.id,
                victimUserId: r.victimUserId || r.victim_user_id,
                victimName: r.victimName || r.victim_name,
                supportType: r.supportType || r.support_type,
                supportLabel: r.supportLabel || r.support_label,
                icon: r.icon || '🛡️',
                priority: r.priority || 'normal',
                status: normalizeStatus(r.status),
                requestedAt: r.requestedAt || r.requested_at,
                notes: r.notes,
                counselorId: r.counselorId || r.counselor_id,
                notificationStatus: r.notificationStatus || (r.counselorNotified ? 'DELIVERED' : 'PENDING'),
                counselorNotified: r.counselorNotified ?? (r.notificationStatus === 'DELIVERED'),
                counselorAcknowledged: Boolean(r.counselorAcknowledged ?? r.counsellor_acknowledged),
                acknowledgedAt: r.acknowledgedAt || r.acknowledged_at,
                acknowledgedBy: r.acknowledgedBy || r.acknowledged_by,
                reviewedAt: r.reviewedAt || r.reviewed_at,
                reviewedBy: r.reviewedBy || r.reviewed_by,
                resolvedAt: r.resolvedAt || r.resolved_at
              });
            }
          });
        }
      }
    } catch (e) {}

    // 2. Supabase
    try {
      const { data, error } = await supabase.from('help_requests')
        .select('*')
        .eq('victim_user_id', victimUserId)
        .order('requested_at', { ascending: false });
      if (!error && data) {
        data.forEach((r: any) => {
          if (!seenIds.has(r.id)) {
            seenIds.add(r.id);
            list.push({
              id: r.id,
              victimUserId: r.victim_user_id,
              victimName: r.victim_name,
              supportType: r.support_type,
              supportLabel: r.support_label,
              icon: r.icon,
              priority: r.priority,
              status: normalizeStatus(r.status),
              requestedAt: r.requested_at,
              notes: r.notes,
              counselorId: r.counselor_id || AUTHORIZED_COUNSELLOR.id,
              notificationStatus: r.counselor_notified ? 'DELIVERED' : 'PENDING',
              counselorNotified: Boolean(r.counselor_notified),
              counselorAcknowledged: Boolean(r.counselor_acknowledged || r.counsellor_acknowledged),
              acknowledgedAt: r.acknowledged_at,
              acknowledgedBy: r.acknowledged_by,
              reviewedAt: r.reviewed_at,
              reviewedBy: r.reviewed_by,
              resolvedAt: r.resolved_at
            });
          }
        });
      }
    } catch (e) {
      console.warn('Supabase getRequestsForVictim notice:', e);
    }

    // 3. Local Storage fallback
    const stored = getStoredHelpRequests().filter(r => r.victimUserId === victimUserId);
    stored.forEach(r => {
      if (!seenIds.has(r.id)) {
        seenIds.add(r.id);
        list.push({
          ...r,
          status: normalizeStatus(r.status),
          notificationStatus: r.notificationStatus || (r.counselorNotified ? 'DELIVERED' : 'PENDING'),
          counselorNotified: r.counselorNotified ?? (r.notificationStatus === 'DELIVERED'),
          counselorAcknowledged: Boolean(r.counselorAcknowledged),
          acknowledgedAt: r.acknowledgedAt,
          acknowledgedBy: r.acknowledgedBy
        });
      }
    });

    return list.sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
  },

  async getRequestsForCounselor(counselorId: string = AUTHORIZED_COUNSELLOR.id): Promise<HelpRequestItem[]> {
    const list: HelpRequestItem[] = [];
    const seenIds = new Set<string>();

    // 1. Server API
    try {
      const res = await fetch(`/api/help-requests?counselorId=${encodeURIComponent(counselorId)}`);
      if (res.ok) {
        const json = await res.json();
        if (json.data && Array.isArray(json.data)) {
          json.data.forEach((r: any) => {
            if (!seenIds.has(r.id)) {
              seenIds.add(r.id);
              list.push({
                id: r.id,
                victimUserId: r.victimUserId || r.victim_user_id,
                victimName: r.victimName || r.victim_name,
                supportType: r.supportType || r.support_type,
                supportLabel: r.supportLabel || r.support_label,
                icon: r.icon || '🛡️',
                priority: r.priority || 'normal',
                status: normalizeStatus(r.status),
                requestedAt: r.requestedAt || r.requested_at,
                notes: r.notes,
                counselorId: r.counselorId || r.counselor_id || counselorId,
                notificationStatus: r.notificationStatus || (r.counselorNotified ? 'DELIVERED' : 'PENDING'),
                counselorNotified: r.counselorNotified ?? (r.notificationStatus === 'DELIVERED'),
                counselorAcknowledged: Boolean(r.counselorAcknowledged ?? r.counsellor_acknowledged),
                acknowledgedAt: r.acknowledgedAt || r.acknowledged_at,
                acknowledgedBy: r.acknowledgedBy || r.acknowledged_by,
                reviewedAt: r.reviewedAt || r.reviewed_at,
                reviewedBy: r.reviewedBy || r.reviewed_by,
                resolvedAt: r.resolvedAt || r.resolved_at
              });
            }
          });
        }
      }
    } catch (e) {}

    // 2. Supabase
    try {
      const timeoutPromise = new Promise<{ data: any[] | null; error: any }>((resolve) => 
        setTimeout(() => resolve({ data: null, error: 'timeout' }), 1500)
      );
      const queryPromise = supabase.from('help_requests')
        .select('*')
        .order('requested_at', { ascending: false });

      const { data, error } = await Promise.race([queryPromise, timeoutPromise]);
      if (!error && data && Array.isArray(data)) {
        data.forEach((r: any) => {
          if (!seenIds.has(r.id)) {
            seenIds.add(r.id);
            list.push({
              id: r.id,
              victimUserId: r.victim_user_id,
              victimName: r.victim_name,
              supportType: r.support_type,
              supportLabel: r.support_label,
              icon: r.icon,
              priority: r.priority,
              status: normalizeStatus(r.status),
              requestedAt: r.requested_at,
              notes: r.notes,
              counselorId: r.counselor_id || counselorId,
              notificationStatus: r.counselor_notified ? 'DELIVERED' : 'PENDING',
              counselorNotified: Boolean(r.counselor_notified),
              counselorAcknowledged: Boolean(r.counselor_acknowledged || r.counsellor_acknowledged),
              acknowledgedAt: r.acknowledged_at,
              acknowledgedBy: r.acknowledged_by,
              reviewedAt: r.reviewed_at,
              reviewedBy: r.reviewed_by,
              resolvedAt: r.resolved_at
            });
          }
        });
      }
    } catch (e) {
      console.warn('Supabase getRequestsForCounselor notice:', e);
    }

    // 3. Local Storage fallback
    const stored = getStoredHelpRequests();
    stored.forEach(r => {
      if (!seenIds.has(r.id)) {
        seenIds.add(r.id);
        list.push({
          ...r,
          status: normalizeStatus(r.status),
          notificationStatus: r.notificationStatus || (r.counselorNotified ? 'DELIVERED' : 'PENDING'),
          counselorNotified: r.counselorNotified ?? (r.notificationStatus === 'DELIVERED'),
          counselorAcknowledged: Boolean(r.counselorAcknowledged),
          acknowledgedAt: r.acknowledgedAt,
          acknowledgedBy: r.acknowledgedBy
        });
      }
    });

    return list.sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
  }
};
