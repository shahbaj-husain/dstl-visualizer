import React from 'react';
import { Moon, Sun, ArrowLeft } from 'lucide-react';
import type { TrackId } from '../types/dstl';

interface HeaderProps {
  activeModuleTitle?: string;
  activeModuleTrack?: TrackId;
  selectedTrack: 'all' | TrackId;
  onSelectTrack: (track: 'all' | TrackId) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onGoHome: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeModuleTitle,
  activeModuleTrack,
  selectedTrack,
  onSelectTrack,
  isDark,
  onToggleTheme,
  onGoHome,
}) => {
  const trackTabs: { id: 'all' | TrackId; label: string }[] = [
    { id: 'all', label: 'All (16)' },
    { id: 'dstl', label: 'DSTL (11)' },
    { id: 'ds', label: 'Data Structures (5)' },
  ];

  const currentHighlightedTrack = activeModuleTrack ?? selectedTrack;

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onGoHome}
            className="text-left text-lg font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0 hover:text-[var(--accent)] transition-colors cursor-pointer"
          >
            DSTL Visualizer
          </button>

          {activeModuleTitle ? (
            <div className="hidden md:flex min-w-0 items-center gap-2 text-sm text-[var(--text-muted)]">
              <span aria-hidden="true">/</span>
              <span className="shrink-0 font-medium text-[var(--accent)]">
                {activeModuleTrack === 'ds' ? 'Data Structures' : 'DSTL'}
              </span>
              <span aria-hidden="true">/</span>
              <span className="truncate font-medium text-[var(--text-primary)]">
                {activeModuleTitle}
              </span>
            </div>
          ) : null}
        </div>

        <nav className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div
            role="tablist"
            aria-label="Subject sections"
            className="hidden sm:flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1"
          >
            {trackTabs.map((tab) => {
              const active = !activeModuleTitle && currentHighlightedTrack === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectTrack(tab.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {activeModuleTitle && (
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{activeModuleTrack === 'ds' ? 'Back to DS' : 'Back to DSTL'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span className="hidden xs:inline">{isDark ? 'Light' : 'Dark'}</span>
          </button>
        </nav>
      </div>
    </header>
  );
};
