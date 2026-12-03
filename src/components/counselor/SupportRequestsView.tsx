import React, { useState, useEffect } from 'react';
import { 
  LifeBuoy, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  ShieldAlert, 
  Search, 
  RefreshCw, 
  ChevronRight, 
  UserCheck, 
  HeartHandshake,
  CheckCheck,
  ShieldCheck,
  MessageSquare
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { helpRequestService } from '../../services/helpRequestService';
import { HelpRequestItem, CaseItem } from '../../types';

interface SupportRequestsViewProps {
  onSelectCase?: (caseItem: CaseItem) => void;
}

export const SupportRequestsView: React.FC<SupportRequestsViewProps> = ({ onSelectCase }) => {
  const { cases, currentUser } = useApp();
  const { session } = useAuth();
  
  const [requests, setRequests] = useState<HelpRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'acknowledged' | 'high_priority'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [acknowledgingId, setAcknowledgingId] = useState<string | null>(null);

  const effectiveCounselorId = session?.user?.id || currentUser.id || '1374e290-383d-4e4f-bab3-642f610e84da';
  const counselorName = currentUser.name || 'Nousheen';

  const loadRequests = async () => {
    try {
      const data = await helpRequestService.getRequestsForCounselor(effectiveCounselorId);
      setRequests(data);
    } catch (e) {
      console.error('Error loading support requests:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();

    const handleUpdate = () => loadRequests();
    window.addEventListener('aura-care:help-requests-updated', handleUpdate);
    window.addEventListener('aura-care:notifications-updated', handleUpdate);
    const pollInterval = setInterval(loadRequests, 3000);

    return () => {
      window.removeEventListener('aura-care:help-requests-updated', handleUpdate);
      window.removeEventListener('aura-care:notifications-updated', handleUpdate);
      clearInterval(pollInterval);
    };
  }, [effectiveCounselorId]);

  const handleAcknowledge = async (requestId: string) => {
    setAcknowledgingId(requestId);
    try {
      // Optimistic update
      setRequests(prev => prev.map(r => r.id === requestId ? {
        ...r,
        counselorAcknowledged: true,
        counselorNotified: true,
        acknowledgedAt: new Date().toISOString(),
        acknowledgedBy: counselorName
      } : r));

      await helpRequestService.acknowledgeHelpRequest(requestId, effectiveCounselorId, counselorName);
      await loadRequests();
    } catch (e) {
      console.error('Error acknowledging request:', e);
    } finally {
      setAcknowledgingId(null);
    }
  };

  const handleOpenCase = (req: HelpRequestItem) => {
    const targetCaseId = req.victimName ? `CASE-${req.victimName.toUpperCase()}-01` : 'CASE-AYESHA-01';
    const foundCase = cases.find(c => c.id === targetCaseId || c.victimAlias === req.victimName || (c as any).victimName === req.victimName || (c as any).victimUserId === req.victimUserId) || cases[0];
    if (onSelectCase && foundCase) {
      onSelectCase(foundCase);
    } else {
      window.dispatchEvent(new CustomEvent('aura-care:open-case', {
        detail: {
          caseId: targetCaseId,
          victimId: req.victimUserId,
          victimName: req.victimName,
          helpRequestId: req.id,
          supportType: req.supportType
        }
      }));
    }
  };

  const pendingCount = requests.filter(r => !r.counselorAcknowledged).length;
  const acknowledgedCount = requests.filter(r => r.counselorAcknowledged).length;
  const highPriorityCount = requests.filter(r => r.priority === 'high' || r.supportType === 'witness_protection' || r.supportType === 'relocation_support').length;

  const filteredRequests = requests.filter(r => {
    // Filter tab
    if (filter === 'pending' && r.counselorAcknowledged) return false;
    if (filter === 'acknowledged' && !r.counselorAcknowledged) return false;
    if (filter === 'high_priority') {
      const isHigh = r.priority === 'high' || r.supportType === 'witness_protection' || r.supportType === 'relocation_support';
      if (!isHigh) return false;
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = (r.victimName || '').toLowerCase().includes(q);
      const matchType = (r.supportLabel || r.supportType || '').toLowerCase().includes(q);
      const matchNotes = (r.notes || '').toLowerCase().includes(q);
      const matchId = (r.id || '').toLowerCase().includes(q);
      if (!matchName && !matchType && !matchNotes && !matchId) return false;
    }

    return true;
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Header & Overview Stats */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-rose-600 shadow-xs">
            <LifeBuoy className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Support Requests Queue</h1>
              {pendingCount > 0 ? (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-600 text-white shadow-xs animate-pulse">
                  {pendingCount} Pending Action
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                  All Requests Acknowledged ✓
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
              Dedicated complainant and victim assistance queue. Acknowledge incoming support requests individually to notify victims and document casework intervention.
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            setLoading(true);
            loadRequests();
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors shrink-0 cursor-pointer self-start md:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Queue</span>
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div 
          onClick={() => setFilter('pending')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            filter === 'pending' 
              ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-300 shadow-xs' 
              : 'bg-white border-slate-200 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-800">Waiting for Counselor</span>
            <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">{pendingCount}</div>
          <span className="text-[11px] text-amber-700 font-medium">Unacknowledged requests requiring attention</span>
        </div>

        <div 
          onClick={() => setFilter('acknowledged')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            filter === 'acknowledged' 
              ? 'bg-emerald-50 border-emerald-400 ring-2 ring-emerald-300 shadow-xs' 
              : 'bg-white border-slate-200 hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">Case Notified ✓</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700">
              <CheckCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">{acknowledgedCount}</div>
          <span className="text-[11px] text-emerald-700 font-medium">Successfully notified & active in casework</span>
        </div>

        <div 
          onClick={() => setFilter('high_priority')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            filter === 'high_priority' 
              ? 'bg-rose-50 border-rose-400 ring-2 ring-rose-300 shadow-xs' 
              : 'bg-white border-slate-200 hover:border-rose-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-rose-800">High Priority / Threat</span>
            <div className="w-8 h-8 rounded-xl bg-rose-100 flex items-center justify-center text-rose-700">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">{highPriorityCount}</div>
          <span className="text-[11px] text-rose-700 font-medium">Witness protection, relocation, medical</span>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
          <button
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              filter === 'all' 
                ? 'bg-slate-900 text-white shadow-xs' 
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            All ({requests.length})
          </button>
          <button
            onClick={() => setFilter('pending')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
              filter === 'pending' 
                ? 'bg-amber-600 text-white shadow-xs' 
                : 'text-amber-700 bg-amber-50 hover:bg-amber-100'
            }`}
          >
            <span>Waiting for Counselor</span>
            {pendingCount > 0 && (
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${filter === 'pending' ? 'bg-amber-900 text-white' : 'bg-amber-200 text-amber-900'}`}>
                {pendingCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setFilter('acknowledged')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              filter === 'acknowledged' 
                ? 'bg-emerald-600 text-white shadow-xs' 
                : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
            }`}
          >
            Case Notified ({acknowledgedCount})
          </button>
          <button
            onClick={() => setFilter('high_priority')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              filter === 'high_priority' 
                ? 'bg-rose-600 text-white shadow-xs' 
                : 'text-rose-700 bg-rose-50 hover:bg-rose-100'
            }`}
          >
            High Priority ({highPriorityCount})
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search victim, type, notes..."
            className="w-full text-xs pl-9 pr-3 py-2 rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-slate-900 bg-slate-50/50"
          />
        </div>
      </div>

      {/* Support Request Cards List */}
      {filteredRequests.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <LifeBuoy className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-800">No support requests found</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {searchQuery 
              ? 'No requests matched your search query. Try adjusting your keywords.'
              : filter === 'pending'
              ? 'Great! All complainant support requests are acknowledged.'
              : 'There are currently no support requests in this view.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRequests.map((req) => {
            const isHighPriority = req.priority === 'high' || req.supportType === 'witness_protection' || req.supportType === 'relocation_support';
            const isAcknowledged = req.counselorAcknowledged;
            const requestedTimeStr = new Date(req.requestedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
            const ackTimeStr = req.acknowledgedAt ? new Date(req.acknowledgedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : undefined;

            return (
              <div 
                key={req.id}
                className={`bg-white rounded-2xl border-2 transition-all shadow-xs overflow-hidden ${
                  !isAcknowledged 
                    ? isHighPriority
                      ? 'border-rose-400 ring-2 ring-rose-200/60 bg-rose-50/10'
                      : 'border-blue-400 ring-2 ring-blue-200/60 bg-blue-50/10'
                    : 'border-slate-200'
                }`}
              >
                <div className="p-5 space-y-4">
                  {/* Card Top Row: Category + Status */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-3">
                      <div className={`p-2.5 rounded-xl shrink-0 text-xl ${
                        isHighPriority ? 'bg-rose-100 text-rose-700' : 'bg-blue-100 text-blue-700'
                      }`}>
                        {req.icon || '🛡️'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-sm text-slate-900">{req.supportLabel}</span>
                          <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                            isHighPriority 
                              ? 'bg-rose-100 text-rose-800 border border-rose-300 animate-pulse' 
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}>
                            {isHighPriority ? 'HIGH PRIORITY' : 'Standard Support'}
                          </span>
                          {!isAcknowledged && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-600 text-white shadow-xs">
                              <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                              NEW REQUEST
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-slate-500 font-mono mt-0.5 block">
                          Request ID: {req.id}
                        </span>
                      </div>
                    </div>

                    {/* Status Badge */}
                    <div className="flex items-center gap-2 self-start sm:self-auto">
                      {isAcknowledged ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-2xs">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>Case Notified ✓</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs">
                          <Clock className="w-4 h-4 text-amber-600" />
                          <span>Waiting for Counselor</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Middle: Metadata & Notes */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                    <div className="space-y-1.5 bg-slate-50/80 p-3.5 rounded-xl border border-slate-100">
                      <span className="text-slate-500 font-medium block">Complainant / Victim:</span>
                      <button
                        type="button"
                        onClick={() => handleOpenCase(req)}
                        className="font-bold text-sm text-blue-700 hover:text-blue-900 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <span>{req.victimName}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-blue-500" />
                      </button>
                      <span className="text-[11px] text-slate-500 font-mono">
                        UUID: {req.victimUserId ? `${req.victimUserId.slice(0, 13)}...` : 'Assigned Case'}
                      </span>
                    </div>

                    <div className="space-y-1.5 bg-slate-50/80 p-3.5 rounded-xl border border-slate-100">
                      <span className="text-slate-500 font-medium block">Submission Details:</span>
                      <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-500" />
                        <span>{requestedTimeStr}</span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded border border-amber-200">
                        <AlertTriangle className="w-3 h-3 text-amber-600" />
                        Human Review Required
                      </span>
                    </div>

                    <div className="space-y-1.5 bg-slate-50/80 p-3.5 rounded-xl border border-slate-100">
                      <span className="text-slate-500 font-medium block">Acknowledgement State:</span>
                      {isAcknowledged ? (
                        <div className="space-y-1">
                          <span className="font-bold text-emerald-800 flex items-center gap-1">
                            <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                            Acknowledged by {req.acknowledgedBy || counselorName}
                          </span>
                          {ackTimeStr && (
                            <span className="text-[11px] text-slate-500 block font-mono">
                              At: {ackTimeStr}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="font-bold text-amber-700 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-amber-600" />
                          Pending Action from {counselorName}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Submitted Notes / Reason */}
                  {req.notes ? (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs text-slate-800">
                      <div className="flex items-center gap-1.5 text-slate-500 font-bold uppercase text-[10px] tracking-wider mb-1">
                        <MessageSquare className="w-3 h-3" />
                        <span>Complainant Submitted Note / Reason:</span>
                      </div>
                      <p className="font-medium italic text-slate-900 leading-relaxed">
                        "{req.notes}"
                      </p>
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-400 italic">
                      No additional notes provided with this support request.
                    </div>
                  )}

                  {/* Card Actions Footer */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-2 text-slate-500 text-[11px]">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Protected Survivor Casework Stream</span>
                    </div>

                    <div className="flex items-center gap-2.5 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => handleOpenCase(req)}
                        className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                      >
                        <span>Open Case File</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>

                      {isAcknowledged ? (
                        <div className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold rounded-xl shadow-xs">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>Case Notified ✓</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAcknowledge(req.id)}
                          disabled={acknowledgingId === req.id}
                          className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{acknowledgingId === req.id ? 'Notifying Case...' : 'Notify the Case'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
