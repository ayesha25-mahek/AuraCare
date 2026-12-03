import React, { useEffect, useState } from 'react';
import { 
  ShieldAlert, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  ChevronRight, 
  UserCheck, 
  Radio, 
  RefreshCw,
  Eye,
  X,
  MapPin,
  ExternalLink
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { emergencyService } from '../../services/emergencyService';
import { locationService } from '../../services/locationService';
import { EmergencyHelpRequest, EmergencyRequestStatus, CaseItem, VictimLocationShare } from '../../types';
import { findAuthorizedVictimById } from '../../config/authorizedAccounts';
import { INITIAL_CASES } from '../../data/mockData';

interface EmergencyMonitoringPanelProps {
  onSelectCase?: (caseItem: CaseItem, emergencyReq?: EmergencyHelpRequest) => void;
  cases?: CaseItem[];
}

export const EmergencyMonitoringPanel: React.FC<EmergencyMonitoringPanelProps> = ({ onSelectCase, cases = [] }) => {
  const { user } = useAuth();
  const { currentUser, cases: appCases, setSelectedCaseId } = useApp();
  const counselorId = user?.id || currentUser.id;

  const [requests, setRequests] = useState<EmergencyHelpRequest[]>([]);
  const [victimLocations, setVictimLocations] = useState<Record<string, VictimLocationShare | null>>({});
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadRequests = async () => {
    try {
      const items = await emergencyService.getAllEmergencyRequests(counselorId);
      setRequests(items);
      loadLocationsForRequests(items);
    } catch (err) {
      console.warn('Emergency requests load error:', err);
    }
  };

  const loadLocationsForRequests = async (items: EmergencyHelpRequest[]) => {
    const victimIds = Array.from(new Set(items.map(i => i.victimUserId).filter(Boolean)));
    const locMap: Record<string, VictimLocationShare | null> = {};
    for (const vid of victimIds) {
      try {
        const share = await locationService.getLatestVictimLocation(vid);
        locMap[vid] = share;
        const authV = findAuthorizedVictimById(vid);
        if (authV) {
          locMap[authV.id] = share;
          locMap[authV.name] = share;
          locMap[authV.caseId] = share;
        }
      } catch {}
    }
    setVictimLocations(prev => ({ ...prev, ...locMap }));
  };

  useEffect(() => {
    let isMounted = true;
    const fetchSafe = async () => {
      try {
        const items = await emergencyService.getAllEmergencyRequests(counselorId);
        if (isMounted) {
          setRequests(items);
          loadLocationsForRequests(items);
        }
      } catch (e) {
        console.warn('Safe poll notice:', e);
      }
    };

    fetchSafe();
    const interval = setInterval(fetchSafe, 10000);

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

  const handleUpdateStatus = async (requestId: string, newStatus: EmergencyRequestStatus) => {
    if (updatingId) return; // Prevent concurrent requests & double clicks
    setUpdatingId(requestId);
    setErrorMessage(null);

    try {
      // 1. Optimistic instant local UI response (guarantees 0ms UI freeze)
      setRequests(prev => prev.map(r => r.id === requestId ? { ...r, status: newStatus } : r));

      // 2. Perform single atomic update with timeout protection
      await emergencyService.updateEmergencyStatus(requestId, newStatus, counselorId);

      // 3. Single queue reload to synchronize latest state
      const freshItems = await emergencyService.getAllEmergencyRequests(counselorId);
      setRequests(freshItems);
    } catch (err: any) {
      console.error('Failed to update emergency status:', err);
      setErrorMessage('Unable to update emergency status. Please refresh and try again.');
      // Re-sync queue from storage/network
      try {
        const fallbackItems = await emergencyService.getAllEmergencyRequests(counselorId);
        setRequests(fallbackItems);
      } catch {}
    } finally {
      setUpdatingId(null);
    }
  };

  // Robust victim case resolution matching victim_user_id, authorized registry, and alias
  const resolveCaseForRequest = (req: EmergencyHelpRequest): CaseItem | undefined => {
    const allCases = (cases && cases.length > 0) ? cases : (appCases && appCases.length > 0) ? appCases : INITIAL_CASES;

    // 1. Primary match: victim_user_id mapped via authorized accounts registry
    if (req.victimUserId) {
      const authVictim = findAuthorizedVictimById(req.victimUserId);
      if (authVictim) {
        const found = allCases.find(c => 
          (c.id && c.id.toLowerCase() === authVictim.caseId.toLowerCase()) ||
          (c.caseId && c.caseId.toLowerCase() === authVictim.caseId.toLowerCase()) ||
          (c.victimAlias && c.victimAlias.toLowerCase() === authVictim.name.toLowerCase())
        );
        if (found) return found;
      }
    }

    // 2. Secondary match: victimName against victimAlias or caseId
    if (req.victimName && req.victimName.trim() && req.victimName.toLowerCase() !== 'victim') {
      const trimmed = req.victimName.trim().toLowerCase();
      const found = allCases.find(c => 
        (c.victimAlias && c.victimAlias.toLowerCase() === trimmed) ||
        (c.id && c.id.toLowerCase() === `case-${trimmed}-01`) ||
        (c.id && c.id.toLowerCase().includes(trimmed)) ||
        (c.caseId && c.caseId.toLowerCase().includes(trimmed))
      );
      if (found) return found;
    }

    // 3. Match against case ID direct inclusion
    if (req.victimUserId) {
      const found = allCases.find(c => 
        (c.id && c.id.toLowerCase() === req.victimUserId.toLowerCase()) ||
        (c.assignedCounselorId === req.victimUserId)
      );
      if (found) return found;
    }

    return undefined;
  };

  const handleOpenCaseFile = (req: EmergencyHelpRequest) => {
    setErrorMessage(null);
    const targetCase = resolveCaseForRequest(req);

    if (targetCase) {
      if (onSelectCase) {
        onSelectCase(targetCase, req);
      }
      if (setSelectedCaseId) {
        setSelectedCaseId(targetCase.id);
      }
      window.dispatchEvent(new CustomEvent('aura-care:open-case', {
        detail: {
          caseId: targetCase.id,
          victimName: targetCase.victimAlias
        }
      }));
    } else {
      setErrorMessage('Case file could not be found for this emergency request.');
    }
  };

  const activeRequests = requests.filter(r => r.status !== 'RESOLVED' && r.status !== 'FAILED');

  const getStatusBadge = (status: EmergencyRequestStatus) => {
    switch (status) {
      case 'OPEN':
        return <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 animate-pulse">OPEN • URGENT</span>;
      case 'ACKNOWLEDGED':
        return <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-300">ACKNOWLEDGED</span>;
      case 'HUMAN_REVIEW':
        return <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">HUMAN REVIEW</span>;
      case 'RESOLVED':
        return <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">RESOLVED</span>;
      case 'FAILED':
        return <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-300">FAILED</span>;
      default:
        return <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-300">PENDING</span>;
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-rose-200 shadow-xs overflow-hidden">
      {/* PanelHeader */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-rose-50 via-rose-50/50 to-white border-b border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-xs">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-extrabold text-sm text-slate-950">Emergency Fast-Path Casework Queue</h3>
              {activeRequests.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-600 text-white animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                  {activeRequests.length} ACTIVE ALERTS
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Instant alerts sent directly without AI processing delays. Human review is strictly required.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => loadRequests()}
          className="p-2 text-slate-500 hover:text-slate-800 rounded-xl hover:bg-slate-100 transition-colors flex items-center gap-1.5 text-xs font-semibold self-start sm:self-center cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>


      {/* Content */}
      <div className="p-4 sm:p-5 space-y-4">
        {errorMessage && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button 
              type="button"
              onClick={() => setErrorMessage(null)} 
              className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              aria-label="Dismiss error"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {activeRequests.length === 0 ? (
          <div className="p-6 bg-slate-50 rounded-xl border border-slate-200 text-center space-y-1 text-xs text-slate-500">
            <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-1.5" />
            <p className="font-semibold text-slate-800">No Active Emergency Alerts</p>
            <p className="text-slate-500 text-[11px]">All immediate help requests have been triaged and resolved.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {activeRequests.map((req) => {
              const isItemUpdating = updatingId === req.id;
              const isAnyUpdating = Boolean(updatingId);

              return (
                <div 
                  key={req.id}
                  className="p-4 rounded-xl border-2 border-rose-300 bg-rose-50/40 hover:bg-rose-50/70 transition-all space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-xs font-black uppercase text-slate-950 bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-xs">
                        {req.victimName}
                      </span>
                      {getStatusBadge(req.status)}
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-600 text-white uppercase">
                        {req.priority} PRIORITY
                      </span>
                      <span className="text-[11px] font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-300 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3 text-amber-600" />
                        Human Review Required
                      </span>
                    </div>


                    <div className="text-[11px] text-slate-500 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{new Date(req.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>
                    </div>
                  </div>

                  {/* 📍 Victim Location Display */}
                  {(() => {
                    const loc = victimLocations[req.victimUserId] || (req.victimUserId ? victimLocations[findAuthorizedVictimById(req.victimUserId)?.id || ''] : null);
                    if (loc && typeof loc.latitude === 'number' && typeof loc.longitude === 'number') {
                      return (
                        <div className="p-2.5 bg-white/90 rounded-xl border border-rose-200/90 text-xs flex flex-wrap items-center justify-between gap-2 shadow-xs">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-900 flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-blue-600" />
                              <span>📍 Victim Location</span>
                            </span>
                            <span className="text-slate-600 text-[11px]">
                              Last shared: <strong>{new Date(loc.sharedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</strong>
                            </span>
                            {loc.accuracyMeters && (
                              <span className="text-slate-500 text-[10px]">
                                • Accuracy: ±{Math.round(loc.accuracyMeters)}m
                              </span>
                            )}
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              loc.isActive ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}>
                              {loc.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </div>
                          <a
                            href={`https://www.google.com/maps?q=${loc.latitude},${loc.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg text-xs transition-colors shadow-xs"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Open Location</span>
                          </a>
                        </div>
                      );
                    }
                    return (
                      <div className="p-2 bg-slate-50/90 rounded-lg border border-slate-200 text-[11px] text-slate-500 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        <span>📍 Victim Location: Location not shared</span>
                      </div>
                    );
                  })()}

                  {/* Status Lifecycle Stepper & Controls */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-rose-200/80">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-semibold text-slate-600 mr-1">Update Status:</span>
                      
                      {req.status === 'OPEN' && (
                        <button
                          type="button"
                          disabled={isAnyUpdating}
                          onClick={() => handleUpdateStatus(req.id, 'ACKNOWLEDGED')}
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold rounded-lg shadow-xs transition-colors cursor-pointer"
                        >
                          {isItemUpdating ? 'Updating...' : 'Acknowledge'}
                        </button>
                      )}

                      {(req.status === 'OPEN' || req.status === 'ACKNOWLEDGED') && (
                        <button
                          type="button"
                          disabled={isAnyUpdating}
                          onClick={() => handleUpdateStatus(req.id, 'HUMAN_REVIEW')}
                          className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold rounded-lg shadow-xs transition-colors cursor-pointer"
                        >
                          {isItemUpdating ? 'Updating...' : 'Begin Human Review'}
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isAnyUpdating}
                        onClick={() => handleUpdateStatus(req.id, 'RESOLVED')}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold rounded-lg shadow-xs transition-colors cursor-pointer"
                      >
                        {isItemUpdating ? 'Updating...' : 'Mark Resolved'}
                      </button>

                      <button
                        type="button"
                        disabled={isAnyUpdating}
                        onClick={() => handleUpdateStatus(req.id, 'FAILED')}
                        className="px-2.5 py-1.5 bg-slate-200 hover:bg-slate-300 disabled:opacity-50 disabled:cursor-not-allowed text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        {isItemUpdating ? 'Updating...' : 'Unable to Reach'}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenCaseFile(req)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer self-start sm:self-center"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Open Case File</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
