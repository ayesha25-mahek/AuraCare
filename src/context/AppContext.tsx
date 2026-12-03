import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  UserRole, 
  UserProfile, 
  CheckInRecord, 
  PersonalBaseline, 
  DistressFingerprint, 
  EarlyWarningWindow, 
  SupportActivity, 
  ActivityFeedback, 
  EventItem, 
  JournalEntry, 
  ConsentSettings, 
  CaseRecord, 
  AlertItem, 
  KnowledgeDocument, 
  AuditLog, 
  NotificationItem,
  DistressPatternStatus,
  CheckInSchedule,
  CaseloadAssignment,
  XGBoostDistressScoreResult,
  DistressScoringInput,
  HelpRequestItem,
  VictimLocationShare,
  CheckInHistoryItem,
  CheckInSource
} from '../types';
import { 
  DEMO_USERS, 
  SCENARIO_STABLE_CHECKINS, 
  SCENARIO_CHANGING_CHECKINS, 
  SCENARIO_CONCERNING_CHECKINS, 
  INITIAL_BASELINES, 
  INITIAL_FINGERPRINTS, 
  INITIAL_EARLY_WARNINGS, 
  SUPPORT_ACTIVITIES, 
  INITIAL_FEEDBACK_HISTORY, 
  INITIAL_EVENTS, 
  INITIAL_JOURNAL_ENTRIES, 
  INITIAL_CONSENT, 
  INITIAL_CASES, 
  INITIAL_ALERTS, 
  INITIAL_KNOWLEDGE_DOCUMENTS, 
  INITIAL_AUDIT_LOGS, 
  INITIAL_NOTIFICATIONS,
  DISTRICT_METRICS,
  STATE_METRICS,
  NATIONAL_METRICS
} from '../data/mockData';
import { useAuth } from './AuthContext';
import { checkInService, formatTime12h } from '../services/checkInService';
import { helpRequestService } from '../services/helpRequestService';
import { locationService } from '../services/locationService';
import { xgboostDistressService } from '../services/xgboostDistressService';
import { safetyRiskService } from '../services/safetyRiskService';
import { distressHistoryService } from '../services/distressHistoryService';
import { 
  AUTHORIZED_VICTIMS, 
  AUTHORIZED_COUNSELLOR, 
  findAuthorizedVictimByEmail, 
  findAuthorizedVictimById, 
  isAuthorizedCounsellor 
} from '../config/authorizedAccounts';

export type DemoScenario = 'stable' | 'changing' | 'concerning_trend';

interface AppContextType {
  // Authentication & Role
  currentRole: UserRole;
  currentUser: UserProfile;
  setRole: (role: UserRole) => void;
  isLoggedIn: boolean;
  login: (caseId: string, role: UserRole) => void;
  logout: () => void;

  // Victim Scenario Switcher
  activeScenario: DemoScenario;
  switchScenario: (scenario: DemoScenario) => void;

  // Victim Data
  checkIns: CheckInRecord[];
  addCheckIn: (data: Omit<CheckInRecord, 'id' | 'caseId' | 'timestamp' | 'signalsObserved'> & { notes?: string; hasVoice?: boolean }) => void;
  baseline: PersonalBaseline;
  fingerprint: DistressFingerprint;
  earlyWarning: EarlyWarningWindow;
  activities: SupportActivity[];
  activityFeedback: ActivityFeedback[];
  recordActivityFeedback: (activityId: string, activityTitle: string, beforeMood: number, afterMood: number, helpful: 'yes' | 'somewhat' | 'no', notes?: string) => void;
  
  events: EventItem[];
  addEvent: (event: Omit<EventItem, 'id' | 'caseId'>) => void;
  
  journalEntries: JournalEntry[];
  addJournalEntry: (entry: Omit<JournalEntry, 'id' | 'caseId' | 'date'>) => void;
  deleteJournalEntry: (id: string) => void;

  consents: ConsentSettings;
  updateConsent: (key: keyof ConsentSettings, value: boolean) => void;

  // Counselor / Case Management
  cases: CaseRecord[];
  selectedCaseId: string | null;
  setSelectedCaseId: (id: string | null) => void;
  addCaseNote: (caseId: string, noteText: string) => void;
  recordIntervention: (caseId: string, actionName: string, notes: string) => void;
  
  // Alerts & Audit
  alerts: AlertItem[];
  addAlert: (alert: AlertItem) => void;
  acknowledgeAlert: (alertId: string) => void;
  auditLogs: AuditLog[];
  notifications: NotificationItem[];
  markNotificationRead: (id: string) => void;
  checkInSchedules: CheckInSchedule[];
  caseload: CaseloadAssignment[];
  assignVictimToCaseload: (victimId: string) => Promise<void>;
  assignCheckInSchedule: (schedule: Omit<CheckInSchedule, 'id' | 'status' | 'consecutiveMissedCount' | 'totalMissedCount' | 'monitoringStatus' | 'humanReviewStatus'>) => Promise<void>;
  completeScheduledCheckIn: () => Promise<void>;
  markScheduleReviewed: (scheduleId: string) => Promise<void>;
  updateCheckInSchedule: (scheduleId: string, updates: Partial<Pick<CheckInSchedule, 'active' | 'frequency' | 'scheduledTime' | 'gracePeriodMinutes'>>) => Promise<void>;
  supportRequests: HelpRequestItem[];
  unacknowledgedSupportRequestsCount: number;
  acknowledgeSupportRequest: (requestId: string) => Promise<void>;
  refreshSupportRequests: () => Promise<void>;
  locationShares: VictimLocationShare[];
  activeLocationSharesCount: number;
  refreshLocationShares: () => Promise<void>;
  checkInHistory: CheckInHistoryItem[];
  unreviewedCheckInsCount: number;
  refreshCheckInHistory: () => Promise<void>;

  // Aggregated Role Stats
  districtStats: {
    districtName: string;
    totalActiveCases: number;
    stableCases: number;
    changingCases: number;
    concerningCases: number;
    counselorsAvailable: number;
    legalAidCapacity: number;
    emergencyHousingCapacity: number;
  };
  stateStats: {
    stateName: string;
    totalCases: number;
    counselorWorkforce: number;
    averageResolutionDays: number;
    districts: {
      name: string;
      totalCases: number;
      stable: number;
      changing: number;
      concerning: number;
      counselors: number;
      rebalanceAlert: boolean;
    }[];
  };
  nationalStats: {
    totalNationwideCases: number;
    participatingStates: number;
    safetyEventsResolved: number;
    complianceScore: number;
    safetyIncidents: {
      id: string;
      type: string;
      severity: string;
      resolution: string;
      timestamp: string;
    }[];
  };
  systemAdminStats: {
    uptime: string;
    latencyMs: number;
    errorRate: string;
    activeSessions: number;
    integrations: {
      name: string;
      status: string;
      lastPing: string;
    }[];
    auditLogs: {
      id: string;
      timestamp: string;
      user: string;
      action: string;
      target: string;
      status: string;
    }[];
  };
    
  // Knowledge Base & AI Configuration
  knowledgeDocs: KnowledgeDocument[];
  addKnowledgeDoc: (doc: Omit<KnowledgeDocument, 'id' | 'uploadedAt'>) => void;
  toggleDocApproval: (id: string) => void;
  
  aiProviderConfig: {
    provider: string;
    model: string;
    mockEnabled: boolean;
  };
  setAiProviderConfig: (config: { provider: string; model: string; mockEnabled: boolean }) => void;

  // Safe Exit & Emergency Modal
  isSafeExitActive: boolean;
  triggerSafeExit: () => void;
  deactivateSafeExit: () => void;
  isEmergencyModalOpen: boolean;
  setEmergencyModalOpen: (open: boolean) => void;
  isArchitectureModalOpen: boolean;
  setArchitectureModalOpen: (open: boolean) => void;

  // XGBoost Distress Scoring Service
  evaluateXGBoostDistress: (input: DistressScoringInput) => XGBoostDistressScoreResult;

  // Active navigation tab & activity deep-linking
  activeTab: string;
  setActiveTab: (tab: string) => void;
  selectedActivityId: string | null;
  setSelectedActivityId: (id: string | null) => void;
  launchActivity: (activityId: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { session, user, signOut } = useAuth();

  const getInitialAuth = (): { role: UserRole; userProfile: UserProfile } => {
    try {
      const stored = typeof localStorage !== 'undefined' ? localStorage.getItem('aura_auth_session') : null;
      const parsed = stored ? JSON.parse(stored) : null;
      const u = session?.user || user || parsed?.user;
      if (u) {
        const userEmail = (u.email || '').trim().toLowerCase();
        if (isAuthorizedCounsellor(userEmail) || u.app_metadata?.role === 'counselor' || u.user_metadata?.role === 'counselor') {
          return {
            role: 'counselor',
            userProfile: {
              id: u.id || AUTHORIZED_COUNSELLOR.id,
              caseId: AUTHORIZED_COUNSELLOR.caseId,
              name: 'Nousheen',
              role: 'counselor',
              language: 'en',
              preferredInput: 'text',
              district: 'North East District',
              state: 'National Capital Region',
              createdAt: u.created_at || '2026-09-01T00:00:00Z'
            }
          };
        }
        const matchedVictim = findAuthorizedVictimByEmail(userEmail) || findAuthorizedVictimById(u.id);
        if (matchedVictim) {
          return {
            role: 'victim',
            userProfile: {
              id: u.id || matchedVictim.id,
              caseId: matchedVictim.caseId,
              name: matchedVictim.name,
              role: 'victim',
              language: 'en',
              preferredInput: 'both',
              district: 'North East District',
              state: 'National Capital Region',
              counselorId: AUTHORIZED_COUNSELLOR.id,
              counselorName: 'Nousheen (Counselor)',
              createdAt: u.created_at || '2026-09-01T00:00:00Z'
            }
          };
        }
      }
    } catch {}
    return { role: 'victim', userProfile: DEMO_USERS.victim };
  };

  const initialAuth = getInitialAuth();
  const [currentRole, setCurrentRole] = useState<UserRole>(initialAuth.role);
  const [currentUser, setCurrentUser] = useState<UserProfile>(initialAuth.userProfile);
  const [activeScenario, setActiveScenario] = useState<DemoScenario>('concerning_trend');
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);

  const launchActivity = (activityId: string) => {
    setSelectedActivityId(activityId);
    setActiveTab('mood_support');
  };

  // Scenario-specific datasets
  const [checkIns, setCheckIns] = useState<CheckInRecord[]>(SCENARIO_CONCERNING_CHECKINS);
  const [baseline, setBaseline] = useState<PersonalBaseline>(INITIAL_BASELINES.concerning_trend);
  const [fingerprint, setFingerprint] = useState<DistressFingerprint>(INITIAL_FINGERPRINTS.concerning_trend);
  const [earlyWarning, setEarlyWarning] = useState<EarlyWarningWindow>(INITIAL_EARLY_WARNINGS.concerning_trend);

  // General App Data
  const [activities, setActivities] = useState<SupportActivity[]>(SUPPORT_ACTIVITIES);
  const [activityFeedback, setActivityFeedback] = useState<ActivityFeedback[]>(INITIAL_FEEDBACK_HISTORY);
  const [events, setEvents] = useState<EventItem[]>(INITIAL_EVENTS);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>(INITIAL_JOURNAL_ENTRIES);
  const [consents, setConsents] = useState<ConsentSettings>(INITIAL_CONSENT);
  const [cases, setCases] = useState<CaseRecord[]>(INITIAL_CASES);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>('case-rec-01');
  const [alerts, setAlerts] = useState<AlertItem[]>(INITIAL_ALERTS);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(INITIAL_AUDIT_LOGS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [checkInSchedules, setCheckInSchedules] = useState<CheckInSchedule[]>([]);
  const [caseload, setCaseload] = useState<CaseloadAssignment[]>([]);
  const [supportRequests, setSupportRequests] = useState<HelpRequestItem[]>([]);
  const [locationShares, setLocationShares] = useState<VictimLocationShare[]>([]);
  const [checkInHistory, setCheckInHistory] = useState<CheckInHistoryItem[]>([]);
  const [knowledgeDocs, setKnowledgeDocs] = useState<KnowledgeDocument[]>(INITIAL_KNOWLEDGE_DOCUMENTS);

  const unacknowledgedSupportRequestsCount = supportRequests.filter(r => !r.counselorAcknowledged).length;
  const activeLocationSharesCount = locationShares.filter(s => s.isActive).length;
  const unreviewedCheckInsCount = checkInHistory.filter(c => c.humanReviewStatus === 'pending' || c.riskLevel === 'HIGH' || c.riskLevel === 'CRITICAL').length;

  const refreshSupportRequests = async () => {
    const effectiveUserId = session?.user?.id || currentUser.id || AUTHORIZED_COUNSELLOR.id;
    try {
      const list = await helpRequestService.getRequestsForCounselor(effectiveUserId);
      setSupportRequests(list);
    } catch (e) {
      console.error('Unable to refresh support requests:', e);
    }
  };

  const refreshLocationShares = async () => {
    const effectiveUserId = session?.user?.id || currentUser.id || AUTHORIZED_COUNSELLOR.id;
    try {
      const list = await locationService.getLocationSharesForCounselor(effectiveUserId);
      setLocationShares(list);
    } catch (e) {
      console.error('Unable to refresh location shares:', e);
    }
  };

  const refreshCheckInHistory = async () => {
    const effectiveUserId = session?.user?.id || currentUser.id || AUTHORIZED_COUNSELLOR.id;
    try {
      const list = await checkInService.getCheckInHistoryForCounselor(effectiveUserId);
      setCheckInHistory(list);
    } catch (e) {
      console.error('Unable to refresh check-in history:', e);
    }
  };

  const acknowledgeSupportRequest = async (requestId: string) => {
    const counselorId = session?.user?.id || currentUser.id || AUTHORIZED_COUNSELLOR.id;
    const counselorName = currentUser.name || 'Nousheen';
    await helpRequestService.acknowledgeHelpRequest(requestId, counselorId, counselorName);
    await refreshSupportRequests();
  };

  const [aiProviderConfig, setAiProviderConfig] = useState({
    provider: 'gemini',
    model: 'gemini-3.8-flash',
    mockEnabled: true,
  });

  const [isSafeExitActive, setIsSafeExitActive] = useState<boolean>(false);
  const [isEmergencyModalOpen, setEmergencyModalOpen] = useState<boolean>(false);
  const [isArchitectureModalOpen, setArchitectureModalOpen] = useState<boolean>(false);

  useEffect(() => {
    const effectiveUserId = session?.user?.id || currentUser.id || AUTHORIZED_COUNSELLOR.id;
    const loadManagedData = () => {
      checkInService.getSchedules(effectiveUserId, currentRole)
        .then(setCheckInSchedules)
        .catch(error => console.error('Unable to load managed check-in schedules:', error));
      if (currentRole === 'counselor' || currentRole === 'support_staff') {
        checkInService.getCaseload(effectiveUserId)
          .then(setCaseload)
          .catch(error => console.error('Unable to load staff caseload:', error));
        helpRequestService.getRequestsForCounselor(effectiveUserId)
          .then(setSupportRequests)
          .catch(error => console.error('Unable to load support requests:', error));
        locationService.getLocationSharesForCounselor(effectiveUserId)
          .then(setLocationShares)
          .catch(error => console.error('Unable to load location shares:', error));
        checkInService.getCheckInHistoryForCounselor(effectiveUserId)
          .then(setCheckInHistory)
          .catch(error => console.error('Unable to load check-in history:', error));
      } else {
        setCaseload([]);
      }
      checkInService.getNotifications(effectiveUserId)
        .then(managed => {
          if (managed && Array.isArray(managed)) {
            setNotifications(previous => {
              const previousMap = new Map(previous.map(p => [p.id, p]));
              const mergedMap = new Map<string, NotificationItem>();
              
              // First add all managed items
              managed.forEach(m => {
                const prev = previousMap.get(m.id);
                mergedMap.set(m.id, {
                  ...m,
                  read: prev ? (prev.read || m.read) : m.read
                });
              });

              // Only keep previous items if user is NOT counselor (avoiding leaking victim demo checkin reminders to counselor view)
              if (currentRole !== 'counselor') {
                previous.forEach(p => {
                  if (!mergedMap.has(p.id) && !p.id.startsWith('notif-help-')) {
                    mergedMap.set(p.id, p);
                  }
                });
              }

              const result = Array.from(mergedMap.values()).sort(
                (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
              );

              return result;
            });
          }
        })
        .catch(error => console.error('Unable to load managed check-in notifications:', error));
    };

    loadManagedData();

    // 3-second polling and window focus / custom event listeners for instant cross-session sync
    const pollTimer = setInterval(loadManagedData, 3000);
    window.addEventListener('focus', loadManagedData);
    window.addEventListener('aura-care:notifications-updated', loadManagedData);
    window.addEventListener('aura-care:help-requests-updated', loadManagedData);
    window.addEventListener('aura-care:location-updated', loadManagedData);
    window.addEventListener('aura-care:check-in-recorded', loadManagedData);
    return () => {
      clearInterval(pollTimer);
      window.removeEventListener('focus', loadManagedData);
      window.removeEventListener('aura-care:notifications-updated', loadManagedData);
      window.removeEventListener('aura-care:help-requests-updated', loadManagedData);
      window.removeEventListener('aura-care:location-updated', loadManagedData);
      window.removeEventListener('aura-care:check-in-recorded', loadManagedData);
    };
  }, [session?.user?.id, currentUser.id, currentRole]);

  const assignVictimToCaseload = async (victimId: string) => {
    const counselorId = session?.user?.id || currentUser.id || AUTHORIZED_COUNSELLOR.id;
    if (caseload.some(c => c.victimId === victimId && c.status === 'active')) {
      return;
    }
    const assignment = await checkInService.assignVictim(counselorId, victimId);
    setCaseload(previous => [assignment, ...previous.filter(c => c.victimId !== victimId)]);
  };

  const assignCheckInSchedule = async (schedule: Omit<CheckInSchedule, 'id' | 'status' | 'consecutiveMissedCount' | 'totalMissedCount' | 'monitoringStatus' | 'humanReviewStatus'>) => {
    const created = await checkInService.assignSchedule(schedule);
    setCheckInSchedules(previous => [created, ...previous]);
    
    const targetVictim = findAuthorizedVictimById(schedule.victimUserId);
    const victimDisplayName = targetVictim ? targetVictim.name : 'Victim';
    const formattedTime = formatTime12h(schedule.scheduledTime);
    const freqDisplay = schedule.frequency === 'daily' ? 'Daily' : 'Weekly';

    const counselorNotif: NotificationItem = {
      id: `notif-counselor-${Date.now()}`,
      title: 'Check-In Schedule Assigned',
      message: `A managed ${schedule.frequency} check-in schedule at ${formattedTime} is now active for ${victimDisplayName}.`,
      timestamp: new Date().toISOString(),
      type: 'counselor',
      read: false
    };

    const victimNotif: NotificationItem = {
      id: `notif-victim-${Date.now() + 1}`,
      recipientUserId: schedule.victimUserId,
      title: 'Support Check-In Assigned',
      message: `Nousheen (Counselor) assigned you a ${freqDisplay} check-in at ${formattedTime}.`,
      timestamp: new Date().toISOString(),
      type: 'reminder',
      read: false
    };

    setNotifications(previous => [counselorNotif, victimNotif, ...previous]);
  };

  const completeScheduledCheckIn = async () => {
    const activeSchedule = checkInSchedules.find(schedule => schedule.active && ['due', 'reminder', 'missed'].includes(schedule.status));
    if (!activeSchedule) return;
    const completedAt = await checkInService.completeNextSchedule(activeSchedule);
    setCheckInSchedules(previous => previous.map(schedule => schedule.id === activeSchedule.id
      ? { ...schedule, status: 'completed', lastCompletedAt: completedAt, consecutiveMissedCount: 0 }
      : schedule));
  };

  const markScheduleReviewed = async (scheduleId: string) => {
    if (!session?.user) return;
    await checkInService.updateReviewStatus(scheduleId, 'reviewed', session.user.id);
    setCheckInSchedules(previous => previous.map(schedule => schedule.id === scheduleId
      ? { ...schedule, humanReviewStatus: 'reviewed' }
      : schedule));
  };

  const updateCheckInSchedule = async (scheduleId: string, updates: Partial<Pick<CheckInSchedule, 'active' | 'frequency' | 'scheduledTime' | 'gracePeriodMinutes'>>) => {
    const updated = await checkInService.updateSchedule(scheduleId, updates);
    setCheckInSchedules(previous => previous.map(schedule => schedule.id === scheduleId ? updated : schedule));
  };

  // Aggregated Role Stats
  const [districtStats] = useState({
    districtName: DISTRICT_METRICS.districtName,
    totalActiveCases: DISTRICT_METRICS.totalActiveCases,
    stableCases: DISTRICT_METRICS.stableCount,
    changingCases: DISTRICT_METRICS.changingCount,
    concerningCases: DISTRICT_METRICS.concerningCount,
    counselorsAvailable: DISTRICT_METRICS.counselorCount,
    legalAidCapacity: 6,
    emergencyHousingCapacity: 12
  });

  const [stateStats] = useState({
    stateName: STATE_METRICS.stateName,
    totalCases: STATE_METRICS.totalCases,
    counselorWorkforce: 88,
    averageResolutionDays: 14.2,
    districts: STATE_METRICS.districtComparison.map(d => ({
      name: d.district,
      totalCases: d.cases,
      stable: Math.round(d.cases * 0.7),
      changing: Math.round(d.cases * 0.2),
      concerning: Math.round(d.cases * 0.1),
      counselors: d.counselors,
      rebalanceAlert: d.gap === 'High' || d.gap === 'Moderate'
    }))
  });

  const [nationalStats] = useState({
    totalNationwideCases: NATIONAL_METRICS.totalEnrolledCases,
    participatingStates: 28,
    safetyEventsResolved: 1420,
    complianceScore: 100,
    safetyIncidents: [
      {
        id: 'INC-2026-091',
        type: 'Emergency Button Triggered',
        severity: 'high',
        resolution: 'Counselor telephonic check completed in 4 mins. Complainant safe with family.',
        timestamp: '2026-09-18T05:22:00Z'
      },
      {
        id: 'INC-2026-088',
        type: 'Tele-MANAS Inbound Routing',
        severity: 'medium',
        resolution: 'Direct intake protocol initiated with district One-Stop Centre.',
        timestamp: '2026-09-17T14:10:00Z'
      },
      {
        id: 'INC-2026-082',
        type: 'Safe Exit Trigger Disguise Verification',
        severity: 'low',
        resolution: 'Audit test verified weather page rendered with zero referrer trace.',
        timestamp: '2026-09-16T11:45:00Z'
      }
    ]
  });

  const [systemAdminStats] = useState({
    uptime: '99.99%',
    latencyMs: 18,
    errorRate: '0.001%',
    activeSessions: 184,
    integrations: [
      { name: 'Tele-MANAS National Health API', status: 'connected', lastPing: '12 seconds ago' },
      { name: '112 Emergency Dispatch Gateway', status: 'connected', lastPing: '5 seconds ago' },
      { name: 'NALSA Legal Aid Registry', status: 'connected', lastPing: '1 minute ago' },
      { name: 'National SMS/Voice Outbound Trunk', status: 'connected', lastPing: '20 seconds ago' }
    ],
    auditLogs: [
      { id: 'LOG-991', timestamp: '2026-09-18T08:12:00Z', user: 'System-Watcher', action: 'RAG Embeddings Re-Indexed', target: 'pgvector_chunks', status: 'success' },
      { id: 'LOG-990', timestamp: '2026-09-18T07:45:00Z', user: 'Nousheen', action: 'Case Access Verified', target: 'CASE-AYESHA-01', status: 'success' },
      { id: 'LOG-989', timestamp: '2026-09-18T06:16:00Z', user: 'ML-Engine', action: 'Non-Diagnostic Alert Generated', target: 'CASE-AYESHA-01', status: 'success' },
      { id: 'LOG-988', timestamp: '2026-09-18T05:30:00Z', user: 'Ayesha', action: 'Safe Exit Trigger Handled', target: 'Disguise Switch', status: 'success' },
      { id: 'LOG-987', timestamp: '2026-09-17T22:00:00Z', user: 'System-Watcher', action: 'Differential Privacy Audit (k=10)', target: 'District Aggregates', status: 'verified' }
    ]
  });

  const addAlert = (alert: AlertItem) => {
    setAlerts(prev => [alert, ...prev]);
  };

  // Sync role switch
  const setRole = (role: UserRole) => {
    setCurrentRole(role);
    setCurrentUser(DEMO_USERS[role]);
    // Reset to appropriate role dashboard
    setActiveTab('dashboard');
    
    // Log audit
    const newLog: AuditLog = {
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: DEMO_USERS[role].id,
      userName: DEMO_USERS[role].name,
      role: role,
      action: 'ROLE_SWITCH_DEMO',
      resource: `Portal Access: ${role.toUpperCase()}`,
      result: 'Success',
      details: `Switched view to ${role}`
    };
    setAuditLogs(prev => [newLog, ...prev]);
  };

  const login = (caseId: string, role: UserRole) => {
    setRole(role);
  };

  const logout = () => {
    void signOut().then(({ error }) => {
      if (error) {
        console.error('Unable to sign out of Supabase:', error);
        return;
      }
      window.location.replace('/');
    });
  };

  useEffect(() => {
    if (!user) return;
    const userEmail = (user.email || '').trim().toLowerCase();

    // 1. Check if user is the authorized counselor (Nousheen)
    if (isAuthorizedCounsellor(userEmail) || user.app_metadata?.role === 'counselor' || user.user_metadata?.role === 'counselor') {
      setCurrentRole('counselor');
      setCurrentUser({
        id: user.id || AUTHORIZED_COUNSELLOR.id,
        caseId: AUTHORIZED_COUNSELLOR.caseId,
        name: 'Nousheen',
        role: 'counselor',
        language: 'en',
        preferredInput: 'text',
        district: 'North East District',
        state: 'National Capital Region',
        createdAt: user.created_at || '2026-09-01T00:00:00Z'
      });
      return;
    }

    // 2. Check if user is one of the 4 authorized victims (Ayesha, Mariya, Adiba, Nazneen)
    const matchedVictim = findAuthorizedVictimByEmail(userEmail) || findAuthorizedVictimById(user.id);
    if (matchedVictim) {
      setCurrentRole('victim');
      setCurrentUser({
        id: user.id || matchedVictim.id,
        caseId: matchedVictim.caseId,
        name: matchedVictim.name,
        role: 'victim',
        language: 'en',
        preferredInput: 'both',
        district: 'North East District',
        state: 'National Capital Region',
        counselorId: AUTHORIZED_COUNSELLOR.id,
        counselorName: 'Nousheen (Counselor)',
        createdAt: user.created_at || '2026-09-01T00:00:00Z'
      });
      return;
    }

    // 3. Fallback generic auth role
    const authRole = (user.app_metadata?.role || user.user_metadata?.role) as UserRole | undefined;
    if (authRole && ['victim', 'counselor', 'support_staff', 'district_officer', 'state_officer', 'national_admin', 'system_admin'].includes(authRole)) {
      setCurrentRole(authRole);
    }
    const victimName = user.user_metadata?.full_name || user.user_metadata?.name || (userEmail ? userEmail.split('@')[0] : 'Victim');
    setCurrentUser(previous => ({
      ...previous,
      id: user.id,
      name: victimName,
      createdAt: user.created_at
    }));
  }, [user]);

  // Switch demonstration scenarios
  const switchScenario = (scenario: DemoScenario) => {
    setActiveScenario(scenario);
    if (scenario === 'stable') {
      setCheckIns(SCENARIO_STABLE_CHECKINS);
      setBaseline(INITIAL_BASELINES.stable);
      setFingerprint(INITIAL_FINGERPRINTS.stable);
      setEarlyWarning(INITIAL_EARLY_WARNINGS.stable);
    } else if (scenario === 'changing') {
      setCheckIns(SCENARIO_CHANGING_CHECKINS);
      setBaseline(INITIAL_BASELINES.changing);
      setFingerprint(INITIAL_FINGERPRINTS.changing);
      setEarlyWarning(INITIAL_EARLY_WARNINGS.changing);
    } else {
      setCheckIns(SCENARIO_CONCERNING_CHECKINS);
      setBaseline(INITIAL_BASELINES.concerning_trend);
      setFingerprint(INITIAL_FINGERPRINTS.concerning_trend);
      setEarlyWarning(INITIAL_EARLY_WARNINGS.concerning_trend);
    }

    // Add audit log
    const newLog: AuditLog = {
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: currentUser.id,
      userName: currentUser.name,
      role: currentRole,
      action: 'SCENARIO_SWITCH',
      resource: `Demonstration Dataset: ${scenario.toUpperCase()}`,
      result: 'Success',
      details: `Active signals recalibrated to ${scenario}`
    };
    setAuditLogs(prev => [newLog, ...prev]);
  };

  // Check-In handler
  const addCheckIn = (data: Omit<CheckInRecord, 'id' | 'caseId' | 'timestamp' | 'signalsObserved'> & { notes?: string; hasVoice?: boolean }) => {
    const signalsObserved: string[] = [];
    if (data.mood < 5) signalsObserved.push('Mood score lower than 30-day baseline');
    if (data.sleep < 5) signalsObserved.push('Sleep rating suggests disruption');
    if (data.wellbeing < 5) signalsObserved.push('Self-reported well-being lower');
    if (signalsObserved.length === 0) signalsObserved.push('Signals aligned with baseline');

    const newRecord: CheckInRecord = {
      id: `chk-${Date.now()}`,
      caseId: currentUser.caseId,
      timestamp: new Date().toISOString(),
      mood: data.mood,
      sleep: data.sleep,
      wellbeing: data.wellbeing,
      notes: data.notes || '',
      hasVoice: data.hasVoice || false,
      voiceDurationSeconds: data.hasVoice ? 14 : undefined,
      voiceMetrics: data.hasVoice ? {
        pitchStability: 0.81,
        pauseRate: 0.22,
        speechCadence: 122
      } : undefined,
      signalsObserved
    };

    setCheckIns(prev => [newRecord, ...prev]);

    // Recalculate baseline and fingerprint locally for responsiveness
    setBaseline(prev => ({
      ...prev,
      recentMoodAverage: Number(((prev.recentMoodAverage * 4 + data.mood) / 5).toFixed(1)),
      recentSleepAverage: Number(((prev.recentSleepAverage * 4 + data.sleep) / 5).toFixed(1)),
      recentWellbeingAverage: Number(((prev.recentWellbeingAverage * 4 + data.wellbeing) / 5).toFixed(1)),
    }));

    // XGBoost Distress Scoring Evaluation
    const xgbResult = xgboostDistressService.evaluateDistress({
      mood: data.mood,
      sleep: data.sleep,
      wellbeing: data.wellbeing,
      responseLength: (data.notes || '').length,
      missedCheckIns: 0,
      recentPatternChanges: data.mood <= 3 || data.sleep <= 3 ? 65 : data.mood <= 5 ? 35 : 15
    });

    if (xgbResult.requiresHumanReview) {
      const alertItem: AlertItem = {
        id: `alt-${Date.now()}`,
        caseId: currentUser.caseId,
        timestamp: newRecord.timestamp,
        status: xgbResult.riskLevel === 'CRITICAL' ? 'concerning_trend' : 'changing',
        title: `XGBoost Distress Divergence: ${xgbResult.distressScore}/100 (${xgbResult.riskLevel})`,
        observedSignals: xgbResult.contributingSignals.map(s => `${s.signalName} (${s.scoreImpact >= 0 ? '+' : ''}${s.scoreImpact})`),
        baselineComparison: `Multi-signal score of ${xgbResult.distressScore}/100 deviates from baseline`,
        confidence: xgbResult.confidence,
        recommendedReview: xgbResult.recommendedAction,
        acknowledged: false
      };
      setAlerts(prev => [alertItem, ...prev]);

      if (xgbResult.distressScore >= 80 && session?.user?.id) {
        void safetyRiskService.notifyAssignedCounsellorForHighRiskEvent({
          userId: session.user.id,
          riskLevel: 'HIGH_RISK_SELF_HARM',
          evidenceType: 'xgboost_critical_distress_threshold',
          timestamp: newRecord.timestamp
        }).catch(err => console.warn('[AppContext] XGBoost critical alert dispatch notice:', err));
      }
    }

    // Persist longitudinal distress evaluation record
    const targetUserId = session?.user?.id || currentUser.caseId || 'victim-user';
    void distressHistoryService.saveDistressEvaluation({
      userId: targetUserId,
      result: xgbResult,
      source: 'check_in',
      evaluatedAt: newRecord.timestamp
    }).catch(err => console.warn('[AppContext] Distress evaluation history save notice:', err));

    // Notification
    const notif: NotificationItem = {
      id: `notif-${Date.now()}`,
      title: 'Check-In Recorded',
      message: `Your voluntary check-in was safely stored and analyzed by the XGBoost Distress Engine (Score: ${xgbResult.distressScore}/100).`,
      timestamp: new Date().toISOString(),
      type: 'reminder',
      read: false
    };
    setNotifications(prev => [notif, ...prev]);
    const activeDueSchedule = checkInSchedules.find(schedule => schedule.active && ['due', 'reminder', 'missed'].includes(schedule.status));
    const checkInSource: CheckInSource = activeDueSchedule ? 'SCHEDULED' : 'SELF_INITIATED';
    const scheduleTitle = activeDueSchedule ? `${activeDueSchedule.frequency === 'daily' ? 'Daily' : 'Weekly'} ${formatTime12h(activeDueSchedule.scheduledTime)}` : null;
    const effectiveVictimUserId = session?.user?.id || currentUser.id || 'e81a3d90-7d34-4b52-9c12-78d1f2a34561';

    void checkInService.recordCheckIn({
      userId: effectiveVictimUserId,
      victimName: currentUser.name || 'Ayesha',
      caseId: currentUser.caseId || 'CASE-AYESHA-01',
      source: checkInSource,
      scheduleId: activeDueSchedule ? activeDueSchedule.id : null,
      scheduleTitle: scheduleTitle,
      mood: data.mood,
      sleep: data.sleep,
      wellbeing: data.wellbeing,
      engagement: 8,
      notes: data.notes,
      hasVoice: data.hasVoice,
      distressScore: xgbResult.distressScore,
      riskLevel: xgbResult.riskLevel,
      humanReviewStatus: xgbResult.requiresHumanReview ? 'pending' : 'not_required',
      signalsObserved: signalsObserved,
      recordedAt: newRecord.timestamp
    }).catch(error => console.error('Unable to persist check-in response:', error));

    if (activeDueSchedule) {
      void completeScheduledCheckIn().catch(error => console.error('Unable to mark scheduled check-in complete:', error));
    }

    // Audit log
    const audit: AuditLog = {
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: currentUser.id,
      userName: currentUser.name,
      role: 'victim',
      action: 'CHECKIN_RECORDED',
      resource: `CheckIn ${newRecord.id}`,
      result: 'Success',
      details: `XGBoost Score: ${xgbResult.distressScore}/100 (${xgbResult.riskLevel}). Signals: ${signalsObserved.join(', ')}`
    };
    setAuditLogs(prev => [audit, ...prev]);
  };

  // Activity Feedback (Support Learning Engine)
  const recordActivityFeedback = (
    activityId: string, 
    activityTitle: string, 
    beforeMood: number, 
    afterMood: number, 
    helpful: 'yes' | 'somewhat' | 'no', 
    notes?: string
  ) => {
    const newFeedback: ActivityFeedback = {
      id: `fb-${Date.now()}`,
      activityId,
      activityTitle,
      timestamp: new Date().toISOString(),
      beforeMood,
      afterMood,
      helpful,
      userNotes: notes
    };

    setActivityFeedback(prev => [newFeedback, ...prev]);

    // Update activity recommendation weight
    setActivities(prev => prev.map(act => {
      if (act.id === activityId) {
        return {
          ...act,
          userHelpfulCount: (act.userHelpfulCount || 0) + (helpful === 'yes' ? 1 : 0)
        };
      }
      return act;
    }));

    const audit: AuditLog = {
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: currentUser.id,
      userName: currentUser.name,
      role: 'victim',
      action: 'ACTIVITY_FEEDBACK_LOGGED',
      resource: activityTitle,
      result: 'Success',
      details: `Helpful: ${helpful}, Before: ${beforeMood}, After: ${afterMood}`
    };
    setAuditLogs(prev => [audit, ...prev]);
  };

  // Events
  const addEvent = (event: Omit<EventItem, 'id' | 'caseId'>) => {
    const newEvent: EventItem = {
      ...event,
      id: `evt-${Date.now()}`,
      caseId: currentUser.caseId
    };
    setEvents(prev => [newEvent, ...prev]);
  };

  // Journal
  const addJournalEntry = (entry: Omit<JournalEntry, 'id' | 'caseId' | 'date'>) => {
    const newEntry: JournalEntry = {
      ...entry,
      id: `jrn-${Date.now()}`,
      caseId: currentUser.caseId,
      date: new Date().toISOString()
    };
    setJournalEntries(prev => [newEntry, ...prev]);
  };

  const deleteJournalEntry = (id: string) => {
    setJournalEntries(prev => prev.filter(e => e.id !== id));
  };

  // Consent
  const updateConsent = (key: keyof ConsentSettings, value: boolean) => {
    setConsents(prev => ({
      ...prev,
      [key]: value,
      lastUpdated: new Date().toISOString()
    }));

    const audit: AuditLog = {
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: currentUser.id,
      userName: currentUser.name,
      role: 'victim',
      action: value ? 'CONSENT_GRANTED' : 'CONSENT_WITHDRAWN',
      resource: `Consent Policy: ${key}`,
      result: 'Success',
      details: `User updated consent flag for ${key} to ${value}`
    };
    setAuditLogs(prev => [audit, ...prev]);
  };

  // Counselor actions
  const addCaseNote = (caseId: string, noteText: string) => {
    setCases(prev => prev.map(c => {
      if (c.caseId === caseId) {
        return {
          ...c,
          notes: [
            {
              id: `cn-${Date.now()}`,
              timestamp: new Date().toISOString(),
              author: currentUser.name,
              content: noteText
            },
            ...c.notes
          ]
        };
      }
      return c;
    }));
  };

  const recordIntervention = (caseId: string, actionName: string, details: string) => {
    setCases(prev => prev.map(c => {
      if (c.caseId === caseId) {
        return {
          ...c,
          pendingReview: false,
          timeline: [
            {
              id: `tm-${Date.now()}`,
              timestamp: new Date().toISOString(),
              actor: currentUser.name,
              actorRole: 'Counselor',
              action: actionName,
              status: 'Completed',
              details
            },
            ...c.timeline
          ]
        };
      }
      return c;
    }));
  };

  const acknowledgeAlert = (alertId: string) => {
    setAlerts(prev => prev.map(a => {
      if (a.id === alertId) {
        return {
          ...a,
          acknowledged: true,
          acknowledgedBy: currentUser.name,
          acknowledgedAt: new Date().toISOString()
        };
      }
      return a;
    }));

    const audit: AuditLog = {
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString(),
      userId: currentUser.id,
      userName: currentUser.name,
      role: currentRole,
      action: 'ALERT_ACKNOWLEDGED',
      resource: alertId,
      result: 'Success',
      details: `Alert marked as reviewed by ${currentUser.name}`
    };
    setAuditLogs(prev => [audit, ...prev]);
  };

  const markNotificationRead = (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    void checkInService.markNotificationRead(id)
      .catch(error => console.error('Unable to mark managed notification read:', error));
  };

  // Knowledge base
  const addKnowledgeDoc = (doc: Omit<KnowledgeDocument, 'id' | 'uploadedAt'>) => {
    const newDoc: KnowledgeDocument = {
      ...doc,
      id: `doc-${Date.now()}`,
      uploadedAt: new Date().toISOString()
    };
    setKnowledgeDocs(prev => [newDoc, ...prev]);
  };

  const toggleDocApproval = (id: string) => {
    setKnowledgeDocs(prev => prev.map(d => {
      if (d.id === id) {
        const nextStatus = d.approvalStatus === 'Approved' ? 'Pending Review' : 'Approved';
        return {
          ...d,
          approvalStatus: nextStatus,
          approvedBy: nextStatus === 'Approved' ? currentUser.name : undefined
        };
      }
      return d;
    }));
  };

  const triggerSafeExit = () => {
    setIsSafeExitActive(true);
  };

  const deactivateSafeExit = () => {
    setIsSafeExitActive(false);
  };

  return (
    <AppContext.Provider value={{
      currentRole,
      currentUser,
      setRole,
      isLoggedIn: Boolean(session),
      login,
      logout,
      activeScenario,
      switchScenario,
      checkIns,
      addCheckIn,
      baseline,
      fingerprint,
      earlyWarning,
      activities,
      activityFeedback,
      recordActivityFeedback,
      events,
      addEvent,
      journalEntries,
      addJournalEntry,
      deleteJournalEntry,
      consents,
      updateConsent,
      cases,
      selectedCaseId,
      setSelectedCaseId,
      addCaseNote,
      recordIntervention,
      alerts,
      addAlert,
      acknowledgeAlert,
      auditLogs,
      notifications,
      markNotificationRead,
      checkInSchedules,
      caseload,
      assignVictimToCaseload,
      assignCheckInSchedule,
      completeScheduledCheckIn,
      markScheduleReviewed,
      updateCheckInSchedule,
      supportRequests,
      unacknowledgedSupportRequestsCount,
      acknowledgeSupportRequest,
      refreshSupportRequests,
      locationShares,
      activeLocationSharesCount,
      refreshLocationShares,
      checkInHistory,
      unreviewedCheckInsCount,
      refreshCheckInHistory,
      districtStats,
      stateStats,
      nationalStats,
      systemAdminStats,
      knowledgeDocs,
      addKnowledgeDoc,
      toggleDocApproval,
      aiProviderConfig,
      setAiProviderConfig,
      isSafeExitActive,
      triggerSafeExit,
      deactivateSafeExit,
      isEmergencyModalOpen,
      setEmergencyModalOpen,
      isArchitectureModalOpen,
      setArchitectureModalOpen,
      activeTab,
      setActiveTab,
      selectedActivityId,
      setSelectedActivityId,
      launchActivity,
      evaluateXGBoostDistress: xgboostDistressService.evaluateDistress
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
