import React, { useState } from 'react';
import { Palette, RotateCcw, Sparkles } from 'lucide-react';

interface Props {
  onFinish: () => void;
}

const PALETTE = [
  { name: 'Sage Green', color: '#86efac' },
  { name: 'Sky Blue', color: '#93c5fd' },
  { name: 'Lavender', color: '#d8b4fe' },
  { name: 'Soft Peach', color: '#fed7aa' },
  { name: 'Sunbeam Yellow', color: '#fde047' },
  { name: 'Rose Petal', color: '#fbcfe8' },
  { name: 'Slate Gray', color: '#cbd5e1' },
  { name: 'Pure White', color: '#ffffff' }
];

// 25 symmetric cells representing a relaxing geometric flower mandala
const INITIAL_CELLS = Array(25).fill('#ffffff');

export const ColoringTool: React.FC<Props> = ({ onFinish }) => {
  const [selectedColor, setSelectedColor] = useState(PALETTE[1].color);
  const [cells, setCells] = useState<string[]>(INITIAL_CELLS);

  const handleCellClick = (index: number) => {
    setCells(prev => {
      const next = [...prev];
      next[index] = selectedColor;
      return next;
    });
  };

  const handleClear = () => {
    setCells(INITIAL_CELLS);
  };

  return (
    <div className="max-w-md mx-auto text-center space-y-5 py-2">
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-800 text-xs font-semibold mb-2">
          <Palette className="w-3.5 h-3.5 text-blue-600" />
          <span>Color & Focus Canvas</span>
        </div>
        <h3 className="text-base font-bold text-slate-900">Quiet Mandala Blossom</h3>
        <p className="text-xs text-slate-500 mt-1">
          Select a peaceful tone and tap any petal or ring to color with zero hurry.
        </p>
      </div>

      {/* Palette Selector */}
      <div className="flex items-center justify-center gap-2 p-2 bg-slate-50 border border-slate-200 rounded-xl">
        {PALETTE.map((p) => (
          <button
            key={p.name}
            type="button"
            onClick={() => setSelectedColor(p.color)}
            title={p.name}
            aria-label={p.name}
            style={{ backgroundColor: p.color }}
            className={`w-7 h-7 rounded-full border border-slate-400 transition-transform ${
              selectedColor === p.color ? 'scale-125 ring-2 ring-slate-900 shadow-xs' : 'hover:scale-110'
            }`}
          />
        ))}
      </div>

      {/* Interactive Mandala Grid */}
      <div className="p-5 bg-slate-50 border border-slate-200 rounded-2xl inline-block mx-auto shadow-2xs">
        <div className="grid grid-cols-5 gap-2 w-64 h-64 mx-auto">
          {cells.map((cellColor, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleCellClick(idx)}
              aria-label={`Mandala tile ${idx + 1}`}
              style={{ backgroundColor: cellColor }}
              className="rounded-xl border border-slate-300 transition-colors hover:opacity-90 shadow-2xs cursor-pointer focus:outline-hidden"
            />
          ))}
        </div>
      </div>

      <div className="flex items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={handleClear}
          className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Clear Canvas</span>
        </button>
        <button
          type="button"
          onClick={onFinish}
          className="px-6 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
        >
          Finished Coloring
        </button>
      </div>
    </div>
  );
};
