import React, { useState } from 'react';
import { 
  X, 
  Bell, 
  CheckCircle, 
  CheckCircle2,
  Calendar, 
  Sparkles, 
  UserCheck, 
  ShieldAlert, 
  AlertTriangle,
  ChevronRight,
  Eye,
  HeartHandshake
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { helpRequestService } from '../../services/helpRequestService';
import { NotificationItem } from '../../types';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({ isOpen, onClose }) => {
  const { notifications, markNotificationRead, setActiveTab, currentRole, cases, currentUser } = useApp();
  const { session } = useAuth();
  const [acknowledgingId, setAcknowledgingId] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleAcknowledgeHelpRequest = async (notif: NotificationItem) => {
    const reqId = notif.requestId || notif.helpRequestId || notif.id;
    const counselorId = session?.user?.id || currentUser.id || '1374e290-383d-4e4f-bab3-642f610e84da';
    const counselorName = currentUser.name || 'Nousheen';

    setAcknowledgingId(notif.id);
    try {
      await helpRequestService.acknowledgeHelpRequest(reqId, counselorId, counselorName, notif.id);
    } catch (e) {
      console.error('Error acknowledging help request:', e);
    } finally {
      setAcknowledgingId(null);
    }
  };

  const handleNotificationClick = (notifId: string, notif: NotificationItem) => {
    markNotificationRead(notifId);
    
    // If notification relates to check-ins or reminders and user is victim
    if (
      (notif.type === 'reminder' ||
       notif.title.toLowerCase().includes('check-in') ||
       notif.message.toLowerCase().includes('check-in')) &&
      currentRole === 'victim'
    ) {
      setActiveTab('dashboard');
      window.dispatchEvent(new Event('aura-care:open-check-in'));
      onClose();
      return;
    }

    // If counselor and notification is for a victim case or support request
    if (currentRole === 'counselor' || currentRole === 'support_staff' || notif.victimUserId || notif.victimName) {
      handleOpenCaseFromNotification(notif);
    }
  };

  const handleOpenCaseFromNotification = (notif: NotificationItem) => {
    markNotificationRead(notif.id);
    setActiveTab('dashboard');
    const targetCaseId = notif.caseId || (notif.victimName ? `CASE-${notif.victimName.toUpperCase()}-01` : 'CASE-AYESHA-01');
    window.dispatchEvent(new CustomEvent('aura-care:open-case', {
      detail: { 
        caseId: targetCaseId, 
        victimId: notif.victimUserId, 
        victimName: notif.victimName,
        helpRequestId: notif.requestId || notif.helpRequestId,
        supportType: notif.supportType
      }
    }));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-200">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-slate-700" />
            <h3 className="font-semibold text-slate-900 text-sm">Notifications & Reminders</h3>
            <span className="text-xs bg-blue-100 text-blue-800 font-semibold px-2 py-0.5 rounded-full">
              {notifications.filter(n => !n.read).length} new
            </span>
          </div>
          <button 
            onClick={onClose}
            className="p-1 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {notifications.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs">
              No new notifications at this time.
            </div>
          ) : (
            notifications.map((notif) => {
              const isEmergency = notif.title.includes('IMMEDIATE HELP') || notif.message.includes('IMMEDIATE HELP') || notif.supportType === 'immediate_help';
              const isSupportRequest = (Boolean(notif.supportType) || Boolean((notif as any).support_type) || Boolean(notif.helpRequestId) || Boolean(notif.requestId) || (notif.type === 'support' && notif.id !== 'notif-03') || notif.title.includes('Support Request') || notif.title.includes('THREAT / URGENT')) && notif.id !== 'notif-03' && !isEmergency;
              const isThreat = !isSupportRequest && (notif.type === 'threat' || notif.title.includes('THREAT / URGENT') || notif.message.includes('THREAT / URGENT') || isEmergency);
              const victimName = notif.victimName || (notif as any).victim_name || notif.message.match(/Victim:\s*([^\n]+)/)?.[1] || (notif.victimUserId ? 'Assigned Victim' : 'Ayesha');
              const requestedSupport = notif.supportLabel || (notif as any).support_label || notif.message.match(/Requested support:\s*([^\n]+)/)?.[1] || (isEmergency ? 'Immediate Emergency Assistance' : undefined);
              const requestedTime = new Date(notif.timestamp).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
              const reqId = notif.requestId || notif.helpRequestId || notif.id;

              if (isThreat) {
                return (
                  <div 
                    key={notif.id}
                    onClick={() => handleNotificationClick(notif.id, notif)}
                    className={`p-4 rounded-xl border-2 text-left transition-all ${
                      notif.read 
                        ? 'bg-rose-50/40 border-rose-200 text-slate-700' 
                        : 'bg-rose-50 border-rose-500 shadow-xs ring-1 ring-rose-500/30'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-lg bg-rose-600 text-white shrink-0 shadow-xs animate-pulse">
                        <ShieldAlert className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-600 text-white shadow-xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                            {isEmergency ? '🔴 IMMEDIATE HELP REQUEST' : '🔴 THREAT / URGENT'}
                          </span>
                          {!notif.read && (
                            <span className="w-2.5 h-2.5 rounded-full bg-rose-600 ring-2 ring-rose-300"></span>
                          )}
                        </div>

                        <div className="space-y-1 mt-2 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500 font-medium">Victim name:</span>
                            <span className="font-bold text-slate-900">{victimName || 'Assigned Victim'}</span>
                          </div>
                          {requestedSupport && (
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500 font-medium">Requested support:</span>
                              <span className="font-semibold text-rose-700">{requestedSupport}</span>
                            </div>
                          )}
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500 font-medium">Request timestamp:</span>
                            <span className="text-slate-600 font-mono text-[11px]">{requestedTime}</span>
                          </div>
                          {reqId && (
                            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                              <span>Request ID:</span>
                              <span className="truncate max-w-[180px]">{reqId}</span>
                            </div>
                          )}
                          <div className="pt-1">
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-300">
                              <AlertTriangle className="w-3 h-3 text-amber-600" />
                              Human Review Required
                            </span>
                          </div>
                        </div>

                        {/* Review Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenCaseFromNotification(notif);
                          }}
                          className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer"
                        >
                          <ShieldAlert className="w-4 h-4" />
                          <span>{isEmergency ? 'Review Emergency' : 'Review Threat'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              if (isSupportRequest) {
                const isAcknowledged = Boolean(notif.acknowledged);

                return (
                  <div 
                    key={notif.id}
                    className={`p-4 rounded-xl border-2 text-left transition-all ${
                      isAcknowledged
                        ? 'bg-slate-50/70 border-slate-200 text-slate-700'
                        : notif.read 
                        ? 'bg-blue-50/20 border-blue-200 text-slate-700' 
                        : 'bg-blue-50 border-blue-500 shadow-xs ring-1 ring-blue-500/30'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`p-2 rounded-lg ${isAcknowledged ? 'bg-emerald-600' : 'bg-blue-600'} text-white shrink-0 shadow-xs`}>
                        <HeartHandshake className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                            isAcknowledged ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white'
                          } shadow-xs`}>
                            {isAcknowledged ? 'SUPPORT REQUEST • ACKNOWLEDGED' : '🔴 NEW SUPPORT REQUEST'}
                          </span>
                          {!notif.read && !isAcknowledged && (
                            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 ring-2 ring-blue-300"></span>
                          )}
                        </div>

                        <div className="space-y-1 mt-2 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500 font-medium">Victim:</span>
                            <span className="font-bold text-slate-900">{victimName}</span>
                          </div>
                          {notif.supportLabel && (
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500 font-medium">Support:</span>
                              <span className="font-semibold text-blue-700">{notif.supportLabel}</span>
                            </div>
                          )}
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500 font-medium">Time:</span>
                            <span className="text-slate-600 font-mono text-[11px]">{requestedTime}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500 font-medium">Priority:</span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              notif.priority === 'high' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'
                            }`}>
                              {notif.priority === 'high' ? 'HIGH PRIORITY' : 'Standard Support'}
                            </span>
                          </div>
                          {reqId && (
                            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                              <span>Request ID:</span>
                              <span className="truncate max-w-[180px]">{reqId}</span>
                            </div>
                          )}
                          {notif.requiresHumanReview && (
                            <div className="pt-1">
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-300">
                                <AlertTriangle className="w-3 h-3 text-amber-600" />
                                Human Review Required
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Action Buttons */}
                        <div className="mt-3 space-y-1.5">
                          {isAcknowledged ? (
                            <div className="w-full py-2 px-3 bg-emerald-50 border border-emerald-300 text-emerald-800 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-xs">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              <span>Case Notified ✓</span>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAcknowledgeHelpRequest(notif);
                              }}
                              disabled={acknowledgingId === notif.id}
                              className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>{acknowledgingId === notif.id ? 'Notifying Case...' : 'Notify the Case'}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenCaseFromNotification(notif);
                            }}
                            className="w-full py-1.5 text-slate-600 hover:text-slate-900 text-[11px] font-medium flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <span>Open Case File</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              }

              let Icon = Bell;
              if (notif.type === 'event') Icon = Calendar;
              if (notif.type === 'support') Icon = Sparkles;
              if (notif.type === 'counselor') Icon = UserCheck;

              return (
                <div 
                  key={notif.id}
                  onClick={() => handleNotificationClick(notif.id, notif)}
                  className={`p-3.5 rounded-xl border text-left cursor-pointer transition-colors ${
                    notif.read ? 'bg-white border-slate-200 text-slate-600' : 'bg-blue-50/50 border-blue-200 text-slate-900 hover:bg-blue-50'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`p-2 rounded-lg ${notif.read ? 'bg-slate-100 text-slate-500' : 'bg-blue-100 text-blue-700'}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <h4 className="text-xs font-semibold">{notif.title}</h4>
                        {!notif.read && (
                          <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{notif.message}</p>
                      <span className="text-[10px] text-slate-400 mt-2 block">
                        {new Date(notif.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
