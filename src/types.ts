export type UserRole = 
  | 'victim' 
  | 'counselor' 
  | 'support_staff'
  | 'district_officer' 
  | 'state_officer' 
  | 'national_admin' 
  | 'system_admin';

export type DistressPatternStatus = 'stable' | 'changing' | 'concerning_trend';

export interface UserProfile {
  id: string;
  caseId: string;
  name: string;
  role: UserRole;
  language: 'en' | 'hi' | 'te' | 'ur';
  preferredInput: 'text' | 'voice' | 'both';
  district: string;
  state: string;
  counselorId?: string;
  counselorName?: string;
  createdAt: string;
}

export interface CheckInRecord {
  id: string;
  caseId: string;
  timestamp: string;
  mood: number; // 1-10
  sleep: number; // 1-10
  wellbeing: number; // 1-10
  notes?: string;
  hasVoice?: boolean;
  voiceDurationSeconds?: number;
  voiceMetrics?: {
    pitchStability: number;
    pauseRate: number;
    speechCadence: number;
  };
  signalsObserved: string[];
}

export interface PersonalBaseline {
  caseId: string;
  calculatedAt: string;
  moodAverage: number;
  sleepAverage: number;
  wellbeingAverage: number;
  checkInFrequencyDays: number;
  avgResponseLength: number;
  recentMoodAverage: number;
  recentSleepAverage: number;
  recentWellbeingAverage: number;
  recentAvgResponseLength: number;
  status: DistressPatternStatus;
  statusMessage: string;
}

export interface DistressFingerprint {
  caseId: string;
  updatedAt: string;
  signals: {
    name: string;
    category: 'Mood' | 'Sleep' | 'Text' | 'Voice' | 'Engagement' | 'Consistency';
    status: 'stable' | 'changing' | 'divergent';
    description: string;
    score: number; // 0 - 100 divergence
  }[];
  overallStatus: DistressPatternStatus;
  explanatoryNote: string;
}

export interface PatternChangeInsight {
  caseId: string;
  detectedAt: string;
  status: DistressPatternStatus;
  statusLabel: string;
  signalsContributed: string[];
  baselineComparison: string;
  confidence: 'Low' | 'Moderate' | 'High';
  recommendedNextStep: string;
}

export interface EarlyWarningWindow {
  caseId: string;
  state: DistressPatternStatus;
  stateTitle: string;
  description: string;
  observedSignals: string[];
  observationPeriod: string;
  patternConfidence: 'Low' | 'Moderate' | 'High';
  recommendedSupport: string;
  requiresHumanReview: boolean;
}

export type SupportActivityType = 
  | 'breathing' 
  | 'grounding' 
  | 'relaxation' 
  | 'memory_match' 
  | 'remember_sequence' 
  | 'remember_objects' 
  | 'simple_pattern' 
  | 'word_memory' 
  | 'simple_puzzle' 
  | 'color_focus'
  | 'puzzle' 
  | 'memory' 
  | 'coloring';

export type SupportActivityCategory = 
  | 'all'
  | 'breathing_relaxation'
  | 'grounding'
  | 'memory_focus'
  | 'puzzles_patterns'
  | 'coloring_focus';

export interface SupportActivity {
  id: string;
  title: string;
  type: SupportActivityType;
  category?: SupportActivityCategory;
  durationMinutes: number;
  description: string;
  iconName: string;
  historicalRatingAvg?: number;
  userHelpfulCount?: number;
}

export interface SuggestedActivity {
  id: string;
  type: SupportActivityType;
  title: string;
  reason: string;
  durationMinutes: number;
  promptText?: string;
}

export interface ActivityFeedback {
  id: string;
  activityId: string;
  activityTitle: string;
  timestamp: string;
  beforeMood: number;
  afterMood: number;
  helpful: 'yes' | 'somewhat' | 'no';
  userNotes?: string;
}

export interface EventItem {
  id: string;
  caseId: string;
  title: string;
  type: 'Meeting' | 'Interview' | 'Hearing' | 'Appointment' | 'Follow-up';
  date: string;
  time: string;
  description: string;
  reminder: boolean;
  preCheckInDone?: boolean;
  postCheckInDone?: boolean;
}

export interface JournalEntry {
  id: string;
  caseId: string;
  date: string;
  text: string;
  mood: number;
  hasVoice?: boolean;
  isPrivate: boolean;
}

export interface ConsentSettings {
  dataCollection: boolean;
  aiAnalysis: boolean;
  voiceAnalysis: boolean;
  counselorSharing: boolean;
  caseWorkerSharing: boolean;
  researchAnalytics: boolean;
  lastUpdated: string;
}

export interface CaseRecord {
  id: string;
  caseId: string;
  victimAlias: string;
  assignedCounselorId: string;
  counselorName: string;
  district: string;
  state: string;
  patternStatus: DistressPatternStatus;
  status?: DistressPatternStatus; // Alias for convenience
  lastCheckInDate: string;
  lastCheckIn?: string;
  checkInCount: number;
  pendingReview: boolean;
  alertsCount: number;
  activeTrend: string;
  priorityScore: number;
  urgentEscalation?: boolean;
  signalsObserved?: string[];
  baselineMood?: number;
  baselineSleep?: number;
  recentMoodAverage?: number;
  recentSleepAverage?: number;
  language?: string;
  recentEvent?: string;
  timeline: CaseTimelineEvent[];
  notes: CaseNote[];
}

export type CaseItem = CaseRecord;

export interface CaseTimelineEvent {
  id: string;
  timestamp: string;
  actor: string;
  actorRole: string;
  action: string;
  status: string;
  details?: string;
}

export interface CaseNote {
  id: string;
  timestamp: string;
  author: string;
  content: string;
  flaggedForSupervisor?: boolean;
}

export interface AlertItem {
  id: string;
  caseId: string;
  timestamp: string;
  status: DistressPatternStatus;
  title: string;
  observedSignals: string[];
  baselineComparison: string;
  confidence: 'Low' | 'Moderate' | 'High';
  recommendedReview: string;
  acknowledged: boolean;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
}

export interface KnowledgeDocument {
  id: string;
  title: string;
  category: 'Crisis Intervention' | 'Empathetic Communication' | 'Legal Rights' | 'District Services';
  version: string;
  approvalStatus: 'Approved' | 'Pending Review' | 'Draft';
  approvedBy?: string;
  uploadedAt: string;
  chunksCount: number;
  sourceAuthority: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  role: UserRole;
  action: string;
  resource: string;
  result: 'Success' | 'Denied' | 'Flagged';
  details?: string;
}

export interface NotificationItem {
  id: string;
  recipientUserId?: string;
  title: string;
  message: string;
  timestamp: string;
  type: 'reminder' | 'event' | 'alert' | 'support' | 'counselor' | 'threat';
  read: boolean;
  victimUserId?: string;
  victimName?: string;
  supportType?: string;
  supportLabel?: string;
  priority?: 'high' | 'normal';
  caseId?: string;
  requiresHumanReview?: boolean;
  requestId?: string;
  helpRequestId?: string;
  acknowledged?: boolean;
  acknowledgedAt?: string;
  acknowledgedBy?: string;
}

export type ManagedCheckInStatus = 'upcoming' | 'due' | 'reminder' | 'completed' | 'missed';
export type MonitoringStatus = DistressPatternStatus | 'persistent_concern';

export interface CheckInSchedule {
  id: string;
  victimUserId: string;
  assignedBy: string;
  frequency: 'daily' | 'weekly';
  scheduledTime: string;
  reminderTime: string;
  gracePeriodMinutes: number;
  reminderEnabled: boolean;
  active: boolean;
  timezone: string;
  nextScheduledFor: string;
  status: ManagedCheckInStatus;
  consecutiveMissedCount: number;
  totalMissedCount: number;
  lastCompletedAt?: string;
  monitoringStatus: MonitoringStatus;
  humanReviewStatus: 'not_required' | 'pending' | 'reviewed';
  explanation?: string;
  confidence?: 'Low' | 'Moderate' | 'High';
}

export interface CaseloadAssignment {
  id: string;
  counsellorId: string;
  victimId: string;
  status: 'active' | 'inactive';
  createdAt: string;
  updatedAt: string;
}

export type SafetyRiskLevel =
  | 'NONE'
  | 'EMOTIONAL_DISTRESS'
  | 'SAFETY_CONCERN'
  | 'HIGH_RISK_SELF_HARM'
  | 'IMMEDIATE_DANGER';

export type SafetyConfidence = 'LOW' | 'MODERATE' | 'HIGH';

export type SafetyEventStatus = 'active' | 'in_progress' | 'resolved' | 'dismissed';
export type SafetyHumanReviewStatus = 'not_required' | 'pending' | 'in_review' | 'reviewed' | 'escalated';
export type SafetyVoiceCallStatus = 'not_initiated' | 'pending' | 'connected' | 'failed' | 'completed' | 'cancelled';
export type SafetySourceType = 'chat' | 'check_in' | 'voice_analysis' | 'manual';

export interface HighRiskSafetyEvent {
  id: string;
  userId: string;
  riskLevel: 'HIGH_RISK_SELF_HARM' | 'IMMEDIATE_DANGER';
  confidence: SafetyConfidence;
  evidenceType: string;
  sourceType: SafetySourceType;
  status: SafetyEventStatus;
  humanReviewStatus: SafetyHumanReviewStatus;
  voiceCallStatus: SafetyVoiceCallStatus;
  resolutionNote?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ShapDirection = 'INCREASES_DISTRESS' | 'REDUCES_DISTRESS' | 'NEUTRAL';

export interface ShapFeatureExplanation {
  feature: string;
  displayName?: string;
  rawValue?: number | string;
  baselineValue?: number | string;
  contribution: number;
  direction: ShapDirection;
  explanation: string;
}

export interface ShapExplainabilityOutput {
  baseValue: number;
  outputScore: number;
  method: string;
  disclaimer: string;
  features: ShapFeatureExplanation[];
}

export interface DistressSignalContribution {
  signalName: string;
  category: 'Mood' | 'Sleep' | 'Wellbeing' | 'Consistency' | 'Engagement' | 'ResponseLength' | 'PatternShift' | 'VoiceCadence';
  rawInputValue: number | string;
  weight: 'Low' | 'Moderate' | 'High' | 'Critical';
  scoreImpact: number;
  note: string;
}

export interface XGBoostDistressScoreResult {
  distressScore: number; // 0 - 100
  riskLevel: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
  confidence: 'Low' | 'Moderate' | 'High';
  contributingSignals: DistressSignalContribution[];
  shapExplanations: ShapFeatureExplanation[];
  shapSummary?: ShapExplainabilityOutput;
  requiresHumanReview: boolean;
  recommendedAction: string;
  calculatedAt: string;
  modelMetadata: {
    modelType: string;
    version: string;
    isClinicallyValidated: boolean;
    disclaimer: string;
  };
}

export interface DistressScoringInput {
  mood?: number;
  sleep?: number;
  wellbeing?: number;
  missedCheckIns?: number;
  engagementScore?: number;
  responseLength?: number;
  recentPatternChanges?: number;
  voiceCadence?: number;
}

export type DistressTrend = 'IMPROVING' | 'STABLE' | 'INCREASING_DISTRESS';

export type DistressEvaluationSource = 'check_in' | 'chat_session' | 'scheduled_monitoring' | 'manual' | 'xgboost_service';

export interface DistressEvaluationRecord {
  id: string;
  userId: string;
  distressScore: number;
  riskLevel: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
  requiresHumanReview: boolean;
  evaluationSource: DistressEvaluationSource;
  shapExplanations: ShapFeatureExplanation[];
  contributingSignals: DistressSignalContribution[];
  shapSummary?: ShapExplainabilityOutput;
  modelVersion: string;
  isClinicallyValidated: boolean;
  evaluatedAt: string;
  createdAt: string;
}

export interface DistressTrendAnalysis {
  currentScore: number;
  previousScore: number | null;
  scoreChange: number | null;
  trend: DistressTrend;
  lastEvaluatedAt: string;
  historyCount: number;
  riskHistory: Array<{
    distressScore: number;
    riskLevel: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
    evaluatedAt: string;
  }>;
}

export type VictimSupportType = 
  | 'witness_protection'
  | 'relocation_support'
  | 'legal_aid'
  | 'financial_assistance'
  | 'medical_support'
  | 'counselling'
  | 'rehabilitation';

export type HelpRequestStatus = 'NEW' | 'REVIEWED' | 'IN_PROGRESS' | 'RESOLVED' | 'pending' | 'acknowledged' | 'in_progress' | 'resolved';

export type NotificationDeliveryStatus = 'DELIVERED' | 'FAILED' | 'PENDING';

export interface HelpRequestItem {
  id: string;
  victimUserId: string;
  victimName: string;
  supportType: VictimSupportType;
  supportLabel: string;
  icon: string;
  priority: 'high' | 'normal';
  status: HelpRequestStatus;
  requestedAt: string;
  notes?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  resolvedAt?: string;
  counselorId?: string;
  notificationStatus?: NotificationDeliveryStatus;
  counselorNotified?: boolean;
  counselorAcknowledged?: boolean;
  acknowledgedAt?: string;
  acknowledgedBy?: string;
}

export type EmergencyRequestStatus = 'OPEN' | 'ACKNOWLEDGED' | 'HUMAN_REVIEW' | 'RESOLVED' | 'FAILED';

export interface EmergencyHelpRequest {
  id: string;
  victimUserId: string;
  victimName: string;
  requestType: 'IMMEDIATE_HELP';
  priority: 'CRITICAL';
  status: EmergencyRequestStatus;
  createdAt: string;
  acknowledgedAt?: string | null;
  resolvedAt?: string | null;
  assignedCounsellorId?: string | null;
  humanReviewRequired: boolean;
  notes?: string;
}

export interface VictimLocationShare {
  id: string;
  victimUserId: string;
  victimName?: string;
  caseId?: string;
  latitude: number;
  longitude: number;
  accuracyMeters?: number | null;
  sharedAt: string;
  isActive: boolean;
  stoppedAt?: string | null;
}

export interface LocationSharingStatus {
  isActive: boolean;
  latestShare: VictimLocationShare | null;
}

export type CheckInSource = 'SCHEDULED' | 'SELF_INITIATED';

export interface CheckInHistoryItem {
  id: string;
  victimUserId: string;
  victimName: string;
  caseId: string;
  source: CheckInSource;
  scheduleId?: string | null;
  scheduleTitle?: string | null;
  occurrenceId?: string | null;
  mood: number;
  sleep: number;
  wellbeing: number;
  engagement?: number;
  notes?: string;
  hasVoice?: boolean;
  distressScore?: number;
  riskLevel?: 'NORMAL' | 'MODERATE' | 'HIGH' | 'CRITICAL';
  humanReviewStatus?: 'not_required' | 'pending' | 'reviewed';
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  signalsObserved?: string[];
  recordedAt: string;
  createdAt: string;
}



