import { useEffect, useState } from 'react';
import { Layers, Moon, Sun } from 'lucide-react';
import { VocabResponse, apiClient } from './api/client';
import { JobDetailDrawer } from './components/JobDetailDrawer';
import { MyStackDrawer } from './components/MyStackDrawer';
import { SkillDetailModal } from './components/SkillDetailModal';
import { useUserStack } from './context/UserStackContext';
import { CvAnalyzerPage } from './pages/CvAnalyzerPage';
import { HomeLanding, PageRoute } from './pages/HomeLanding';
import { JdDecoderPage } from './pages/JdDecoderPage';
import { JobExplorerPage } from './pages/JobExplorerPage';
import { MethodologyPage } from './pages/MethodologyPage';
import { RoleComparePage } from './pages/RoleComparePage';
import { SkillMapPage } from './pages/SkillMapPage';
import { StackTranslatorPage } from './pages/StackTranslatorPage';

const NAV_ITEMS: { id: PageRoute; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'cv', label: 'CV & Skill Gap' },
  { id: 'jobs', label: 'Explore 20k Jobs' },
  { id: 'roles', label: 'Roles' },
  { id: 'translator', label: 'Stack Translator' },
  { id: 'decoder', label: 'JD Decoder' },
  { id: 'map', label: 'Skill Map' },
];

function initialRouteFromPath(): PageRoute {
  if (typeof window !== 'undefined' && window.location.pathname === '/methodology') {
    return 'methodology';
  }
  return 'dashboard';
}

export function App() {
  const { currentSkills } = useUserStack();
  const [route, setRoute] = useState<PageRoute>(initialRouteFromPath);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('skillscope-theme');
      if (saved === 'dark' || saved === 'light') return saved;
    }
    return 'light';
  });

  const [vocab, setVocab] = useState<VocabResponse | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  const [modalSkill, setModalSkill] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    window.localStorage.setItem('skillscope-theme', theme);
  }, [theme]);

  useEffect(() => {
    apiClient.getVocab().then(setVocab).catch(() => {});
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(initialRouteFromPath());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (nextRoute: PageRoute) => {
    setRoute(nextRoute);
    const targetPath = nextRoute === 'methodology' ? '/methodology' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-slate-900 dark:bg-[#09090B] dark:text-slate-100 flex flex-col transition-colors duration-150">
      {/* Sticky 64px SaaS Navbar */}
      <header className="sticky top-0 z-40 h-16 bg-white/90 dark:bg-[#09090B]/90 backdrop-blur-md border-b border-[#E5E7EB] dark:border-white/[0.08]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="flex items-center gap-2.5 shrink-0 text-left"
          >
            <div className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center shadow-sm">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <rect x="3" y="10" width="3" height="5" rx="1" fill="#FFFFFF" />
                <rect x="7.5" y="6.5" width="3" height="8.5" rx="1" fill="#BFDBFE" />
                <rect x="12" y="3" width="3" height="12" rx="1" fill="#34D399" />
              </svg>
            </div>
            <div className="leading-tight">
              <span className="text-sm font-extrabold tracking-tight text-slate-950 dark:text-white block">
                SkillScope
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 hidden sm:block">
                Career &amp; Skill Intelligence
              </span>
            </div>
          </button>

          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-blue-50 text-[#2563EB] dark:bg-blue-950/50 dark:text-blue-400'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.05]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800/60 text-xs font-semibold text-[#059669] dark:text-emerald-300 inline-flex items-center gap-1.5 transition-colors"
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="tabular-metric">My Stack ({currentSkills.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              aria-label="Toggle Light/Dark theme"
              className="p-2 rounded-lg bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/[0.1] text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-white/[0.2] transition-colors"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <div className="lg:hidden border-t border-[#E5E7EB] dark:border-white/[0.08] bg-white dark:bg-[#09090B] px-3 py-1.5 flex items-center gap-1 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 text-[#2563EB] dark:bg-blue-950/50 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Route View */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-8 mt-6 lg:mt-0">
        {route === 'dashboard' && <HomeLanding vocab={vocab} onNavigate={navigate} />}
        {route === 'cv' && <CvAnalyzerPage vocab={vocab} onOpenJob={(id) => setSelectedJobId(id)} />}
        {route === 'jobs' && <JobExplorerPage onOpenJob={(id) => setSelectedJobId(id)} />}
        {route === 'roles' && <RoleComparePage />}
        {route === 'translator' && <StackTranslatorPage vocab={vocab} />}
        {route === 'decoder' && <JdDecoderPage />}
        {route === 'map' && (
          <SkillMapPage theme={theme} onOpenSkillModal={(s) => setModalSkill(s)} />
        )}
        {route === 'methodology' && <MethodologyPage />}
      </main>

      {/* Multi-Column Product Footer */}
      <footer className="border-t border-[#E5E7EB] dark:border-white/[0.08] bg-white dark:bg-[#09090B] mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-4 gap-8 text-xs">
          <div className="md:col-span-2 space-y-2">
            <div className="text-sm font-extrabold text-slate-950 dark:text-white">
              SkillScope
            </div>
            <p className="text-slate-500 dark:text-slate-400 max-w-md leading-relaxed">
              AI Career &amp; Labor-Market Intelligence Platform indexing 20,000 real English tech postings with dual-metric Word2Vec Substitutes and Corpus PMI Complements.
            </p>
          </div>

          <div className="space-y-2">
            <div className="font-semibold uppercase tracking-wider text-slate-400">
              Platform Tools
            </div>
            <div className="flex flex-col gap-1.5 text-slate-600 dark:text-slate-300">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className="text-left hover:text-[#2563EB] dark:hover:text-blue-400 w-fit"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-semibold uppercase tracking-wider text-slate-400">
              Documentation
            </div>
            <div className="flex flex-col gap-1.5 text-slate-600 dark:text-slate-300">
              <a
                href="/methodology"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('methodology');
                }}
                className="hover:text-[#2563EB] dark:hover:text-blue-400 w-fit"
              >
                Methodology &amp; Dataset
              </a>
              <a
                href="http://127.0.0.1:8000/docs"
                target="_blank"
                rel="noreferrer"
                className="font-mono text-[#2563EB] dark:text-blue-400 hover:underline w-fit"
              >
                REST API /docs ↗
              </a>
            </div>
          </div>
        </div>
      </footer>

      <MyStackDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        vocab={vocab}
        onOpenJob={(id) => setSelectedJobId(id)}
        onNavigateCv={() => navigate('cv')}
      />

      <JobDetailDrawer
        jobId={selectedJobId}
        onClose={() => setSelectedJobId(null)}
        onSelectJob={(id) => setSelectedJobId(id)}
      />

      <SkillDetailModal
        skill={modalSkill}
        onClose={() => setModalSkill(null)}
        onSelectSkill={(s) => setModalSkill(s)}
      />
    </div>
  );
}

export default App;
