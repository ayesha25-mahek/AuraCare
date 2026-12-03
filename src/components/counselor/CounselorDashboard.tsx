import React, { useState } from 'react';
import { 
  Users, 
  Search, 
  Filter, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  ChevronRight, 
  ArrowUpDown, 
  ShieldAlert, 
  UserCheck, 
  Activity, 
  Calendar,
  FileText,
  PhoneCall,
  LifeBuoy
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StatusBadge } from '../common/StatusBadge';
import { CaseItem } from '../../types';
import { CaseDetailView } from './CaseDetailView';
import { CheckInMonitoringPanel } from './CheckInMonitoringPanel';
import { XGBoostDistressMonitoringPanel } from './XGBoostDistressMonitoringPanel';
import { MyVictimsSection } from './MyVictimsSection';
import { EmergencyMonitoringPanel } from './EmergencyMonitoringPanel';
import { SupportRequestsView } from './SupportRequestsView';
import { LocationSharingView } from './LocationSharingView';
import { CheckInHistoryView } from './CheckInHistoryView';
import { AssignedCasesView } from './AssignedCasesView';
import { PriorityQueueView } from './PriorityQueueView';
import { RiskPatternAlertsView } from './RiskPatternAlertsView';
import { CaseTimelinesView } from './CaseTimelinesView';
import { FollowupSchedulerView } from './FollowupSchedulerView';
import { InterventionsView } from './InterventionsView';
import { CounselorAuditTrailView } from './CounselorAuditTrailView';
import { MyVictimsView } from './MyVictimsView';

export const CounselorDashboard: React.FC = () => {
  const { cases, activeScenario, notifications, markNotificationRead, activeTab, setActiveTab, unacknowledgedSupportRequestsCount } = useApp();

  const [selectedCase, setSelectedCase] = useState<CaseItem | null>(null);
  const [selectedEmergencyRequest, setSelectedEmergencyRequest] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const handleSelectCase = (caseItem: CaseItem, emergencyReq?: any) => {
    setSelectedEmergencyRequest(emergencyReq || null);
    setSelectedCase(caseItem);
  };

  // Handle opening case detail from threat notifications
  React.useEffect(() => {
    const handleOpenCase = (e: any) => {
      const detail = e.detail;
      if (!detail) return;
      const targetCaseId = detail.caseId || (detail.victimName ? `CASE-${detail.victimName.toUpperCase()}-01` : null);
      const found = cases.find(c => 
        (targetCaseId && c.id.toLowerCase() === targetCaseId.toLowerCase()) ||
        (detail.victimName && c.victimAlias.toLowerCase() === detail.victimName.toLowerCase())
      );
      if (found) {
        handleSelectCase(found);
      } else if (cases[0]) {
        handleSelectCase(cases[0]);
      }
    };
    window.addEventListener('aura-care:open-case', handleOpenCase);
    return () => window.removeEventListener('aura-care:open-case', handleOpenCase);
  }, [cases]);

  // Active threat and emergency notifications for assigned victims
  const threatNotifications = notifications.filter(n => 
    (n.type === 'threat' || n.title.includes('THREAT / URGENT') || n.message.includes('THREAT / URGENT') || n.title.includes('IMMEDIATE HELP') || n.message.includes('IMMEDIATE HELP')) && !n.read
  );

  // Multi-case overview metrics
  const totalCases = cases.length;
  const concerningCount = cases.filter(c => (c.patternStatus || c.status) === 'concerning_trend').length;
  const changingCount = cases.filter(c => (c.patternStatus || c.status) === 'changing').length;
  const stableCount = cases.filter(c => (c.patternStatus || c.status) === 'stable').length;

  // Filter and sort cases (concerning first)
  const filteredCases = cases
    .filter(c => {
      const currentStat = c.patternStatus || c.status || 'stable';
      const matchesSearch = c.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.district.toLowerCase().includes(searchQuery.toLowerCase());
      if (filterStatus === 'all') return matchesSearch;
      return matchesSearch && currentStat === filterStatus;
    })
    .sort((a, b) => {
      const priority: Record<string, number> = { concerning_trend: 3, changing: 2, stable: 1 };
      const statA = a.patternStatus || a.status || 'stable';
      const statB = b.patternStatus || b.status || 'stable';
      return (priority[statB] || 0) - (priority[statA] || 0);
    });

  // If a case is actively selected, always render the full CaseDetailView (with Emergency and Location tools)
  if (selectedCase) {
    return (
      <CaseDetailView 
        caseData={selectedCase} 
        emergencyRequest={selectedEmergencyRequest}
        onBack={() => {
          setSelectedCase(null);
          setSelectedEmergencyRequest(null);
        }} 
      />
    );
  }

  // Sub-view routing based on active sidebar tab
  if (activeTab === 'support_requests') {
    return <SupportRequestsView onSelectCase={handleSelectCase} />;
  }

  if (activeTab === 'location_sharing') {
    return <LocationSharingView onSelectCase={handleSelectCase} />;
  }

  if (activeTab === 'checkin_history') {
    return <CheckInHistoryView onSelectCase={handleSelectCase} />;
  }

  if (activeTab === 'assigned_cases') {
    return <AssignedCasesView onSelectCase={handleSelectCase} />;
  }

  if (activeTab === 'my_victims') {
    return <MyVictimsView />;
  }

  if (activeTab === 'priority_queue') {
    return <PriorityQueueView onSelectCase={handleSelectCase} />;
  }

  if (activeTab === 'alerts') {
    return <RiskPatternAlertsView onSelectCase={handleSelectCase} />;
  }

  if (activeTab === 'timeline') {
    return <CaseTimelinesView onSelectCase={handleSelectCase} />;
  }

  if (activeTab === 'followups') {
    return <FollowupSchedulerView onSelectCase={handleSelectCase} />;
  }

  if (activeTab === 'interventions') {
    return <InterventionsView onSelectCase={handleSelectCase} />;
  }

  if (activeTab === 'audit') {
    return <CounselorAuditTrailView />;
  }

  // Default: Full Overview Counselor Dashboard
  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Dedicated Support Requests Urgent Alert Banner */}
      {unacknowledgedSupportRequestsCount > 0 && (
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-500 rounded-2xl p-5 shadow-xs ring-1 ring-amber-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-in slide-in-from-top-2 duration-300">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-2xl bg-amber-600 text-white shrink-0 shadow-xs animate-pulse">
              <LifeBuoy className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider bg-amber-600 text-white shadow-xs">
                  <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                  🆘 SUPPORT REQUESTS WAITING
                </span>
                <span className="text-xs font-bold text-amber-900">
                  {unacknowledgedSupportRequestsCount} Complainant Request{unacknowledgedSupportRequestsCount > 1 ? 's' : ''} Require Acknowledgment
                </span>
              </div>
              <p className="text-xs text-amber-800">
                Victims have submitted voluntary assistance requests ("I Need Help"). Review and click <strong>[ Notify the Case ]</strong> to update the survivor and start casework.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('support_requests')}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors shrink-0 cursor-pointer self-start md:self-auto"
          >
            <span>Open Support Requests Queue ({unacknowledgedSupportRequestsCount})</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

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
                      setSelectedCase(found || cases[0]);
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

      {/* Header Banner */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <UserCheck className="w-6 h-6 text-blue-600" />
            <h1 className="text-xl font-bold text-slate-950">Counselor Case Management & Triage</h1>
          </div>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            Authorized Human-in-the-Loop Clinical Support Portal. 
            All automated alerts are non-diagnostic pattern shifts requiring verified human clinical judgment.
          </p>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-2 text-xs text-blue-900 shrink-0">
          <strong>Clinical Directive:</strong> No automated action is ever taken without human approval.
        </div>
      </div>

      {/* 4 Summary Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium block">Total Assigned Cases</span>
          <div className="text-2xl font-bold text-slate-900 mt-1">{totalCases}</div>
          <span className="text-[11px] text-slate-400 mt-1 block">Active complainant caseload</span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-rose-700 font-medium block">Concerning Trend (Priority)</span>
          <div className="text-2xl font-bold text-rose-600 mt-1">{concerningCount}</div>
          <span className="text-[11px] text-rose-600 font-semibold mt-1 block">Immediate human review needed</span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-amber-700 font-medium block">Changing Pattern</span>
          <div className="text-2xl font-bold text-amber-600 mt-1">{changingCount}</div>
          <span className="text-[11px] text-amber-700 mt-1 block">Fluctuation from baseline</span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-emerald-700 font-medium block">Stable Baseline</span>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{stableCount}</div>
          <span className="text-[11px] text-emerald-700 mt-1 block">Consistent within normal range</span>
        </div>
      </div>

      {/* Emergency Fast-Path Alerts Casework Panel */}
      <EmergencyMonitoringPanel cases={cases} onSelectCase={handleSelectCase} />

      {/* My Victims Management Section */}
      <MyVictimsSection />

      <CheckInMonitoringPanel />
      
      <XGBoostDistressMonitoringPanel onSelectCase={setSelectedCase} />

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Case ID or District..."
            className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-300 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-hidden"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-xs text-slate-500 font-medium">Status:</span>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="text-xs border border-slate-300 rounded-xl px-3 py-2 bg-white text-slate-700 focus:outline-hidden"
          >
            <option value="all">All Statuses ({totalCases})</option>
            <option value="concerning_trend">Concerning Trend ({concerningCount})</option>
            <option value="changing">Changing ({changingCount})</option>
            <option value="stable">Stable ({stableCount})</option>
          </select>
        </div>
      </div>

      {/* Triage Case Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Priority Triage Casework Queue</h2>
          <span className="text-xs text-slate-400 font-mono">Sorted by Clinical Urgency</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Anonymous Case ID</th>
                <th className="px-5 py-3">Pattern Status</th>
                <th className="px-5 py-3">District</th>
                <th className="px-5 py-3">Last Check-In</th>
                <th className="px-5 py-3">Correlated Shift Signals</th>
                <th className="px-5 py-3 text-right">Human Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCases.map((c) => (
                <tr 
                  key={c.id} 
                  onClick={() => setSelectedCase(c)}
                  className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                >
                  <td className="px-5 py-4 font-mono font-bold text-slate-900 flex items-center gap-2">
                    <span>{c.id}</span>
                    {c.urgentEscalation && (
                      <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" title="Immediate Attention" />
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge status={c.patternStatus || c.status || 'stable'} />
                  </td>
                  <td className="px-5 py-4 text-slate-600 font-medium">
                    {c.district}
                  </td>
                  <td className="px-5 py-4 text-slate-500">
                    {new Date(c.lastCheckInDate || c.lastCheckIn || new Date().toISOString()).toLocaleDateString([], { month: 'short', day: 'numeric' })} • {new Date(c.lastCheckInDate || c.lastCheckIn || new Date().toISOString()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex flex-wrap gap-1 max-w-xs">
                      {(c.signalsObserved || []).slice(0, 2).map((sig, i) => (
                        <span key={i} className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium">
                          {sig}
                        </span>
                      ))}
                      {(c.signalsObserved || []).length > 2 && (
                        <span className="text-[10px] bg-slate-100 text-slate-500 px-1 py-0.5 rounded">
                          +{(c.signalsObserved || []).length - 2}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedCase(c);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
                    >
                      <span>Review Case</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
