import React, { useState } from 'react';
import { 
  Calendar as CalendarIcon, 
  Plus, 
  Clock, 
  PhoneCall, 
  UserCheck, 
  CheckCircle2, 
  AlertCircle,
  Eye,
  ChevronRight,
  Sparkles,
  Search,
  Filter
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CaseItem, EventItem } from '../../types';

interface FollowupSchedulerViewProps {
  onSelectCase: (caseItem: CaseItem) => void;
}

export const FollowupSchedulerView: React.FC<FollowupSchedulerViewProps> = ({ onSelectCase }) => {
  const { events, addEvent, cases, checkInSchedules } = useApp();
  const [showAddModal, setShowAddModal] = useState(false);

  // Form state for scheduling new follow-up
  const [selectedCaseId, setSelectedCaseId] = useState(cases[0]?.id || 'CASE-AYESHA-01');
  const [title, setTitle] = useState('');
  const [eventType, setEventType] = useState<'Appointment' | 'Follow-up' | 'Hearing' | 'Meeting'>('Follow-up');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState('11:00 AM');
  const [description, setDescription] = useState('');
  const [enableReminder, setEnableReminder] = useState(true);

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    addEvent({
      title: title.trim(),
      type: eventType,
      date,
      time,
      description: description.trim() || `Scheduled ${eventType} for case ${selectedCaseId}`,
      reminder: enableReminder,
      preCheckInDone: false,
      postCheckInDone: false
    });

    setTitle('');
    setDescription('');
    setShowAddModal(false);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <PhoneCall className="w-6 h-6 text-blue-600" />
            <h1 className="text-xl font-bold text-slate-950">Follow-up & Appointment Scheduler</h1>
          </div>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            Coordinate clinical follow-ups, scheduled telephonic welfare checks, legal aid hearings, 
            and automated check-in reminder schedules.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Schedule New Follow-up</span>
          </button>
        </div>
      </div>

      {/* Inline Modal for creating follow-up */}
      {showAddModal && (
        <div className="bg-blue-50/50 border-2 border-blue-300 rounded-2xl p-6 shadow-xs animate-in slide-in-from-top-2 duration-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-blue-600" />
              <span>Schedule Outreach / Clinical Follow-up</span>
            </h2>
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="text-slate-400 hover:text-slate-600 text-xs font-semibold px-2 py-1"
            >
              Cancel
            </button>
          </div>

          <form onSubmit={handleCreateEvent} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Assigned Complainant</label>
                <select
                  value={selectedCaseId}
                  onChange={(e) => setSelectedCaseId(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 bg-white text-slate-800"
                >
                  {cases.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.victimAlias} ({c.id})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Follow-up Type</label>
                <select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value as any)}
                  className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 bg-white text-slate-800"
                >
                  <option value="Follow-up">Counselor Telephonic Follow-up</option>
                  <option value="Appointment">Clinical Session / Assessment</option>
                  <option value="Hearing">Court / Legal Hearing</option>
                  <option value="Meeting">District Officer Review</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 bg-white text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Time</label>
                <input
                  type="text"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  placeholder="e.g. 11:30 AM"
                  className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 bg-white text-slate-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Event / Follow-up Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Weekly Anxiety & Safety Support Check-in"
                  className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 bg-white text-slate-800"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Reminder</label>
                <label className="flex items-center gap-2 text-xs text-slate-700 mt-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableReminder}
                    onChange={(e) => setEnableReminder(e.target.checked)}
                    className="rounded text-blue-600 w-4 h-4"
                  />
                  <span>Send in-app reminder to complainant</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Clinical Notes & Action Plan</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                placeholder="Details of the scheduled interaction, specific topics, or legal accompaniment plan..."
                className="w-full text-xs border border-slate-300 rounded-xl p-3 bg-white text-slate-800"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs"
              >
                Save Schedule
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Scheduled Follow-ups List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Upcoming Scheduled Events & Follow-ups</h2>
            <p className="text-xs text-slate-500">Active appointments and hearings requiring preparation and support</p>
          </div>
          <span className="text-xs text-slate-400 font-mono">{events.length} Scheduled</span>
        </div>

        <div className="divide-y divide-slate-100">
          {events.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              No follow-ups currently scheduled. Click "+ Schedule New Follow-up" to create one.
            </div>
          ) : (
            events.map((evt) => {
              const matchedCase = cases.find(c => c.caseId === evt.caseId || c.id === evt.caseId);
              return (
                <div key={evt.id} className="p-5 hover:bg-slate-50/80 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                        evt.type === 'Hearing'
                          ? 'bg-purple-100 text-purple-800 border border-purple-200'
                          : evt.type === 'Appointment'
                          ? 'bg-blue-100 text-blue-800 border border-blue-200'
                          : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      }`}>
                        {evt.type}
                      </span>
                      <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                        {evt.caseId}
                      </span>
                      {matchedCase && (
                        <span className="text-xs font-semibold text-slate-700">
                          ({matchedCase.victimAlias})
                        </span>
                      )}
                      <div className="flex items-center gap-1 text-xs font-semibold text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
                        <CalendarIcon className="w-3 h-3 text-slate-500" />
                        <span>{evt.date}</span>
                        <span>•</span>
                        <Clock className="w-3 h-3 text-slate-500" />
                        <span>{evt.time}</span>
                      </div>
                    </div>

                    <h3 className="text-sm font-bold text-slate-900">{evt.title}</h3>
                    <p className="text-xs text-slate-600">{evt.description}</p>

                    <div className="flex items-center gap-3 pt-1 text-[11px] text-slate-500">
                      <span className="flex items-center gap-1">
                        {evt.preCheckInDone ? (
                          <span className="text-emerald-600 font-semibold flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Pre-Session Check-in Completed
                          </span>
                        ) : (
                          <span className="text-slate-400 flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Pre-Session Check-in Pending
                          </span>
                        )}
                      </span>
                      {evt.reminder && (
                        <span className="text-blue-600 font-medium">
                          • Reminder Active
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    {matchedCase && (
                      <button
                        type="button"
                        onClick={() => onSelectCase(matchedCase)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Open Case File</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Managed Check-In Cadence Schedules */}
      {checkInSchedules.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Managed Daily Check-In Schedules</h2>
              <p className="text-xs text-slate-500">Assigned automated check-in reminder windows for monitored complainants</p>
            </div>
            <span className="text-xs text-slate-400 font-mono">{checkInSchedules.length} Active Cadences</span>
          </div>

          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            {checkInSchedules.map(sched => {
              const matchedCase = cases.find(c => c.caseId === sched.victimUserId || c.id === sched.victimUserId);
              return (
                <div key={sched.id} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-slate-900">
                      {matchedCase ? matchedCase.victimAlias : sched.victimUserId}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 uppercase">
                      {sched.frequency} ({sched.scheduledTime})
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 flex items-center justify-between">
                    <span>Reminder: {sched.reminderTime}</span>
                    <span className="font-semibold text-slate-800">Status: {sched.status}</span>
                  </div>
                  {sched.explanation && (
                    <p className="text-[11px] text-slate-500 italic">
                      {sched.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
