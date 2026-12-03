import React, { useState, useEffect, useRef } from 'react';
import { 
  Wind, 
  Compass, 
  Puzzle, 
  Sparkles, 
  Palette, 
  Activity, 
  ArrowLeft, 
  CheckCircle2, 
  ThumbsUp, 
  ThumbsDown, 
  Meh, 
  Clock, 
  ShieldCheck,
  RotateCcw,
  Star,
  Layers,
  Brain,
  Sliders,
  BookOpen,
  Eye
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useApp } from '../../context/AppContext';
import { SupportActivity } from '../../types';

// Activity components
import { MemoryMatchTool } from './activities/MemoryMatchTool';
import { SequenceTool } from './activities/SequenceTool';
import { ObjectsTool } from './activities/ObjectsTool';
import { PatternTool } from './activities/PatternTool';
import { WordMemoryTool } from './activities/WordMemoryTool';
import { PuzzleTool } from './activities/PuzzleTool';
import { ColoringTool } from './activities/ColoringTool';

export const MoodSupportZone: React.FC = () => {
  const { 
    activities, 
    activityFeedback, 
    recordActivityFeedback,
    selectedActivityId,
    setSelectedActivityId
  } = useApp();

  const [activeActivity, setActiveActivity] = useState<SupportActivity | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [step, setStep] = useState<'before' | 'in_progress' | 'after' | 'completed'>('before');
  const [beforeMood, setBeforeMood] = useState<number>(5);
  const [afterMood, setAfterMood] = useState<number>(7);
  const [helpfulFeedback, setHelpfulFeedback] = useState<'yes' | 'somewhat' | 'no'>('yes');
  const [userNote, setUserNote] = useState<string>('');

  // Deep linking: when opened from AI chat recommendation
  useEffect(() => {
    if (selectedActivityId) {
      const found = activities.find(a => a.id === selectedActivityId || a.type === selectedActivityId);
      if (found) {
        setActiveActivity(found);
        setBeforeMood(5);
        setStep('before');
        setSelectedActivityId(null);
      }
    }
  }, [selectedActivityId, activities, setSelectedActivityId]);

  // Start activity flow
  const handleSelectActivity = (act: SupportActivity) => {
    setActiveActivity(act);
    setBeforeMood(5);
    setStep('before');
  };

  const startSession = () => {
    setStep('in_progress');
  };

  const finishSession = () => {
    setAfterMood(Math.min(10, beforeMood + 2));
    setStep('after');
  };

  const submitFeedback = () => {
    if (activeActivity) {
      recordActivityFeedback(
        activeActivity.id,
        activeActivity.title,
        beforeMood,
        afterMood,
        helpfulFeedback,
        userNote
      );
      try {
        confetti({ particleCount: 50, spread: 50, origin: { y: 0.7 } });
      } catch (e) {
        // Confetti optional
      }
      setStep('completed');
    }
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'memory_match':
      case 'memory': return Sparkles;
      case 'remember_sequence': return RotateCcw;
      case 'remember_objects': return Eye;
      case 'simple_pattern': return Puzzle;
      case 'word_memory': return BookOpen;
      case 'simple_puzzle':
      case 'puzzle': return Sliders;
      case 'color_focus':
      case 'coloring': return Palette;
      case 'breathing': return Wind;
      case 'grounding': return Compass;
      case 'relaxation': return Activity;
      default: return Sparkles;
    }
  };

  const filteredActivities = activities.filter(act => {
    if (selectedCategory === 'all') return true;
    if (selectedCategory === 'memory') {
      return ['memory_match', 'remember_sequence', 'remember_objects', 'word_memory', 'memory'].includes(act.type);
    }
    if (selectedCategory === 'puzzles') {
      return ['simple_pattern', 'simple_puzzle', 'puzzle'].includes(act.type);
    }
    if (selectedCategory === 'breathing') {
      return ['breathing', 'relaxation'].includes(act.type);
    }
    if (selectedCategory === 'grounding') {
      return ['grounding', 'color_focus', 'coloring'].includes(act.type);
    }
    return true;
  });

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-6 border border-slate-300 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="w-6 h-6 text-blue-600" />
            <h1 className="text-xl font-bold text-slate-950">Mood Support Zone</h1>
          </div>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            Gentle, voluntary activities designed to provide calming cognitive focus and sensory regulation. 
            AURA Care personalizes future recommendations based on your voluntary feedback.
          </p>
        </div>

        {/* Learning Status Pill */}
        <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-2.5 text-xs text-blue-900 shrink-0 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
          <span>Support Learning Active ({activityFeedback.length} sessions logged)</span>
        </div>
      </div>

      {/* Main Content Area */}
      {!activeActivity ? (
        /* Activity Grid & Category Filters */
        <div className="space-y-6">
          {/* Category Filter Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3.5 py-2 rounded-xl font-semibold whitespace-nowrap transition-colors border ${
                selectedCategory === 'all'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              All Activities ({activities.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedCategory('memory')}
              className={`px-3.5 py-2 rounded-xl font-semibold whitespace-nowrap transition-colors border flex items-center gap-1.5 ${
                selectedCategory === 'memory'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Brain className="w-3.5 h-3.5" />
              <span>Memory & Focus</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedCategory('puzzles')}
              className={`px-3.5 py-2 rounded-xl font-semibold whitespace-nowrap transition-colors border flex items-center gap-1.5 ${
                selectedCategory === 'puzzles'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Puzzle className="w-3.5 h-3.5" />
              <span>Puzzles & Patterns</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedCategory('breathing')}
              className={`px-3.5 py-2 rounded-xl font-semibold whitespace-nowrap transition-colors border flex items-center gap-1.5 ${
                selectedCategory === 'breathing'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Wind className="w-3.5 h-3.5" />
              <span>Breathing & Release</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedCategory('grounding')}
              className={`px-3.5 py-2 rounded-xl font-semibold whitespace-nowrap transition-colors border flex items-center gap-1.5 ${
                selectedCategory === 'grounding'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Grounding & Coloring</span>
            </button>
          </div>

          {/* Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredActivities.map((act) => {
              const Icon = getActivityIcon(act.type);
              const helpfulCount = act.userHelpfulCount || 0;

              return (
                <div 
                  key={act.id}
                  className="bg-white rounded-2xl border border-slate-300 p-5 shadow-xs hover:border-blue-400 hover:shadow-sm transition-all flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-md">
                        <Clock className="w-3 h-3" /> {act.durationMinutes} mins
                      </span>
                    </div>

                    <div>
                      <h3 className="font-bold text-sm text-slate-900">{act.title}</h3>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">{act.description}</p>
                    </div>

                    {helpfulCount > 0 && (
                      <div className="text-[11px] font-medium text-emerald-700 bg-emerald-50/70 border border-emerald-200 rounded-lg px-2.5 py-1 flex items-center gap-1.5">
                        <Star className="w-3 h-3 fill-emerald-600 text-emerald-600" />
                        <span>Previously marked helpful {helpfulCount} times</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-4 mt-4 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleSelectActivity(act)}
                      className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 focus:ring-2 focus:ring-slate-950 focus:outline-hidden"
                    >
                      <span>Begin Activity</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Feedback History Mini Table */}
          {activityFeedback.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-300 p-6 shadow-xs space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Recent Support Activity Feedback History
              </h3>
              <div className="divide-y divide-slate-100 text-xs">
                {activityFeedback.slice(0, 4).map((fb) => (
                  <div key={fb.id} className="py-2.5 flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-slate-900">{fb.activityTitle}</span>
                      <span className="text-slate-400 text-[11px] ml-2 font-mono">
                        {new Date(fb.timestamp).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-slate-600">
                        Shift: {fb.beforeMood} → <strong className="text-emerald-700">{fb.afterMood}</strong>
                      </span>
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded capitalize ${
                        fb.helpful === 'yes' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'
                      }`}>
                        Helpful: {fb.helpful}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Active Activity Container */
        <div className="bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden p-6 max-w-2xl mx-auto space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <button
              type="button"
              onClick={() => setActiveActivity(null)}
              className="flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 transition-colors py-1 px-2 rounded-lg hover:bg-slate-100"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Exit Activity</span>
            </button>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900">{activeActivity.title}</span>
              <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                {activeActivity.durationMinutes} mins
              </span>
            </div>
          </div>

          {/* STEP 1: BEFORE MOOD RATING */}
          {step === 'before' && (
            <div className="space-y-6 text-center py-6">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 mx-auto flex items-center justify-center">
                <Wind className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">Before we begin</h2>
                <p className="text-xs text-slate-500 mt-1">How are you feeling right in this moment? (1 = Very Tense, 10 = Completely Centered)</p>
              </div>

              <div className="max-w-md mx-auto space-y-3">
                <input 
                  type="range" 
                  min="1" 
                  max="10" 
                  value={beforeMood} 
                  onChange={(e) => setBeforeMood(Number(e.target.value))}
                  aria-label="Before activity mood rating from 1 to 10"
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
                <div className="text-sm font-bold text-slate-800">{beforeMood} / 10</div>
              </div>

              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={startSession}
                  className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
                >
                  Start {activeActivity.title}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveActivity(null)}
                  className="px-4 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-xl transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: IN PROGRESS (INTERACTIVE ACTIVITY) */}
          {step === 'in_progress' && (
            <div className="py-4 space-y-6">
              {/* Memory Match */}
              {(activeActivity.type === 'memory_match' || activeActivity.type === 'memory') && (
                <MemoryMatchTool onFinish={finishSession} />
              )}

              {/* Remember the Sequence */}
              {activeActivity.type === 'remember_sequence' && (
                <SequenceTool onFinish={finishSession} />
              )}

              {/* Remember the Objects */}
              {activeActivity.type === 'remember_objects' && (
                <ObjectsTool onFinish={finishSession} />
              )}

              {/* Simple Pattern Game */}
              {activeActivity.type === 'simple_pattern' && (
                <PatternTool onFinish={finishSession} />
              )}

              {/* Word Memory Anchor */}
              {activeActivity.type === 'word_memory' && (
                <WordMemoryTool onFinish={finishSession} />
              )}

              {/* Simple Puzzle */}
              {(activeActivity.type === 'simple_puzzle' || activeActivity.type === 'puzzle') && (
                <PuzzleTool onFinish={finishSession} />
              )}

              {/* Color & Focus Canvas */}
              {(activeActivity.type === 'color_focus' || activeActivity.type === 'coloring') && (
                <ColoringTool onFinish={finishSession} />
              )}

              {/* Box Breathing */}
              {activeActivity.type === 'breathing' && (
                <BreathingTool onFinish={finishSession} />
              )}

              {/* 5-4-3-2-1 Sensory Grounding */}
              {activeActivity.type === 'grounding' && (
                <GroundingTool onFinish={finishSession} />
              )}

              {/* Progressive Muscle Release */}
              {activeActivity.type === 'relaxation' && (
                <RelaxationTool onFinish={finishSession} />
              )}
            </div>
          )}

          {/* STEP 3: AFTER MOOD & HELPFUL FEEDBACK */}
          {step === 'after' && (
            <div className="space-y-6 text-center py-6">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">Activity Completed</h2>
                <p className="text-xs text-slate-500 mt-1">How does your body and mind feel now?</p>
              </div>

              <div className="max-w-md mx-auto space-y-3">
                <input 
                  type="range" 
                  min="1" 
                  max="10" 
                  value={afterMood} 
                  onChange={(e) => setAfterMood(Number(e.target.value))}
                  aria-label="After activity mood rating from 1 to 10"
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                />
                <div className="text-sm font-bold text-emerald-700">{afterMood} / 10</div>
              </div>

              {/* Was this helpful? */}
              <div className="space-y-3 pt-4 border-t border-slate-100 max-w-md mx-auto">
                <span className="text-xs font-semibold text-slate-800 block">Was this activity helpful?</span>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setHelpfulFeedback('yes')}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                      helpfulFeedback === 'yes' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span>Yes</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHelpfulFeedback('somewhat')}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                      helpfulFeedback === 'somewhat' ? 'bg-amber-600 text-white border-amber-600' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Meh className="w-3.5 h-3.5" />
                    <span>Somewhat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHelpfulFeedback('no')}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                      helpfulFeedback === 'no' ? 'bg-rose-600 text-white border-rose-600' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <ThumbsDown className="w-3.5 h-3.5" />
                    <span>No</span>
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={submitFeedback}
                  className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
                >
                  Save Feedback & Learn
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: COMPLETED SUMMARY */}
          {step === 'completed' && (
            <div className="text-center py-8 space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center">
                <Sparkles className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Feedback Stored Safely</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  AURA Care has updated your personalized recommendation preferences based on this session.
                </p>
              </div>

              <div className="pt-4">
                <button
                  type="button"
                  onClick={() => setActiveActivity(null)}
                  className="px-6 py-2 bg-slate-900 text-white text-xs font-semibold rounded-xl hover:bg-slate-800"
                >
                  Return to Support Activities
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// 1. Box Breathing (4-4-4-4)
const BreathingTool: React.FC<{ onFinish: () => void }> = ({ onFinish }) => {
  const [phase, setPhase] = useState<'Inhale' | 'Hold' | 'Exhale' | 'Pause'>('Inhale');
  const [timer, setTimer] = useState<number>(4);
  const [cycles, setCycles] = useState<number>(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setTimer((prev) => {
        if (prev > 1) return prev - 1;
        if (phase === 'Inhale') { setPhase('Hold'); return 4; }
        if (phase === 'Hold') { setPhase('Exhale'); return 4; }
        if (phase === 'Exhale') { setPhase('Pause'); return 4; }
        if (phase === 'Pause') { 
          setCycles((c) => c + 1); 
          setPhase('Inhale'); 
          return 4; 
        }
        return 4;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [phase]);

  return (
    <div className="text-center space-y-6 py-6">
      <div className="relative w-48 h-48 mx-auto flex items-center justify-center">
        <div 
          className={`absolute inset-0 rounded-full border-4 border-blue-500 transition-all duration-1000 ${
            phase === 'Inhale' ? 'scale-105 bg-blue-50/80' : 
            phase === 'Exhale' ? 'scale-75 bg-blue-50/20' : 'scale-90 bg-blue-50/50'
          }`}
        />
        <div className="relative z-10">
          <div className="text-xl font-bold text-slate-900">{phase}</div>
          <div className="text-3xl font-mono font-bold text-blue-600 mt-1">{timer}</div>
          <div className="text-[10px] text-slate-400 mt-1">Cycle {cycles + 1} of 3</div>
        </div>
      </div>

      <p className="text-xs text-slate-500 max-w-sm mx-auto">
        Breathe gently through your nose during inhale, and soften your shoulders during exhale.
      </p>

      <button
        type="button"
        onClick={onFinish}
        className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl"
      >
        I Feel Centered (Finish)
      </button>
    </div>
  );
};

// 2. 5-4-3-2-1 Sensory Grounding
const GroundingTool: React.FC<{ onFinish: () => void }> = ({ onFinish }) => {
  const [currentStep, setCurrentStep] = useState<number>(0);
  const steps = [
    { count: '5', sense: 'Things You Can SEE', prompt: 'Look around. Notice 5 distinct colors or shapes around you right now.' },
    { count: '4', sense: 'Things You Can TOUCH', prompt: 'Feel the fabric of your clothes, the surface of your desk, or the chair beneath you.' },
    { count: '3', sense: 'Things You Can HEAR', prompt: 'Listen closely. A clock ticking, distant traffic, or the sound of your own breath.' },
    { count: '2', sense: 'Things You Can SMELL', prompt: 'Notice any scent in the air, or recall the calming smell of fresh rain or tea.' },
    { count: '1', sense: 'Thing You Can TASTE', prompt: 'Take a sip of water or notice the current taste in your mouth.' }
  ];

  return (
    <div className="max-w-md mx-auto space-y-6 text-center py-4">
      <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 mx-auto flex items-center justify-center font-bold text-lg">
        {steps[currentStep].count}
      </div>

      <div>
        <h3 className="text-base font-bold text-slate-900">{steps[currentStep].sense}</h3>
        <p className="text-xs text-slate-600 mt-2 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200">
          {steps[currentStep].prompt}
        </p>
      </div>

      <div className="flex items-center justify-center gap-1.5">
        {steps.map((_, i) => (
          <span 
            key={i} 
            className={`w-2 h-2 rounded-full ${i === currentStep ? 'bg-blue-600 w-6' : 'bg-slate-200'}`} 
          />
        ))}
      </div>

      <div className="pt-2">
        {currentStep < steps.length - 1 ? (
          <button
            type="button"
            onClick={() => setCurrentStep(prev => prev + 1)}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs"
          >
            I have noticed these (Next Step)
          </button>
        ) : (
          <button
            type="button"
            onClick={onFinish}
            className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs"
          >
            Complete Grounding Session
          </button>
        )}
      </div>
    </div>
  );
};

// 3. Progressive Muscle Release
const RelaxationTool: React.FC<{ onFinish: () => void }> = ({ onFinish }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const areas = [
    { area: 'Shoulders & Neck', instruction: 'Gently raise your shoulders towards your ears for 3 seconds... now let them drop completely. Feel the weight release.' },
    { area: 'Hands & Forearms', instruction: 'Clench your hands into loose fists for 3 seconds... now open your fingers wide and rest your palms flat.' },
    { area: 'Jaw & Facial Muscles', instruction: 'Gently unclamp your teeth, relax your tongue away from the roof of your mouth, and smooth your brow.' },
    { area: 'Feet & Legs', instruction: 'Press your feet gently into the floor, feel the ground support you, and let your calf muscles soften.' }
  ];

  return (
    <div className="text-center space-y-6 max-w-md mx-auto py-4">
      <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-700 mx-auto flex items-center justify-center font-bold">
        {stepIdx + 1}
      </div>

      <div>
        <h3 className="text-base font-bold text-slate-900">{areas[stepIdx].area}</h3>
        <p className="text-xs text-slate-600 mt-2 bg-slate-50 p-3 rounded-xl border border-slate-200 leading-relaxed">
          {areas[stepIdx].instruction}
        </p>
      </div>

      <div className="pt-2">
        {stepIdx < areas.length - 1 ? (
          <button
            type="button"
            onClick={() => setStepIdx(prev => prev + 1)}
            className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl"
          >
            Released (Next Muscle Group)
          </button>
        ) : (
          <button
            type="button"
            onClick={onFinish}
            className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl"
          >
            Complete Muscle Relaxation
          </button>
        )}
      </div>
    </div>
  );
};
