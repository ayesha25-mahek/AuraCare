import React, { useState } from 'react';
import { 
  BookOpen, 
  Lock, 
  Plus, 
  Trash2, 
  Download, 
  Smile, 
  Calendar, 
  ShieldCheck,
  X,
  FileText
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const JournalView: React.FC = () => {
  const { journalEntries, addJournalEntry, deleteJournalEntry, currentUser } = useApp();

  const [isAdding, setIsAdding] = useState(false);
  const [text, setText] = useState('');
  const [mood, setMood] = useState(6);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    addJournalEntry({
      text,
      mood,
      isPrivate: true,
      hasVoice: false
    });
    setText('');
    setIsAdding(false);
  };

  const handleExport = () => {
    const jsonStr = JSON.stringify(journalEntries, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AURA_CARE_Journal_${currentUser.caseId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <BookOpen className="w-6 h-6 text-blue-600" />
            <h1 className="text-xl font-bold text-slate-950">Private Reflective Journal</h1>
          </div>
          <p className="text-xs text-slate-500 max-w-xl leading-relaxed">
            Your personal space for unprompted reflection. 
            Protected by end-to-end encryption semantics and strict client-side privacy.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleExport}
            className="flex items-center gap-1.5 px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Journal</span>
          </button>
          <button
            onClick={() => setIsAdding(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Entry</span>
          </button>
        </div>
      </div>

      {/* Privacy Notice Banner */}
      <div className="bg-slate-900 text-slate-200 rounded-xl p-4 text-xs flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-2.5">
          <Lock className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Your journal is completely private and is never shared unless you explicitly consent in the Privacy Center.</span>
        </div>
        <span className="text-[10px] text-slate-400 font-mono hidden sm:inline">Encrypted At Rest</span>
      </div>

      {/* New Entry Modal */}
      {isAdding && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 animate-in fade-in duration-150">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Add Private Journal Entry</h3>
            <button onClick={() => setIsAdding(false)} className="p-1 text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="font-semibold text-slate-700">How would you describe your mood during this reflection?</label>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={mood}
                  onChange={(e) => setMood(Number(e.target.value))}
                  className="flex-1 h-2 bg-slate-200 rounded-lg accent-blue-600 cursor-pointer"
                />
                <span className="font-bold text-slate-900">{mood} / 10</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-slate-700">Journal Reflection</label>
              <textarea
                rows={5}
                required
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Write your thoughts freely. No one else has access to this text..."
                className="w-full p-3 rounded-xl border border-slate-300 focus:border-blue-600 outline-hidden leading-relaxed"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl hover:bg-slate-50 font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-slate-900 text-white rounded-xl font-semibold"
              >
                Save Private Entry
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Entries List */}
      <div className="space-y-4">
        {journalEntries.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400 text-xs">
            You have not written any journal entries yet. Tap "New Entry" to start.
          </div>
        ) : (
          journalEntries.map((j) => (
            <div key={j.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span className="text-xs font-semibold text-slate-900">
                    {new Date(j.date).toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' })}
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">
                    {new Date(j.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                    Mood: {j.mood}/10
                  </span>
                  <button
                    onClick={() => deleteJournalEntry(j.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                    title="Delete Entry"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                {j.text}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
