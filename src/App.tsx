import React, { useEffect, useState } from 'react';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { MODULES } from './data/modules';
import { InclusionExclusionModule } from './modules/unit1/InclusionExclusionModule';
import { PosetLatticeModule } from './modules/unit1/PosetLatticeModule';
import { RelationsModule } from './modules/unit1/RelationsModule';
import { FunctionsModule } from './modules/unit2/FunctionsModule';
import { KMapModule } from './modules/unit2/KMapModule';
import { NormalFormsModule } from './modules/unit3/NormalFormsModule';
import { TruthTableModule } from './modules/unit3/TruthTableModule';
import { GroupsModule } from './modules/unit4/GroupsModule';
import { AvlBstModule } from './modules/unit5/AvlBstModule';
import { FloydWarshallModule } from './modules/unit5/FloydWarshallModule';
import { GraphTheoryModule } from './modules/unit5/GraphTheoryModule';
import { GraphTraversalModule } from './modules/unit5/GraphTraversalModule';
import { PigeonholeModule } from './modules/unit5/PigeonholeModule';
import { RecurrenceModule } from './modules/unit5/RecurrenceModule';
import { ShortestPathMstModule } from './modules/unit5/ShortestPathMstModule';
import { TreeTraversalModule } from './modules/unit5/TreeTraversalModule';
import type { ModuleDefinition, TrackId } from './types/dstl';

const MODULE_RENDERERS: Record<string, React.FC<{ module: ModuleDefinition }>> = {
  relations: RelationsModule,
  'poset-lattice': PosetLatticeModule,
  'inclusion-exclusion': InclusionExclusionModule,
  functions: FunctionsModule,
  kmap: KMapModule,
  'truth-table': TruthTableModule,
  'normal-forms': NormalFormsModule,
  groups: GroupsModule,
  recurrence: RecurrenceModule,
  pigeonhole: PigeonholeModule,
  'avl-bst': AvlBstModule,
  'tree-traversal': TreeTraversalModule,
  'graph-traversal': GraphTraversalModule,
  'graph-theory': GraphTheoryModule,
  'shortest-path-mst': ShortestPathMstModule,
  'floyd-warshall': FloydWarshallModule,
};

function readInitialTheme(): boolean {
  try {
    const saved = localStorage.getItem('dstl-theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // Ignore storage errors
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

function readInitialModuleId(): string | null {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  if (hash && MODULES.some((m) => m.id === hash)) {
    return hash;
  }
  return null;
}

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(readInitialTheme);
  const [activeId, setActiveId] = useState<string | null>(readInitialModuleId);
  const [selectedTrack, setSelectedTrack] = useState<'all' | TrackId>('all');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('dstl-theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    const onHashChange = () => {
      setActiveId(readInitialModuleId());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const openModule = (id: string) => {
    const mod = MODULES.find((m) => m.id === id);
    if (mod) {
      setSelectedTrack(mod.track);
    }
    window.location.hash = id;
    setActiveId(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goHome = (track?: 'all' | TrackId) => {
    if (window.location.hash) {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    if (track) {
      setSelectedTrack(track);
    }
    setActiveId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeModule = activeId ? MODULES.find((m) => m.id === activeId) : undefined;
  const ActiveComponent = activeModule ? MODULE_RENDERERS[activeModule.id] : undefined;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Header
        activeModuleTitle={activeModule?.title}
        activeModuleTrack={activeModule?.track}
        selectedTrack={selectedTrack}
        onSelectTrack={(track) => goHome(track)}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        onGoHome={() => goHome(activeModule ? activeModule.track : 'all')}
      />

      <div className="flex-1">
        {activeModule && ActiveComponent ? (
          <ActiveComponent module={activeModule} />
        ) : (
          <HomeView
            selectedTrack={selectedTrack}
            onSelectTrack={setSelectedTrack}
            onSelectModule={openModule}
          />
        )}
      </div>

      <footer className="mt-12 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] py-5">
        <div className="mx-auto flex max-w-[1320px] flex-col items-center justify-between gap-2 px-4 text-xs text-[var(--text-muted)] sm:flex-row sm:px-6">
          <span>DSTL Visualizer — Discrete Structures &amp; Data Structures Workbench</span>
          <span>11 DSTL + 5 Data Structures Modules · SVG &amp; PNG Export · Light &amp; Dark Themes</span>
        </div>
      </footer>
    </div>
  );
}
