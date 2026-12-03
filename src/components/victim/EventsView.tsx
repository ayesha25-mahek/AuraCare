import React, { useState } from 'react';
import { 
  Calendar, 
  Plus, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Info, 
  ShieldCheck, 
  Bell, 
  X,
  FileText
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { EventItem } from '../../types';

export const EventsView: React.FC = () => {
  const { events, addEvent, checkIns } = useApp();

  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<EventItem['type']>('Hearing');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [description, setDescription] = useState('');
  const [reminder, setReminder] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !date) return;
    addEvent({
      title,
      type,
      date,
      time: time || '10:00 AM',
      description,
      reminder
    });
    setTitle('');
    setDescription('');
    setIsAdding(false);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Calendar className="w-6 h-6 text-blue-600" />
            <h1 className="text-xl font-bold text-slate-950">Case Events & Schedules</h1>
          </div>
          <p className="text-xs text-slate-500 max-w-xl leading-relaxed">
            Track hearings, meetings, and counseling appointments. 
            AURA Care observes well-being fluctuations around events without attributing rigid causality.
          </p>
        </div>

        <button
          onClick={() => setIsAdding(true)}
          className="flex items-center gap-1.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Case Event</span>
        </button>
      </div>

      {/* Safety Rule Notice */}
      <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 text-xs text-blue-900 leading-relaxed flex items-start gap-2.5">
        <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <strong>Causality Rule:</strong> AURA Care does not claim that a legal event caused distress. 
          The platform only observes: <em>"Your responses changed around this period."</em>
        </div>
      </div>

      {/* Event Add Modal / Drawer */}
      {isAdding && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 animate-in fade-in duration-150">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Schedule New Case Event</h3>
            <button 
              onClick={() => setIsAdding(false)} 
              className="p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="sm:col-span-2 space-y-1">
              <label className="font-semibold text-slate-700">Event Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Courtroom Preliminary Hearing"
                className="w-full p-2.5 rounded-xl border border-slate-300 focus:border-blue-600 outline-hidden"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Event Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as any)}
                className="w-full p-2.5 rounded-xl border border-slate-300 bg-white"
              >
                <option value="Hearing">Court Hearing</option>
                <option value="Meeting">Legal / Officer Meeting</option>
                <option value="Interview">Statement / Interview</option>
                <option value="Appointment">Counseling Appointment</option>
                <option value="Follow-up">Case Worker Follow-up</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Date & Time</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300"
                />
                <input
                  type="text"
                  placeholder="e.g. 11:30 AM"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300"
                />
              </div>
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="font-semibold text-slate-700">Description & Accompaniment Notes</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Notes regarding location, assigned advocate, or transport..."
                className="w-full p-2.5 rounded-xl border border-slate-300"
              />
            </div>

            <div className="sm:col-span-2 flex items-center justify-between pt-2 border-t border-slate-100">
              <label className="flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
                <input
                  type="checkbox"
                  checked={reminder}
                  onChange={(e) => setReminder(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
                <span>Set automated supportive check-in reminder before event</span>
              </label>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-slate-900 text-white rounded-xl font-semibold"
                >
                  Save Event
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Events List */}
      <div className="space-y-4">
        {events.map((evt) => (
          <div key={evt.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-slate-900">{evt.title}</h3>
                <span className="text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-full">
                  {evt.type}
                </span>
                {evt.reminder && (
                  <span className="text-[10px] text-slate-400 flex items-center gap-0.5">
                    <Bell className="w-3 h-3 text-amber-500" /> Reminder On
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600">{evt.description}</p>
              <div className="flex items-center gap-3 text-xs text-slate-500 font-mono pt-1">
                <span>{evt.date}</span>
                <span>•</span>
                <span>{evt.time}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 font-medium">
                Pre-event Check-In Ready
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
