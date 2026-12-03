import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, 
  Search, 
  Filter, 
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Sparkles,
  Activity,
  HeartHandshake,
  MapPin,
  Calendar,
  FileText,
  Lock,
  ArrowRight
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { CaseItem, CaseloadAssignment, CheckInHistoryItem, XGBoostDistressScoreResult } from '../../types';
import { checkInService } from '../../services/checkInService';
import { findAuthorizedVictimById } from '../../config/authorizedAccounts';
import { victimActivityService } from '../../services/victimActivityService';

interface AssignedCasesViewProps {
  onSelectCase: (caseItem: CaseItem) => void;
}

interface AssignedVictimCardData {
  assignmentId: string;
  victimId: string;
  name: string;
  caseId: string;
  district: string;
  assignedDate: string;
  riskLevel: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
  distressScore: number;
  latestCheckIn: CheckInHistoryItem | null;
  lastActivityTime: string;
  supportRequestStatus: string;
  hasUnacknowledgedSupportRequest: boolean;
  locationSharingStatus: string;
  isLocationActive: boolean;
  humanReviewStatus: string;
  requiresReview: boolean;
  totalCheckInsCount: number;
  matchedCaseItem?: CaseItem;
}

export const AssignedCasesView: React.FC<AssignedCasesViewProps> = ({ onSelectCase }) => {
  const { 
    currentUser, 
    cases, 
    caseload, 
    supportRequests, 
    locationShares, 
    checkInHistory 
  } = useApp();
  const { user, session } = useAuth();
  const counselorId = session?.user?.id || user?.id || currentUser.id || '1374e290-383d-4e4f-bab3-642f610e84da';

  const [localCaseload, setLocalCaseload] = useState<CaseloadAssignment[]>(caseload);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRisk, setFilterRisk] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(false);

  // Sync caseload directly for this authenticated counselor
  useEffect(() => {
    let isMounted = true;
    const fetchCaseload = async () => {
      setIsLoading(true);
      try {
        const assignments = await checkInService.getCaseload(counselorId);
        if (isMounted && assignments) {
          setLocalCaseload(assignments);
        }
      } catch (err) {
        console.warn('[AssignedCasesView] Caseload fetch notice:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchCaseload();
    return () => { isMounted = false; };
  }, [counselorId]);

  // Update when context caseload changes
  useEffect(() => {
    if (caseload.length > 0) {
      setLocalCaseload(caseload);
    }
  }, [caseload]);

  // Compile individual assigned victim cards from real data
  const assignedVictims: AssignedVictimCardData[] = useMemo(() => {
    // Filter strictly to active assignments for this counselor
    const activeAssignments = localCaseload.filter(a => a.status === 'active');

    return activeAssignments.map(assignment => {
      const vId = assignment.victimId;
      const vAccount = findAuthorizedVictimById(vId);
      
      // Match existing case record if available
      const matchedCase = cases.find(c => 
        c.id.toLowerCase() === vId.toLowerCase() ||
        (vAccount && c.id.toLowerCase() === vAccount.caseId.toLowerCase()) ||
        (vAccount && c.victimAlias.toLowerCase() === vAccount.name.toLowerCase())
      );

      const name = vAccount?.name || matchedCase?.victimAlias || `Victim (${vId.slice(0, 6)})`;
      const caseId = vAccount?.caseId || matchedCase?.caseId || `CASE-${name.toUpperCase()}-01`;
      const district = matchedCase?.district || 'North East District';
      const assignedDate = assignment.createdAt 
        ? new Date(assignment.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
        : 'Sep 1, 2026';

      // 1. Live Distress & Risk Level
      const distressEval: XGBoostDistressScoreResult = victimActivityService.evaluateVictimDistress(vId);
      const distressScore = distressEval.distressScore;
      const riskLevel = distressEval.riskLevel;

      // 2. Latest Check-In & Total Check-Ins
      const victimCheckIns = checkInHistory.filter(chk => chk.victimUserId === vId);
      const latestCheckIn = victimCheckIns[0] || null;
      const totalCheckInsCount = victimCheckIns.length;

      // 3. Last Activity Time
      let lastActivityTime = assignment.createdAt || 'Recent';
      if (latestCheckIn) {
        lastActivityTime = latestCheckIn.recordedAt;
      }

      // 4. Support Request Status
      const victimRequests = supportRequests.filter(r => r.victimUserId === vId);
      const unackedRequests = victimRequests.filter(r => !r.counselorAcknowledged && (r.status === 'NEW' || r.status === 'pending'));
      let supportRequestStatus = 'No active requests';
      let hasUnacknowledgedSupportRequest = false;

      if (unackedRequests.length > 0) {
        supportRequestStatus = `🟡 ${unackedRequests.length} Unacknowledged (${unackedRequests[0].supportLabel})`;
        hasUnacknowledgedSupportRequest = true;
      } else if (victimRequests.length > 0) {
        supportRequestStatus = `🟢 ${victimRequests[0].supportLabel} (${victimRequests[0].status})`;
      }

      // 5. Location Sharing Status
      const victimLocation = locationShares.find(l => l.victimUserId === vId);
      const isLocationActive = Boolean(victimLocation?.isActive);
      const locationSharingStatus = isLocationActive 
        ? `🟢 Active (Live GPS, ±${Math.round(victimLocation?.accuracyMeters || 15)}m)`
        : '⚪ Inactive (OFF)';

      // 6. Human Review Status
      const requiresReview = distressEval.requiresHumanReview || hasUnacknowledgedSupportRequest;
      const humanReviewStatus = requiresReview ? '⚠️ Human Review Required' : '🟢 Routine Monitoring';

      return {
        assignmentId: assignment.id,
        victimId: vId,
        name,
        caseId,
        district,
        assignedDate,
        riskLevel,
        distressScore,
        latestCheckIn,
        lastActivityTime,
        supportRequestStatus,
        hasUnacknowledgedSupportRequest,
        locationSharingStatus,
        isLocationActive,
        humanReviewStatus,
        requiresReview,
        totalCheckInsCount,
        matchedCaseItem: matchedCase
      };
    });
  }, [localCaseload, cases, supportRequests, locationShares, checkInHistory]);

  // Filter based on search query and risk level
  const filteredVictims = useMemo(() => {
    return assignedVictims.filter(victim => {
      const matchesSearch = 
        victim.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        victim.caseId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        victim.district.toLowerCase().includes(searchQuery.toLowerCase());

      if (filterRisk === 'all') return matchesSearch;
      return matchesSearch && victim.riskLevel === filterRisk;
    });
  }, [assignedVictims, searchQuery, filterRisk]);

  // Handler for opening full CaseDetailView
  const handleOpenCaseFile = (victim: AssignedVictimCardData) => {
    if (victim.matchedCaseItem) {
      onSelectCase(victim.matchedCaseItem);
      return;
    }

    // Construct full CaseItem
    const constructedCase: CaseItem = {
      id: victim.victimId,
      caseId: victim.caseId,
      victimAlias: victim.name,
      assignedCounselorId: counselorId,
      counselorName: currentUser.name || 'Nousheen',
      district: victim.district,
      state: 'National Capital Region',
      patternStatus: victim.riskLevel === 'CRITICAL' || victim.riskLevel === 'HIGH' 
        ? 'concerning_trend' 
        : (victim.riskLevel === 'MODERATE' ? 'changing' : 'stable'),
      status: victim.riskLevel === 'CRITICAL' || victim.riskLevel === 'HIGH' 
        ? 'concerning_trend' 
        : (victim.riskLevel === 'MODERATE' ? 'changing' : 'stable'),
      lastCheckInDate: victim.latestCheckIn?.recordedAt || new Date().toISOString(),
      lastCheckIn: victim.latestCheckIn?.recordedAt || new Date().toISOString(),
      checkInCount: victim.totalCheckInsCount,
      pendingReview: victim.requiresReview,
      alertsCount: victim.requiresReview ? 1 : 0,
      activeTrend: victim.latestCheckIn ? `Mood ${victim.latestCheckIn.mood}/10, Sleep ${victim.latestCheckIn.sleep}/10` : 'Baseline monitoring active',
      priorityScore: victim.distressScore,
      timeline: [],
      notes: []
    };

    onSelectCase(constructedCase);
  };

  const getRiskBadgeColor = (risk: string) => {
    switch (risk) {
      case 'CRITICAL':
        return 'bg-rose-100 text-rose-800 border-rose-300';
      case 'HIGH':
        return 'bg-orange-100 text-orange-800 border-orange-300';
      case 'MODERATE':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'LOW':
      default:
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200 pb-10">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <div className="p-2 bg-blue-50 text-blue-700 rounded-xl">
              <Users className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-slate-950">Assigned Cases Directory</h1>
            <span className="text-xs bg-blue-100 text-blue-800 font-bold px-2.5 py-0.5 rounded-full">
              {assignedVictims.length} Active {assignedVictims.length === 1 ? 'Case' : 'Cases'}
            </span>
          </div>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            Dedicated complainant caseload assigned strictly to your authorized caseworker account (<span className="font-mono text-slate-700">{currentUser.name || 'Counselor'}</span>).
            Unassigned and other caseworkers' records are excluded for survivor privacy.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-xl text-slate-600 shrink-0">
          <Lock className="w-3.5 h-3.5 text-emerald-600" />
          <span>RLS Enforced Caseload</span>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search assigned cases by Name, Case ID, or District..."
            className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-slate-300 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-hidden"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-xs text-slate-500 font-medium">Filter Risk:</span>
          <select
            value={filterRisk}
            onChange={(e) => setFilterRisk(e.target.value)}
            className="text-xs border border-slate-300 rounded-xl px-3 py-2 bg-white text-slate-700 focus:outline-hidden"
          >
            <option value="all">All Risk Levels ({assignedVictims.length})</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MODERATE">Moderate</option>
            <option value="LOW">Low / Stable</option>
          </select>
        </div>
      </div>

      {/* Assigned Victim Case Cards Grid */}
      {filteredVictims.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3 shadow-xs">
          <Users className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">No Assigned Cases Found</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {searchQuery 
              ? 'No assigned cases matched your search query.' 
              : 'There are currently no active complainant assignments for this counselor profile.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredVictims.map((victim) => {
            const isHighOrCritical = victim.riskLevel === 'CRITICAL' || victim.riskLevel === 'HIGH';

            return (
              <div 
                key={victim.victimId}
                className={`bg-white rounded-2xl border transition-all duration-200 shadow-xs hover:shadow-md flex flex-col justify-between overflow-hidden ${
                  victim.requiresReview 
                    ? 'border-amber-300 ring-1 ring-amber-300/40' 
                    : 'border-slate-200'
                }`}
              >
                {/* Top Card Header */}
                <div className="p-5 border-b border-slate-100 bg-gradient-to-r from-slate-50/50 to-white flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                      isHighOrCritical 
                        ? 'bg-rose-100 text-rose-800 border border-rose-200' 
                        : 'bg-blue-100 text-blue-800 border border-blue-200'
                    }`}>
                      {victim.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-base font-bold text-slate-950">{victim.name}</h2>
                        <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200">
                          {victim.caseId}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1">
                        <span>{victim.district}</span>
                        <span>•</span>
                        <span>Assigned: {victim.assignedDate}</span>
                      </div>
                    </div>
                  </div>

                  <span className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border uppercase tracking-wider ${getRiskBadgeColor(victim.riskLevel)}`}>
                    {victim.riskLevel}
                  </span>
                </div>

                {/* Card Body Key Metrics */}
                <div className="p-5 space-y-3.5 text-xs">
                  {/* Row 1: Distress Score & Human Review */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                      <span className="text-slate-400 text-[10px] uppercase font-bold tracking-wider block">
                        Distress Score
                      </span>
                      <div className="mt-1 flex items-baseline gap-1.5">
                        <span className="text-lg font-black text-slate-900 font-mono">
                          {victim.distressScore}
                        </span>
                        <span className="text-[10px] text-slate-400">/ 100</span>
                      </div>
                    </div>

                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                      <span className="text-slate-400 text-[10px] uppercase font-bold tracking-wider block">
                        Human Review
                      </span>
                      <div className="mt-1">
                        <span className={`font-semibold text-xs inline-flex items-center gap-1 ${
                          victim.requiresReview ? 'text-amber-700' : 'text-emerald-700'
                        }`}>
                          {victim.humanReviewStatus}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Row 2: Latest Check-In */}
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-teal-600 shrink-0" />
                      <div className="min-w-0">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Latest Check-In</span>
                        <p className="text-xs text-slate-800 font-medium truncate">
                          {victim.latestCheckIn ? (
                            <>
                              <span className="font-bold text-slate-900">
                                Mood {victim.latestCheckIn.mood}/10
                              </span>
                              {' • '}
                              <span>Sleep {victim.latestCheckIn.sleep}/10</span>
                              {' • '}
                              <span className="text-slate-500">
                                ({victim.latestCheckIn.source === 'SCHEDULED' ? 'Scheduled' : 'Self-Initiated'})
                              </span>
                            </>
                          ) : (
                            <span className="text-slate-400 italic">No check-in recorded yet</span>
                          )}
                        </p>
                      </div>
                    </div>
                    {victim.latestCheckIn && (
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        {new Date(victim.latestCheckIn.recordedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                      </span>
                    )}
                  </div>

                  {/* Row 3: Support Requests & Location Sharing Indicators */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200/60 flex items-center gap-2">
                      <HeartHandshake className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                      <div className="truncate">
                        <span className="text-slate-400 text-[10px] block">Support Request</span>
                        <span className="font-medium text-slate-800 truncate block">
                          {victim.supportRequestStatus}
                        </span>
                      </div>
                    </div>

                    <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200/60 flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <div className="truncate">
                        <span className="text-slate-400 text-[10px] block">Location Sharing</span>
                        <span className="font-medium text-slate-800 truncate block">
                          {victim.locationSharingStatus}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Action Footer */}
                <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[10px] font-mono text-slate-400">
                    ID: {victim.victimId.slice(0, 18)}...
                  </span>

                  <button
                    type="button"
                    onClick={() => handleOpenCaseFile(victim)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
                  >
                    <span>Open Case File</span>
                    <ArrowRight className="w-3.5 h-3.5" />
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
