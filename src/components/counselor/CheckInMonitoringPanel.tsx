import React, { useState, useMemo } from 'react';
import { CalendarClock, CheckCircle2, UserCheck, Clock, Play, Pause } from 'lucide-react';
import { useApp } from '../../context/AppContext';

import { AUTHORIZED_VICTIMS } from '../../config/authorizedAccounts';

export const CheckInMonitoringPanel: React.FC = () => {
  const { currentUser, caseload, assignVictimToCaseload, checkInSchedules, assignCheckInSchedule, markScheduleReviewed, updateCheckInSchedule } = useApp();
  const [selectedVictimId, setSelectedVictimId] = useState(AUTHORIZED_VICTIMS[0].id);
  const [scheduledTimes, setScheduledTimes] = useState(['19:00']);
  const [frequency, setFrequency] = useState<'daily' | 'weekly'>('daily');
  const [gracePeriodMinutes, setGracePeriodMinutes] = useState(120);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  // Only the 4 authorized victims
  const victimOptions = useMemo(() => {
    return AUTHORIZED_VICTIMS.map(v => ({ 
      id: v.id, 
      name: `${v.name} (${v.email})`,
      victimName: v.name,
      email: v.email
    }));
  }, []);

  const getVictimDisplayName = (victimId: string) => {
    const match = AUTHORIZED_VICTIMS.find(v => v.id === victimId);
    return match ? `${match.name} (${match.email})` : victimId;
  };

  const handleAddVictim = async () => {
    setMessage('');
    if (!selectedVictimId) {
      setMessage('Select a victim from the dropdown first.');
      return;
    }
    const victim = AUTHORIZED_VICTIMS.find(v => v.id === selectedVictimId);
    if (!victim) {
      setMessage('The selected victim is not authorized.');
      return;
    }
    setSaving(true);
    try {
      const alreadyInCaseload = caseload.some(c => c.victimId === selectedVictimId && c.status === 'active');
      if (alreadyInCaseload) {
        setMessage(`${victim.name} (${victim.email}) is already in your active caseload. You can assign or manage schedules below.`);
      } else {
        await assignVictimToCaseload(selectedVictimId);
        setMessage(`${victim.name} (${victim.email}) successfully added to your active caseload.`);
      }
    } catch (error) {
      console.error('Unable to assign victim to caseload:', error);
      setMessage('The victim could not be added. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage('');
    if (!selectedVictimId) {
      setMessage('Select an assigned victim first.');
      return;
    }
    const victim = AUTHORIZED_VICTIMS.find(v => v.id === selectedVictimId);
    if (!victim) {
      setMessage('The selected victim is not authorized.');
      return;
    }
    if (scheduledTimes.some(time => !time)) {
      setMessage('Choose a time for every check-in.');
      return;
    }
    if (new Set(scheduledTimes).size !== scheduledTimes.length) {
      setMessage('Duplicate check-in times are not allowed.');
      return;
    }
    const existingTimes = new Set(checkInSchedules
      .filter(schedule => schedule.active && schedule.victimUserId === selectedVictimId && schedule.frequency === frequency)
      .map(schedule => schedule.scheduledTime.slice(0, 5)));
    if (scheduledTimes.some(time => existingTimes.has(time))) {
      setMessage('One or more selected times already exists for this victim and frequency.');
      return;
    }
    setSaving(true);
    try {
      if (!caseload.some(c => c.victimId === selectedVictimId && c.status === 'active')) {
        await assignVictimToCaseload(selectedVictimId);
      }

      await Promise.all(scheduledTimes.map(async scheduledTime => {
        const next = new Date();
        const [hour, minute] = scheduledTime.split(':').map(Number);
        next.setHours(hour, minute, 0, 0);
        if (next <= new Date()) next.setDate(next.getDate() + (frequency === 'daily' ? 1 : 7));
        const reminder = new Date(next);
        reminder.setMinutes(reminder.getMinutes() - 30);
        await assignCheckInSchedule({
          victimUserId: selectedVictimId,
          assignedBy: currentUser.id,
          frequency,
          scheduledTime,
          reminderTime: reminder.toTimeString().slice(0, 5),
          gracePeriodMinutes,
          reminderEnabled: true,
          active: true,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          nextScheduledFor: next.toISOString()
        });
      }));
      setMessage(`${scheduledTimes.length} check-in time${scheduledTimes.length === 1 ? '' : 's'} successfully assigned for ${victim.name}.`);
      setScheduledTimes(['19:00']);
    } catch (error) {
      console.error('Unable to assign check-in schedule:', error);
      setMessage('The schedule could not be saved. Confirm the victim is authorized.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-5">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <CalendarClock className="w-5 h-5 text-blue-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">Victim Check-In Monitoring</h2>
            <p className="text-xs text-slate-500">Assign schedules and review cautious, non-diagnostic signals.</p>
          </div>
        </div>
        <span className="text-[11px] font-medium bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full border border-blue-200">
          Managed Care Protocols
        </span>
      </div>

      {/* Assigned Victim Selector & Add Victim Button */}
      <div className="flex flex-col sm:flex-row items-end gap-3">
        <label className="flex-1 w-full text-xs font-semibold text-slate-700">
          Assigned victim
          <select 
            value={selectedVictimId} 
            onChange={e => {
              setSelectedVictimId(e.target.value);
              setMessage('');
            }} 
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-800 bg-white focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          >
            <option value="">Select a victim</option>
            {victimOptions.map(v => (
              <option key={v.id} value={v.id}>{v.name}</option>
            ))}
          </select>
        </label>
        <button 
          type="button" 
          disabled={!selectedVictimId || saving} 
          onClick={handleAddVictim} 
          className="w-full sm:w-auto shrink-0 rounded-lg bg-indigo-50 border border-indigo-200 px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60 transition-colors"
        >
          Add victim
        </button>
      </div>

      <form onSubmit={submit} className="grid grid-cols-1 md:grid-cols-[minmax(120px,1fr)_minmax(220px,2fr)_auto] gap-3 items-start p-4 bg-slate-50 rounded-xl border border-slate-200">
        <label className="text-xs font-semibold text-slate-700">
          Frequency
          <select 
            value={frequency} 
            onChange={e => setFrequency(e.target.value as 'daily' | 'weekly')} 
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </select>
        </label>
        <div className="text-xs font-semibold text-slate-700">
          <span>Check-in times</span>
          <div className="mt-1 space-y-2">
            {scheduledTimes.map((time, index) => (
              <div key={`${index}-${time}`} className="flex items-center gap-2">
                <input 
                  type="time" 
                  value={time} 
                  onChange={e => setScheduledTimes(previous => previous.map((value, currentIndex) => currentIndex === index ? e.target.value : value))} 
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white" 
                  aria-label={`Check-in time ${index + 1}`} 
                />
                {scheduledTimes.length > 1 && (
                  <button 
                    type="button" 
                    onClick={() => setScheduledTimes(previous => previous.filter((_, currentIndex) => currentIndex !== index))} 
                    className="rounded-lg border border-slate-300 px-2 py-2 text-slate-600 hover:bg-slate-200 transition-colors" 
                    aria-label={`Remove check-in time ${index + 1}`}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
            <button 
              type="button" 
              onClick={() => setScheduledTimes(previous => [...previous, ''])} 
              className="text-xs font-semibold text-blue-700 hover:text-blue-800"
            >
              + Add another time
            </button>
          </div>
        </div>
        <button 
          disabled={saving} 
          className="mt-5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition-colors"
        >
          {saving ? 'Saving…' : 'Assign schedule'}
        </button>
      </form>

      {message && (
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs font-medium text-blue-900">
          {message}
        </div>
      )}

      {/* Active Check-In Schedules List */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
          Active Assigned Check-In Schedules ({checkInSchedules.length})
        </h3>
        {checkInSchedules.length === 0 ? (
          <p className="text-xs text-slate-400 py-3 text-center border border-dashed border-slate-200 rounded-xl">
            No active managed schedules assigned yet. Use the form above to assign check-in times.
          </p>
        ) : (
          checkInSchedules.map(schedule => {
            const nextTime = schedule.nextScheduledFor 
              ? new Date(schedule.nextScheduledFor).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
              : `${schedule.scheduledTime}`;

            return (
              <div 
                key={schedule.id} 
                className={`border rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs transition-colors ${
                  schedule.active ? 'bg-white border-slate-200' : 'bg-slate-50 border-slate-200 opacity-75'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{getVictimDisplayName(schedule.victimUserId)}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                      schedule.active 
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}>
                      {schedule.active ? 'Active' : 'Paused'}
                    </span>
                    <span className="text-[10px] font-medium bg-blue-50 text-blue-700 px-2 py-0.5 rounded-md border border-blue-200 capitalize">
                      {schedule.frequency} • {schedule.scheduledTime}
                    </span>
                  </div>
                  <div className="text-slate-500 flex items-center gap-3 text-[11px]">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      Next due: <strong className="text-slate-700">{nextTime}</strong>
                    </span>
                    <span>•</span>
                    <span>Missed: <strong className="text-slate-700">{schedule.totalMissedCount}</strong></span>
                    <span>•</span>
                    <span className="capitalize">Status: <strong className="text-slate-700">{schedule.status}</strong></span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1 text-[11px] text-slate-600 bg-slate-100 px-2 py-1 rounded-lg">
                    <UserCheck className="w-3.5 h-3.5" /> 
                    {schedule.humanReviewStatus.replace('_', ' ')}
                  </span>
                  <button 
                    type="button" 
                    onClick={() => updateCheckInSchedule(schedule.id, { active: !schedule.active })} 
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    {schedule.active ? (
                      <>
                        <Pause className="w-3 h-3 text-slate-600" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3 text-slate-600" />
                        <span>Resume</span>
                      </>
                    )}
                  </button>
                  {schedule.humanReviewStatus === 'pending' && (
                    <button 
                      type="button" 
                      onClick={() => markScheduleReviewed(schedule.id)} 
                      className="rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-1 font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
                    >
                      Mark reviewed
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <p className="text-[11px] text-slate-500 flex items-center gap-1">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> 
        <span>One missed check-in alone never creates a distress conclusion or automated escalation.</span>
      </p>
    </section>
  );
};
