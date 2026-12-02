import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { MODULES, TRACKS, UNITS } from '../data/modules';
import type { ModuleDefinition, TrackId, UnitId } from '../types/dstl';

interface HomeViewProps {
  selectedTrack: 'all' | TrackId;
  onSelectTrack: (track: 'all' | TrackId) => void;
  onSelectModule: (moduleId: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  selectedTrack,
  onSelectTrack,
  onSelectModule,
}) => {
  const [selectedUnit, setSelectedUnit] = useState<'all' | UnitId>('all');
  const [query, setQuery] = useState('');

  // Reset unit filter if it does not belong to the active track
  useEffect(() => {
    if (selectedUnit === 'all' || selectedTrack === 'all') return;
    const unitDef = UNITS.find((u) => u.id === selectedUnit);
    if (!unitDef || unitDef.track !== selectedTrack) {
      setSelectedUnit('all');
    }
  }, [selectedTrack, selectedUnit]);

  const visibleUnits = useMemo(() => {
    if (selectedTrack === 'all') return UNITS;
    return UNITS.filter((u) => u.track === selectedTrack);
  }, [selectedTrack]);

  const filteredModules = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MODULES.filter((m) => {
      const matchesTrack = selectedTrack === 'all' || m.track === selectedTrack;
      const matchesUnit = selectedUnit === 'all' || m.unitId === selectedUnit;
      const matchesQuery =
        !q ||
        m.title.toLowerCase().includes(q) ||
        m.shortDesc.toLowerCase().includes(q) ||
        m.unitLabel.toLowerCase().includes(q);
      return matchesTrack && matchesUnit && matchesQuery;
    });
  }, [selectedTrack, selectedUnit, query]);

  const activeTrackMeta =
    selectedTrack === 'all' ? null : TRACKS.find((t) => t.id === selectedTrack) ?? null;

  const visibleTracks = useMemo(() => {
    return TRACKS.filter((t) => selectedTrack === 'all' || t.id === selectedTrack);
  }, [selectedTrack]);

  const dstlCount = useMemo(() => MODULES.filter((m) => m.track === 'dstl').length, []);
  const dsCount = useMemo(() => MODULES.filter((m) => m.track === 'ds').length, []);

  return (
    <main className="mx-auto max-w-[1320px] px-4 py-8 sm:px-6 lg:py-10">
      <section className="mb-8 border-b border-[var(--border-hairline)] pb-8">
        <p className="text-xs font-medium tracking-wide text-[var(--text-muted)]">
          {activeTrackMeta
            ? activeTrackMeta.label
            : 'Discrete Structures (DSTL) & Data Structures (DS) · Interactive Workbench'}
        </p>
        <h1 className="mt-2 max-w-3xl text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
          {activeTrackMeta ? activeTrackMeta.title : 'Step-by-step algorithm & proof visualizer'}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-[var(--text-muted)]">
          {activeTrackMeta
            ? activeTrackMeta.subtitle
            : 'Separated into Discrete Structures & Theory of Logic (Units 01–05) and Data Structures & Graph Algorithms (Trees, Traversals, MST & Shortest Paths).'}
        </p>

        {/* Primary Section Switcher + Search */}
        <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="Filter by subject section"
            className="flex flex-wrap items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedTrack === 'all'}
              onClick={() => onSelectTrack('all')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                selectedTrack === 'all'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              All Sections ({MODULES.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedTrack === 'dstl'}
              onClick={() => onSelectTrack('dstl')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                selectedTrack === 'dstl'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              DSTL ({dstlCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedTrack === 'ds'}
              onClick={() => onSelectTrack('ds')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                selectedTrack === 'ds'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Data Structures · DS ({dsCount})
            </button>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search topics or algorithms..."
              aria-label="Search modules"
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-2 pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>
        </div>

        {/* Unit / Sub-topic Filter */}
        <div
          role="tablist"
          aria-label="Filter modules by unit"
          className="mt-3 flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedUnit === 'all'}
            onClick={() => setSelectedUnit('all')}
            className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              selectedUnit === 'all'
                ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            All {selectedTrack === 'ds' ? 'DS Topics' : selectedTrack === 'dstl' ? 'DSTL Units' : 'Topics'}
          </button>
          {visibleUnits.map((unit) => (
            <button
              key={unit.id}
              type="button"
              role="tab"
              aria-selected={selectedUnit === unit.id}
              onClick={() => setSelectedUnit(unit.id)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                selectedUnit === unit.id
                  ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {unit.label}
            </button>
          ))}
        </div>
      </section>

      {filteredModules.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center">
          <p className="text-base font-medium text-[var(--text-primary)]">
            No matching modules found
          </p>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Clear your search query or switch back to All Sections.
          </p>
        </div>
      ) : (
        <div className="space-y-12">
          {visibleTracks.map((track) => {
            const trackUnits = UNITS.filter((u) => u.track === track.id)
              .map((unit) => ({
                unit,
                items: filteredModules.filter((m) => m.unitId === unit.id),
              }))
              .filter((group) => group.items.length > 0);

            if (trackUnits.length === 0) return null;

            const totalInTrack = trackUnits.reduce((sum, g) => sum + g.items.length, 0);

            return (
              <section
                key={track.id}
                aria-labelledby={`track-heading-${track.id}`}
                className={
                  selectedTrack === 'all'
                    ? 'rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 p-5 sm:p-6'
                    : ''
                }
              >
                {selectedTrack === 'all' && (
                  <div className="mb-6 flex flex-col gap-1 border-b border-[var(--border-hairline)] pb-4 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                        {track.id === 'dstl' ? 'Section I · DSTL Syllabus' : 'Section II · Data Structures (DS)'}
                      </span>
                      <h2
                        id={`track-heading-${track.id}`}
                        className="mt-0.5 text-xl font-bold text-[var(--text-primary)]"
                      >
                        {track.title}
                      </h2>
                      <p className="mt-1 text-sm text-[var(--text-muted)]">{track.subtitle}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                        {totalInTrack} {totalInTrack === 1 ? 'module' : 'modules'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectTrack(track.id)}
                        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                      >
                        Open {track.shortLabel} only
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-8">
                  {trackUnits.map(({ unit, items }: { unit: (typeof UNITS)[number]; items: ModuleDefinition[] }) => (
                    <div key={unit.id} aria-labelledby={`heading-${unit.id}`}>
                      <div className="mb-4 flex items-baseline justify-between gap-4 border-b border-[var(--border-hairline)] pb-2">
                        <h3
                          id={`heading-${unit.id}`}
                          className="text-base font-semibold text-[var(--text-primary)]"
                        >
                          {unit.label} · {unit.title}
                        </h3>
                        <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                          {items.length} {items.length === 1 ? 'module' : 'modules'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {items.map((mod) => (
                          <button
                            key={mod.id}
                            type="button"
                            onClick={() => onSelectModule(mod.id)}
                            className="group flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 text-left transition-all duration-150 hover:border-[var(--accent)] hover:shadow-sm cursor-pointer"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-3">
                                <h4 className="text-base font-semibold leading-snug text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                                  {mod.title}
                                </h4>
                                <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--accent)]" />
                              </div>
                              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                                {mod.shortDesc}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
};
