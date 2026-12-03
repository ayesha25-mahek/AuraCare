import { supabase } from '../lib/supabase';
import { EmergencyHelpRequest, EmergencyRequestStatus, NotificationItem } from '../types';
import { checkInService } from './checkInService';
import { AUTHORIZED_COUNSELLOR, findAuthorizedVictimById } from '../config/authorizedAccounts';

const EMERGENCY_STORAGE_KEY = 'aura_emergency_requests';
const DUPLICATE_COOLDOWN_MS = 30000; // 30 seconds duplicate protection

function getStoredEmergencyRequests(): EmergencyHelpRequest[] {
  try {
    const raw = localStorage.getItem(EMERGENCY_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveStoredEmergencyRequests(items: EmergencyHelpRequest[]) {
  try {
    localStorage.setItem(EMERGENCY_STORAGE_KEY, JSON.stringify(items));
  } catch {}
}

export const emergencyService = {
  async submitImmediateHelpRequest(input: {
    victimUserId: string;
    victimName: string;
    counselorId?: string;
    notes?: string;
  }): Promise<EmergencyHelpRequest> {
    const now = new Date().toISOString();
    const existing = getStoredEmergencyRequests();

    // 1. Duplicate protection check (prevent accidental double-clicks within 30s)
    const recentDuplicate = existing.find(r => 
      r.victimUserId === input.victimUserId &&
      r.status === 'OPEN' &&
      new Date(now).getTime() - new Date(r.createdAt).getTime() < DUPLICATE_COOLDOWN_MS
    );

    if (recentDuplicate) {
      return recentDuplicate;
    }

    // 2. Resolve assigned counselor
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

    const requestId = `emg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    const emergencyItem: EmergencyHelpRequest = {
      id: requestId,
      victimUserId: input.victimUserId,
      victimName: input.victimName || 'Victim',
      requestType: 'IMMEDIATE_HELP',
      priority: 'CRITICAL',
      status: 'OPEN',
      createdAt: now,
      assignedCounsellorId: counselorTargetId,
      humanReviewRequired: true,
      notes: input.notes || ''
    };

    // 3. Fast Server API Write (Independent of AI/Video)
    try {
      await fetch('/api/emergency-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(emergencyItem)
      });
    } catch (e) {}

    // 4. Fast Supabase Write
    try {
      await supabase.from('emergency_help_requests').insert({
        id: requestId,
        victim_user_id: input.victimUserId,
        victim_name: emergencyItem.victimName,
        request_type: 'IMMEDIATE_HELP',
        priority: 'CRITICAL',
        status: 'OPEN',
        created_at: now,
        assigned_counsellor_id: counselorTargetId,
        human_review_required: true,
        notes: emergencyItem.notes
      });
    } catch (e) {
      console.warn('Supabase emergency_help_requests insert notice:', e);
    }

    // 5. Local Storage Fast Persistence
    saveStoredEmergencyRequests([emergencyItem, ...existing.filter(r => r.id !== requestId)]);

    // 6. Dispatch CRITICAL Notification to Assigned Counselor
    const timeFormatted = new Date(now).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
    const notifTitle = '🔴 IMMEDIATE HELP REQUEST';
    const notifMessage = `🔴 IMMEDIATE HELP REQUEST\nVictim: ${emergencyItem.victimName}\nTime: ${timeFormatted}\nPriority: CRITICAL\nHuman review required.`;

    try {
      await checkInService.createNotification({
        recipientUserId: counselorTargetId,
        title: notifTitle,
        message: notifMessage,
        type: 'threat',
        victimUserId: input.victimUserId,
        victimName: emergencyItem.victimName,
        supportType: 'immediate_help',
        supportLabel: 'Immediate Emergency Assistance',
        priority: 'high',
        caseId: victimCaseId || (emergencyItem.victimName ? `CASE-${emergencyItem.victimName.toUpperCase()}-01` : 'CASE-AYESHA-01'),
        requiresHumanReview: true
      });
    } catch (e) {
      console.warn('Counselor immediate help notification notice:', e);
    }

    return emergencyItem;
  },

  async getEmergencyRequestsForVictim(victimUserId: string): Promise<EmergencyHelpRequest[]> {
    const list: EmergencyHelpRequest[] = [];
    const seenIds = new Set<string>();

    // 1. Server API
    try {
      const res = await fetch(`/api/emergency-requests?victimUserId=${encodeURIComponent(victimUserId)}`);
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
                requestType: 'IMMEDIATE_HELP',
                priority: 'CRITICAL',
                status: r.status || 'OPEN',
                createdAt: r.createdAt || r.created_at,
                acknowledgedAt: r.acknowledgedAt || r.acknowledged_at,
                resolvedAt: r.resolvedAt || r.resolved_at,
                assignedCounsellorId: r.assignedCounsellorId || r.assigned_counsellor_id,
                humanReviewRequired: true,
                notes: r.notes
              });
            }
          });
        }
      }
    } catch (e) {}

    // 2. Supabase
    try {
      const { data, error } = await supabase.from('emergency_help_requests')
        .select('*')
        .eq('victim_user_id', victimUserId)
        .order('created_at', { ascending: false });
      if (!error && data) {
        data.forEach(r => {
          if (!seenIds.has(r.id)) {
            seenIds.add(r.id);
            list.push({
              id: r.id,
              victimUserId: r.victim_user_id,
              victimName: r.victim_name,
              requestType: 'IMMEDIATE_HELP',
              priority: 'CRITICAL',
              status: r.status,
              createdAt: r.created_at,
              acknowledgedAt: r.acknowledged_at,
              resolvedAt: r.resolved_at,
              assignedCounsellorId: r.assigned_counsellor_id,
              humanReviewRequired: r.human_review_required,
              notes: r.notes
            });
          }
        });
      }
    } catch (e) {
      console.warn('Supabase getEmergencyRequests notice:', e);
    }

    // 3. Local Storage fallback
    const stored = getStoredEmergencyRequests().filter(r => r.victimUserId === victimUserId);
    stored.forEach(r => {
      if (!seenIds.has(r.id)) {
        seenIds.add(r.id);
        list.push(r);
      }
    });

    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async getAllEmergencyRequests(counselorId?: string): Promise<EmergencyHelpRequest[]> {
    const itemsMap = new Map<string, EmergencyHelpRequest>();

    // 1. Server API with strict 3-second timeout
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);
      const url = counselorId ? `/api/emergency-requests?counselorId=${encodeURIComponent(counselorId)}` : '/api/emergency-requests';
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        const json = await res.json();
        if (json.data && Array.isArray(json.data)) {
          json.data.forEach((r: any) => {
            itemsMap.set(r.id, {
              id: r.id,
              victimUserId: r.victimUserId || r.victim_user_id || '',
              victimName: r.victimName || r.victim_name || 'Victim',
              requestType: r.requestType || r.request_type || 'IMMEDIATE_HELP',
              priority: r.priority || 'CRITICAL',
              status: r.status || 'OPEN',
              createdAt: r.createdAt || r.created_at || new Date().toISOString(),
              acknowledgedAt: r.acknowledgedAt || r.acknowledged_at || null,
              resolvedAt: r.resolvedAt || r.resolved_at || null,
              assignedCounsellorId: r.assignedCounsellorId || r.assigned_counsellor_id || null,
              humanReviewRequired: true,
              notes: r.notes || ''
            });
          });
        }
      }
    } catch (e) {
      // Server API error or timeout - handled silently to let Supabase/local cache proceed
    }

    // 2. Supabase with strict 3-second timeout
    try {
      const supabaseQuery = supabase
        .from('emergency_help_requests')
        .select('*')
        .order('created_at', { ascending: false });

      const timeoutPromise = new Promise<{ data: null; error: Error }>((_, reject) =>
        setTimeout(() => reject(new Error('Supabase select timeout')), 3000)
      );

      const { data, error } = await Promise.race([supabaseQuery, timeoutPromise]).catch(() => ({ data: null, error: null }));
      if (!error && data && Array.isArray(data)) {
        data.forEach(r => {
          const existing = itemsMap.get(r.id);
          if (!existing) {
            itemsMap.set(r.id, {
              id: r.id,
              victimUserId: r.victim_user_id,
              victimName: r.victim_name,
              requestType: r.request_type || 'IMMEDIATE_HELP',
              priority: r.priority || 'CRITICAL',
              status: r.status,
              createdAt: r.created_at,
              acknowledgedAt: r.acknowledged_at,
              resolvedAt: r.resolved_at,
              assignedCounsellorId: r.assigned_counsellor_id,
              humanReviewRequired: r.human_review_required,
              notes: r.notes
            });
          } else {
            existing.status = r.status || existing.status;
            if (r.acknowledged_at) existing.acknowledgedAt = r.acknowledged_at;
            if (r.resolved_at) existing.resolvedAt = r.resolved_at;
          }
        });
      }
    } catch (e) {
      console.warn('Supabase getAllEmergencyRequests notice:', e);
    }

    // 3. Local Storage fallback items
    const stored = getStoredEmergencyRequests();
    stored.forEach(r => {
      const existing = itemsMap.get(r.id);
      if (!existing) {
        itemsMap.set(r.id, r);
      }
    });

    return Array.from(itemsMap.values()).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async updateEmergencyStatus(requestId: string, status: EmergencyRequestStatus, counselorId?: string): Promise<EmergencyHelpRequest> {
    const now = new Date().toISOString();
    
    // Database snake_case column updates
    const dbUpdates: any = { status };
    if (status === 'ACKNOWLEDGED' || status === 'HUMAN_REVIEW') {
      dbUpdates.acknowledged_at = now;
    }
    if (status === 'RESOLVED' || status === 'FAILED') {
      dbUpdates.resolved_at = now;
    }

    let updatedItem: EmergencyHelpRequest | null = null;
    let requestSucceeded = false;

    // 1. Direct Server API Update with 4-second timeout protection
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      const res = await fetch(`/api/emergency-requests/${encodeURIComponent(requestId)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, counselorId, ...dbUpdates }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          requestSucceeded = true;
          const r = json.data;
          updatedItem = {
            id: r.id,
            victimUserId: r.victimUserId || r.victim_user_id || '',
            victimName: r.victimName || r.victim_name || 'Victim',
            requestType: r.requestType || r.request_type || 'IMMEDIATE_HELP',
            priority: r.priority || 'CRITICAL',
            status: r.status,
            createdAt: r.createdAt || r.created_at || now,
            acknowledgedAt: r.acknowledgedAt || r.acknowledged_at,
            resolvedAt: r.resolvedAt || r.resolved_at,
            assignedCounsellorId: r.assignedCounsellorId || r.assigned_counsellor_id,
            humanReviewRequired: true,
            notes: r.notes
          };
        }
      }
    } catch (e: any) {
      console.warn('Server API update status notice:', e?.message || e);
    }

    // 2. Direct Supabase Update with strict 3-second timeout
    try {
      const supabaseQuery = supabase
        .from('emergency_help_requests')
        .update(dbUpdates)
        .eq('id', requestId)
        .select('*');

      const timeoutPromise = new Promise<{ data: null; error: Error }>((_, reject) =>
        setTimeout(() => reject(new Error('Supabase update timeout')), 3000)
      );

      const { data, error } = await Promise.race([supabaseQuery, timeoutPromise]).catch(() => ({ data: null, error: null }));
      if (!error && data && data.length > 0) {
        requestSucceeded = true;
        const row = data[0];
        if (!updatedItem) {
          updatedItem = {
            id: row.id,
            victimUserId: row.victim_user_id,
            victimName: row.victim_name,
            requestType: row.request_type,
            priority: row.priority,
            status: row.status,
            createdAt: row.created_at,
            acknowledgedAt: row.acknowledged_at,
            resolvedAt: row.resolved_at,
            assignedCounsellorId: row.assigned_counsellor_id,
            humanReviewRequired: row.human_review_required,
            notes: row.notes
          };
        }
      }
    } catch (e: any) {
      console.warn('Supabase update status notice:', e?.message || e);
    }

    // If both failed or timed out, throw clear user-facing error
    if (!requestSucceeded && !updatedItem) {
      throw new Error('Unable to update emergency status. Please refresh and try again.');
    }

    // 3. Local Storage Synchronous Cache Update
    const stored = getStoredEmergencyRequests();
    const updated = stored.map(r => r.id === requestId ? { 
      ...r, 
      ...dbUpdates, 
      acknowledgedAt: dbUpdates.acknowledged_at || r.acknowledgedAt, 
      resolvedAt: dbUpdates.resolved_at || r.resolvedAt 
    } : r);
    saveStoredEmergencyRequests(updated);

    return updatedItem || {
      id: requestId,
      victimUserId: '',
      victimName: '',
      requestType: 'IMMEDIATE_HELP',
      priority: 'CRITICAL',
      status,
      createdAt: now,
      acknowledgedAt: dbUpdates.acknowledged_at,
      resolvedAt: dbUpdates.resolved_at,
      humanReviewRequired: true
    };
  }
};
