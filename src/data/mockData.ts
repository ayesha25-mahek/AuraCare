import { 
  UserProfile, 
  PersonalBaseline, 
  DistressFingerprint, 
  PatternChangeInsight, 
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
  CheckInRecord 
} from '../types';

export const DEMO_USERS: Record<string, UserProfile> = {
  victim: {
    id: 'e81a3d90-7d34-4b52-9c12-78d1f2a34561',
    caseId: 'CASE-AYESHA-01',
    name: 'Ayesha',
    role: 'victim',
    language: 'en',
    preferredInput: 'both',
    district: 'North East District',
    state: 'National Capital Region',
    counselorId: '1374e290-383d-4e4f-bab3-642f610e84da',
    counselorName: 'Nousheen (Counselor)',
    createdAt: '2026-08-10T09:00:00Z',
  },
  counselor: {
    id: '1374e290-383d-4e4f-bab3-642f610e84da',
    caseId: 'STAFF-NOUSHEEN-01',
    name: 'Nousheen',
    role: 'counselor',
    language: 'en',
    preferredInput: 'text',
    district: 'North East District',
    state: 'National Capital Region',
    createdAt: '2025-03-12T10:00:00Z',
  },
  district_officer: {
    id: 'usr-do-301',
    caseId: 'DIST-OFF-301',
    name: 'Rajesh Malhotra, IAS',
    role: 'district_officer',
    language: 'en',
    preferredInput: 'text',
    district: 'North East District',
    state: 'National Capital Region',
    createdAt: '2024-11-01T09:00:00Z',
  },
  state_officer: {
    id: 'usr-so-405',
    caseId: 'STATE-DIR-405',
    name: 'Meenakshi Sundaram, IPS',
    role: 'state_officer',
    language: 'en',
    preferredInput: 'text',
    district: 'Headquarters',
    state: 'National Capital Region',
    createdAt: '2024-06-15T11:00:00Z',
  },
  national_admin: {
    id: 'usr-na-501',
    caseId: 'NAT-ADMIN-501',
    name: 'Dr. Arvind Joshi',
    role: 'national_admin',
    language: 'en',
    preferredInput: 'text',
    district: 'Central Secretariat',
    state: 'National Coordination Desk',
    createdAt: '2024-01-10T10:00:00Z',
  },
  system_admin: {
    id: 'usr-sa-999',
    caseId: 'SYS-SEC-999',
    name: 'AURA Systems Oversight Desk',
    role: 'system_admin',
    language: 'en',
    preferredInput: 'text',
    district: 'Security Operations',
    state: 'National Infrastructure',
    createdAt: '2024-01-01T00:00:00Z',
  }
};

// Scenario 1: Stable
export const SCENARIO_STABLE_CHECKINS: CheckInRecord[] = [
  { id: 'chk-s-01', caseId: 'CASE-2026-0842', timestamp: '2026-09-14T08:30:00Z', mood: 7, sleep: 7, wellbeing: 7, notes: 'Restful night. Read a book before sleeping.', hasVoice: false, signalsObserved: ['Mood stable', 'Sleep regular'] },
  { id: 'chk-s-02', caseId: 'CASE-2026-0842', timestamp: '2026-09-15T09:00:00Z', mood: 7, sleep: 8, wellbeing: 7, notes: 'Walked in the morning, feeling centered.', hasVoice: true, voiceDurationSeconds: 18, signalsObserved: ['Voice cadence consistent'] },
  { id: 'chk-s-03', caseId: 'CASE-2026-0842', timestamp: '2026-09-16T08:15:00Z', mood: 8, sleep: 7, wellbeing: 8, notes: 'Met with family friend. Felt good to chat.', hasVoice: false, signalsObserved: ['Social engagement present'] },
  { id: 'chk-s-04', caseId: 'CASE-2026-0842', timestamp: '2026-09-17T08:45:00Z', mood: 7, sleep: 7, wellbeing: 7, notes: 'Quiet day at home. Regular routine.', hasVoice: false, signalsObserved: ['Routine maintained'] },
  { id: 'chk-s-05', caseId: 'CASE-2026-0842', timestamp: '2026-09-18T08:00:00Z', mood: 7, sleep: 8, wellbeing: 8, notes: 'Looking forward to the weekend.', hasVoice: true, voiceDurationSeconds: 22, signalsObserved: ['Pitch stability high', 'No concerning pauses'] },
];

// Scenario 2: Gradual Change
export const SCENARIO_CHANGING_CHECKINS: CheckInRecord[] = [
  { id: 'chk-c-01', caseId: 'CASE-2026-0842', timestamp: '2026-09-14T08:30:00Z', mood: 7, sleep: 7, wellbeing: 7, notes: 'Felt okay. Normal day.', hasVoice: false, signalsObserved: ['Within baseline'] },
  { id: 'chk-c-02', caseId: 'CASE-2026-0842', timestamp: '2026-09-15T11:20:00Z', mood: 6, sleep: 6, wellbeing: 6, notes: 'Woke up tired. Slight headache.', hasVoice: false, signalsObserved: ['Mild sleep latency'] },
  { id: 'chk-c-03', caseId: 'CASE-2026-0842', timestamp: '2026-09-16T14:10:00Z', mood: 5, sleep: 5, wellbeing: 5, notes: 'Hard to concentrate today.', hasVoice: true, voiceDurationSeconds: 12, signalsObserved: ['Speech rate slowed 15%'] },
  { id: 'chk-c-04', caseId: 'CASE-2026-0842', timestamp: '2026-09-17T18:40:00Z', mood: 4, sleep: 4, wellbeing: 4, notes: 'Not feeling much energy.', hasVoice: false, signalsObserved: ['Check-in delayed by 8 hours', 'Response length down 40%'] },
];

// Scenario 3: Persistent Concerning Trend
export const SCENARIO_CONCERNING_CHECKINS: CheckInRecord[] = [
  { id: 'chk-t-01', caseId: 'CASE-2026-0842', timestamp: '2026-09-12T08:30:00Z', mood: 6, sleep: 6, wellbeing: 6, notes: 'A bit uneasy about upcoming court schedule.', hasVoice: false, signalsObserved: ['Event anticipation signal'] },
  { id: 'chk-t-02', caseId: 'CASE-2026-0842', timestamp: '2026-09-14T19:20:00Z', mood: 4, sleep: 3, wellbeing: 4, notes: 'Could not sleep until 4am.', hasVoice: false, signalsObserved: ['Sleep score decreased >50%', 'Missed 1 check-in'] },
  { id: 'chk-t-03', caseId: 'CASE-2026-0842', timestamp: '2026-09-16T21:45:00Z', mood: 3, sleep: 3, wellbeing: 3, notes: 'Tired. Everything feels heavy.', hasVoice: true, voiceDurationSeconds: 7, signalsObserved: ['Speech pauses extended', 'Acoustic pitch flattened', 'Response length: 5 words'] },
  { id: 'chk-t-04', caseId: 'CASE-2026-0842', timestamp: '2026-09-18T06:15:00Z', mood: 2, sleep: 2, wellbeing: 2, notes: 'Overwhelmed.', hasVoice: false, signalsObserved: ['Persistent mood decline 4 check-ins', 'Sleep latency severe', 'Engagement dropped 65%'] },
];

export const INITIAL_BASELINES: Record<string, PersonalBaseline> = {
  stable: {
    caseId: 'CASE-2026-0842',
    calculatedAt: '2026-09-18T06:00:00Z',
    moodAverage: 7.3,
    sleepAverage: 7.1,
    wellbeingAverage: 7.2,
    checkInFrequencyDays: 1.0,
    avgResponseLength: 48,
    recentMoodAverage: 7.2,
    recentSleepAverage: 7.4,
    recentWellbeingAverage: 7.4,
    recentAvgResponseLength: 44,
    status: 'stable',
    statusMessage: 'Your recent responses are similar to your usual pattern.',
  },
  changing: {
    caseId: 'CASE-2026-0842',
    calculatedAt: '2026-09-18T06:00:00Z',
    moodAverage: 7.2,
    sleepAverage: 7.0,
    wellbeingAverage: 7.1,
    checkInFrequencyDays: 1.1,
    avgResponseLength: 46,
    recentMoodAverage: 5.5,
    recentSleepAverage: 5.2,
    recentWellbeingAverage: 5.3,
    recentAvgResponseLength: 26,
    status: 'changing',
    statusMessage: 'Recent responses differ from your usual pattern across mood and response length.',
  },
  concerning_trend: {
    caseId: 'CASE-2026-0842',
    calculatedAt: '2026-09-18T06:00:00Z',
    moodAverage: 7.2,
    sleepAverage: 7.0,
    wellbeingAverage: 7.1,
    checkInFrequencyDays: 1.0,
    avgResponseLength: 50,
    recentMoodAverage: 3.7,
    recentSleepAverage: 3.5,
    recentWellbeingAverage: 3.8,
    recentAvgResponseLength: 14,
    status: 'concerning_trend',
    statusMessage: 'Possible concerning trend detected. Multiple signals differ from your personal baseline over consecutive check-ins.',
  }
};

export const INITIAL_FINGERPRINTS: Record<string, DistressFingerprint> = {
  stable: {
    caseId: 'CASE-2026-0842',
    updatedAt: '2026-09-18T06:00:00Z',
    signals: [
      { name: 'Self-Reported Mood', category: 'Mood', status: 'stable', description: 'Avg 7.2 vs Baseline 7.3 (Deviation < 2%)', score: 10 },
      { name: 'Sleep Restoration', category: 'Sleep', status: 'stable', description: 'Consistent 7.4 hours restorative sleep reported', score: 8 },
      { name: 'Text Sentiment & Depth', category: 'Text', status: 'stable', description: 'Sentence length and vocabulary diversity within normal bounds', score: 12 },
      { name: 'Acoustic Cadence', category: 'Voice', status: 'stable', description: 'Natural pitch inflection; pause duration normal (0.4s avg)', score: 14 },
      { name: 'Platform Engagement', category: 'Engagement', status: 'stable', description: 'Completed daily check-in and 1 grounding activity', score: 5 },
      { name: 'Check-in Consistency', category: 'Consistency', status: 'stable', description: 'Logged on-time within morning notification window', score: 6 },
    ],
    overallStatus: 'stable',
    explanatoryNote: 'All monitored signals remain closely aligned with your personal 30-day baseline. No significant divergence detected.'
  },
  changing: {
    caseId: 'CASE-2026-0842',
    updatedAt: '2026-09-18T06:00:00Z',
    signals: [
      { name: 'Self-Reported Mood', category: 'Mood', status: 'changing', description: 'Stepwise shift from 7.0 to 4.0 over 4 check-ins', score: 48 },
      { name: 'Sleep Restoration', category: 'Sleep', status: 'changing', description: 'Sleep quality rating shifted down from 7.0 to 4.0', score: 45 },
      { name: 'Text Sentiment & Depth', category: 'Text', status: 'changing', description: 'Response length dropped by 42% compared to baseline', score: 52 },
      { name: 'Acoustic Cadence', category: 'Voice', status: 'changing', description: 'Speech rate slowed by 15% during voice check-in', score: 38 },
      { name: 'Platform Engagement', category: 'Engagement', status: 'changing', description: 'Check-in completion timing shifted by 8 hours', score: 40 },
      { name: 'Check-in Consistency', category: 'Consistency', status: 'stable', description: 'Check-ins logged daily despite hour variation', score: 20 },
    ],
    overallStatus: 'changing',
    explanatoryNote: 'Recent check-in responses differ from your usual pattern. Mild divergence observed in mood scale, sleep ratings, and message depth.'
  },
  concerning_trend: {
    caseId: 'CASE-2026-0842',
    updatedAt: '2026-09-18T06:00:00Z',
    signals: [
      { name: 'Self-Reported Mood', category: 'Mood', status: 'divergent', description: 'Consistent score ≤ 3.0 across 4 check-ins (Baseline 7.2)', score: 84 },
      { name: 'Sleep Restoration', category: 'Sleep', status: 'divergent', description: 'Severe sleep disruption logged (2-3/10 consecutively)', score: 88 },
      { name: 'Text Sentiment & Depth', category: 'Text', status: 'divergent', description: 'Single-word or truncated responses (< 10 chars)', score: 79 },
      { name: 'Acoustic Cadence', category: 'Voice', status: 'divergent', description: 'Extended pause frequency (+65%), monotonic pitch curve', score: 82 },
      { name: 'Platform Engagement', category: 'Engagement', status: 'divergent', description: 'Activity engagement dropped by 65%; zero support tool visits', score: 85 },
      { name: 'Check-in Consistency', category: 'Consistency', status: 'divergent', description: 'Two scheduled check-ins missed within 72 hours', score: 76 },
    ],
    overallStatus: 'concerning_trend',
    explanatoryNote: 'Persistent pattern change detected across 6 correlated non-diagnostic signals. Confidence refers strictly to the data pattern divergence.'
  }
};

export const INITIAL_EARLY_WARNINGS: Record<string, EarlyWarningWindow> = {
  stable: {
    caseId: 'CASE-2026-0842',
    state: 'stable',
    stateTitle: 'Baseline Alignment Confirmed',
    description: 'Current well-being check-ins match your personalized 30-day baseline pattern.',
    observedSignals: ['Mood stability index: Normal', 'Sleep restoration index: Regular', 'Response length: Unchanged'],
    observationPeriod: 'Past 7 Days (5/5 Check-ins)',
    patternConfidence: 'High',
    recommendedSupport: 'Maintain routine check-ins and optional calming breathing sessions.',
    requiresHumanReview: false
  },
  changing: {
    caseId: 'CASE-2026-0842',
    state: 'changing',
    stateTitle: 'Noticeable Pattern Shift Detected',
    description: 'Recent responses differ from your usual pattern across mood ratings and message length.',
    observedSignals: ['Mood reduced by 1.8 points vs personal baseline', 'Sleep score decreased by 1.8 points', 'Text message length shortened by 42%'],
    observationPeriod: 'Past 4 Days (4/4 Check-ins)',
    patternConfidence: 'Moderate',
    recommendedSupport: 'Consider engaging with a 5-4-3-2-1 Grounding exercise or scheduling a gentle check-in with Dr. Priya Varma.',
    requiresHumanReview: false
  },
  concerning_trend: {
    caseId: 'CASE-2026-0842',
    state: 'concerning_trend',
    stateTitle: 'Possible Concerning Trend Detected',
    description: 'Recent responses differ persistently from your personal baseline across multiple signals.',
    observedSignals: [
      'Mood score persistently ≤ 3.0 over 4 consecutive evaluations',
      'Sleep disruption reported consistently over 72+ hours',
      'Response length decreased by 72% (brief/fragmented)',
      '2 scheduled check-in windows missed',
      'Acoustic pause rate increased significantly'
    ],
    observationPeriod: 'Past 6 Days (Persistent multi-signal change)',
    patternConfidence: 'Moderate',
    recommendedSupport: 'Additional human review by authorized case worker is strongly recommended. Tap below to connect directly with your counselor.',
    requiresHumanReview: true
  }
};

export const SUPPORT_ACTIVITIES: SupportActivity[] = [
  {
    id: 'act-01',
    title: 'Box Breathing (4-4-4-4)',
    type: 'breathing',
    category: 'breathing_relaxation',
    durationMinutes: 3,
    description: 'Inhale, hold, exhale, hold. A paced rhythm to gently steady your autonomic nervous system.',
    iconName: 'Wind',
    historicalRatingAvg: 4.8,
    userHelpfulCount: 14,
  },
  {
    id: 'act-02',
    title: '5-4-3-2-1 Sensory Grounding',
    type: 'grounding',
    category: 'grounding',
    durationMinutes: 4,
    description: 'Reconnect with your immediate safe surroundings using five sensory anchors in your environment.',
    iconName: 'Compass',
    historicalRatingAvg: 4.9,
    userHelpfulCount: 19,
  },
  {
    id: 'act-03',
    title: 'Progressive Muscle Release',
    type: 'relaxation',
    category: 'breathing_relaxation',
    durationMinutes: 5,
    description: 'Systematically soften physical tension starting from your shoulders down to your toes.',
    iconName: 'Activity',
    historicalRatingAvg: 4.8,
    userHelpfulCount: 16,
  },
  {
    id: 'act-04',
    title: 'Memory Match',
    type: 'memory_match',
    category: 'memory_focus',
    durationMinutes: 2,
    description: 'A gentle distraction activity. Uncover and match calm nature pairs at your own comfortable pace.',
    iconName: 'Sparkles',
    historicalRatingAvg: 4.7,
    userHelpfulCount: 15,
  },
  {
    id: 'act-05',
    title: 'Remember the Sequence',
    type: 'remember_sequence',
    category: 'memory_focus',
    durationMinutes: 2,
    description: 'Observe a brief sequence of soothing symbols, then recreate the order with zero time pressure.',
    iconName: 'RotateCcw',
    historicalRatingAvg: 4.6,
    userHelpfulCount: 12,
  },
  {
    id: 'act-06',
    title: 'Remember the Objects',
    type: 'remember_objects',
    category: 'memory_focus',
    durationMinutes: 2,
    description: 'Glance at 3 to 4 calm everyday items, take a breath, and gently recall which items were shown.',
    iconName: 'Eye',
    historicalRatingAvg: 4.7,
    userHelpfulCount: 14,
  },
  {
    id: 'act-07',
    title: 'Simple Pattern Game',
    type: 'simple_pattern',
    category: 'puzzles_patterns',
    durationMinutes: 2,
    description: 'Notice a harmonious visual or number pattern and select the next calming element.',
    iconName: 'Puzzle',
    historicalRatingAvg: 4.5,
    userHelpfulCount: 10,
  },
  {
    id: 'act-08',
    title: 'Word Memory Anchor',
    type: 'word_memory',
    category: 'memory_focus',
    durationMinutes: 2,
    description: 'Read a few reassuring words, let them settle in your mind, and select the words you recall.',
    iconName: 'BookOpen',
    historicalRatingAvg: 4.8,
    userHelpfulCount: 13,
  },
  {
    id: 'act-09',
    title: 'Simple Logic Puzzle',
    type: 'simple_puzzle',
    category: 'puzzles_patterns',
    durationMinutes: 3,
    description: 'Align numbered calming stones into harmony (1 → 2 → 3 → 4) to shift focus without complicated math.',
    iconName: 'Sliders',
    historicalRatingAvg: 4.6,
    userHelpfulCount: 11,
  },
  {
    id: 'act-10',
    title: 'Color & Focus Canvas',
    type: 'color_focus',
    category: 'coloring_focus',
    durationMinutes: 4,
    description: 'Freeform zen sand strokes and calming color fills to relax your mind and bring gentle focus.',
    iconName: 'Palette',
    historicalRatingAvg: 4.9,
    userHelpfulCount: 18,
  }
];

export const INITIAL_FEEDBACK_HISTORY: ActivityFeedback[] = [
  {
    id: 'fb-01',
    activityId: 'act-02',
    activityTitle: '5-4-3-2-1 Sensory Grounding',
    timestamp: '2026-09-15T15:30:00Z',
    beforeMood: 4,
    afterMood: 6,
    helpful: 'yes',
    userNotes: 'Helped slow down racing thoughts before court paperwork.'
  },
  {
    id: 'fb-02',
    activityId: 'act-01',
    activityTitle: 'Box Breathing (4-4-4-4)',
    timestamp: '2026-09-13T20:15:00Z',
    beforeMood: 5,
    afterMood: 7,
    helpful: 'yes',
    userNotes: 'Pacing visual was easy to follow.'
  },
  {
    id: 'fb-03',
    activityId: 'act-05',
    activityTitle: 'Zen Sand & Mandala Coloring',
    timestamp: '2026-09-10T11:00:00Z',
    beforeMood: 6,
    afterMood: 7,
    helpful: 'somewhat',
    userNotes: 'Pleasant and quiet.'
  }
];

export const INITIAL_EVENTS: EventItem[] = [
  {
    id: 'evt-01',
    caseId: 'CASE-2026-0842',
    title: 'Court Preliminary Hearing',
    type: 'Hearing',
    date: '2026-09-22',
    time: '10:30 AM',
    description: 'District Courtroom 4B - Legal aid advocate Sharma will accompany.',
    reminder: true,
    preCheckInDone: false,
    postCheckInDone: false,
  },
  {
    id: 'evt-02',
    caseId: 'CASE-2026-0842',
    title: 'Scheduled Counselor Follow-up',
    type: 'Appointment',
    date: '2026-09-19',
    time: '04:00 PM',
    description: 'Virtual audio check-in with Dr. Priya Varma (30 mins).',
    reminder: true,
    preCheckInDone: true,
    postCheckInDone: false,
  },
  {
    id: 'evt-03',
    caseId: 'CASE-2026-0842',
    title: 'Sub-Divisional Officer Review',
    type: 'Meeting',
    date: '2026-09-28',
    time: '02:00 PM',
    description: 'Compensation and shelter verification documentation review.',
    reminder: false,
    preCheckInDone: false,
    postCheckInDone: false,
  }
];

export const INITIAL_JOURNAL_ENTRIES: JournalEntry[] = [
  {
    id: 'jrn-01',
    caseId: 'CASE-2026-0842',
    date: '2026-09-17T19:00:00Z',
    text: 'Felt a knot in my stomach thinking about next Tuesday. Talked with the advocate who assured me I do not have to testify alone. Practiced the grounding steps.',
    mood: 5,
    hasVoice: false,
    isPrivate: true,
  },
  {
    id: 'jrn-02',
    caseId: 'CASE-2026-0842',
    date: '2026-09-14T21:30:00Z',
    text: 'Good talk with Priya today. She explained that it is completely normal for energy to fluctuate and that taking rest is not falling behind.',
    mood: 7,
    hasVoice: false,
    isPrivate: true,
  }
];

export const INITIAL_CONSENT: ConsentSettings = {
  dataCollection: true,
  aiAnalysis: true,
  voiceAnalysis: true,
  counselorSharing: true,
  caseWorkerSharing: true,
  researchAnalytics: false,
  lastUpdated: '2026-08-10T09:30:00Z',
};

// Counselor's Assigned Cases
export const INITIAL_CASES: CaseRecord[] = [
  {
    id: 'CASE-AYESHA-01',
    caseId: 'CASE-AYESHA-01',
    victimAlias: 'Ayesha',
    assignedCounselorId: '1374e290-383d-4e4f-bab3-642f610e84da',
    counselorName: 'Nousheen',
    district: 'North East District',
    state: 'NCR',
    patternStatus: 'stable',
    status: 'stable',
    lastCheckInDate: '2026-09-18T06:15:00Z',
    lastCheckIn: '2026-09-18T06:15:00Z',
    checkInCount: 28,
    pendingReview: false,
    alertsCount: 0,
    activeTrend: 'Steady routine baseline and positive interaction',
    priorityScore: 28,
    urgentEscalation: false,
    signalsObserved: ['Mood score 7.2', 'Sleep score 7.5', 'Daily completion regular'],
    baselineMood: 7.2,
    baselineSleep: 7.0,
    recentMoodAverage: 7.2,
    recentSleepAverage: 7.5,
    language: 'en',
    recentEvent: 'Counseling session attended on schedule',
    timeline: [
      { id: 'tm-01', timestamp: '2026-09-18T06:16:00Z', actor: 'AURA Engine', actorRole: 'System', action: 'Check-in Recorded', status: 'Completed', details: 'Routine check-in completed on schedule.' },
      { id: 'tm-02', timestamp: '2026-09-15T16:00:00Z', actor: 'Nousheen', actorRole: 'Counselor', action: 'Telephone Follow-up', status: 'Completed', details: 'Discussed weekly progress and well-being goals.' }
    ],
    notes: [
      { id: 'cn-01', timestamp: '2026-09-15T16:15:00Z', author: 'Nousheen', content: 'Complainant reported feeling supported and stable.', flaggedForSupervisor: false }
    ]
  },
  {
    id: 'CASE-MARIYA-02',
    caseId: 'CASE-MARIYA-02',
    victimAlias: 'Mariya',
    assignedCounselorId: '1374e290-383d-4e4f-bab3-642f610e84da',
    counselorName: 'Nousheen',
    district: 'North East District',
    state: 'NCR',
    patternStatus: 'changing',
    status: 'changing',
    lastCheckInDate: '2026-09-17T18:30:00Z',
    lastCheckIn: '2026-09-17T18:30:00Z',
    checkInCount: 19,
    pendingReview: true,
    alertsCount: 1,
    activeTrend: 'Mild mood fluctuation, occasional sleep disruption',
    priorityScore: 52,
    urgentEscalation: false,
    signalsObserved: ['Mood rating 5.4', 'Sleep score 4.8', 'Missed 1 check-in'],
    baselineMood: 7.0,
    baselineSleep: 6.8,
    recentMoodAverage: 5.4,
    recentSleepAverage: 4.8,
    language: 'en',
    recentEvent: 'Statement review follow-up',
    timeline: [
      { id: 'tm-10', timestamp: '2026-09-17T18:35:00Z', actor: 'AURA Engine', actorRole: 'System', action: 'Pattern Shift', status: 'Logged', details: 'Mood rating moved from baseline.' },
      { id: 'tm-11', timestamp: '2026-09-14T11:00:00Z', actor: 'Nousheen', actorRole: 'Counselor', action: 'Resource Referral', status: 'Dispatched', details: 'Provided supportive resources.' }
    ],
    notes: [
      { id: 'cn-10', timestamp: '2026-09-14T11:30:00Z', author: 'Nousheen', content: 'Monitoring routine recovery and support engagement.' }
    ]
  },
  {
    id: 'CASE-ADIBA-03',
    caseId: 'CASE-ADIBA-03',
    victimAlias: 'Adiba',
    assignedCounselorId: '1374e290-383d-4e4f-bab3-642f610e84da',
    counselorName: 'Nousheen',
    district: 'North East District',
    state: 'NCR',
    patternStatus: 'stable',
    status: 'stable',
    lastCheckInDate: '2026-09-18T07:45:00Z',
    lastCheckIn: '2026-09-18T07:45:00Z',
    checkInCount: 42,
    pendingReview: false,
    alertsCount: 0,
    activeTrend: 'Baseline steady and active engagement (Avg 8.0)',
    priorityScore: 22,
    urgentEscalation: false,
    signalsObserved: ['All metrics aligned with personal baseline', 'Daily completion rate 98%'],
    baselineMood: 8.0,
    baselineSleep: 7.8,
    recentMoodAverage: 8.0,
    recentSleepAverage: 7.8,
    language: 'en',
    timeline: [
      { id: 'tm-20', timestamp: '2026-09-18T07:45:00Z', actor: 'AURA Engine', actorRole: 'System', action: 'Check-in Recorded', status: 'Stable', details: 'Consistent ratings across all parameters.' }
    ],
    notes: [
      { id: 'cn-20', timestamp: '2026-09-10T14:00:00Z', author: 'Nousheen', content: 'Case progressing well. Good supportive engagement.' }
    ]
  },
  {
    id: 'CASE-NAZNEEN-04',
    caseId: 'CASE-NAZNEEN-04',
    victimAlias: 'Nazneen',
    assignedCounselorId: '1374e290-383d-4e4f-bab3-642f610e84da',
    counselorName: 'Nousheen',
    district: 'North East District',
    state: 'NCR',
    patternStatus: 'concerning_trend',
    status: 'concerning_trend',
    lastCheckInDate: '2026-09-17T22:10:00Z',
    lastCheckIn: '2026-09-17T22:10:00Z',
    checkInCount: 31,
    pendingReview: true,
    alertsCount: 2,
    activeTrend: 'Lower mood scores and 2 missed check-ins',
    priorityScore: 74,
    urgentEscalation: true,
    signalsObserved: ['Sleep score 2/10 for 3 nights', 'Voice prosody flat', 'Check-in 3 words only'],
    baselineMood: 6.8,
    baselineSleep: 6.8,
    recentMoodAverage: 3.2,
    recentSleepAverage: 2.1,
    language: 'ur',
    recentEvent: 'Cross-examination 3 days ago',
    timeline: [
      { id: 'tm-30', timestamp: '2026-09-17T22:15:00Z', actor: 'AURA Engine', actorRole: 'System', action: 'Multi-Signal Alert', status: 'Pending Review', details: 'Sleep dropped to 2/10; voice latency increased.' }
    ],
    notes: [
      { id: 'cn-30', timestamp: '2026-09-16T17:00:00Z', author: 'Dr. Priya Varma', content: 'Requested district support officer follow-up on safe housing grant.' }
    ]
  },
  {
    id: 'CASE-2026-0518',
    caseId: 'CASE-2026-0518',
    victimAlias: 'Pooja M.',
    assignedCounselorId: 'usr-c-102',
    counselorName: 'Dr. Priya Varma',
    district: 'North East District',
    state: 'NCR',
    patternStatus: 'stable',
    status: 'stable',
    lastCheckInDate: '2026-09-18T08:10:00Z',
    lastCheckIn: '2026-09-18T08:10:00Z',
    checkInCount: 50,
    pendingReview: false,
    alertsCount: 0,
    activeTrend: 'Consistent positive recovery',
    priorityScore: 10,
    urgentEscalation: false,
    signalsObserved: ['Mood stable at 8.0', 'Active support engagement'],
    baselineMood: 7.9,
    baselineSleep: 7.7,
    recentMoodAverage: 8.0,
    recentSleepAverage: 7.8,
    language: 'hi',
    timeline: [
      { id: 'tm-40', timestamp: '2026-09-18T08:10:00Z', actor: 'AURA Engine', actorRole: 'System', action: 'Check-in Recorded', status: 'Stable', details: 'Self-reported mood 8/10.' }
    ],
    notes: []
  }
];

export const INITIAL_ALERTS: AlertItem[] = [
  {
    id: 'alt-01',
    caseId: 'CASE-2026-0842',
    timestamp: '2026-09-18T06:16:00Z',
    status: 'concerning_trend',
    title: 'Possible Concerning Trend Detected',
    observedSignals: [
      'Self-reported mood score decreased ≤ 3.0 over 4 check-ins',
      'Response length decreased by 72% (below personal baseline of 48 words)',
      'Acoustic pause rate increased by 65%',
      'Support activity engagement reduced by 65%'
    ],
    baselineComparison: 'Observed parameters differ significantly from personal 30-day baseline (Normal mood: 7.2, normal sleep: 7.1).',
    confidence: 'Moderate',
    recommendedReview: 'Human review by assigned counselor (Dr. Priya Varma) recommended within 4 hours.',
    acknowledged: false,
  },
  {
    id: 'alt-02',
    caseId: 'CASE-2026-0629',
    timestamp: '2026-09-17T22:15:00Z',
    status: 'concerning_trend',
    title: 'Sleep Latency and Text Truncation Pattern',
    observedSignals: [
      'Reported sleep score 2/10 for 3 consecutive nights',
      'Brief 3-word check-in response',
      'Voice prosody variation flattened'
    ],
    baselineComparison: 'Sleep dropped from baseline 6.8 to 2.0.',
    confidence: 'High',
    recommendedReview: 'Counselor telephonic welfare check scheduled.',
    acknowledged: true,
    acknowledgedBy: 'Dr. Priya Varma',
    acknowledgedAt: '2026-09-18T07:15:00Z'
  },
  {
    id: 'alt-03',
    caseId: 'CASE-2026-0914',
    timestamp: '2026-09-17T18:35:00Z',
    status: 'changing',
    title: 'Pattern Change Detected (Mood & Response Time)',
    observedSignals: [
      'Mood shifted from 7 to 4 over 48 hours',
      'Check-in delayed by 8 hours past normal window'
    ],
    baselineComparison: 'Moderate departure from steady 3-week baseline.',
    confidence: 'Moderate',
    recommendedReview: 'Provide in-app supportive grounding prompt; monitor next check-in.',
    acknowledged: false,
  }
];

export const INITIAL_KNOWLEDGE_DOCUMENTS: KnowledgeDocument[] = [
  {
    id: 'doc-01',
    title: 'National Trauma-Informed Complainant Support Protocol',
    category: 'Crisis Intervention',
    version: 'v2.4 (2026)',
    approvalStatus: 'Approved',
    approvedBy: 'Director of Victim Services, Ministry of Law & Justice',
    uploadedAt: '2026-01-15T10:00:00Z',
    chunksCount: 42,
    sourceAuthority: 'Ministry of Law & Justice / Ministry of Health & Family Welfare'
  },
  {
    id: 'doc-02',
    title: 'Empathetic Active Listening & Non-Diagnostic Language Standards',
    category: 'Empathetic Communication',
    version: 'v1.8 (2025)',
    approvalStatus: 'Approved',
    approvedBy: 'National Mental Health Authority Ethics Board',
    uploadedAt: '2025-11-20T14:30:00Z',
    chunksCount: 28,
    sourceAuthority: 'NIMHANS / Tele-MANAS Oversight Committee'
  },
  {
    id: 'doc-03',
    title: 'Victim Witness Protection and Legal Aid Facilitation Guide',
    category: 'Legal Rights',
    version: 'v3.1 (2026)',
    approvalStatus: 'Approved',
    approvedBy: 'National Legal Services Authority (NALSA)',
    uploadedAt: '2026-02-01T09:15:00Z',
    chunksCount: 64,
    sourceAuthority: 'NALSA Central Secretariat'
  },
  {
    id: 'doc-04',
    title: 'District One-Stop Centre (OSC) Resource Matrix & Escalation Paths',
    category: 'District Services',
    version: 'v2.0 (2026)',
    approvalStatus: 'Approved',
    approvedBy: 'Department of Women & Child Development',
    uploadedAt: '2026-04-10T11:00:00Z',
    chunksCount: 35,
    sourceAuthority: 'WCD State Directorate'
  }
];

export const INITIAL_AUDIT_LOGS: AuditLog[] = [
  { id: 'aud-01', timestamp: '2026-09-18T06:16:02Z', userId: 'SYSTEM_ENGINE', userName: 'Distress Monitoring Daemon', role: 'system_admin', action: 'ALERT_GENERATED', resource: 'CASE-AYESHA-01', result: 'Success', details: 'Multi-signal threshold met. Confidence: Moderate.' },
  { id: 'aud-02', timestamp: '2026-09-18T06:15:20Z', userId: 'e81a3d90-7d34-4b52-9c12-78d1f2a34561', userName: 'Ayesha', role: 'victim', action: 'CHECKIN_SUBMITTED', resource: 'checkins/chk-t-04', result: 'Success', details: 'Voluntary self-report with encrypted storage.' },
  { id: 'aud-03', timestamp: '2026-09-18T07:15:00Z', userId: '1374e290-383d-4e4f-bab3-642f610e84da', userName: 'Nousheen', role: 'counselor', action: 'ALERT_ACKNOWLEDGED', resource: 'alt-02 (CASE-MARIYA-02)', result: 'Success', details: 'Review notes logged and welfare check queued.' },
  { id: 'aud-04', timestamp: '2026-09-17T15:00:00Z', userId: 'usr-do-301', userName: 'Rajesh Malhotra, IAS', role: 'district_officer', action: 'DISTRICT_DASHBOARD_ACCESSED', resource: 'North East District Aggregates', result: 'Success', details: 'Anonymized statistics query executed (No PII exposed).' },
  { id: 'aud-05', timestamp: '2026-09-16T12:00:00Z', userId: 'usr-sa-999', userName: 'System Oversight', role: 'system_admin', action: 'RAG_INDEX_VERIFIED', resource: 'pgvector/knowledge_chunks', result: 'Success', details: '169 approved chunks verified against checksums.' }
];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  { id: 'notif-01', title: 'Daily Check-In Ready', message: 'How are you feeling today? Take 1 minute for your voluntary check-in.', timestamp: '2026-09-18T07:00:00Z', type: 'reminder', read: false },
  { id: 'notif-02', title: 'Upcoming Appointment', message: 'Scheduled Follow-up with Nousheen tomorrow at 04:00 PM.', timestamp: '2026-09-18T06:00:00Z', type: 'event', read: false },
  { id: 'notif-03', title: 'Support Recommendation', message: 'Based on your previous feedback, 5-4-3-2-1 Grounding has helped center your thoughts.', timestamp: '2026-09-17T18:00:00Z', type: 'support', read: true }
];

export const EMERGENCY_RESOURCES = [
  { name: 'Tele-MANAS (Govt of India Mental Health)', number: '14416', available: '24/7 Free Call', note: 'Authorized national health helpline' },
  { name: 'National Emergency Helpline', number: '112', available: '24/7 Police, Ambulance, Fire', note: 'Immediate dispatch services' },
  { name: 'Women in Distress Helpline', number: '1091', available: '24/7 Dedicated Support', note: 'National Commission for Women' },
  { name: 'NALSA Legal Aid Toll-Free', number: '15100', available: 'Working Hours', note: 'Free legal advice and representation' },
  { name: 'Assigned Case Officer Direct Desk', number: '+91 11 2338 4920', available: '09:00 - 18:00', note: 'North East District Support Unit' }
];

// District Aggregated Data for District Officer
export const DISTRICT_METRICS = {
  districtName: 'North East District',
  totalActiveCases: 148,
  stableCount: 96,
  changingCount: 38,
  concerningCount: 14,
  pendingFollowups: 9,
  counselorCount: 8,
  avgCounselorLoad: 18.5,
  supportActivitiesUsedThisMonth: 1240,
  consentComplianceRate: '99.4%',
  resourceAvailability: {
    counselors: 'Adequate',
    legalAidAttorneys: '2 Gaps Identified',
    oneStopShelterBeds: '7 Available / 20 Total',
    telemanasLinks: 'Online'
  },
  trendData: [
    { week: 'W1 Aug', stable: 110, changing: 28, concerning: 10 },
    { week: 'W2 Aug', stable: 105, changing: 32, concerning: 11 },
    { week: 'W3 Aug', stable: 102, changing: 35, concerning: 11 },
    { week: 'W4 Aug', stable: 98, changing: 37, concerning: 13 },
    { week: 'W1 Sep', stable: 99, changing: 35, concerning: 14 },
    { week: 'W2 Sep', stable: 96, changing: 38, concerning: 14 },
  ]
};

// State Aggregated Data for State Officer
export const STATE_METRICS = {
  stateName: 'National Capital Region',
  totalDistricts: 11,
  totalCases: 1420,
  stableCases: 980,
  changingCases: 320,
  concerningCases: 120,
  pendingEscalations: 24,
  districtComparison: [
    { district: 'North East', cases: 148, concerningRate: 9.4, counselors: 8, gap: 'Low' },
    { district: 'North West', cases: 195, concerningRate: 11.2, counselors: 9, gap: 'Moderate' },
    { district: 'South', cases: 160, concerningRate: 6.8, counselors: 11, gap: 'None' },
    { district: 'East', cases: 142, concerningRate: 8.5, counselors: 7, gap: 'Low' },
    { district: 'Central', cases: 110, concerningRate: 7.2, counselors: 8, gap: 'None' },
    { district: 'West', cases: 175, concerningRate: 10.8, counselors: 8, gap: 'Moderate' },
    { district: 'South West', cases: 155, concerningRate: 7.7, counselors: 10, gap: 'None' },
    { district: 'Shahdara', cases: 125, concerningRate: 12.0, counselors: 5, gap: 'High' },
    { district: 'New Delhi', cases: 80, concerningRate: 5.0, counselors: 6, gap: 'None' },
    { district: 'North', cases: 130, concerningRate: 9.2, counselors: 7, gap: 'Low' },
  ]
};

// National Aggregated Data for National Admin
export const NATIONAL_METRICS = {
  countryName: 'India',
  totalEnrolledCases: 28450,
  activeMonitoring: 19820,
  overallStablePercent: 71.4,
  overallChangingPercent: 21.8,
  overallConcerningPercent: 6.8,
  totalSupportActivitiesCompleted: 248900,
  avgDaysToInterventionHours: 3.4,
  nationalAlertAcknowledgeRate: '96.2%',
  stateComparison: [
    { state: 'National Capital Region', total: 1420, stable: 980, concerning: 120, satisfaction: 88 },
    { state: 'Maharashtra', total: 4200, stable: 3010, concerning: 280, satisfaction: 91 },
    { state: 'Karnataka', total: 2900, stable: 2150, concerning: 190, satisfaction: 89 },
    { state: 'Tamil Nadu', total: 3100, stable: 2320, concerning: 210, satisfaction: 92 },
    { state: 'Uttar Pradesh', total: 5100, stable: 3450, concerning: 420, satisfaction: 84 },
    { state: 'West Bengal', total: 2600, stable: 1810, concerning: 195, satisfaction: 86 },
    { state: 'Rajasthan', total: 2100, stable: 1480, concerning: 165, satisfaction: 87 },
  ],
  programmeOutcomes: [
    { metric: 'Voluntary Check-In Retention Rate (30 Days)', value: '84.2%', benchmark: '70.0%', status: 'Surpassed' },
    { metric: 'Average Time to Counselor Human Review on Concerning Alert', value: '3.4 Hours', benchmark: '< 6 Hours', status: 'Optimal' },
    { metric: 'Victim Reported Helpfulness of Grounding/Paced Activities', value: '91.8%', benchmark: '80.0%', status: 'Exemplary' },
    { metric: 'Zero Diagnostic Misclassification Incidents', value: '100%', benchmark: '100%', status: 'Strictly Maintained' }
  ]
};
