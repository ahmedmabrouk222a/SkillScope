import { useEffect, useState } from 'react';
import { Moon, Search, Sun } from 'lucide-react';
import { BenchmarkResponse, VocabResponse, apiClient } from './api/client';
import { AnalogyLab } from './components/AnalogyLab';
import { BenchmarkPanel } from './components/BenchmarkPanel';
import { HeroSection } from './components/HeroSection';
import { SimilarityExplorer } from './components/SimilarityExplorer';
import { TsneMap } from './components/TsneMap';

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('skillvec-theme');
      if (saved === 'dark' || saved === 'light') return saved;
    }
    return 'light';
  });

  const [vocab, setVocab] = useState<VocabResponse | null>(null);
  const [benchmarks, setBenchmarks] = useState<BenchmarkResponse | null>(null);
  const [connected, setConnected] = useState<boolean>(false);
  const [selectedSkill, setSelectedSkill] = useState<string>('python');
  const [mapSpotlight, setMapSpotlight] = useState<{ word: string; seq: number } | null>(null);
  const [focusSearchSeq, setFocusSearchSeq] = useState<number>(0);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    window.localStorage.setItem('skillvec-theme', theme);
  }, [theme]);

  // Fetch initial vocab, benchmarks, and poll /api/health
  useEffect(() => {
    let mounted = true;

    const checkHealth = () => {
      apiClient
        .getHealth()
        .then((res) => {
          if (mounted) setConnected(res.status === 'ok');
        })
        .catch(() => {
          if (mounted) setConnected(false);
        });
    };

    checkHealth();
    apiClient
      .getVocab()
      .then((res) => {
        if (mounted) {
          setVocab(res);
          setConnected(true);
        }
      })
      .catch(() => {
        if (mounted) setConnected(false);
      });

    apiClient
      .getBenchmarks()
      .then((res) => {
        if (mounted) setBenchmarks(res);
      })
      .catch(() => {
        // handled cleanly inside BenchmarkPanel
      });

    const interval = setInterval(checkHealth, 15000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  // Global Cmd+K / Ctrl+K / / quick search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setFocusSearchSeq((n) => n + 1);
      } else if (e.key === '/' && !isTyping) {
        e.preventDefault();
        setFocusSearchSeq((n) => n + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectSkill = (skill: string, scrollToExplore = false) => {
    setSelectedSkill(skill);
    if (scrollToExplore) {
      document.getElementById('explore')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleViewOnMap = (skill: string) => {
    setMapSpotlight((prev) => ({ word: skill, seq: (prev?.seq ?? 0) + 1 }));
    document.getElementById('map')?.scrollIntoView({ behavior: 'smooth' });
  };

  const vocabCountLabel = vocab ? vocab.vocab_size.toLocaleString() : '14,378';

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100 flex flex-col transition-colors duration-200">
      {/* Sticky 64px Public Platform Navigation Bar */}
      <header className="sticky top-0 z-40 h-16 bg-white/90 dark:bg-[#0B0F17]/90 backdrop-blur-md border-b border-[#E5E7EB] dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* Left: Brand Logo + Wordmark */}
          <a href="#" className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center shadow-sm">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <circle cx="4.5" cy="5" r="1.75" fill="#FFFFFF" />
                <circle cx="13.5" cy="4.5" r="1.5" fill="#93C5FD" />
                <circle cx="9.5" cy="13.5" r="1.75" fill="#34D399" />
                <line x1="4.5" y1="5" x2="13.5" y2="4.5" stroke="#BFDBFE" strokeWidth="1.25" />
                <line x1="4.5" y1="5" x2="9.5" y2="13.5" stroke="#FFFFFF" strokeWidth="1.25" />
                <line x1="13.5" y1="4.5" x2="9.5" y2="13.5" stroke="#6EE7B7" strokeWidth="1.25" />
              </svg>
            </div>
            <div className="leading-tight">
              <span className="text-sm font-extrabold tracking-tight text-slate-950 dark:text-white block">
                SkillVec
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
                Tech Labor Market Semantics
              </span>
            </div>
          </a>

          {/* Center: Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a href="#explore" className="hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors">
              Explore Skills
            </a>
            <a href="#map" className="hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors">
              Skill Map
            </a>
            <a href="#analogy" className="hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors">
              Analogy Lab
            </a>
            <a href="#benchmarks" className="hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors">
              Benchmarks &amp; Study
            </a>
          </nav>

          {/* Right: Quick Search Trigger + Theme Toggle + Live API Pill */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setFocusSearchSeq((n) => n + 1)}
              className="hidden sm:inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
            >
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <span>Search</span>
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-700 font-mono text-[10px]">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              aria-label="Toggle Light/Dark theme"
              className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono bg-slate-100 dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-slate-700 dark:text-slate-300">
              <span
                className={`w-2 h-2 rounded-full ${
                  connected ? 'bg-[#059669]' : 'bg-rose-500'
                }`}
              />
              <span className="tabular-metric">
                {connected ? `Live · ${vocabCountLabel} Vocab` : 'Offline'}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6">
        <HeroSection
          vocab={vocab}
          benchmarks={benchmarks}
          selectedSkill={selectedSkill}
          onSelectSkill={handleSelectSkill}
          focusSignal={focusSearchSeq}
        />

        <SimilarityExplorer
          vocab={vocab}
          selectedSkill={selectedSkill}
          onSelectSkill={(s) => handleSelectSkill(s, false)}
          onViewOnMap={handleViewOnMap}
        />

        <TsneMap
          theme={theme}
          externalSpotlight={mapSpotlight}
          onExploreSkill={(s) => handleSelectSkill(s, true)}
        />

        <AnalogyLab
          vocab={vocab}
          onExploreSkill={(s) => handleSelectSkill(s, true)}
        />

        <BenchmarkPanel
          benchmarks={benchmarks}
          theme={theme}
          onExploreSkill={(s) => handleSelectSkill(s, true)}
        />
      </main>

      {/* Section 6: Real Multi-Column Website Footer */}
      <footer className="border-t border-[#E5E7EB] dark:border-slate-800 bg-white dark:bg-[#090D14] mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-3 gap-8 text-xs">
          <div className="space-y-2">
            <div className="text-sm font-extrabold text-slate-950 dark:text-white">
              SkillVec — Word2Vec &amp; t-SNE Explorer
            </div>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              Master&apos;s Preparatory Program — Natural Language Processing, Topic 3: Word Embeddings (Deliverable 2).
            </p>
          </div>

          <div className="space-y-2">
            <div className="font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Methodology &amp; Dataset
            </div>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              Gensim Word2Vec (CBOW <code className="font-mono">sg=0</code> &amp; Skip-Gram <code className="font-mono">sg=1</code>) · 20k English Tech Job Descriptions (<code className="font-mono">5.14M</code> tokens) · 2D t-SNE projection of input embedding matrix <code className="font-mono">W</code>.
            </p>
          </div>

          <div className="space-y-2">
            <div className="font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Quick Links &amp; API
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-slate-600 dark:text-slate-300">
              <a href="#explore" className="hover:text-[#2563EB] dark:hover:text-blue-400">
                Explore Skills
              </a>
              <a href="#map" className="hover:text-[#2563EB] dark:hover:text-blue-400">
                Skill Map
              </a>
              <a href="#analogy" className="hover:text-[#2563EB] dark:hover:text-blue-400">
                Analogy Lab
              </a>
              <a href="#benchmarks" className="hover:text-[#2563EB] dark:hover:text-blue-400">
                Benchmarks
              </a>
              <a
                href="http://127.0.0.1:8000/docs"
                target="_blank"
                rel="noreferrer"
                className="font-mono text-[#2563EB] dark:text-blue-400 hover:underline"
              >
                API /docs ↗
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
