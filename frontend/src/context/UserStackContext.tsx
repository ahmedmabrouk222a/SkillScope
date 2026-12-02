import React, { createContext, useContext, useEffect, useState } from 'react';
import { PhasedRoadmapResponse } from '../api/client';

export interface SavedJobRef {
  id: number;
  title: string;
  primary_domain: string;
  match_score: number | null;
}

interface UserStackContextValue {
  currentSkills: string[];
  roadmapSkills: string[];
  targetRole: string | null;
  savedJobs: SavedJobRef[];
  addSkill: (skill: string) => void;
  addSkills: (skills: string[]) => void;
  removeSkill: (skill: string) => void;
  setAllSkills: (skills: string[]) => void;
  addToRoadmap: (skill: string) => void;
  addRoadmapSkills: (skills: string[], roleName?: string) => void;
  removeFromRoadmap: (skill: string) => void;
  promoteRoadmapSkill: (skill: string) => void;
  toggleSavedJob: (job: SavedJobRef) => void;
  isJobSaved: (jobId: number) => boolean;
  exportRoadmapMarkdown: (phased?: PhasedRoadmapResponse | null) => void;
  exportRoadmapJson: (phased?: PhasedRoadmapResponse | null) => void;
}

const STORAGE_KEY = 'skillscope-user-state-v2';

interface StoredState {
  currentSkills: string[];
  roadmapSkills: string[];
  targetRole: string | null;
  savedJobs: SavedJobRef[];
}

const DEFAULT_STATE: StoredState = {
  currentSkills: ['python', 'sql', 'docker'],
  roadmapSkills: ['kubernetes', 'fastapi', 'postgresql', 'terraform', 'aws', 'redis'],
  targetRole: null,
  savedJobs: [],
};

const UserStackContext = createContext<UserStackContextValue | null>(null);

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const UserStackProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<StoredState>(() => {
    if (typeof window === 'undefined') return DEFAULT_STATE;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem('skillscope-user-state-v1');
      if (!raw) return DEFAULT_STATE;
      const parsed = JSON.parse(raw) as Partial<StoredState>;
      return {
        currentSkills: Array.isArray(parsed.currentSkills) ? parsed.currentSkills : DEFAULT_STATE.currentSkills,
        roadmapSkills: Array.isArray(parsed.roadmapSkills) ? parsed.roadmapSkills : DEFAULT_STATE.roadmapSkills,
        targetRole: typeof parsed.targetRole === 'string' ? parsed.targetRole : null,
        savedJobs: Array.isArray(parsed.savedJobs) ? parsed.savedJobs : [],
      };
    } catch {
      return DEFAULT_STATE;
    }
  });

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const addSkill = (skill: string) => {
    const clean = skill.trim().toLowerCase();
    if (!clean) return;
    setState((prev) => {
      if (prev.currentSkills.includes(clean)) return prev;
      return {
        ...prev,
        currentSkills: [...prev.currentSkills, clean],
        roadmapSkills: prev.roadmapSkills.filter((s) => s !== clean),
      };
    });
  };

  const addSkills = (skills: string[]) => {
    setState((prev) => {
      const set = new Set(prev.currentSkills);
      for (const s of skills) {
        const clean = s.trim().toLowerCase();
        if (clean) set.add(clean);
      }
      return {
        ...prev,
        currentSkills: Array.from(set),
        roadmapSkills: prev.roadmapSkills.filter((s) => !set.has(s)),
      };
    });
  };

  const removeSkill = (skill: string) => {
    setState((prev) => ({
      ...prev,
      currentSkills: prev.currentSkills.filter((s) => s !== skill),
    }));
  };

  const setAllSkills = (skills: string[]) => {
    const unique = Array.from(new Set(skills.map((s) => s.trim().toLowerCase()).filter(Boolean)));
    const skillSet = new Set(unique);
    setState((prev) => ({
      ...prev,
      currentSkills: unique,
      roadmapSkills: prev.roadmapSkills.filter((s) => !skillSet.has(s)),
    }));
  };

  const addToRoadmap = (skill: string) => {
    const clean = skill.trim().toLowerCase();
    if (!clean) return;
    setState((prev) => {
      if (prev.roadmapSkills.includes(clean) || prev.currentSkills.includes(clean)) return prev;
      return { ...prev, roadmapSkills: [...prev.roadmapSkills, clean] };
    });
  };

  const addRoadmapSkills = (skills: string[], roleName?: string) => {
    setState((prev) => {
      const currSet = new Set(prev.currentSkills);
      const rmSet = new Set(prev.roadmapSkills);
      for (const s of skills) {
        const clean = s.trim().toLowerCase();
        if (clean && !currSet.has(clean)) rmSet.add(clean);
      }
      return {
        ...prev,
        roadmapSkills: Array.from(rmSet),
        targetRole: roleName ?? prev.targetRole,
      };
    });
  };

  const removeFromRoadmap = (skill: string) => {
    setState((prev) => ({
      ...prev,
      roadmapSkills: prev.roadmapSkills.filter((s) => s !== skill),
    }));
  };

  const promoteRoadmapSkill = (skill: string) => {
    setState((prev) => ({
      ...prev,
      currentSkills: prev.currentSkills.includes(skill) ? prev.currentSkills : [...prev.currentSkills, skill],
      roadmapSkills: prev.roadmapSkills.filter((s) => s !== skill),
    }));
  };

  const toggleSavedJob = (job: SavedJobRef) => {
    setState((prev) => {
      const exists = prev.savedJobs.some((j) => j.id === job.id);
      return {
        ...prev,
        savedJobs: exists ? prev.savedJobs.filter((j) => j.id !== job.id) : [job, ...prev.savedJobs],
      };
    });
  };

  const isJobSaved = (jobId: number) => state.savedJobs.some((j) => j.id === jobId);

  const exportRoadmapMarkdown = (phased?: PhasedRoadmapResponse | null) => {
    const lines = [
      '# SkillScope Phased Career Roadmap',
      '',
      `Generated: ${new Date().toISOString().split('T')[0]}`,
      ...(state.targetRole ? [`Target Role: **${state.targetRole}**`, ''] : ['']),
      '## Current Skill Stack',
      ...(state.currentSkills.length ? state.currentSkills.map((s) => `- \`${s}\``) : ['- *(None)*']),
      '',
    ];

    if (phased && phased.phases.length > 0) {
      lines.push(`Baseline Market Coverage: **${phased.baseline_jobs.toLocaleString()}** jobs`, '');
      for (const phase of phased.phases) {
        lines.push(`## ${phase.title}`);
        lines.push(`*${phase.subtitle}* · Cumulative Market Reach: **${phase.cumulative_unlocked_jobs.toLocaleString()}** jobs`, '');
        if (phase.skills.length === 0) {
          lines.push('- *(No skills in this phase)*');
        } else {
          for (const item of phase.skills) {
            lines.push(`- [ ] \`${item.skill}\` (${item.domain} · ${item.market_share_pct}% demand · stack affinity ${item.similarity_to_stack.toFixed(2)})`);
          }
        }
        lines.push('');
      }
    } else {
      lines.push('## Target Roadmap Skills');
      lines.push(...(state.roadmapSkills.length ? state.roadmapSkills.map((s) => `- [ ] \`${s}\``) : ['- *(None)*']), '');
    }

    lines.push('## Bookmarked Roles');
    lines.push(
      ...(state.savedJobs.length
        ? state.savedJobs.map((j) => `- **${j.title}** (${j.primary_domain}${j.match_score !== null ? ` · ${j.match_score}% match` : ''})`)
        : ['- *(None)*'])
    );

    downloadFile('skillscope-phased-roadmap.md', lines.join('\n'), 'text/markdown;charset=utf-8');
  };

  const exportRoadmapJson = (phased?: PhasedRoadmapResponse | null) => {
    const payload = {
      exportedAt: new Date().toISOString(),
      targetRole: state.targetRole,
      currentSkills: state.currentSkills,
      roadmapSkills: state.roadmapSkills,
      phasedRoadmap: phased ?? null,
      savedJobs: state.savedJobs,
    };
    downloadFile('skillscope-phased-roadmap.json', JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
  };

  return (
    <UserStackContext.Provider
      value={{
        currentSkills: state.currentSkills,
        roadmapSkills: state.roadmapSkills,
        targetRole: state.targetRole,
        savedJobs: state.savedJobs,
        addSkill,
        addSkills,
        removeSkill,
        setAllSkills,
        addToRoadmap,
        addRoadmapSkills,
        removeFromRoadmap,
        promoteRoadmapSkill,
        toggleSavedJob,
        isJobSaved,
        exportRoadmapMarkdown,
        exportRoadmapJson,
      }}
    >
      {children}
    </UserStackContext.Provider>
  );
};

export function useUserStack(): UserStackContextValue {
  const ctx = useContext(UserStackContext);
  if (!ctx) throw new Error('useUserStack must be used within UserStackProvider');
  return ctx;
}
