import React, { useState } from 'react';
import { Sparkles, Eye, CheckCircle2, RotateCcw } from 'lucide-react';

interface Props {
  onFinish: () => void;
}

const WORD_SETS = [
  {
    theme: 'Calm Nature',
    targets: ['River', 'Breeze', 'Forest', 'Sunlight'],
    decoys: ['Thunder', 'Traffic', 'Storm', 'Shadow']
  },
  {
    theme: 'Inner Peace',
    targets: ['Safety', 'Breath', 'Quiet', 'Gentle'],
    decoys: ['Rush', 'Noise', 'Pressure', 'Crowd']
  }
];

export const WordMemoryTool: React.FC<Props> = ({ onFinish }) => {
  const [setIndex, setSetIndex] = useState(0);
  const currentSet = WORD_SETS[setIndex];

  const pool = [...currentSet.targets, ...currentSet.decoys].sort(() => 0.5 - Math.random());

  const [phase, setPhase] = useState<'showing' | 'recall' | 'completed'>('showing');
  const [selectedWords, setSelectedWords] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleStartRecall = () => {
    setPhase('recall');
    setSelectedWords([]);
    setFeedback(null);
  };

  const handleToggleWord = (w: string) => {
    if (phase !== 'recall') return;

    let next: string[];
    if (selectedWords.includes(w)) {
      next = selectedWords.filter(item => item !== w);
    } else {
      if (selectedWords.length >= currentSet.targets.length) return;
      next = [...selectedWords, w];
    }
    setSelectedWords(next);

    if (next.length === currentSet.targets.length) {
      const correct = next.filter(word => currentSet.targets.includes(word)).length;
      if (correct === currentSet.targets.length) {
        setPhase('completed');
        setFeedback('Wonderful! You remembered all the calming words.');
      } else {
        setFeedback(`You found ${correct} of ${currentSet.targets.length} peaceful words. Take your time!`);
      }
    } else {
      setFeedback(null);
    }
  };

  const handleNextSet = () => {
    setSetIndex((prev) => (prev + 1) % WORD_SETS.length);
    setPhase('showing');
    setSelectedWords([]);
    setFeedback(null);
  };

  return (
    <div className="max-w-md mx-auto text-center space-y-5 py-2">
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-800 text-xs font-semibold mb-2">
          <Sparkles className="w-3.5 h-3.5 text-blue-600" />
          <span>Word Memory Anchor</span>
        </div>
        <h3 className="text-base font-bold text-slate-900">
          {phase === 'showing' ? 'Remember These Calming Words' : 'Which Words Were Shown?'}
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          {phase === 'showing' 
            ? 'Read these peaceful words softly to yourself. Click "Ready" when done.'
            : `Select the ${currentSet.targets.length} peaceful words you saw.`}
        </p>
      </div>

      {/* Showing Phase */}
      {phase === 'showing' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-2xl">
            {currentSet.targets.map((word) => (
              <div 
                key={word} 
                className="py-3 px-4 bg-white border border-slate-300 rounded-xl shadow-xs text-sm font-bold text-blue-900 tracking-wide"
              >
                {word}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={handleStartRecall}
            className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors shadow-xs"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>I'm Ready to Recall</span>
          </button>
        </div>
      )}

      {/* Recall Phase */}
      {(phase === 'recall' || phase === 'completed') && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            {pool.map((word) => {
              const isSelected = selectedWords.includes(word);
              return (
                <button
                  key={word}
                  type="button"
                  onClick={() => handleToggleWord(word)}
                  disabled={phase === 'completed'}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-all ${
                    isSelected
                      ? 'bg-blue-50 border-blue-500 text-blue-900 ring-1 ring-blue-400'
                      : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-700'
                  }`}
                >
                  {word}
                </button>
              );
            })}
          </div>

          {feedback && (
            <div className={`p-3 rounded-xl text-xs flex items-center justify-center gap-2 ${
              phase === 'completed' 
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-950' 
                : 'bg-amber-50 border border-amber-200 text-amber-950'
            }`}>
              {phase === 'completed' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
              <span>{feedback}</span>
            </div>
          )}

          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleNextSet}
              className="text-xs text-slate-600 hover:text-slate-900 underline flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Try Another Word Set</span>
            </button>
          </div>
        </div>
      )}

      <div className="pt-2">
        <button
          type="button"
          onClick={onFinish}
          className="px-6 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
        >
          Finished Word Memory
        </button>
      </div>
    </div>
  );
};
