import React, { useState, useEffect } from 'react';
import { 
  Shield, 
  Phone, 
  LogOut, 
  Bell, 
  Layers, 
  ShieldAlert, 
  ChevronDown, 
  SlidersHorizontal,
  Globe,
  UserCheck
} from 'lucide-react';
import { useApp, DemoScenario } from '../../context/AppContext';
import { UserRole } from '../../types';

interface NavbarProps {
  onOpenNotifications: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenNotifications }) => {
  const { 
    currentRole, 
    setRole, 
    currentUser, 
    activeScenario, 
    switchScenario,
    triggerSafeExit,
    setEmergencyModalOpen,
    setArchitectureModalOpen,
    notifications,
    logout
  } = useApp();

  const [isRoleDropdownOpen, setRoleDropdownOpen] = useState(false);
  const [isScenarioDropdownOpen, setScenarioDropdownOpen] = useState(false);
  const [selectedLang, setSelectedLang] = useState('en');

  // Keyboard shortcut: Press Escape to trigger Safe Exit
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        triggerSafeExit();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [triggerSafeExit]);

  const roles: { role: UserRole; label: string; badge: string }[] = [
    { role: 'victim', label: '1. Victim / Complainant', badge: 'Personal Portal' },
    { role: 'counselor', label: '2. Counselor / Case Worker', badge: 'Assigned Cases' },
    { role: 'support_staff', label: '3. Government Support Staff', badge: 'Assigned Cases' },
    { role: 'district_officer', label: '4. District Officer', badge: 'District Trends' },
    { role: 'state_officer', label: '5. State Officer', badge: 'State Aggregates' },
    { role: 'national_admin', label: '6. National Admin', badge: 'Policy Insights' },
    { role: 'system_admin', label: '7. System Admin', badge: 'AI & Audit Logs' },
  ];

  const scenarios: { scenario: DemoScenario; label: string; statusClass: string }[] = [
    { scenario: 'stable', label: 'Scenario 1: Stable (7→7→8→7)', statusClass: 'text-emerald-700 bg-emerald-50' },
    { scenario: 'changing', label: 'Scenario 2: Gradual Change (7→6→5→4)', statusClass: 'text-amber-700 bg-amber-50' },
    { scenario: 'concerning_trend', label: 'Scenario 3: Concerning Trend (Multi-Signal)', statusClass: 'text-rose-700 bg-rose-50' },
  ];

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
      {/* Demo Banner */}
      <div className="bg-slate-900 text-slate-300 text-xs px-4 py-1.5 flex flex-wrap items-center justify-between border-b border-slate-800">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800 text-[11px]">
            DEMO DATA
          </span>
          <span className="hidden sm:inline text-slate-400">
            AURA CARE • Non-Diagnostic Victim Well-being Monitoring Platform
          </span>
        </div>

        {/* Demo Switchers in Banner */}
        <div className="flex items-center gap-3">
          {/* Victim Scenario Switcher (visible primarily for victim role) */}
          {currentRole === 'victim' && (
            <div className="relative">
              <button 
                onClick={() => {
                  setScenarioDropdownOpen(!isScenarioDropdownOpen);
                  setRoleDropdownOpen(false);
                }}
                className="flex items-center gap-1.5 text-xs text-amber-300 bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded border border-amber-500/40 transition-colors"
                title="Switch Demonstration Pattern"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span className="hidden md:inline">Pattern Scenario:</span>
                <span className="capitalize font-semibold">{activeScenario.replace('_', ' ')}</span>
                <ChevronDown className="w-3 h-3" />
              </button>

              {isScenarioDropdownOpen && (
                <div className="absolute right-0 mt-1 w-64 bg-white text-slate-800 rounded-lg shadow-xl border border-slate-200 py-1.5 z-50 animate-in fade-in zoom-in-95">
                  <div className="px-3 py-1 text-[11px] font-bold uppercase text-slate-400 border-b border-slate-100">
                    Select Test Scenario
                  </div>
                  {scenarios.map((sc) => (
                    <button
                      key={sc.scenario}
                      onClick={() => {
                        switchScenario(sc.scenario);
                        setScenarioDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 text-xs hover:bg-slate-50 transition-colors flex flex-col ${
                        activeScenario === sc.scenario ? 'bg-blue-50/70 font-semibold' : ''
                      }`}
                    >
                      <span>{sc.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Quick Role Switcher */}
          <div className="relative">
            <button
              onClick={() => {
                setRoleDropdownOpen(!isRoleDropdownOpen);
                setScenarioDropdownOpen(false);
              }}
              className="flex items-center gap-1.5 text-xs text-blue-300 bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded border border-blue-500/40 transition-colors"
              title="Switch Active User Role"
            >
              <UserCheck className="w-3 h-3" />
              <span className="hidden md:inline">Active Role:</span>
              <span className="font-semibold text-white">
                {currentRole === 'victim' ? 'Victim' : 
                 currentRole === 'counselor' ? 'Counselor' :
                 currentRole === 'support_staff' ? 'Support Staff' :
                 currentRole === 'district_officer' ? 'District Off.' : 
                 currentRole === 'state_officer' ? 'State Off.' : 
                 currentRole === 'national_admin' ? 'National Admin' : 'System Admin'}
              </span>
              <ChevronDown className="w-3 h-3" />
            </button>

            {isRoleDropdownOpen && (
              <div className="absolute right-0 mt-1 w-60 bg-white text-slate-800 rounded-lg shadow-xl border border-slate-200 py-1.5 z-50 animate-in fade-in zoom-in-95">
                <div className="px-3 py-1 text-[11px] font-bold uppercase text-slate-400 border-b border-slate-100">
                  Switch Active Persona
                </div>
                {roles.map((r) => (
                  <button
                    key={r.role}
                    onClick={() => {
                      setRole(r.role);
                      setRoleDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-xs hover:bg-slate-50 transition-colors flex items-center justify-between ${
                      currentRole === r.role ? 'bg-blue-50 text-blue-800 font-semibold' : 'text-slate-700'
                    }`}
                  >
                    <span>{r.label}</span>
                    <span className="text-[10px] text-slate-400">{r.badge}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Navbar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Logo & Brand */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-lg tracking-wider shadow-xs">
            <Shield className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-xl text-slate-950 tracking-tight">AURA CARE</span>
              <span className="hidden md:inline text-[10px] px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold border border-blue-200 uppercase tracking-wider">
                Public Safety Platform
              </span>
            </div>
            <p className="text-xs text-slate-500 hidden sm:block">
              AI-Assisted Victim Well-being Monitoring & Support
            </p>
          </div>
        </div>

        {/* Right Action Group */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Emergency Hotline Button */}
          <button
            onClick={() => setEmergencyModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors"
            title="Crisis Helplines and Emergency Resources"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Emergency / 14416</span>
          </button>

          {/* Safe Exit Button for Victim */}
          {currentRole === 'victim' && (
            <button
              onClick={triggerSafeExit}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs transition-colors"
              title="Immediately hide platform content (Shortcut: Escape key)"
            >
              <span>Safe Exit</span>
              <span className="text-[10px] bg-slate-800 px-1 py-0.2 rounded text-slate-400 font-mono hidden md:inline">ESC</span>
            </button>
          )}

          {/* Language Selector */}
          <div className="flex items-center text-xs text-slate-600 border border-slate-200 rounded-lg px-2 py-1 bg-white">
            <Globe className="w-3.5 h-3.5 text-slate-400 mr-1" />
            <select
              value={selectedLang}
              onChange={(e) => setSelectedLang(e.target.value)}
              className="bg-transparent text-xs font-medium focus:outline-hidden cursor-pointer"
              aria-label="Language selection"
            >
              <option value="en">EN (English)</option>
              <option value="hi">HI (हिंदी)</option>
              <option value="te">TE (తెలుగు)</option>
              <option value="ur">UR (اردو)</option>
            </select>
          </div>

          {/* Notifications Bell */}
          <button
            onClick={onOpenNotifications}
            className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
            aria-label="View notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-blue-600"></span>
            )}
          </button>

          {/* User Profile Pill */}
          <div className="hidden xl:flex items-center gap-2 pl-2 border-l border-slate-200 text-xs">
            <div className="w-7 h-7 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-700">
              {currentUser.name.charAt(0)}
            </div>
            <div className="text-left leading-tight">
              <span className="font-semibold text-slate-900 block truncate max-w-[120px]">{currentUser.name}</span>
              <span className="text-[10px] text-slate-400 capitalize">{currentUser.caseId}</span>
            </div>
            <button
              onClick={logout}
              className="hidden sm:flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Log out</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
