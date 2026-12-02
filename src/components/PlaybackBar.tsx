import React, { useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Pause,
  Play,
} from 'lucide-react';

interface PlaybackBarProps {
  note: string;
  stepIndex: number;
  totalSteps: number;
  isPlaying: boolean;
  speed: 0.5 | 1 | 2;
  onStepChange: (index: number) => void;
  onTogglePlay: () => void;
  onSpeedChange: (speed: 0.5 | 1 | 2) => void;
}

export const PlaybackBar: React.FC<PlaybackBarProps> = ({
  note,
  stepIndex,
  totalSteps,
  isPlaying,
  speed,
  onStepChange,
  onTogglePlay,
  onSpeedChange,
}) => {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (totalSteps < 1) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onStepChange(Math.max(0, stepIndex - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onStepChange(Math.min(totalSteps - 1, stepIndex + 1));
      } else if (e.key === ' ') {
        e.preventDefault();
        onTogglePlay();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [stepIndex, totalSteps, onStepChange, onTogglePlay]);

  const hasSteps = totalSteps > 0;
  const maxIdx = Math.max(0, totalSteps - 1);

  return (
    <div className="space-y-3">
      {/* Step Explanation Panel */}
      <div
        aria-live="polite"
        className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3.5"
      >
        <div className="mb-1 flex items-center justify-between gap-2 text-xs font-medium text-[var(--text-muted)]">
          <span>Step Narration</span>
          {hasSteps && (
            <span className="font-mono-tabular">
              Step {stepIndex + 1} of {totalSteps}
            </span>
          )}
        </div>
        <p className="text-sm leading-relaxed text-[var(--text-primary)] sm:text-[15px]">
          {note || 'Configure inputs and run the visualizer to inspect step-by-step reasoning.'}
        </p>
      </div>

      {/* Controls & Scrubber */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!hasSteps || stepIndex <= 0}
              onClick={() => onStepChange(0)}
              aria-label="First step"
              title="First step"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] disabled:opacity-40 hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronsLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={!hasSteps || stepIndex <= 0}
              onClick={() => onStepChange(Math.max(0, stepIndex - 1))}
              aria-label="Previous step"
              title="Previous step (Left Arrow)"
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm font-medium text-[var(--text-primary)] disabled:opacity-40 hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              disabled={totalSteps < 2}
              onClick={onTogglePlay}
              title="Play or Pause (Space)"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-white disabled:opacity-40 hover:opacity-95 transition-opacity cursor-pointer disabled:cursor-not-allowed"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              disabled={!hasSteps || stepIndex >= maxIdx}
              onClick={() => onStepChange(Math.min(maxIdx, stepIndex + 1))}
              aria-label="Next step"
              title="Next step (Right Arrow)"
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm font-medium text-[var(--text-primary)] disabled:opacity-40 hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Next</span>
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={!hasSteps || stepIndex >= maxIdx}
              onClick={() => onStepChange(maxIdx)}
              aria-label="Last step"
              title="Last step"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] disabled:opacity-40 hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronsRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[var(--text-muted)]">Speed</span>
            <div className="flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5">
              {([0.5, 1, 2] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onSpeedChange(s)}
                  className={`font-mono-tabular rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    speed === s
                      ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {s}×
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={maxIdx}
            step={1}
            value={Math.min(stepIndex, maxIdx)}
            disabled={totalSteps < 2}
            onChange={(e) => onStepChange(Number(e.target.value))}
            aria-label="Step scrubber"
            className="h-1.5 w-full cursor-pointer accent-[var(--accent)]"
          />
        </div>

        {/* Accessible Dual-Coded Legend */}
        <div
          role="note"
          className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-[var(--border-hairline)] pt-2.5 text-xs text-[var(--text-muted)]"
        >
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-3 w-3 rounded-xs border border-[var(--warn)] bg-[var(--warn-soft)]"
              aria-hidden="true"
            />
            <span>◆ New / Candidate</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-3 w-3 rounded-xs border border-[var(--accent)] bg-[var(--accent-soft)]"
              aria-hidden="true"
            />
            <span>● Active / Pivot</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-3 w-3 rounded-xs border border-[var(--ok)] bg-[var(--ok)]"
              aria-hidden="true"
            />
            <span>✓ Verified / Result</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-3 w-3 rounded-xs border border-[var(--bad)] bg-[var(--bad)]"
              aria-hidden="true"
            />
            <span>✕ Conflict / Rejected</span>
          </span>
        </div>
      </div>
    </div>
  );
};
