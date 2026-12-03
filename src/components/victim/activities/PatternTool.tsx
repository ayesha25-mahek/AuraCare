import React, { useState } from 'react';
import { Sparkles, CheckCircle2, RotateCcw, ArrowRight } from 'lucide-react';

interface Props {
  onFinish: () => void;
}

interface PatternQuestion {
  id: number;
  prompt: string;
  sequence: string[];
  options: string[];
  correct: string;
  explanation: string;
}

const PATTERNS: PatternQuestion[] = [
  {
    id: 1,
    prompt: 'What shape gently completes this visual rhythm?',
    sequence: ['🔵', '🟢', '🔵', '🟢'],
    options: ['🔵', '🟡', '🟣', '🔴'],
    correct: '🔵',
    explanation: 'Blue circle follows green circle in the alternating rhythm.'
  },
  {
    id: 2,
    prompt: 'What comes next in this peaceful nature flow?',
    sequence: ['🌱', '🌿', '🌱', '🌿'],
    options: ['🌱', '🍂', '🍄', '🪵'],
    correct: '🌱',
    explanation: 'Sprout follows leaf in a continuous spring cycle.'
  },
  {
    id: 3,
    prompt: 'What comes next in this simple count of calm breaths?',
    sequence: ['2', '4', '6', '8'],
    options: ['9', '10', '11', '12'],
    correct: '10',
    explanation: 'Each step adds 2 gentle units.'
  },
  {
    id: 4,
    prompt: 'What star completes this sky sequence?',
    sequence: ['⭐', '🌙', '⭐', '🌙'],
    options: ['⭐', '☀️', '☁️', '🪐'],
    correct: '⭐',
    explanation: 'Star gently follows crescent moon.'
  }
];

export const PatternTool: React.FC<Props> = ({ onFinish }) => {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);

  const current = PATTERNS[currentIdx];

  const handleSelect = (opt: string) => {
    setSelectedOption(opt);
    if (opt === current.correct) {
      setIsCorrect(true);
    } else {
      setIsCorrect(false);
    }
  };

  const handleNext = () => {
    setSelectedOption(null);
    setIsCorrect(null);
    setCurrentIdx((prev) => (prev + 1) % PATTERNS.length);
  };

  return (
    <div className="max-w-md mx-auto text-center space-y-5 py-2">
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-800 text-xs font-semibold mb-2">
          <Sparkles className="w-3.5 h-3.5 text-blue-600" />
          <span>Simple Pattern Flow ({currentIdx + 1}/{PATTERNS.length})</span>
        </div>
        <h3 className="text-base font-bold text-slate-900">{current.prompt}</h3>
        <p className="text-xs text-slate-500 mt-1">
          Observe the rhythm and pick what fits naturally.
        </p>
      </div>

      {/* Sequence Display */}
      <div className="flex items-center justify-center gap-2.5 p-5 bg-slate-50 border border-slate-200 rounded-2xl">
        {current.sequence.map((item, idx) => (
          <div 
            key={idx} 
            className="w-13 h-13 rounded-xl bg-white border border-slate-300 shadow-xs flex items-center justify-center text-2xl font-bold text-slate-800"
          >
            {item}
          </div>
        ))}
        <div className="w-13 h-13 rounded-xl bg-blue-50 border-2 border-dashed border-blue-400 flex items-center justify-center text-lg font-bold text-blue-600 animate-pulse">
          ?
        </div>
      </div>

      {/* Options */}
      <div className="grid grid-cols-2 gap-2.5 max-w-xs mx-auto">
        {current.options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => handleSelect(opt)}
            disabled={isCorrect === true}
            className={`py-3 px-4 rounded-xl border text-xl font-bold flex items-center justify-center transition-all ${
              selectedOption === opt
                ? opt === current.correct
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-800 shadow-xs'
                  : 'bg-rose-50 border-rose-400 text-rose-800'
                : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-800 shadow-xs'
            }`}
          >
            {opt}
          </button>
        ))}
      </div>

      {/* Feedback Alert */}
      {isCorrect === true && (
        <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl text-emerald-950 text-xs flex items-center justify-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{current.explanation}</span>
        </div>
      )}

      {isCorrect === false && (
        <p className="text-xs text-amber-700 font-medium">
          Take another look at the rhythm. You can try any choice freely!
        </p>
      )}

      <div className="flex items-center justify-center gap-3 pt-2">
        {isCorrect === true && (
          <button
            type="button"
            onClick={handleNext}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs"
          >
            <span>Next Pattern</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={onFinish}
          className="px-6 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
        >
          Finished Patterns
        </button>
      </div>
    </div>
  );
};
