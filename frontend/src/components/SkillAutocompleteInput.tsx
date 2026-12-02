import React, { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { VocabResponse } from '../api/client';
import { getDomainColor } from '../constants/domains';

interface SkillAutocompleteInputProps {
  vocab: VocabResponse | null;
  onAdd: (skill: string) => void;
  existing?: string[];
  placeholder?: string;
}

export const SkillAutocompleteInput: React.FC<SkillAutocompleteInputProps> = ({
  vocab,
  onAdd,
  existing = [],
  placeholder = 'Add skill (e.g. python, react, docker, c++, node.js)...',
}) => {
  const [input, setInput] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  const existingSet = useMemo(() => new Set(existing), [existing]);

  const suggestions = useMemo(() => {
    if (!vocab) return [];
    const q = input.trim().toLowerCase();
    const pool = vocab.tracked_skills ?? vocab.curated_skills ?? [];
    const filtered = pool.filter(
      (s) => !existingSet.has(s) && (!q || s.toLowerCase().includes(q))
    );
    return filtered
      .sort((a, b) => {
        const ap = q && a.startsWith(q) ? 0 : 1;
        const bp = q && b.startsWith(q) ? 0 : 1;
        return ap - bp;
      })
      .slice(0, 8);
  }, [vocab, input, existingSet]);

  const commit = (skill: string) => {
    const clean = skill.trim().toLowerCase();
    if (!clean) return;
    onAdd(clean);
    setInput('');
    setOpen(false);
    setActiveIdx(0);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActiveIdx((i) => (suggestions.length ? (i + 1) % suggestions.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) =>
        suggestions.length ? (i - 1 + suggestions.length) % suggestions.length : 0
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (open && suggestions[activeIdx]) {
        commit(suggestions[activeIdx]);
      } else if (input.trim()) {
        commit(input);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={input}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(e) => {
            setInput(e.target.value);
            setOpen(true);
            setActiveIdx(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="flex-1 px-3.5 py-2 rounded-lg bg-[#FAFAFA] dark:bg-[#09090B] border border-[#E5E7EB] dark:border-white/[0.1] text-xs font-mono text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#2563EB]"
        />
        <button
          type="button"
          onClick={() => input.trim() && commit(input)}
          className="px-3 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Add
        </button>
      </div>

      {open && suggestions.length > 0 && (
        <div className="absolute z-40 mt-1.5 w-full rounded-lg bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/[0.12] shadow-xl overflow-hidden max-h-56 overflow-y-auto">
          {suggestions.map((skill, idx) => {
            const dom = vocab?.skill_domains?.[skill];
            return (
              <button
                key={skill}
                type="button"
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseDown={() => commit(skill)}
                className={`w-full px-3.5 py-2 text-xs flex items-center justify-between transition-colors ${
                  idx === activeIdx
                    ? 'bg-blue-50 text-[#2563EB] dark:bg-slate-800 dark:text-blue-400'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                }`}
              >
                <span className="font-mono font-medium">{skill}</span>
                {dom && (
                  <span className="inline-flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: getDomainColor(dom) }}
                    />
                    {dom}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
