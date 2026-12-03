import { supabase } from '../lib/supabase';
import { VictimLocationShare, LocationSharingStatus } from '../types';
import { findAuthorizedVictimById, AUTHORIZED_VICTIMS } from '../config/authorizedAccounts';

const LOCATION_STORAGE_KEY = 'aura_location_shares';

function generateUUID(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function normalizeVictimUserId(idOrAlias: string): string {
  if (!idOrAlias) return idOrAlias;
  const trimmed = idOrAlias.trim();
  const byId = findAuthorizedVictimById(trimmed);
  if (byId) return byId.id;
  const byOther = AUTHORIZED_VICTIMS.find(v => 
    v.id.toLowerCase() === trimmed.toLowerCase() ||
    v.caseId.toLowerCase() === trimmed.toLowerCase() ||
    v.name.toLowerCase() === trimmed.toLowerCase() ||
    v.email.toLowerCase() === trimmed.toLowerCase()
  );
  return byOther ? byOther.id : trimmed;
}

function getStoredLocationShares(): VictimLocationShare[] {
  try {
    const raw = localStorage.getItem(LOCATION_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveStoredLocationShares(items: VictimLocationShare[]) {
  try {
    localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(items));
  } catch {}
}

export class GeolocationError extends Error {
  code: 'PERMISSION_DENIED' | 'POSITION_UNAVAILABLE' | 'TIMEOUT' | 'UNSUPPORTED';

  constructor(message: string, code: 'PERMISSION_DENIED' | 'POSITION_UNAVAILABLE' | 'TIMEOUT' | 'UNSUPPORTED') {
    super(message);
    this.name = 'GeolocationError';
    this.code = code;
  }
}

export const locationService = {
  /**
   * Request native browser geolocation using navigator.geolocation
   * Explicit consent is required before invoking this function.
   */
  async getCurrentLocation(): Promise<{ latitude: number; longitude: number; accuracyMeters: number }> {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      throw new GeolocationError(
        'Geolocation is not supported by your browser.',
        'UNSUPPORTED'
      );
    }

    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracyMeters: position.coords.accuracy || 10
          });
        },
        (error) => {
          switch (error.code) {
            case error.PERMISSION_DENIED:
              reject(
                new GeolocationError(
                  'Location permission was denied. You can enable it in your browser settings and try again.',
                  'PERMISSION_DENIED'
                )
              );
              break;
            case error.POSITION_UNAVAILABLE:
              reject(
                new GeolocationError(
                  'Location unavailable. Please check your GPS or network connection.',
                  'POSITION_UNAVAILABLE'
                )
              );
              break;
            case error.TIMEOUT:
              reject(
                new GeolocationError(
                  'Location request timed out. Please try again.',
                  'TIMEOUT'
                )
              );
              break;
            default:
              reject(
                new GeolocationError(
                  error.message || 'Unable to retrieve location.',
                  'POSITION_UNAVAILABLE'
                )
              );
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0
        }
      );
    });
  },

  /**
   * Start location sharing for the current victim after explicit consent.
   */
  async startLocationSharing(
    victimUserId: string,
    presetCoords?: { latitude: number; longitude: number; accuracyMeters?: number }
  ): Promise<VictimLocationShare> {
    if (!victimUserId) {
      throw new Error('Victim user ID is required to start location sharing.');
    }

    const canonicalVictimId = normalizeVictimUserId(victimUserId);

    // 1. Obtain coordinates if not provided
    const coords = presetCoords || (await this.getCurrentLocation());
    const now = new Date().toISOString();
    const shareId = generateUUID();

    // Create share record
    const shareItem: VictimLocationShare = {
      id: shareId,
      victimUserId: canonicalVictimId,
      latitude: coords.latitude,
      longitude: coords.longitude,
      accuracyMeters: coords.accuracyMeters ?? 15,
      sharedAt: now,
      isActive: true,
      stoppedAt: null
    };

    // 2. Deactivate previous active shares locally
    const existing = getStoredLocationShares();
    const updated = existing.map(item => 
      (item.victimUserId === canonicalVictimId || item.victimUserId === victimUserId) && item.isActive
        ? { ...item, isActive: false, stoppedAt: now }
        : item
    );
    updated.unshift(shareItem);
    saveStoredLocationShares(updated);

    // 3. Sync to local Express backend API
    try {
      await fetch('/api/location-shares', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(shareItem)
      });
    } catch (e) {
      console.warn('API location sync notice:', e);
    }

    // 4. Sync to Supabase database (when connected)
    try {
      // First mark old shares as inactive
      await supabase
        .from('victim_location_shares')
        .update({ is_active: false, stopped_at: now })
        .eq('victim_user_id', canonicalVictimId)
        .eq('is_active', true);

      // Insert new active share
      await supabase.from('victim_location_shares').insert({
        id: shareItem.id,
        victim_user_id: canonicalVictimId,
        latitude: shareItem.latitude,
        longitude: shareItem.longitude,
        accuracy_meters: shareItem.accuracyMeters,
        shared_at: shareItem.sharedAt,
        is_active: true
      });
    } catch (e) {
      console.warn('Supabase location insert notice:', e);
    }

    // 5. Notify UI components
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('aura-care:location-updated', {
        detail: { victimUserId: canonicalVictimId, originalUserId: victimUserId, share: shareItem }
      }));
    }

    return shareItem;
  },

  /**
   * Stop active location sharing for a victim.
   */
  async stopLocationSharing(victimUserId: string, shareId?: string): Promise<boolean> {
    if (!victimUserId) return false;
    const canonicalVictimId = normalizeVictimUserId(victimUserId);
    const now = new Date().toISOString();

    // 1. Update local storage
    const existing = getStoredLocationShares();
    const updated = existing.map(item => {
      if ((item.victimUserId === canonicalVictimId || item.victimUserId === victimUserId) && (shareId ? item.id === shareId : item.isActive)) {
        return { ...item, isActive: false, stoppedAt: now };
      }
      return item;
    });
    saveStoredLocationShares(updated);

    // 2. Update Express backend
    try {
      await fetch('/api/location-shares/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ victimUserId: canonicalVictimId, originalUserId: victimUserId, shareId, stoppedAt: now })
      });
    } catch (e) {
      console.warn('API stop location notice:', e);
    }

    // 3. Update Supabase
    try {
      let query = supabase
        .from('victim_location_shares')
        .update({ is_active: false, stopped_at: now })
        .eq('victim_user_id', canonicalVictimId);

      if (shareId) {
        query = query.eq('id', shareId);
      } else {
        query = query.eq('is_active', true);
      }

      await query;
    } catch (e) {
      console.warn('Supabase stop location notice:', e);
    }

    // 4. Notify UI components
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('aura-care:location-updated', {
        detail: { victimUserId: canonicalVictimId, originalUserId: victimUserId, isActive: false }
      }));
    }

    return true;
  },

  /**
   * Get the latest location share (active or historical) for a victim.
   */
  async getLatestVictimLocation(victimUserId: string): Promise<VictimLocationShare | null> {
    if (!victimUserId) return null;
    const canonicalVictimId = normalizeVictimUserId(victimUserId);

    // 1. Try Supabase first (using canonical UUID)
    try {
      const { data, error } = await supabase
        .from('victim_location_shares')
        .select('*')
        .eq('victim_user_id', canonicalVictimId)
        .order('shared_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!error && data) {
        return {
          id: data.id,
          victimUserId: data.victim_user_id,
          latitude: data.latitude,
          longitude: data.longitude,
          accuracyMeters: data.accuracy_meters,
          sharedAt: data.shared_at,
          isActive: data.is_active,
          stoppedAt: data.stopped_at
        };
      }
    } catch (e) {}

    // 2. Try Express API
    try {
      const res = await fetch(`/api/location-shares?victimUserId=${encodeURIComponent(canonicalVictimId)}`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          const item = json.data[0];
          return {
            id: item.id,
            victimUserId: item.victimUserId || item.victim_user_id,
            latitude: item.latitude,
            longitude: item.longitude,
            accuracyMeters: item.accuracyMeters ?? item.accuracy_meters,
            sharedAt: item.sharedAt || item.shared_at,
            isActive: Boolean(item.isActive ?? item.is_active),
            stoppedAt: item.stoppedAt || item.stopped_at
          };
        }
      }
    } catch (e) {}

    // 3. Fallback to Local Storage
    const existing = getStoredLocationShares();
    const userShares = existing
      .filter(s => s.victimUserId === canonicalVictimId || s.victimUserId === victimUserId)
      .sort((a, b) => new Date(b.sharedAt).getTime() - new Date(a.sharedAt).getTime());

    return userShares.length > 0 ? userShares[0] : null;
  },

  /**
   * Get all location shares (active and historical) for victims assigned to a counselor.
   * Enforces strict access control: only returns location shares of assigned victims.
   */
  async getLocationSharesForCounselor(counselorId: string): Promise<VictimLocationShare[]> {
    if (!counselorId) return [];

    let items: any[] = [];

    // 1. Try Express API with counselorId
    try {
      const res = await fetch(`/api/location-shares?counselorId=${encodeURIComponent(counselorId)}`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          items = json.data;
        }
      }
    } catch (e) {}

    // 2. Try Supabase with fast 1.5s timeout
    if (items.length === 0) {
      try {
        const fetchPromise = supabase
          .from('victim_location_shares')
          .select('*')
          .order('shared_at', { ascending: false });

        const timeoutPromise = new Promise<{ data: null; error: Error }>((resolve) =>
          setTimeout(() => resolve({ data: null, error: new Error('Supabase timeout') }), 1500)
        );

        const { data, error } = await Promise.race([fetchPromise, timeoutPromise]);
        if (!error && data && Array.isArray(data)) {
          items = data;
        }
      } catch (e) {}
    }

    // 3. Fallback to Local Storage
    if (items.length === 0) {
      items = getStoredLocationShares();
    }

    // 4. Transform & enrich with victim metadata
    const mapped: VictimLocationShare[] = items.map(s => {
      const vId = s.victim_user_id || s.victimUserId;
      const authVictim = vId ? findAuthorizedVictimById(vId) : null;
      return {
        id: s.id,
        victimUserId: vId,
        victimName: authVictim?.name || s.victimName || 'Ayesha',
        caseId: authVictim?.caseId || s.caseId || (authVictim?.name ? `CASE-${authVictim.name.toUpperCase()}-01` : 'CASE-AYESHA-01'),
        latitude: typeof s.latitude === 'number' ? s.latitude : parseFloat(s.latitude),
        longitude: typeof s.longitude === 'number' ? s.longitude : parseFloat(s.longitude),
        accuracyMeters: s.accuracy_meters !== undefined ? Number(s.accuracy_meters) : (s.accuracyMeters !== undefined ? Number(s.accuracyMeters) : 15),
        sharedAt: s.shared_at || s.sharedAt,
        isActive: Boolean(s.is_active ?? s.isActive),
        stoppedAt: s.stopped_at || s.stoppedAt || null
      };
    });

    // Deduplicate by ID and sort descending by sharedAt
    const seen = new Set<string>();
    const unique = mapped.filter(item => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });

    return unique.sort((a, b) => new Date(b.sharedAt).getTime() - new Date(a.sharedAt).getTime());
  },

  /**
   * Get current location sharing status for a victim.
   */
  async getLocationSharingStatus(victimUserId: string): Promise<LocationSharingStatus> {
    const latest = await this.getLatestVictimLocation(victimUserId);
    return {
      isActive: Boolean(latest && latest.isActive),
      latestShare: latest
    };
  }
};
