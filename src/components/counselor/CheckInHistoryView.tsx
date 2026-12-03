import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  RefreshCw, 
  Search, 
  Filter, 
  Calendar, 
  Clock, 
  Smile, 
  Moon, 
  Heart, 
  Activity, 
  AlertTriangle, 
  CheckCircle2, 
  ShieldCheck, 
  FolderOpen, 
  X, 
  Eye, 
  Radio, 
  User, 
  Zap,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { checkInService, formatTime12h } from '../../services/checkInService';
import { CheckInHistoryItem, CaseItem } from '../../types';
import { AUTHORIZED_COUNSELLOR } from '../../config/authorizedAccounts';

interface CheckInHistoryViewProps {
  onSelectCase?: (caseItem: CaseItem) => void;
}

export const CheckInHistoryView: React.FC<CheckInHistoryViewProps> = ({ onSelectCase }) => {
  const { user } = useAuth();
  const { currentUser, cases } = useApp();
  const counselorId = user?.id || currentUser.id || AUTHORIZED_COUNSELLOR.id;

  const [records, setRecords] = useState<CheckInHistoryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [filter, setFilter] = useState<'all' | 'scheduled' | 'self_initiated' | 'review_needed' | 'high_risk' | 'moderate_risk'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedRecord, setSelectedRecord] = useState<CheckInHistoryItem | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const items = await checkInService.getCheckInHistoryForCounselor(counselorId);
      setRecords(items);
    } catch (e) {
      console.error('Error loading counselor check-in history:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;

    const fetchSafe = async () => {
      try {
        const items = await checkInService.getCheckInHistoryForCounselor(counselorId);
        if (isMounted) {
          setRecords(items);
          setLoading(false);
        }
      } catch (e) {
        console.warn('Check-in history poll notice:', e);
      }
    };

    fetchSafe();
    const interval = setInterval(fetchSafe, 4000);

    const handleCheckInUpdate = () => {
      if (isMounted) fetchSafe();
    };
    window.addEventListener('aura-care:check-in-recorded', handleCheckInUpdate);

    return () => {
      isMounted = false;
      clearInterval(interval);
      window.removeEventListener('aura-care:check-in-recorded', handleCheckInUpdate);
    };
  }, [counselorId]);

  const handleOpenCase = (rec: CheckInHistoryItem) => {
    const targetCaseId = rec.caseId || (rec.victimName ? `CASE-${rec.victimName.toUpperCase()}-01` : 'CASE-AYESHA-01');
    const foundCase = cases.find(c => 
      c.id === targetCaseId || 
      c.victimAlias === rec.victimName || 
      (c as any).victimName === rec.victimName || 
      (c as any).victimUserId === rec.victimUserId
    ) || cases[0];

    if (onSelectCase && foundCase) {
      onSelectCase(foundCase);
    } else {
      window.dispatchEvent(new CustomEvent('aura-care:open-case', {
        detail: {
          caseId: targetCaseId,
          victimId: rec.victimUserId,
          victimName: rec.victimName
        }
      }));
    }
  };

  // Metrics
  const totalCount = records.length;
  const scheduledCount = records.filter(r => r.source === 'SCHEDULED' || (r as any).checkInSource === 'SCHEDULED' || (r as any).check_in_source === 'SCHEDULED').length;
  const selfInitiatedCount = totalCount - scheduledCount;
  const reviewNeededCount = records.filter(r => r.humanReviewStatus === 'pending' || (r as any).human_review_status === 'pending' || (r as any).humanReviewStatus === 'requires_review' || (r as any).human_review_status === 'requires_review' || r.riskLevel === 'HIGH' || r.riskLevel === 'CRITICAL' || (r as any).risk_level === 'HIGH' || (r as any).risk_level === 'CRITICAL').length;
  const highRiskCount = records.filter(r => r.riskLevel === 'HIGH' || r.riskLevel === 'CRITICAL' || (r as any).risk_level === 'HIGH' || (r as any).risk_level === 'CRITICAL').length;
  const moderateRiskCount = records.filter(r => r.riskLevel === 'MODERATE' || (r as any).risk_level === 'MODERATE').length;

  const filteredRecords = records.filter(r => {
    const isScheduled = r.source === 'SCHEDULED' || (r as any).checkInSource === 'SCHEDULED' || (r as any).check_in_source === 'SCHEDULED';
    if (filter === 'scheduled' && !isScheduled) return false;
    if (filter === 'self_initiated' && isScheduled) return false;
    const isReview = r.humanReviewStatus === 'pending' || (r as any).human_review_status === 'pending' || (r as any).humanReviewStatus === 'requires_review' || (r as any).human_review_status === 'requires_review' || r.riskLevel === 'HIGH' || r.riskLevel === 'CRITICAL' || (r as any).risk_level === 'HIGH' || (r as any).risk_level === 'CRITICAL';
    if (filter === 'review_needed' && !isReview) return false;
    const isHigh = r.riskLevel === 'HIGH' || r.riskLevel === 'CRITICAL' || (r as any).risk_level === 'HIGH' || (r as any).risk_level === 'CRITICAL';
    if (filter === 'high_risk' && !isHigh) return false;
    const isMod = r.riskLevel === 'MODERATE' || (r as any).risk_level === 'MODERATE';
    if (filter === 'moderate_risk' && !isMod) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = (r.victimName || (r as any).victim_name || '').toLowerCase().includes(q);
      const matchCase = (r.caseId || (r as any).case_id || '').toLowerCase().includes(q);
      const matchNotes = (r.notes || '').toLowerCase().includes(q);
      const matchSource = (r.source || (r as any).check_in_source || '').toLowerCase().includes(q);
      if (!matchName && !matchCase && !matchNotes && !matchSource) return false;
    }

    return true;
  });

  const getRiskBadge = (risk?: string) => {
    switch (risk) {
      case 'CRITICAL':
        return <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-rose-600 text-white uppercase animate-pulse">CRITICAL RISK</span>;
      case 'HIGH':
        return <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 uppercase">HIGH RISK</span>;
      case 'MODERATE':
        return <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 uppercase">MODERATE RISK</span>;
      default:
        return <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 uppercase">NORMAL</span>;
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-teal-900 via-emerald-950 to-slate-900 rounded-3xl p-6 md:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-teal-500/20 via-emerald-500/10 to-transparent pointer-events-none" />
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-teal-500/20 backdrop-blur-md border border-teal-400/30 flex items-center justify-center text-teal-300 shadow-inner">
                <FileText className="w-6 h-6 text-teal-400" />
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="text-2xl font-black tracking-tight text-white">📝 Check-In Casework History</h1>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-teal-500/30 border border-teal-400/40 text-teal-300">
                    {totalCount} TOTAL RECORD{totalCount !== 1 ? 'S' : ''}
                  </span>
                </div>
                <p className="text-xs text-teal-200/80 mt-1 max-w-2xl">
                  Permanent chronological casework logs for all assigned victim check-ins. Clearly distinguishes <strong>🔵 Scheduled</strong> from <strong>🟢 Self-Initiated</strong> voluntary submissions.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2.5 bg-teal-600/80 hover:bg-teal-600 active:scale-95 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-md backdrop-blur-xs transition-all cursor-pointer border border-teal-400/30"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Logs</span>
            </button>
          </div>
        </div>

        {/* Quick KPI Metric Chips */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/10 text-xs">
          <div className="bg-white/5 backdrop-blur-xs rounded-xl p-3 border border-white/10">
            <span className="text-teal-200/70 text-[11px] block">🔵 Scheduled Check-Ins</span>
            <span className="text-xl font-black text-blue-300 mt-0.5 block">{scheduledCount}</span>
            <span className="text-[10px] text-teal-200/50">Assigned Schedule Driven</span>
          </div>

          <div className="bg-white/5 backdrop-blur-xs rounded-xl p-3 border border-white/10">
            <span className="text-teal-200/70 text-[11px] block">🟢 Self-Initiated Check-Ins</span>
            <span className="text-xl font-black text-emerald-300 mt-0.5 block">{selfInitiatedCount}</span>
            <span className="text-[10px] text-teal-200/50">Voluntary Survivor Intake</span>
          </div>

          <div className="bg-white/5 backdrop-blur-xs rounded-xl p-3 border border-white/10">
            <span className="text-teal-200/70 text-[11px] block">⚠️ Review Recommended</span>
            <span className="text-xl font-black text-amber-300 mt-0.5 block">{reviewNeededCount}</span>
            <span className="text-[10px] text-teal-200/50">Human Review Protocol</span>
          </div>

          <div className="bg-white/5 backdrop-blur-xs rounded-xl p-3 border border-white/10">
            <span className="text-teal-200/70 text-[11px] block">🚨 High / Critical Risk</span>
            <span className="text-xl font-black text-rose-300 mt-0.5 block">{highRiskCount}</span>
            <span className="text-[10px] text-teal-200/50">XGBoost Score ≥65</span>
          </div>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        {/* Filters */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              filter === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({records.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('scheduled')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              filter === 'scheduled'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-blue-400" />
            <span>🔵 Scheduled ({scheduledCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setFilter('self_initiated')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              filter === 'self_initiated'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>🟢 Self-Initiated ({selfInitiatedCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setFilter('review_needed')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              filter === 'review_needed'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            <span>Needs Review ({reviewNeededCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setFilter('high_risk')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              filter === 'high_risk'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-rose-400" />
            <span>High Risk ({highRiskCount})</span>
          </button>
        </div>

        {/* Search */}
        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by victim, case ID, notes..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
          />
        </div>
      </div>

      {/* Check-In History List */}
      {filteredRecords.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3 shadow-xs">
          <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
            <FileText className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-800">No Check-In Records Found</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {filter !== 'all' 
              ? `No check-in records matching the "${filter.replace('_', ' ')}" filter.`
              : 'No check-in submissions recorded yet for your assigned caseload.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRecords.map((rec) => {
            const isScheduled = rec.source === 'SCHEDULED';
            const dateFormatted = new Date(rec.recordedAt).toLocaleDateString([], { 
              day: 'numeric', 
              month: 'short', 
              year: 'numeric' 
            });
            const timeFormatted = new Date(rec.recordedAt).toLocaleTimeString([], { 
              hour: 'numeric', 
              minute: '2-digit', 
              hour12: true 
            });

            return (
              <div
                key={rec.id}
                className={`bg-white rounded-2xl border transition-all duration-200 p-5 space-y-4 shadow-xs hover:shadow-md ${
                  isScheduled
                    ? 'border-blue-200/90 bg-gradient-to-r from-blue-50/20 via-white to-white'
                    : 'border-emerald-200/90 bg-gradient-to-r from-emerald-50/20 via-white to-white'
                }`}
              >
                {/* Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-sm font-black text-slate-950 uppercase tracking-tight">
                      {rec.victimName}
                    </span>
                    <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                      {rec.caseId}
                    </span>

                    {/* SOURCE BADGE */}
                    {isScheduled ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-blue-100 text-blue-900 border border-blue-300">
                        <span className="w-2 h-2 rounded-full bg-blue-600" />
                        🔵 Scheduled Check-In
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-900 border border-emerald-300">
                        <span className="w-2 h-2 rounded-full bg-emerald-600" />
                        🟢 Self-Initiated Check-In
                      </span>
                    )}

                    {getRiskBadge(rec.riskLevel)}

                    {rec.humanReviewStatus === 'pending' && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300">
                        <AlertTriangle className="w-3 h-3 text-amber-600" />
                        Human Review Required
                      </span>
                    )}
                  </div>

                  <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span><strong>{dateFormatted}</strong> at <strong>{timeFormatted}</strong></span>
                  </div>
                </div>

                {/* Source & Schedule Details Description */}
                <div className="text-xs text-slate-600 flex items-center gap-2 flex-wrap bg-slate-50 p-2.5 rounded-xl border border-slate-200/80">
                  <span className="font-semibold text-slate-700">Check-In Trigger:</span>
                  {isScheduled ? (
                    <span className="text-blue-800 font-medium">
                      Assigned Schedule Driven: <strong>{rec.scheduleTitle || 'Daily 7:00 PM'}</strong>
                    </span>
                  ) : (
                    <span className="text-emerald-800 font-medium">
                      Voluntary Survivor Intake: <em>Victim voluntarily started check-in outside scheduled cadence</em>
                    </span>
                  )}
                </div>

                {/* Response Metrics Snapshot Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                  <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs">
                    <div className="flex items-center gap-1.5 text-slate-500 text-[11px]">
                      <Smile className="w-3.5 h-3.5 text-amber-500" />
                      <span>Mood</span>
                    </div>
                    <div className="mt-1 text-base font-black text-slate-900">
                      {rec.mood} <span className="text-xs font-normal text-slate-400">/ 10</span>
                    </div>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs">
                    <div className="flex items-center gap-1.5 text-slate-500 text-[11px]">
                      <Moon className="w-3.5 h-3.5 text-indigo-500" />
                      <span>Sleep</span>
                    </div>
                    <div className="mt-1 text-base font-black text-slate-900">
                      {rec.sleep} <span className="text-xs font-normal text-slate-400">/ 10</span>
                    </div>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs">
                    <div className="flex items-center gap-1.5 text-slate-500 text-[11px]">
                      <Heart className="w-3.5 h-3.5 text-rose-500" />
                      <span>Well-Being</span>
                    </div>
                    <div className="mt-1 text-base font-black text-slate-900">
                      {rec.wellbeing} <span className="text-xs font-normal text-slate-400">/ 10</span>
                    </div>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs">
                    <div className="flex items-center gap-1.5 text-slate-500 text-[11px]">
                      <Activity className="w-3.5 h-3.5 text-teal-500" />
                      <span>Engagement</span>
                    </div>
                    <div className="mt-1 text-base font-black text-slate-900">
                      {rec.engagement ?? 8} <span className="text-xs font-normal text-slate-400">/ 10</span>
                    </div>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs col-span-2 sm:col-span-1">
                    <div className="flex items-center gap-1.5 text-slate-500 text-[11px]">
                      <Zap className="w-3.5 h-3.5 text-purple-500" />
                      <span>Distress Score</span>
                    </div>
                    <div className="mt-1 text-base font-black text-purple-700">
                      {rec.distressScore ?? 25} <span className="text-xs font-normal text-slate-400">/ 100</span>
                    </div>
                  </div>
                </div>

                {/* Victim Notes */}
                {rec.notes && (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-800 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Victim Notes / Context:
                    </span>
                    <p className="italic text-slate-700">"{rec.notes}"</p>
                  </div>
                )}

                {/* Actions Footer */}
                <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100 flex-wrap">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedRecord(rec)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                      <span>Open Check-In</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenCase(rec)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer border border-slate-200"
                    >
                      <FolderOpen className="w-4 h-4 text-slate-500" />
                      <span>Open Case File</span>
                    </button>
                  </div>

                  <span className="text-[10px] text-slate-400 font-mono">
                    Record ID: {rec.id}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Selected Check-In Detailed View Modal */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full border border-slate-200 shadow-2xl overflow-hidden my-6 animate-in fade-in zoom-in-95">
            {/* Modal Header */}
            <div className={`p-6 text-white flex items-center justify-between ${
              selectedRecord.source === 'SCHEDULED' 
                ? 'bg-gradient-to-r from-blue-900 to-indigo-900' 
                : 'bg-gradient-to-r from-emerald-900 to-teal-900'
            }`}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center text-white">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold">{selectedRecord.victimName}'s Check-In Record</h3>
                    <span className="text-xs font-mono bg-white/20 px-2 py-0.5 rounded-md">
                      {selectedRecord.caseId}
                    </span>
                  </div>
                  <p className="text-xs text-white/80 mt-0.5">
                    {new Date(selectedRecord.recordedAt).toLocaleString([], { dateStyle: 'full', timeStyle: 'short' })}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="text-white/70 hover:text-white p-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto text-xs">
              {/* Source Banner */}
              <div className={`p-4 rounded-2xl border flex items-center gap-3 ${
                selectedRecord.source === 'SCHEDULED'
                  ? 'bg-blue-50 border-blue-200 text-blue-950'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-950'
              }`}>
                <div className={`w-3 h-3 rounded-full shrink-0 ${
                  selectedRecord.source === 'SCHEDULED' ? 'bg-blue-600' : 'bg-emerald-600'
                }`} />
                <div className="space-y-0.5">
                  <span className="font-bold text-sm block">
                    {selectedRecord.source === 'SCHEDULED' ? '🔵 Scheduled Check-In' : '🟢 Self-Initiated Check-In'}
                  </span>
                  <p className="text-xs leading-relaxed opacity-90">
                    {selectedRecord.source === 'SCHEDULED'
                      ? `Submitted as part of active schedule: ${selectedRecord.scheduleTitle || 'Daily Check-In'}.`
                      : 'Submitted voluntarily by survivor directly from the portal outside of any scheduled check-in window.'}
                  </p>
                </div>
              </div>

              {/* Scores Grid */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-center">
                  <Smile className="w-5 h-5 text-amber-500 mx-auto mb-1" />
                  <span className="text-slate-500 block text-[11px]">Reported Mood</span>
                  <span className="text-lg font-black text-slate-900 mt-0.5 block">{selectedRecord.mood} / 10</span>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-center">
                  <Moon className="w-5 h-5 text-indigo-500 mx-auto mb-1" />
                  <span className="text-slate-500 block text-[11px]">Sleep Quality</span>
                  <span className="text-lg font-black text-slate-900 mt-0.5 block">{selectedRecord.sleep} / 10</span>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-center">
                  <Heart className="w-5 h-5 text-rose-500 mx-auto mb-1" />
                  <span className="text-slate-500 block text-[11px]">Overall Well-Being</span>
                  <span className="text-lg font-black text-slate-900 mt-0.5 block">{selectedRecord.wellbeing} / 10</span>
                </div>
              </div>

              {/* XGBoost & Risk Summary */}
              <div className="p-4 bg-purple-50/70 border border-purple-200 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-purple-600" />
                    <span className="font-bold text-purple-950">XGBoost Distress Engine Evaluation</span>
                  </div>
                  {getRiskBadge(selectedRecord.riskLevel)}
                </div>
                <div className="text-xs text-purple-900 space-y-1">
                  <p>Distress Divergence Score: <strong>{selectedRecord.distressScore ?? 25} / 100</strong></p>
                  <p>Engagement Cadence: <strong>{selectedRecord.engagement ?? 8} / 10</strong></p>
                  <p>Human Review Protocol: <strong>{selectedRecord.humanReviewStatus === 'pending' ? 'Mandatory Review Required' : 'Standard Routine'}</strong></p>
                </div>
              </div>

              {/* Notes */}
              {selectedRecord.notes && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-1.5">
                  <span className="font-bold text-slate-800 block text-xs">Complainant Submitted Notes:</span>
                  <p className="text-slate-700 leading-relaxed italic bg-white p-3 rounded-xl border border-slate-200">
                    "{selectedRecord.notes}"
                  </p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <span className="text-[11px] text-slate-400 font-mono">
                {selectedRecord.id}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleOpenCase(selectedRecord);
                    setSelectedRecord(null);
                  }}
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  Open Full Case File
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
