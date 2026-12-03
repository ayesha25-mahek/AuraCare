import React, { useState } from 'react';
import { Sparkles, CheckCircle2, ArrowRight, HelpCircle } from 'lucide-react';

interface Props {
  onFinish: () => void;
}

interface PuzzleItem {
  id: number;
  title: string;
  question: string;
  options: string[];
  correct: string;
  hint: string;
  explanation: string;
}

const PUZZLES: PuzzleItem[] = [
  {
    id: 1,
    title: 'Zen Garden Stones',
    question: 'Three smooth stones rest in the garden: The White stone is on the left. The Black stone is on the right. Which stone sits in the middle?',
    options: ['White Stone', 'Gray Stone', 'Black Stone', 'No stone'],
    correct: 'Gray Stone',
    hint: 'Between left (White) and right (Black) rests the peaceful balance.',
    explanation: 'The Gray stone gently sits between the White and Black stones in the garden.'
  },
  {
    id: 2,
    title: 'Lotus Pond',
    question: 'In a still pond, there are 3 large lily pads. Exactly 1 blooming lotus sits on each pad. How many lotus blossoms are resting on the pond?',
    options: ['1 Blossom', '2 Blossoms', '3 Blossoms', '4 Blossoms'],
    correct: '3 Blossoms',
    hint: 'One blossom for each of the three pads.',
    explanation: '3 lily pads with 1 lotus blossom each equals 3 gentle blooms.'
  },
  {
    id: 3,
    title: 'Morning Sun Direction',
    question: 'You stand facing the morning sunrise to take a deep breath. Which direction is directly behind you?',
    options: ['North', 'West', 'South', 'East'],
    correct: 'West',
    hint: 'The sun rises in the East, so behind your back is the sunset direction.',
    explanation: 'Facing the East sunrise puts the tranquil West behind you.'
  }
];

export const PuzzleTool: React.FC<Props> = ({ onFinish }) => {
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [isAnswered, setIsAnswered] = useState<boolean | null>(null);
  const [showHint, setShowHint] = useState(false);

  const current = PUZZLES[puzzleIdx];

  const handleSelect = (opt: string) => {
    setSelectedOpt(opt);
    setIsAnswered(opt === current.correct);
  };

  const handleNext = () => {
    setSelectedOpt(null);
    setIsAnswered(null);
    setShowHint(false);
    setPuzzleIdx((prev) => (prev + 1) % PUZZLES.length);
  };

  return (
    <div className="max-w-md mx-auto text-center space-y-5 py-2">
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-800 text-xs font-semibold mb-2">
          <Sparkles className="w-3.5 h-3.5 text-blue-600" />
          <span>Simple Logic Puzzle ({puzzleIdx + 1}/{PUZZLES.length})</span>
        </div>
        <h3 className="text-base font-bold text-slate-900">{current.title}</h3>
        <p className="text-xs text-slate-500 mt-1">
          Gentle, stress-free contemplation. Take all the time you need.
        </p>
      </div>

      <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl text-left space-y-2">
        <p className="text-xs sm:text-sm font-medium text-slate-800 leading-relaxed">
          {current.question}
        </p>
      </div>

      {/* Options */}
      <div className="grid grid-cols-2 gap-2.5">
        {current.options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => handleSelect(opt)}
            disabled={isAnswered === true}
            className={`py-3 px-3 rounded-xl border text-xs font-bold transition-all ${
              selectedOpt === opt
                ? opt === current.correct
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-900 shadow-xs'
                  : 'bg-rose-50 border-rose-300 text-rose-900'
                : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-700 shadow-xs'
            }`}
          >
            {opt}
          </button>
        ))}
      </div>

      {/* Hint toggle */}
      <div>
        {!showHint ? (
          <button
            type="button"
            onClick={() => setShowHint(true)}
            className="text-[11px] text-slate-500 hover:text-blue-600 flex items-center justify-center gap-1 mx-auto"
          >
            <HelpCircle className="w-3 h-3" />
            <span>Need a gentle hint?</span>
          </button>
        ) : (
          <p className="text-[11px] text-blue-800 bg-blue-50/70 p-2 rounded-lg border border-blue-200">
            {current.hint}
          </p>
        )}
      </div>

      {/* Result feedback */}
      {isAnswered === true && (
        <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl text-emerald-950 text-xs flex items-center justify-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{current.explanation}</span>
        </div>
      )}

      {isAnswered === false && (
        <p className="text-xs text-amber-700 font-medium">
          Take a gentle moment and try another choice.
        </p>
      )}

      <div className="flex items-center justify-center gap-3 pt-2">
        {isAnswered === true && (
          <button
            type="button"
            onClick={handleNext}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs"
          >
            <span>Next Puzzle</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={onFinish}
          className="px-6 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
        >
          Finished Puzzles
        </button>
      </div>
    </div>
  );
};
