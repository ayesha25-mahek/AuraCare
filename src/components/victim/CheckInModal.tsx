import React, { useState, useRef } from 'react';
import { 
  Smile, 
  Moon, 
  Heart, 
  Mic, 
  Square, 
  Send, 
  X, 
  ShieldCheck, 
  Volume2, 
  Sparkles,
  Info
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiService } from '../../services/api';

interface CheckInModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CheckInModal: React.FC<CheckInModalProps> = ({ isOpen, onClose }) => {
  const { addCheckIn } = useApp();

  const [mood, setMood] = useState<number>(7);
  const [sleep, setSleep] = useState<number>(7);
  const [wellbeing, setWellbeing] = useState<number>(7);
  const [notes, setNotes] = useState<string>('');

  // Voice recording state
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [hasVoiceRecorded, setHasVoiceRecorded] = useState<boolean>(false);
  const [voiceFeatures, setVoiceFeatures] = useState<any>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  if (!isOpen) return null;

  const startVoiceRecording = async () => {
    setIsRecording(true);
    setRecordingSeconds(0);
    setHasVoiceRecorded(false);

    // Request actual microphone if available in browser
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        await navigator.mediaDevices.getUserMedia({ audio: true });
      }
    } catch (e) {
      console.log('Microphone preview fallback mode (sandboxed permission)');
    }

    timerRef.current = setInterval(() => {
      setRecordingSeconds((sec) => sec + 1);
    }, 1000);
  };

  const stopVoiceRecording = async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setIsRecording(false);
    setHasVoiceRecorded(true);

    // Call API for voice acoustic features
    const analysis = await apiService.analyzeVoiceAudio(recordingSeconds || 8);
    setVoiceFeatures(analysis.featureVector);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addCheckIn({
      mood,
      sleep,
      wellbeing,
      notes,
      hasVoice: hasVoiceRecorded,
      voiceDurationSeconds: hasVoiceRecorded ? recordingSeconds : undefined
    });
    onClose();
  };

  const getScaleDescriptor = (val: number) => {
    if (val <= 2) return 'Very Low / Distressed';
    if (val <= 4) return 'Below Usual Pattern';
    if (val <= 6) return 'Fair / Mild Fatigue';
    if (val <= 8) return 'Comfortable / Balanced';
    return 'Strong / Centered';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-2xl w-full border border-slate-200 shadow-2xl overflow-hidden my-6 animate-in fade-in zoom-in-95">
        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Heart className="w-5 h-5 text-rose-400" />
            <div>
              <h2 className="text-base font-bold">Daily Voluntary Well-being Check-In</h2>
              <p className="text-xs text-slate-400">Takes under 60 seconds • Private & Non-Diagnostic</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* Safety Disclaimer Banner */}
          <div className="flex items-start gap-2.5 bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 text-xs text-blue-900">
            <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <strong>Non-Diagnostic Commitment:</strong> Check-in responses are used strictly to understand changes from your personal baseline. AURA Care never produces psychiatric or clinical labels.
            </div>
          </div>

          {/* Question 1: Mood */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Smile className="w-4 h-4 text-amber-500" />
                How are you feeling today?
              </label>
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                {mood} / 10 • {getScaleDescriptor(mood)}
              </span>
            </div>
            <input 
              type="range" 
              min="1" 
              max="10" 
              value={mood} 
              onChange={(e) => setMood(Number(e.target.value))}
              className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
            />
            <div className="flex justify-between text-[11px] text-slate-400 font-medium">
              <span>1 (Very heavy)</span>
              <span>5 (Neutral)</span>
              <span>10 (Very centered)</span>
            </div>
          </div>

          {/* Question 2: Sleep */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Moon className="w-4 h-4 text-indigo-500" />
                How was your sleep last night?
              </label>
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                {sleep} / 10 • {getScaleDescriptor(sleep)}
              </span>
            </div>
            <input 
              type="range" 
              min="1" 
              max="10" 
              value={sleep} 
              onChange={(e) => setSleep(Number(e.target.value))}
              className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
            />
            <div className="flex justify-between text-[11px] text-slate-400 font-medium">
              <span>1 (Severe disruption)</span>
              <span>5 (Intermittent)</span>
              <span>10 (Restorative)</span>
            </div>
          </div>

          {/* Question 3: Overall Well-being */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Heart className="w-4 h-4 text-rose-500" />
                How is your overall physical and emotional energy?
              </label>
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                {wellbeing} / 10
              </span>
            </div>
            <input 
              type="range" 
              min="1" 
              max="10" 
              value={wellbeing} 
              onChange={(e) => setWellbeing(Number(e.target.value))}
              className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-rose-600"
            />
          </div>

          {/* Optional Text Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-800">
              Optional: Would you like to write a short note?
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Felt a bit restless thinking about tomorrow's legal meeting..."
              className="w-full p-3 text-xs rounded-xl border border-slate-300 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-hidden transition-colors"
            />
          </div>

          {/* Optional Voice Recording Section (Librosa / OpenSMILE Architecture) */}
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-blue-600" />
                <span className="text-xs font-semibold text-slate-900">Optional Voice Check-In</span>
              </div>
              <span className="text-[11px] text-slate-500">WebRTC • Behavioral indicators only</span>
            </div>

            <div className="flex items-center gap-4">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={startVoiceRecording}
                  className="flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-medium rounded-lg shadow-xs transition-colors"
                >
                  <Mic className="w-4 h-4 text-rose-500" />
                  <span>{hasVoiceRecorded ? 'Re-record Voice Note' : 'Record Audio Note'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopVoiceRecording}
                  className="flex items-center gap-2 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium rounded-lg shadow-xs transition-colors animate-pulse"
                >
                  <Square className="w-4 h-4" />
                  <span>Stop Recording ({recordingSeconds}s)</span>
                </button>
              )}

              {isRecording && (
                <div className="flex items-center gap-1">
                  <span className="w-1.5 h-6 bg-rose-500 animate-pulse rounded-full"></span>
                  <span className="w-1.5 h-8 bg-rose-600 animate-pulse delay-75 rounded-full"></span>
                  <span className="w-1.5 h-4 bg-rose-400 animate-pulse delay-150 rounded-full"></span>
                  <span className="w-1.5 h-7 bg-rose-500 animate-pulse delay-100 rounded-full"></span>
                  <span className="text-xs text-rose-700 font-mono ml-2">Recording active...</span>
                </div>
              )}

              {hasVoiceRecorded && !isRecording && (
                <span className="text-xs font-medium text-emerald-700 flex items-center gap-1">
                  <ShieldCheck className="w-4 h-4" /> Voice captured ({recordingSeconds}s)
                </span>
              )}
            </div>

            {voiceFeatures && (
              <div className="bg-white p-3 rounded-lg border border-slate-200 text-[11px] text-slate-600 space-y-1">
                <div className="font-semibold text-slate-800">Acoustic Signal Extraction (Non-Diagnostic)</div>
                <div className="grid grid-cols-3 gap-2 pt-1 text-slate-700">
                  <div>Pitch Stability: <strong>{voiceFeatures.pitchStability}</strong></div>
                  <div>Pause Ratio: <strong>{voiceFeatures.pauseRate}</strong></div>
                  <div>Speech Cadence: <strong>{voiceFeatures.speechCadence} wpm</strong></div>
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
            >
              Skip Check-In for Now
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Submit Voluntary Check-In</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
