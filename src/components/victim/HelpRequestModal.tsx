import React, { useState, useEffect } from 'react';
import { 
  X, 
  ShieldAlert, 
  CheckCircle2, 
  Clock, 
  Send, 
  ShieldCheck, 
  UserCheck, 
  LifeBuoy, 
  AlertTriangle,
  History,
  PlusCircle,
  RefreshCw,
  FileText
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { helpRequestService, SUPPORT_OPTIONS } from '../../services/helpRequestService';
import { HelpRequestItem, VictimSupportType } from '../../types';

interface HelpRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (request: HelpRequestItem) => void;
  initialTab?: 'new' | 'history';
}

export const HelpRequestModal: React.FC<HelpRequestModalProps> = ({ 
  isOpen, 
  onClose, 
  onSuccess,
  initialTab = 'new' 
}) => {
  const { currentUser } = useApp();
  const { user, session } = useAuth();
  
  const [activeTab, setActiveTab] = useState<'new' | 'history'>(initialTab);
  const [selectedType, setSelectedType] = useState<VictimSupportType>('counselling');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [requestsList, setRequestsList] = useState<HelpRequestItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [lastSubmitted, setLastSubmitted] = useState<HelpRequestItem | null>(null);

  const authUserId = user?.id || session?.user?.id || currentUser.id;
  const counselorName = currentUser.counselorName || 'Nousheen (Counselor)';

  const loadRequests = async () => {
    if (!authUserId) return;
    try {
      setLoadingHistory(true);
      const items = await helpRequestService.getRequestsForVictim(authUserId);
      setRequestsList(items);
    } catch (err) {
      console.warn('Error loading help requests in modal:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (isOpen && authUserId) {
      loadRequests();
    }
  }, [isOpen, authUserId]);

  useEffect(() => {
    if (!isOpen) return;

    const handleUpdate = () => {
      loadRequests();
    };

    window.addEventListener('aura-care:help-requests-updated', handleUpdate);
    const interval = setInterval(loadRequests, 4000);

    return () => {
      window.removeEventListener('aura-care:help-requests-updated', handleUpdate);
      clearInterval(interval);
    };
  }, [isOpen, authUserId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedType || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const created = await helpRequestService.submitHelpRequest({
        victimUserId: authUserId,
        victimName: currentUser.name || 'Ayesha',
        supportType: selectedType,
        notes: notes.trim() || undefined,
        counselorId: currentUser.counselorId || '1374e290-383d-4e4f-bab3-642f610e84da'
      });

      setLastSubmitted(created);
      setRequestsList(prev => [created, ...prev.filter(r => r.id !== created.id)]);
      setNotes('');
      setActiveTab('history');
      onSuccess?.(created);
    } catch (err) {
      console.error('Error submitting help request:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRetry = async (requestId: string) => {
    setRetryingId(requestId);
    try {
      const res = await helpRequestService.retryNotification(requestId);
      if (res.confirmed) {
        setRequestsList(prev => prev.map(r => r.id === requestId ? { ...r, counselorNotified: true, notificationStatus: 'DELIVERED' } : r));
      }
    } catch (e) {
      console.warn('Retry error:', e);
    } finally {
      setRetryingId(null);
    }
  };

  const handleClose = () => {
    setLastSubmitted(null);
    setNotes('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
        role="dialog"
        aria-modal="true"
      >
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-200/80 flex items-center justify-center text-rose-600 shadow-xs">
                <LifeBuoy className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-slate-900 tracking-tight">I Need Help • Support Services</h2>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                    CONFIDENTIAL
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Request support from your assigned counselor ({counselorName}).
                </p>
              </div>
            </div>

            <button
              onClick={handleClose}
              className="p-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-200/60 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-200/70">
            <button
              type="button"
              onClick={() => setActiveTab('new')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'new'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
              }`}
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>New Support Request</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Request History ({requestsList.length})</span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {activeTab === 'new' ? (
            /* TAB 1: NEW SUPPORT REQUEST FORM */
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Select Support Category
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SUPPORT_OPTIONS.map(option => {
                    const isSelected = selectedType === option.type;
                    const isHigh = option.priority === 'high';

                    return (
                      <button
                        type="button"
                        key={option.type}
                        onClick={() => setSelectedType(option.type)}
                        className={`p-3.5 rounded-2xl border text-left transition-all relative flex flex-col justify-between gap-2 cursor-pointer ${
                          isSelected
                            ? isHigh 
                              ? 'bg-rose-50/80 border-rose-400 ring-2 ring-rose-300 shadow-xs' 
                              : 'bg-blue-50/80 border-blue-400 ring-2 ring-blue-300 shadow-xs'
                            : 'bg-white hover:bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xl">{option.icon}</span>
                            <span className="text-xs font-bold text-slate-900">{option.label}</span>
                          </div>

                          {isHigh && (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-300 shrink-0 animate-pulse">
                              HIGH PRIORITY
                            </span>
                          )}
                        </div>

                        <p className="text-[11px] text-slate-500 leading-snug line-clamp-2">
                          {option.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Additional Context Note (Optional) */}
              <div className="space-y-1.5">
                <label htmlFor="help-notes" className="block text-xs font-semibold text-slate-700">
                  Additional Notes or Details <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <textarea
                  id="help-notes"
                  rows={2}
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Share any specific urgency, location needs, or preferred contact instructions..."
                  className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-slate-900 bg-slate-50/50 resize-none text-slate-800"
                />
              </div>

              {/* Priority Warning for Critical Categories */}
              {(selectedType === 'witness_protection' || selectedType === 'relocation_support' || selectedType === 'medical_support') && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 flex items-start gap-2.5 animate-in fade-in duration-200">
                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="font-bold block">Urgent Support Protocol</strong>
                    <span>
                      This triggers a direct high-priority notification to your assigned counselor and immediate support workflow.
                    </span>
                  </div>
                </div>
              )}

              {/* Submit & Cancel Actions */}
              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
                {requestsList.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab('history')}
                    className="text-xs text-slate-500 hover:text-slate-800 font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>View previous requests ({requestsList.length})</span>
                  </button>
                ) : <div />}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer ${
                      selectedType === 'witness_protection' || selectedType === 'relocation_support' || selectedType === 'medical_support'
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : 'bg-slate-900 hover:bg-slate-800'
                    }`}
                  >
                    {isSubmitting ? (
                      <span>Submitting Request...</span>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Submit Help Request</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          ) : (
            /* TAB 2: REQUEST HISTORY (INDEPENDENT CHRONOLOGICAL CARDS) */
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Submitted Support Requests ({requestsList.length})
                </span>
                <button
                  type="button"
                  onClick={loadRequests}
                  disabled={loadingHistory}
                  className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>

              {requestsList.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                  <FileText className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-xs font-bold text-slate-700">No support requests submitted yet</p>
                  <p className="text-[11px] text-slate-500">When you submit a support request, it will appear here with live counselor status.</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('new')}
                    className="mt-2 px-3.5 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-xl hover:bg-slate-800 cursor-pointer"
                  >
                    Submit a Request
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {requestsList.map(req => {
                    const isNewest = lastSubmitted?.id === req.id;
                    const dateFormatted = new Date(req.requestedAt).toLocaleTimeString([], { 
                      hour: 'numeric', 
                      minute: '2-digit', 
                      hour12: true 
                    });
                    const dateDay = new Date(req.requestedAt).toLocaleDateString([], { 
                      month: 'short', 
                      day: 'numeric' 
                    });

                    return (
                      <div 
                        key={req.id}
                        className={`p-4 rounded-2xl border transition-all text-xs space-y-2.5 ${
                          isNewest
                            ? 'bg-blue-50/50 border-blue-300 ring-2 ring-blue-200 shadow-xs'
                            : 'bg-white border-slate-200 shadow-xs'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="text-2xl">{req.icon || '🛡️'}</span>
                            <div>
                              <div className="flex items-center gap-2">
                                <strong className="font-bold text-slate-950 text-xs">{req.supportLabel}</strong>
                                {req.priority === 'high' && (
                                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300">
                                    HIGH
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                                <Clock className="w-3 h-3 text-slate-400" />
                                <span>Requested: {dateDay} at {dateFormatted}</span>
                              </div>
                            </div>
                          </div>

                          {/* EXACT STATUS BADGES */}
                          <div className="flex items-center gap-2 self-start sm:self-center">
                            {req.counselorAcknowledged ? (
                              <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 flex items-center gap-1.5 shadow-2xs">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                🟢 Counselor Notified
                              </span>
                            ) : req.notificationStatus === 'FAILED' ? (
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-rose-100 text-rose-900 border border-rose-300 flex items-center gap-1">
                                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                                  🔴 Notification Failed
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleRetry(req.id)}
                                  disabled={retryingId === req.id}
                                  className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white transition-colors cursor-pointer"
                                >
                                  {retryingId === req.id ? 'Retrying...' : 'Retry'}
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1.5 shadow-2xs">
                                <Clock className="w-3.5 h-3.5 text-amber-600" />
                                🟡 Waiting for Counselor
                              </span>
                            )}
                          </div>
                        </div>

                        {req.notes && (
                          <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200/80 text-[11px] text-slate-700 italic">
                            "{req.notes}"
                          </div>
                        )}

                        <div className="flex items-center justify-between text-[10px] text-slate-400 border-t border-slate-100 pt-1.5">
                          <span>Request ID: {req.id}</span>
                          <span>Assigned Counselor: {counselorName}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setActiveTab('new')}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Request Another Service</span>
                </button>

                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
