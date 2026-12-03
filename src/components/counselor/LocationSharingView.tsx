import React, { useState, useEffect } from 'react';
import { 
  MapPin, 
  ExternalLink, 
  RefreshCw, 
  Search, 
  ShieldCheck, 
  Clock, 
  XCircle, 
  Compass, 
  FolderOpen
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { locationService } from '../../services/locationService';
import { VictimLocationShare, CaseItem } from '../../types';
import { AUTHORIZED_COUNSELLOR } from '../../config/authorizedAccounts';

interface LocationSharingViewProps {
  onSelectCase?: (caseItem: CaseItem) => void;
}

export const LocationSharingView: React.FC<LocationSharingViewProps> = ({ onSelectCase }) => {
  const { user } = useAuth();
  const { currentUser, cases } = useApp();
  const counselorId = user?.id || currentUser.id || AUTHORIZED_COUNSELLOR.id;

  const [shares, setShares] = useState<VictimLocationShare[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [filter, setFilter] = useState<'all' | 'active' | 'stopped'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const loadData = async () => {
    try {
      setLoading(true);
      const items = await locationService.getLocationSharesForCounselor(counselorId);
      setShares(items);
    } catch (e) {
      console.error('Error loading counselor location shares:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;

    const fetchSafe = async () => {
      try {
        const items = await locationService.getLocationSharesForCounselor(counselorId);
        if (isMounted) {
          setShares(items);
          setLoading(false);
        }
      } catch (e) {
        console.warn('Location poll notice:', e);
      }
    };

    fetchSafe();
    const interval = setInterval(fetchSafe, 4000);

    const handleLocationUpdate = () => {
      if (isMounted) fetchSafe();
    };
    window.addEventListener('aura-care:location-updated', handleLocationUpdate);

    return () => {
      isMounted = false;
      clearInterval(interval);
      window.removeEventListener('aura-care:location-updated', handleLocationUpdate);
    };
  }, [counselorId]);

  const handleOpenCase = (share: VictimLocationShare) => {
    const targetCaseId = share.caseId || (share.victimName ? `CASE-${share.victimName.toUpperCase()}-01` : 'CASE-AYESHA-01');
    const foundCase = cases.find(c => 
      c.id === targetCaseId || 
      c.victimAlias === share.victimName || 
      (c as any).victimName === share.victimName || 
      (c as any).victimUserId === share.victimUserId
    ) || cases[0];

    if (onSelectCase && foundCase) {
      onSelectCase(foundCase);
    } else {
      window.dispatchEvent(new CustomEvent('aura-care:open-case', {
        detail: {
          caseId: targetCaseId,
          victimId: share.victimUserId,
          victimName: share.victimName
        }
      }));
    }
  };

  const activeCount = shares.filter(s => s.isActive).length;
  const stoppedCount = shares.filter(s => !s.isActive).length;
  const highAccuracyCount = shares.filter(s => (s.accuracyMeters || 0) <= 25 && (s.accuracyMeters || 0) > 0).length;

  const filteredShares = shares.filter(s => {
    if (filter === 'active' && !s.isActive) return false;
    if (filter === 'stopped' && s.isActive) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = (s.victimName || '').toLowerCase().includes(q);
      const matchCase = (s.caseId || '').toLowerCase().includes(q);
      const matchId = (s.victimUserId || '').toLowerCase().includes(q);
      if (!matchName && !matchCase && !matchId) return false;
    }

    return true;
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 rounded-3xl p-6 md:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-blue-500/20 via-indigo-500/10 to-transparent pointer-events-none" />
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-500/20 backdrop-blur-md border border-blue-400/30 flex items-center justify-center text-blue-300 shadow-inner">
                <MapPin className="w-6 h-6 text-blue-400 animate-bounce" />
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="text-2xl font-black tracking-tight text-white">📍 Location Sharing Queue</h1>
                  {activeCount > 0 ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-500/30 border border-emerald-400/40 text-emerald-300 animate-pulse">
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      {activeCount} ACTIVE SHARE{activeCount > 1 ? 'S' : ''}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-800/80 border border-slate-700 text-slate-400">
                      0 ACTIVE SHARES
                    </span>
                  )}
                </div>
                <p className="text-xs text-blue-200/80 mt-1 max-w-2xl">
                  Dedicated monitoring queue for voluntary, consent-based victim GPS coordinates. Strictly scoped to assigned cases with explicit privacy protections.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2.5 bg-blue-600/80 hover:bg-blue-600 active:scale-95 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-md backdrop-blur-xs transition-all cursor-pointer border border-blue-400/30"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Queue</span>
            </button>
          </div>
        </div>

        {/* Quick KPI Metric Chips */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/10 text-xs">
          <div className="bg-white/5 backdrop-blur-xs rounded-xl p-3 border border-white/10">
            <span className="text-blue-200/70 text-[11px] block">🟢 Active Shares</span>
            <span className="text-xl font-black text-emerald-300 mt-0.5 block">{activeCount}</span>
            <span className="text-[10px] text-blue-200/50">Live Coordinates Active</span>
          </div>

          <div className="bg-white/5 backdrop-blur-xs rounded-xl p-3 border border-white/10">
            <span className="text-blue-200/70 text-[11px] block">⚪ Stopped Shares</span>
            <span className="text-xl font-black text-slate-300 mt-0.5 block">{stoppedCount}</span>
            <span className="text-[10px] text-blue-200/50">Historical Log Kept</span>
          </div>

          <div className="bg-white/5 backdrop-blur-xs rounded-xl p-3 border border-white/10">
            <span className="text-blue-200/70 text-[11px] block">🎯 High Accuracy (≤25m)</span>
            <span className="text-xl font-black text-blue-300 mt-0.5 block">{highAccuracyCount}</span>
            <span className="text-[10px] text-blue-200/50">Precise Geolocation</span>
          </div>

          <div className="bg-white/5 backdrop-blur-xs rounded-xl p-3 border border-white/10">
            <span className="text-blue-200/70 text-[11px] block">🛡️ Privacy Protocol</span>
            <span className="text-xl font-black text-white mt-0.5 block">100% Consent</span>
            <span className="text-[10px] text-blue-200/50">No Background Tracking</span>
          </div>
        </div>
      </div>

      {/* Privacy Notice Card */}
      <div className="bg-blue-50/80 border border-blue-200 rounded-2xl p-4 text-xs text-blue-950 flex items-start gap-3 shadow-xs">
        <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="font-bold text-blue-950">Strict Privacy & Explicit Consent Policy</p>
          <p className="text-blue-800 leading-relaxed">
            Victims explicitly control their location sharing toggle. When a victim selects <em>"Stop Sharing"</em>, the live transmission immediately ceases. Inactive records show the last known historical timestamp and never imply ongoing surveillance.
          </p>
        </div>
      </div>

      {/* Filters and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        {/* Tab Filters */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              filter === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Records ({shares.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('active')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              filter === 'active'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Active ({activeCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setFilter('stopped')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              filter === 'stopped'
                ? 'bg-slate-700 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-slate-400" />
            <span>Stopped ({stoppedCount})</span>
          </button>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by victim or case ID..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
          />
        </div>
      </div>

      {/* Share Cards Grid */}
      {filteredShares.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3 shadow-xs">
          <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
            <Compass className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-800">No Location Shares Found</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {filter === 'active' 
              ? 'None of your assigned victims are currently sharing their live location.'
              : filter === 'stopped'
              ? 'No stopped location records in history.'
              : 'No location sharing records available for your assigned caseload.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredShares.map((share) => {
            const isShareActive = Boolean(share.isActive);
            const accuracy = share.accuracyMeters ? Math.round(share.accuracyMeters) : null;
            const mapUrl = `https://www.google.com/maps?q=${share.latitude},${share.longitude}`;

            return (
              <div
                key={share.id}
                className={`bg-white rounded-2xl border transition-all duration-200 p-5 space-y-4 shadow-xs relative overflow-hidden ${
                  isShareActive
                    ? 'border-emerald-300 ring-2 ring-emerald-500/10 hover:shadow-md'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                {/* Status Bar */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-slate-950 uppercase tracking-tight">
                      {share.victimName || 'Ayesha'}
                    </span>
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200">
                      {share.caseId || 'CASE-AYESHA-01'}
                    </span>
                  </div>

                  {isShareActive ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 border border-emerald-300">
                      <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                      🟢 Active Location Sharing
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
                      <span className="w-2 h-2 rounded-full bg-slate-400" />
                      ⚪ Location Sharing Stopped
                    </span>
                  )}
                </div>

                {/* Coordinates & Accuracy Details Grid */}
                <div className="grid grid-cols-2 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                  <div>
                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                      Latitude
                    </span>
                    <span className="font-mono font-bold text-slate-800 text-[13px] mt-0.5 block">
                      {Number(share.latitude).toFixed(6)}°
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                      Longitude
                    </span>
                    <span className="font-mono font-bold text-slate-800 text-[13px] mt-0.5 block">
                      {Number(share.longitude).toFixed(6)}°
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                      GPS Accuracy
                    </span>
                    <span className="font-bold text-slate-800 text-xs mt-0.5 block">
                      {accuracy ? `±${accuracy} meters` : 'Standard Network GPS'}
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                      Consent Status
                    </span>
                    <span className="font-bold text-blue-700 text-xs mt-0.5 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                      <span>Explicit Consent</span>
                    </span>
                  </div>
                </div>

                {/* Timestamps */}
                <div className="space-y-1 text-[11px] text-slate-500 pt-1">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      Shared at: <strong>{new Date(share.sharedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</strong>
                    </span>
                  </div>
                  {!isShareActive && share.stoppedAt && (
                    <div className="flex items-center gap-1.5 text-slate-500">
                      <XCircle className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        Stopped at: <strong>{new Date(share.stoppedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</strong>
                      </span>
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                  <a
                    href={mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-98 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer"
                  >
                    <MapPin className="w-4 h-4" />
                    <span>📍 Open Location</span>
                    <ExternalLink className="w-3.5 h-3.5 ml-0.5 opacity-80" />
                  </a>

                  <button
                    type="button"
                    onClick={() => handleOpenCase(share)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer border border-slate-200"
                  >
                    <FolderOpen className="w-4 h-4 text-slate-500" />
                    <span>Open Case File</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
