import React, { useState } from 'react';
import { 
  BellRing, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  ChevronRight, 
  ShieldAlert, 
  Activity, 
  Filter,
  Check,
  Eye,
  Info
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StatusBadge } from '../common/StatusBadge';
import { CaseItem, AlertItem } from '../../types';
import { XGBoostDistressMonitoringPanel } from './XGBoostDistressMonitoringPanel';

interface RiskPatternAlertsViewProps {
  onSelectCase: (caseItem: CaseItem) => void;
}

export const RiskPatternAlertsView: React.FC<RiskPatternAlertsViewProps> = ({ onSelectCase }) => {
  const { alerts, cases, notifications, markNotificationRead, acknowledgeAlert } = useApp();
  const [filterMode, setFilterMode] = useState<'all' | 'unacknowledged' | 'acknowledged'>('all');

  // Active threat and emergency notifications
  const threatNotifications = notifications.filter(n => 
    (n.type === 'threat' || n.title.includes('THREAT / URGENT') || n.message.includes('THREAT / URGENT') || n.title.includes('IMMEDIATE HELP') || n.message.includes('IMMEDIATE HELP')) && !n.read
  );

  const filteredAlerts = alerts.filter(a => {
    if (filterMode === 'unacknowledged') return !a.acknowledged;
    if (filterMode === 'acknowledged') return a.acknowledged;
    return true;
  });

  const unackedCount = alerts.filter(a => !a.acknowledged).length;

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <BellRing className="w-6 h-6 text-amber-600" />
            <h1 className="text-xl font-bold text-slate-950">Risk & Pattern Divergence Alerts</h1>
          </div>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            Authorized clinical shift detection center. Automated alerts highlight non-diagnostic behavioral 
            and longitudinal check-in deviations requiring verified human clinical review.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2 text-xs font-semibold text-amber-900 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <span>Pending Review: {unackedCount} Alerts</span>
          </div>
        </div>
      </div>

      {/* Urgent Threat & Emergency Notifications Banner */}
      {threatNotifications.length > 0 && (
        <div className="space-y-3">
          {threatNotifications.map((notif) => {
            const isEmergency = notif.title.includes('IMMEDIATE HELP') || notif.message.includes('IMMEDIATE HELP') || notif.supportType === 'immediate_help';
            const victimName = notif.victimName || notif.message.match(/Victim:\s*([^\n]+)/)?.[1] || 'Assigned Victim';
            const requestedSupport = notif.supportLabel || notif.message.match(/Requested support:\s*([^\n]+)/)?.[1] || (isEmergency ? 'Immediate Emergency Assistance' : 'Witness Protection / Relocation');
            const requestedTime = new Date(notif.timestamp).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

            return (
              <div 
                key={notif.id}
                className="bg-rose-50 border-2 border-rose-500 rounded-2xl p-5 shadow-xs ring-1 ring-rose-500/20 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-in slide-in-from-top-2 duration-300"
              >
                <div className="flex items-start gap-4">
                  <div className="p-2.5 rounded-xl bg-rose-600 text-white shrink-0 shadow-xs animate-pulse">
                    <ShieldAlert className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider bg-rose-600 text-white shadow-xs">
                        <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                        {isEmergency ? '🔴 IMMEDIATE HELP REQUEST' : '🔴 THREAT / URGENT'}
                      </span>
                      <span className="text-xs font-bold text-slate-900">
                        {victimName}
                      </span>
                      <span className="text-slate-400">•</span>
                      <span className="text-xs font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-md border border-rose-200">
                        {requestedSupport}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-300">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                        Human Review Required
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 flex items-center gap-2 mt-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>Request timestamp: <strong>{requestedTime}</strong></span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      markNotificationRead(notif.id);
                      const targetCaseId = notif.caseId || (notif.victimName ? `CASE-${notif.victimName.toUpperCase()}-01` : 'CASE-AYESHA-01');
                      const found = cases.find(c => 
                        c.id.toLowerCase() === targetCaseId.toLowerCase() ||
                        c.victimAlias.toLowerCase() === (notif.victimName || '').toLowerCase()
                      );
                      onSelectCase(found || cases[0]);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    <ShieldAlert className="w-4 h-4" />
                    <span>{isEmergency ? 'Review Emergency' : 'Review Threat'}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Live XGBoost Multi-Signal Panel */}
      <XGBoostDistressMonitoringPanel onSelectCase={onSelectCase} />

      {/* Alerts Feed Section */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Pattern Shift & Distress Alerts Log</h2>
            <p className="text-xs text-slate-500">Multi-parameter divergence signals calculated against 30-day baseline</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                filterMode === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Alerts ({alerts.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('unacknowledged')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                filterMode === 'unacknowledged'
                  ? 'bg-amber-600 text-white'
                  : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              Pending ({unackedCount})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('acknowledged')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                filterMode === 'acknowledged'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200'
              }`}
            >
              Reviewed ({alerts.filter(a => a.acknowledged).length})
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {filteredAlerts.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              No alerts matching the selected filter.
            </div>
          ) : (
            filteredAlerts.map((alert) => {
              const matchedCase = cases.find(c => c.caseId === alert.caseId || c.id === alert.caseId);
              return (
                <div 
                  key={alert.id}
                  className={`p-5 transition-colors ${
                    !alert.acknowledged ? 'bg-amber-50/20' : 'hover:bg-slate-50/80'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg">
                          {alert.caseId}
                        </span>
                        {matchedCase && (
                          <span className="text-xs font-semibold text-slate-700">
                            ({matchedCase.victimAlias})
                          </span>
                        )}
                        <StatusBadge status={alert.status} />
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                          alert.confidence === 'High'
                            ? 'bg-rose-100 text-rose-700'
                            : alert.confidence === 'Moderate'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}>
                          {alert.confidence} Confidence Divergence
                        </span>
                        {alert.acknowledged ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            Reviewed by {alert.acknowledgedBy || 'Counselor'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded border border-amber-300">
                            <AlertTriangle className="w-3 h-3 text-amber-600" />
                            Pending Human Acknowledgment
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm font-bold text-slate-900">{alert.title}</h3>

                      <p className="text-xs text-slate-600 leading-relaxed">
                        <strong>Baseline Comparison:</strong> {alert.baselineComparison}
                      </p>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <span className="text-[11px] text-slate-500 font-medium mr-1">Observed Signals:</span>
                        {alert.observedSignals.map((sig, i) => (
                          <span key={i} className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md font-medium border border-slate-200">
                            {sig}
                          </span>
                        ))}
                      </div>

                      <div className="text-xs text-blue-900 bg-blue-50/80 p-2.5 rounded-xl border border-blue-100 flex items-start gap-2">
                        <Info className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                        <div>
                          <strong>Clinical Recommendation:</strong> {alert.recommendedReview}
                        </div>
                      </div>

                      <div className="text-[11px] text-slate-400 flex items-center gap-1 pt-1">
                        <Clock className="w-3 h-3" />
                        <span>Generated at: {new Date(alert.timestamp).toLocaleString()}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!alert.acknowledged && (
                        <button
                          type="button"
                          onClick={() => acknowledgeAlert(alert.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Acknowledge</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (matchedCase) {
                            onSelectCase(matchedCase);
                          } else if (cases[0]) {
                            onSelectCase(cases[0]);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Open Case File</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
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
