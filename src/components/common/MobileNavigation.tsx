import React from 'react';
import { Home, CheckCircle2, MessageSquare, Sparkles, UserCheck, Shield } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const MobileNavigation: React.FC = () => {
  const { currentRole, activeTab, setActiveTab } = useApp();

  // Mobile tabs prioritized for Victim
  if (currentRole === 'victim') {
    return (
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 px-2 py-1.5 flex items-center justify-around">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex flex-col items-center gap-1 py-1 px-2 rounded-lg text-[10px] font-medium ${
            activeTab === 'dashboard' ? 'text-blue-600 font-bold' : 'text-slate-500'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Home</span>
        </button>
        <button
          onClick={() => {
            setActiveTab('checkin');
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('aura-care:open-checkin-modal'));
            }
          }}
          className={`flex flex-col items-center gap-1 py-1 px-2 rounded-lg text-[10px] font-medium ${
            activeTab === 'checkin' ? 'text-blue-600 font-bold' : 'text-slate-500'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>Check-In</span>
        </button>
        <button
          onClick={() => setActiveTab('chat')}
          className={`flex flex-col items-center gap-1 py-1 px-2 rounded-lg text-[10px] font-medium ${
            activeTab === 'chat' ? 'text-blue-600 font-bold' : 'text-slate-500'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>AI Chat</span>
        </button>
        <button
          onClick={() => setActiveTab('mood_support')}
          className={`flex flex-col items-center gap-1 py-1 px-2 rounded-lg text-[10px] font-medium ${
            activeTab === 'mood_support' ? 'text-blue-600 font-bold' : 'text-slate-500'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Support</span>
        </button>
        <button
          onClick={() => setActiveTab('baseline')}
          className={`flex flex-col items-center gap-1 py-1 px-2 rounded-lg text-[10px] font-medium ${
            activeTab === 'baseline' ? 'text-blue-600 font-bold' : 'text-slate-500'
          }`}
        >
          <Shield className="w-4 h-4" />
          <span>Pattern</span>
        </button>
      </nav>
    );
  }

  // Generic mobile nav for other roles
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 px-4 py-2 flex items-center justify-between text-xs text-slate-600">
      <span className="font-semibold text-slate-800 capitalize">{currentRole.replace('_', ' ')}</span>
      <button 
        onClick={() => setActiveTab('dashboard')}
        className="px-3 py-1 bg-slate-900 text-white rounded text-xs"
      >
        Main View
      </button>
    </nav>
  );
};
