import React from 'react';
import { 
  Home, 
  CheckCircle2, 
  MessageSquare, 
  LineChart, 
  Fingerprint, 
  TrendingDown, 
  AlertTriangle, 
  HeartHandshake, 
  Calendar, 
  BookOpen, 
  Shield, 
  PhoneCall, 
  LogOut,
  Users, 
  ListOrdered, 
  BellRing, 
  Clock, 
  FileText, 
  MapPin, 
  BarChart2, 
  Compass, 
  Landmark, 
  Sparkles, 
  Settings, 
  Database,
  Activity,
  LifeBuoy,
  UserCheck
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserRole } from '../../types';

interface NavItem {
  id: string;
  label: string;
  icon: React.ElementType;
  badge?: string | number;
}

export const Sidebar: React.FC = () => {
  const { currentRole, activeTab, setActiveTab, alerts, cases, caseload, unacknowledgedSupportRequestsCount, activeLocationSharesCount, unreviewedCheckInsCount } = useApp();

  const getNavItems = (): { category?: string; items: NavItem[] }[] => {
    switch (currentRole) {
      case 'victim':
        return [
          {
            category: 'Core Well-being',
            items: [
              { id: 'dashboard', label: 'Dashboard', icon: Home },
              { id: 'checkin', label: 'Daily Check-In', icon: CheckCircle2 },
              { id: 'chat', label: 'AI Support Chat', icon: MessageSquare },
              { id: 'mood_support', label: 'Mood Support Zone', icon: Sparkles },
            ]
          },
          {
            category: 'Pattern Insights',
            items: [
              { id: 'baseline', label: 'My Baseline', icon: LineChart },
              { id: 'fingerprint', label: 'Distress Fingerprint', icon: Fingerprint },
              { id: 'pattern_changes', label: 'Pattern Changes', icon: TrendingDown },
              { id: 'early_warning', label: 'Early-Warning Window', icon: AlertTriangle },
              { id: 'progress', label: 'My Progress', icon: Activity },
            ]
          },
          {
            category: 'Private Tools',
            items: [
              { id: 'events', label: 'Events & Reminders', icon: Calendar },
              { id: 'journal', label: 'Private Journal', icon: BookOpen },
              { id: 'privacy', label: 'Privacy & Consent', icon: Shield },
            ]
          }
        ];

      case 'counselor':
      case 'support_staff':
        const unackedAlerts = alerts.filter(a => !a.acknowledged).length;
        const concerningCount = cases.filter(c => c.patternStatus === 'concerning_trend').length;
        const activeCaseloadCount = caseload.filter(c => c.status === 'active').length;

        return [
          {
            category: 'Case Management',
            items: [
              { id: 'dashboard', label: 'Counselor Dashboard', icon: Home },
              { 
                id: 'support_requests', 
                label: 'Support Requests', 
                icon: LifeBuoy, 
                badge: unacknowledgedSupportRequestsCount > 0 ? unacknowledgedSupportRequestsCount : undefined 
              },
              { 
                id: 'location_sharing', 
                label: 'Location Sharing', 
                icon: MapPin, 
                badge: activeLocationSharesCount > 0 ? activeLocationSharesCount : undefined 
              },
              { 
                id: 'checkin_history', 
                label: 'Check-In History', 
                icon: FileText, 
                badge: unreviewedCheckInsCount > 0 ? unreviewedCheckInsCount : undefined 
              },
              { id: 'assigned_cases', label: 'Assigned Cases', icon: Users, badge: cases.length },
              { id: 'my_victims', label: 'Assign Victim', icon: UserCheck, badge: activeCaseloadCount > 0 ? activeCaseloadCount : undefined },
              { id: 'priority_queue', label: 'Priority Queue', icon: ListOrdered, badge: concerningCount > 0 ? concerningCount : undefined },
              { id: 'alerts', label: 'Risk & Pattern Alerts', icon: BellRing, badge: unackedAlerts > 0 ? unackedAlerts : undefined },
            ]
          },
          {
            category: 'Action & Records',
            items: [
              { id: 'timeline', label: 'Case Timelines', icon: Clock },
              { id: 'followups', label: 'Follow-up Scheduler', icon: PhoneCall },
              { id: 'interventions', label: 'Intervention Records', icon: FileText },
              { id: 'audit', label: 'Counselor Audit Trail', icon: Shield },
            ]
          }
        ];

      case 'district_officer':
        return [
          {
            category: 'District Administration',
            items: [
              { id: 'dashboard', label: 'District Overview', icon: Home },
              { id: 'district_risk', label: 'District Risk Trends', icon: BarChart2 },
              { id: 'cases_distribution', label: 'Case Aggregates', icon: Users },
              { id: 'resources', label: 'Resource Allocation', icon: MapPin },
              { id: 'counselor_workload', label: 'Counselor Workload', icon: Activity },
            ]
          }
        ];

      case 'state_officer':
        return [
          {
            category: 'State Directorate',
            items: [
              { id: 'dashboard', label: 'State Dashboard', icon: Home },
              { id: 'district_comparison', label: 'District Comparison', icon: BarChart2 },
              { id: 'state_trends', label: 'Longitudinal Trends', icon: LineChart },
              { id: 'resource_gaps', label: 'Resource Gaps', icon: MapPin },
              { id: 'state_reports', label: 'State Summary Reports', icon: FileText },
            ]
          }
        ];

      case 'national_admin':
        return [
          {
            category: 'National Coordination',
            items: [
              { id: 'dashboard', label: 'National Dashboard', icon: Home },
              { id: 'national_trends', label: 'National Trends', icon: LineChart },
              { id: 'state_comparison', label: 'State Comparison', icon: Landmark },
              { id: 'programme_reports', label: 'Programme Reports', icon: FileText },
              { id: 'policy_insights', label: 'Policy Insights', icon: Compass },
            ]
          }
        ];

      case 'system_admin':
        return [
          {
            category: 'System Administration',
            items: [
              { id: 'dashboard', label: 'System Overview', icon: Home },
              { id: 'user_management', label: 'User & RBAC Mgmt', icon: Users },
              { id: 'ai_config', label: 'AI Provider Config', icon: Settings },
              { id: 'knowledge_base', label: 'Knowledge Base (RAG)', icon: Database },
              { id: 'audit_logs', label: 'Security & Audit Logs', icon: Shield },
            ]
          }
        ];

      default:
        return [];
    }
  };

  const navGroups = getNavItems();

  return (
    <aside className="w-64 bg-slate-50 border-r border-slate-200 shrink-0 hidden md:flex flex-col justify-between overflow-y-auto">
      <div className="p-4 space-y-6">
        {navGroups.map((group, groupIdx) => (
          <div key={groupIdx} className="space-y-1">
            {group.category && (
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-600 px-3 pb-1">
                {group.category}
              </h4>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      if (item.id === 'checkin') {
                        setActiveTab('checkin');
                        if (typeof window !== 'undefined') {
                          window.dispatchEvent(new CustomEvent('aura-care:open-checkin-modal'));
                        }
                        return;
                      }
                      setActiveTab(item.id);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg transition-colors text-left ${
                      isActive
                        ? 'bg-slate-900 text-white font-semibold shadow-xs'
                        : 'text-slate-700 hover:bg-slate-200/70 hover:text-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-400' : 'text-slate-500'}`} />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {item.badge !== undefined && (
                      <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                        isActive ? 'bg-blue-600 text-white' : 'bg-rose-100 text-rose-700'
                      }`}>
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Footer info */}
      <div className="p-4 border-t border-slate-200 bg-white/50 text-[11px] text-slate-500 space-y-1">
        <div className="font-semibold text-slate-700">AURA Care v2.4</div>
        <div>Non-Diagnostic Support Layer</div>
        <div className="text-[10px] text-slate-400 pt-1">
          Authorized Government & Public Service Use
        </div>
      </div>
    </aside>
  );
};
