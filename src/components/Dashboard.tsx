import React from 'react';
import { useApp } from '../context/AppContext';

// Victim Views
import { VictimDashboard } from './victim/VictimDashboard';
import { AIChatWindow } from './victim/AIChatWindow';
import { PersonalBaselineView } from './victim/PersonalBaselineView';
import { DistressFingerprintView } from './victim/DistressFingerprintView';
import { PatternChangesView } from './victim/PatternChangesView';
import { EarlyWarningView } from './victim/EarlyWarningView';
import { MoodSupportZone } from './victim/MoodSupportZone';
import { ProgressView } from './victim/ProgressView';
import { EventsView } from './victim/EventsView';
import { JournalView } from './victim/JournalView';
import { PrivacyCenterView } from './victim/PrivacyCenterView';

// Role Dashboards
import { CounselorDashboard } from './counselor/CounselorDashboard';
import { DistrictDashboard } from './district/DistrictDashboard';
import { StateDashboard } from './state/StateDashboard';
import { NationalDashboard } from './national/NationalDashboard';
import { SystemAdminDashboard } from './admin/SystemAdminDashboard';

export const Dashboard: React.FC = () => {
  const { currentRole, activeTab } = useApp();

  // Route based on role first
  if (currentRole === 'counselor' || currentRole === 'support_staff') {
    return <CounselorDashboard />;
  }

  if (currentRole === 'district_officer') {
    return <DistrictDashboard />;
  }

  if (currentRole === 'state_officer') {
    return <StateDashboard />;
  }

  if (currentRole === 'national_admin') {
    return <NationalDashboard />;
  }

  if (currentRole === 'system_admin') {
    return <SystemAdminDashboard />;
  }

  // Victim Portal Sub-Views
  switch (activeTab) {
    case 'chat':
      return <AIChatWindow />;
    case 'baseline':
      return <PersonalBaselineView />;
    case 'fingerprint':
      return <DistressFingerprintView />;
    case 'pattern_changes':
      return <PatternChangesView />;
    case 'early_warning':
      return <EarlyWarningView />;
    case 'mood_support':
      return <MoodSupportZone />;
    case 'progress':
      return <ProgressView />;
    case 'events':
      return <EventsView />;
    case 'journal':
      return <JournalView />;
    case 'privacy':
      return <PrivacyCenterView />;
    case 'checkin':
    case 'dashboard':
    default:
      return <VictimDashboard />;
  }
};
