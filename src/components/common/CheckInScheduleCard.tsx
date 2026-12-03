import React, { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, Clock, ShieldCheck, MessageSquare, UserCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { checkInService, formatNextCheckInDate, formatTime12h } from '../../services/checkInService';
import { CheckInSchedule } from '../../types';

export const CheckInScheduleCard: React.FC = () => {
  const { currentUser, checkInSchedules, setActiveTab } = useApp();
  const { user, session } = useAuth();
  const [directSchedules, setDirectSchedules] = useState<CheckInSchedule[]>([]);

  const authUserId = user?.id || session?.user?.id || currentUser.id;

  useEffect(() => {
    if (!authUserId) return;
    let isMounted = true;
    
    const fetchSchedules = () => {
      const queryUrl = `/api/check-in-schedules?victimUserId=${encodeURIComponent(authUserId)}&role=victim`;
      console.info('[CHECK-IN CARD DEBUG]', {
        'authenticated user ID': authUserId,
        'schedule loading': true,
        'schedule API/query URL': queryUrl
      });

      checkInService.getSchedules(authUserId, 'victim')
        .then(data => {
          if (isMounted) {
            console.info('[CHECK-IN CARD DEBUG]', {
              'authenticated user ID': authUserId,
              'schedule loading': false,
              'schedule response': data,
              'schedule error': null,
              'returned schedule count': data?.length || 0
            });
            if (data) {
              setDirectSchedules(data);
            }
          }
        })
        .catch(err => {
          console.warn('[CHECK-IN CARD DEBUG]', {
            'authenticated user ID': authUserId,
            'schedule loading': false,
            'schedule response': null,
            'schedule error': err?.message || String(err),
            'returned schedule count': 0
          });
        });
    };

    fetchSchedules();
    const interval = setInterval(fetchSchedules, 10000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [authUserId]);

  // Merge context schedules and directly fetched schedules
  const allSchedules = [...directSchedules, ...checkInSchedules];
  const activeSchedule = allSchedules.find(s => {
    const sVictimId = s.victimUserId || (s as any).victim_user_id;
    const isActive = s.active !== false && (s as any).is_active !== false;
    return isActive && (!sVictimId || sVictimId === authUserId || sVictimId === currentUser.id);
  });

  const schedule = activeSchedule;

  if (!schedule) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-blue-600" />
          <h3 className="font-bold text-sm text-slate-900">Your Check-In Schedule</h3>
        </div>
        <p className="text-xs text-slate-500 mt-2">
          No managed check-in schedule is currently assigned. Your support team can update this here when one is needed.
        </p>
      </div>
    );
  }

  const getStatusBadge = () => {
    switch (schedule.status) {
      case 'due':
      case 'reminder':
        return { label: 'Due now', classes: 'bg-amber-100 text-amber-900 border border-amber-200' };
      case 'completed':
        return { label: 'Completed', classes: 'bg-emerald-100 text-emerald-900 border border-emerald-200' };
      case 'missed':
        return { label: 'Missed', classes: 'bg-rose-100 text-rose-900 border border-rose-200' };
      case 'upcoming':
      default:
        return { label: 'Upcoming', classes: 'bg-blue-50 text-blue-700 border border-blue-200' };
    }
  };

  const statusBadge = getStatusBadge();
  const nextCheckInDate = formatNextCheckInDate(schedule.nextScheduledFor, schedule.scheduledTime);

  const handleStartCheckIn = () => {
    setActiveTab('dashboard');
    window.dispatchEvent(new Event('aura-care:open-check-in'));
  };

  const handleTalkToAura = () => {
    sessionStorage.setItem('aura_chat_context', "Your counselor assigned you a check-in. You can talk to AURA about how you're feeling.");
    setActiveTab('chat');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
            <CalendarClock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-900">Support Check-In</h3>
            <p className="text-xs text-slate-500">Your counselor has assigned you a check-in.</p>
          </div>
        </div>
        <span className={`text-[11px] font-bold rounded-full px-3 py-1 self-start sm:self-center ${statusBadge.classes}`}>
          {statusBadge.label}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs bg-slate-50/80 p-3.5 rounded-xl border border-slate-200">
        <div>
          <span className="text-slate-500 text-[11px] block">Frequency</span>
          <strong className="text-slate-900 font-semibold capitalize">{schedule.frequency} Check-In</strong>
        </div>
        <div>
          <span className="text-slate-500 text-[11px] block">Next check-in</span>
          <strong className="text-slate-900 font-semibold">{nextCheckInDate}</strong>
        </div>
        <div>
          <span className="text-slate-500 text-[11px] block">Counselor</span>
          <strong className="text-slate-900 font-semibold flex items-center gap-1">
            <UserCheck className="w-3.5 h-3.5 text-blue-600 inline shrink-0" />
            <span>{currentUser.counselorName || 'Nousheen (Counselor)'}</span>
          </strong>
        </div>
        <div>
          <span className="text-slate-500 text-[11px] block">Status</span>
          <strong className="text-slate-900 font-semibold capitalize">{statusBadge.label}</strong>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <p className="text-[11px] text-slate-500 flex items-center gap-1 max-w-xl">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>Scheduled check-ins are voluntary and used to observe supportive well-being signals.</span>
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleStartCheckIn}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 shadow-xs transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Start Check-In</span>
          </button>
          <button
            onClick={handleTalkToAura}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
            <span>Talk to AURA</span>
          </button>
        </div>
      </div>

      {schedule.status === 'missed' && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center gap-2">
          <Clock className="w-4 h-4 text-amber-600 shrink-0" />
          <span>Your scheduled check-in was missed. You can still complete your check-in whenever you are ready.</span>
        </div>
      )}
    </div>
  );
};
