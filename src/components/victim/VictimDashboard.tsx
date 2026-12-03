import React, { useEffect, useState } from 'react';
import { 
  Smile, 
  CheckCircle2, 
  MessageSquare, 
  Sparkles, 
  LineChart, 
  Calendar, 
  Heart, 
  Clock, 
  ArrowRight, 
  ShieldCheck, 
  UserCheck, 
  Info,
  Phone,
  Bell,
  X,
  LifeBuoy,
  Video,
  ShieldAlert,
  MapPin
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge } from '../common/StatusBadge';
import { CheckInModal } from './CheckInModal';
import { HelpRequestModal } from './HelpRequestModal';
import { VideoSessionModal } from './VideoSessionModal';
import { EmergencyHelpModal } from './EmergencyHelpModal';
import { LocationSharingModal } from './LocationSharingModal';
import { helpRequestService } from '../../services/helpRequestService';
import { emergencyService } from '../../services/emergencyService';
import { locationService } from '../../services/locationService';
import { HelpRequestItem, EmergencyHelpRequest, VictimLocationShare } from '../../types';

export const VictimDashboard: React.FC = () => {
  const { 
    currentUser, 
    baseline, 
    checkIns, 
    earlyWarning, 
    activities, 
    events, 
    notifications,
    markNotificationRead,
    activeTab,
    setActiveTab, 
    setEmergencyModalOpen 
  } = useApp();
  const { user, session } = useAuth();
  const authUserId = user?.id || session?.user?.id || currentUser.id;

  const [isCheckInOpen, setCheckInOpen] = useState(false);
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);
  const [isVideoSessionOpen, setVideoSessionOpen] = useState(false);
  const [isEmergencyHelpOpen, setEmergencyHelpOpen] = useState(false);
  const [isLocationModalOpen, setLocationModalOpen] = useState(false);
  const [locationShare, setLocationShare] = useState<VictimLocationShare | null>(null);
  const [emergencyRequests, setEmergencyRequests] = useState<EmergencyHelpRequest[]>([]);

  // Load location status and emergency requests
  const loadLocationStatus = () => {
    if (!authUserId) return;
    locationService.getLatestVictimLocation(authUserId)
      .then(share => setLocationShare(share && share.isActive ? share : null))
      .catch(err => console.warn('Location status load notice:', err));
  };

  useEffect(() => {
    if (!authUserId) return;
    let isMounted = true;

    emergencyService.getEmergencyRequestsForVictim(authUserId)
      .then(items => {
        if (isMounted) setEmergencyRequests(items);
      })
      .catch(err => console.warn('Emergency requests load notice:', err));

    locationService.getLatestVictimLocation(authUserId)
      .then(share => {
        if (isMounted) setLocationShare(share && share.isActive ? share : null);
      })
      .catch(err => console.warn('Location load notice:', err));

    const handleLocationUpdate = (e: any) => {
      if (e.detail?.victimUserId === authUserId) {
        if (e.detail.share) {
          setLocationShare(e.detail.share.isActive ? e.detail.share : null);
        } else if (e.detail.isActive === false) {
          setLocationShare(null);
        } else {
          loadLocationStatus();
        }
      }
    };

    window.addEventListener('aura-care:location-updated', handleLocationUpdate);

    return () => { 
      isMounted = false; 
      window.removeEventListener('aura-care:location-updated', handleLocationUpdate);
    };
  }, [authUserId]);

  // Synchronize sidebar/navigation 'Daily Check-In' trigger with CheckInModal
  useEffect(() => {
    if (activeTab === 'checkin') {
      setCheckInOpen(true);
    }
  }, [activeTab]);

  useEffect(() => {
    const handleOpenCheckIn = () => setCheckInOpen(true);
    window.addEventListener('aura-care:open-checkin-modal', handleOpenCheckIn);
    return () => window.removeEventListener('aura-care:open-checkin-modal', handleOpenCheckIn);
  }, []);

  // Unread check-in notification strictly for this victim
  const unreadCheckInNotif = notifications.find(n => 
    !n.read && 
    (n.recipientUserId ? (n.recipientUserId === authUserId || n.recipientUserId === currentUser.id) : true) &&
    n.type !== 'counselor' &&
    (n.type === 'reminder' || (n.type as string) === 'assigned' || n.title.toLowerCase().includes('check-in') || n.title.toLowerCase().includes('schedule') || n.message.toLowerCase().includes('check-in'))
  );

  useEffect(() => {
    const openCheckIn = () => setCheckInOpen(true);
    const openLocationModal = () => setLocationModalOpen(true);
    const openHelpModal = () => setIsHelpModalOpen(true);
    window.addEventListener('aura-care:open-check-in', openCheckIn);
    window.addEventListener('aura-care:open-location-modal', openLocationModal);
    window.addEventListener('aura-care:open-help-modal', openHelpModal);
    return () => {
      window.removeEventListener('aura-care:open-check-in', openCheckIn);
      window.removeEventListener('aura-care:open-location-modal', openLocationModal);
      window.removeEventListener('aura-care:open-help-modal', openHelpModal);
    };
  }, []);

  // Time-aware greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const latestCheckIn = checkIns[0];
  const nextEvent = events[0];
  const recommendedActivity = activities[0];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Welcome & Primary Action Buttons Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {currentUser.caseId} • Protected Complainant Portal
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-950 tracking-tight">
            {getGreeting()}, {currentUser.name.split(' ')[0]}
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-xl">
            Welcome to your safe and confidential well-being space. 
            All insights are non-diagnostic and calibrated strictly to your personal baseline.
          </p>
        </div>

        {/* Action Buttons: Visible at all times at top */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setEmergencyHelpOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer border border-rose-500 animate-pulse"
          >
            <ShieldAlert className="w-4 h-4 text-rose-100" />
            <span>🆘 Immediate Help</span>
          </button>

          <button
            onClick={() => setIsHelpModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <LifeBuoy className="w-4 h-4 text-rose-300" />
            <span>🆘 I Need Help</span>
          </button>

          <button
            onClick={() => setLocationModalOpen(true)}
            className={`flex items-center gap-2 px-4 py-2.5 ${
              locationShare?.isActive 
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-500' 
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
            } text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer border`}
          >
            <MapPin className={`w-4 h-4 ${locationShare?.isActive ? 'text-emerald-100' : 'text-blue-600'}`} />
            <span>{locationShare?.isActive ? '📍 Location Active' : '📍 Share My Location'}</span>
          </button>

          <button
            onClick={() => setCheckInOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer border border-slate-300"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>✅ Today's Check-In</span>
          </button>

          <button
            onClick={() => setVideoSessionOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Video className="w-4 h-4 text-blue-100" />
            <span>🎥 Start Video Session</span>
          </button>

          <button
            onClick={() => setActiveTab('chat')}
            className="flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <MessageSquare className="w-4 h-4 text-blue-600" />
            <span>💬 Talk to AURA</span>
          </button>
        </div>
      </div>

      {/* Active Emergency Fast-Path Requests Banner */}
      {emergencyRequests.filter(r => r.status !== 'RESOLVED' && r.status !== 'FAILED').length > 0 && (
        <div className="bg-rose-50/90 border-2 border-rose-500 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-rose-200 pb-2.5">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-rose-600 animate-pulse" />
              <h3 className="font-extrabold text-xs text-rose-950 uppercase tracking-wider">Active Immediate Help Alerts</h3>
            </div>
            <span className="text-[11px] font-black text-rose-800 bg-rose-200/80 px-2.5 py-0.5 rounded-full border border-rose-300 uppercase">
              CRITICAL FAST-PATH
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {emergencyRequests.filter(r => r.status !== 'RESOLVED' && r.status !== 'FAILED').map(req => (
              <div key={req.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 bg-white rounded-xl border border-rose-200 text-xs shadow-xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0">
                    <ShieldAlert className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <strong className="font-bold text-slate-900">Immediate Help Alert</strong>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-md font-bold bg-amber-100 text-amber-800 border border-amber-300">
                        {req.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                      <Clock className="w-3 h-3 text-slate-400" />
                      <span>Sent: {new Date(req.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-center">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1 shrink-0">
                    <UserCheck className="w-3 h-3" />
                    Counselor Triage
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Unread Check-In Notification Banner */}
      {unreadCheckInNotif && (
        <div className="bg-gradient-to-r from-blue-50 via-indigo-50/50 to-blue-50 border border-blue-200/90 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in duration-300">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-900">
                  🔔 New Support Check-In
                </span>
                <span className="text-[10px] font-semibold bg-blue-200/60 text-blue-900 px-2 py-0.5 rounded-full">
                  Assigned by Counselor
                </span>
              </div>
              <p className="text-sm font-semibold text-slate-900 mt-0.5">
                {unreadCheckInNotif.message || "Your counselor has assigned a new check-in."}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Check in now or talk with AURA about how you are feeling today.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
            <button
              onClick={() => {
                markNotificationRead(unreadCheckInNotif.id);
                setCheckInOpen(true);
              }}
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-300" />
              <span>Start Check-In</span>
            </button>
            <button
              onClick={() => {
                markNotificationRead(unreadCheckInNotif.id);
                sessionStorage.setItem('aura_chat_context', "Your counselor assigned you a check-in. You can talk to AURA about how you're feeling.");
                setActiveTab('chat');
              }}
              className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 text-blue-600" />
              <span>Talk to AURA</span>
            </button>
            <button
              onClick={() => markNotificationRead(unreadCheckInNotif.id)}
              className="p-2 text-slate-400 hover:text-slate-600 rounded-lg text-xs transition-colors cursor-pointer"
              title="Dismiss notification"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}



      {/* 4 Metric Snapshot Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Today's Check-In Status */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
              <span className="font-semibold">Today's Check-In</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-xl font-bold text-slate-900">
              {latestCheckIn ? 'Completed' : 'Pending'}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Last check-in: {latestCheckIn ? new Date(latestCheckIn.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'None today'}
            </p>
          </div>
          <button
            onClick={() => setCheckInOpen(true)}
            className="text-xs text-blue-600 hover:text-blue-700 font-semibold mt-4 text-left cursor-pointer"
          >
            Submit a new check-in →
          </button>
        </div>

        {/* Card 2: Current Mood */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
              <span className="font-semibold">Latest Reported Mood</span>
              <Smile className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-xl font-bold text-slate-900">
              {latestCheckIn ? `${latestCheckIn.mood} / 10` : '7 / 10'}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Personal Baseline average: <strong>{baseline.moodAverage}</strong>
            </p>
          </div>
          <button
            onClick={() => setActiveTab('baseline')}
            className="text-xs text-blue-600 hover:text-blue-700 font-semibold mt-4 text-left cursor-pointer"
          >
            Compare against baseline →
          </button>
        </div>

        {/* Card 3: Support Suggestion */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
              <span className="font-semibold">Support Recommendation</span>
              <Sparkles className="w-4 h-4 text-indigo-500" />
            </div>
            <div className="text-sm font-bold text-slate-900 truncate">
              {recommendedActivity?.title || 'Grounding Meditation'}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {recommendedActivity?.durationMinutes || 2} mins • Calming cognitive pacing
            </p>
          </div>
          <button
            onClick={() => setActiveTab('mood_support')}
            className="text-xs text-indigo-600 hover:text-indigo-700 font-semibold mt-4 text-left cursor-pointer"
          >
            Open Support Zone →
          </button>
        </div>

        {/* Card 4: Assigned Counselor */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
              <span className="font-semibold">Authorized Case Worker</span>
              <UserCheck className="w-4 h-4 text-blue-600" />
            </div>
            <div className="text-sm font-bold text-slate-900">
              {currentUser.counselorName || 'Nousheen (Counselor)'}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Next scheduled follow-up: Tomorrow
            </p>
          </div>
          <button
            onClick={() => setEmergencyModalOpen(true)}
            className="text-xs text-rose-600 hover:text-rose-700 font-semibold mt-4 text-left flex items-center gap-1 cursor-pointer"
          >
            <Phone className="w-3 h-3" />
            <span>Connect with Counselor →</span>
          </button>
        </div>
      </div>

      {/* Grid: Upcoming Event & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Event */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              <h3 className="font-bold text-sm text-slate-900">Upcoming Case Event</h3>
            </div>
            <button
              onClick={() => setActiveTab('events')}
              className="text-xs text-blue-600 hover:text-blue-700 font-semibold cursor-pointer"
            >
              View all ({events.length})
            </button>
          </div>

          {nextEvent ? (
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">{nextEvent.title}</span>
                <span className="text-[10px] font-semibold bg-blue-100 text-blue-800 px-2 py-0.5 rounded">
                  {nextEvent.type}
                </span>
              </div>
              <p className="text-xs text-slate-500">{nextEvent.description}</p>
              <div className="flex items-center gap-3 text-xs text-slate-600 pt-1 font-mono">
                <span>{nextEvent.date}</span>
                <span>•</span>
                <span>{nextEvent.time}</span>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-400 py-6 text-center">No upcoming events scheduled.</div>
          )}

          <div className="text-[11px] text-slate-500 bg-blue-50/50 p-2.5 rounded-lg border border-blue-100 flex items-center gap-2">
            <Info className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Optional check-ins before and after events help observe natural fluctuations.</span>
          </div>
        </div>

        {/* Quick Access to Support Tools */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900">Supportive Wellness Tools</h3>
            <span className="text-xs text-slate-400">Voluntary & Confidential</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setActiveTab('mood_support')}
              className="p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-slate-50 text-left transition-colors space-y-1 cursor-pointer"
            >
              <Sparkles className="w-5 h-5 text-blue-600 mb-1" />
              <div className="font-bold text-xs text-slate-900">Mood Support Zone</div>
              <div className="text-[11px] text-slate-500">6 calming exercises</div>
            </button>

            <button
              onClick={() => setActiveTab('baseline')}
              className="p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-slate-50 text-left transition-colors space-y-1 cursor-pointer"
            >
              <LineChart className="w-5 h-5 text-emerald-600 mb-1" />
              <div className="font-bold text-xs text-slate-900">My Baseline</div>
              <div className="text-[11px] text-slate-500">30-day normal pattern</div>
            </button>

            <button
              onClick={() => setActiveTab('journal')}
              className="p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-slate-50 text-left transition-colors space-y-1 cursor-pointer"
            >
              <Heart className="w-5 h-5 text-rose-500 mb-1" />
              <div className="font-bold text-xs text-slate-900">Private Journal</div>
              <div className="text-[11px] text-slate-500">Encrypted personal notes</div>
            </button>

            <button
              onClick={() => setActiveTab('privacy')}
              className="p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-slate-50 text-left transition-colors space-y-1 cursor-pointer"
            >
              <ShieldCheck className="w-5 h-5 text-indigo-600 mb-1" />
              <div className="font-bold text-xs text-slate-900">Privacy Center</div>
              <div className="text-[11px] text-slate-500">Consent & data control</div>
            </button>
          </div>
        </div>
      </div>

      {/* CheckIn Modal */}
      <CheckInModal 
        isOpen={isCheckInOpen || activeTab === 'checkin'} 
        onClose={() => {
          setCheckInOpen(false);
          if (activeTab === 'checkin') {
            setActiveTab('dashboard');
          }
        }} 
      />

      {/* Help Request Modal */}
      <HelpRequestModal
        isOpen={isHelpModalOpen}
        onClose={() => setIsHelpModalOpen(false)}
      />

      {/* Optional Video Session Modal */}
      <VideoSessionModal
        isOpen={isVideoSessionOpen}
        onClose={() => setVideoSessionOpen(false)}
      />

      {/* Immediate Help Modal */}
      <EmergencyHelpModal
        isOpen={isEmergencyHelpOpen}
        onClose={() => setEmergencyHelpOpen(false)}
        onSuccess={(req) => setEmergencyRequests(prev => [req, ...prev.filter(r => r.id !== req.id)])}
      />

      {/* Location Sharing Consent Modal */}
      <LocationSharingModal
        isOpen={isLocationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        onSuccess={(share) => {
          setLocationShare(share);
        }}
      />
    </div>
  );
};
