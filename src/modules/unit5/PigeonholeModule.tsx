import React, { useEffect, useState } from 'react';
import type { BaseStep, ModuleDefinition } from '../../types/dstl';
import { ModuleFrame } from '../../components/ModuleFrame';
import { useStepPlayer } from '../../hooks/useStepPlayer';

interface PigeonStep extends BaseStep {
  bins: number[][];
  activeBin: number;
  finished: boolean;
}

function buildPigeonSteps(n: number, k: number): { steps?: PigeonStep[]; err?: string } {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 1 || n > 60 || k < 1 || k > 16) {
    return { err: 'Use 1 to 60 items (pigeons) and 1 to 16 containers (holes).' };
  }

  const bins: number[][] = Array.from({ length: k }, () => []);
  const ceilVal = Math.ceil(n / k);
  const cloneBins = () => bins.map((b) => [...b]);

  const steps: PigeonStep[] = [
    {
      bins: cloneBins(),
      activeBin: -1,
      finished: false,
      note: `${n} items distributed across ${k} containers. Each item goes into the least-filled container to test the tightest bound.`,
    },
  ];

  for (let item = 1; item <= n; item++) {
    const targetBin = bins.reduce(
      (best, cur, idx) => (cur.length < bins[best].length ? idx : best),
      0
    );
    bins[targetBin].push(item);

    const detail =
      item <= k
        ? 'That container was empty.'
        : item === k + 1
        ? 'Every container already held 1 item, forcing a collision (Pigeonhole Principle).'
        : `Container loads: [${bins.map((b) => b.length).join(', ')}].`;

    steps.push({
      bins: cloneBins(),
      activeBin: targetBin,
      finished: false,
      note: `Item ${item} placed in Container ${targetBin + 1}. ${detail}`,
    });
  }

  steps.push({
    bins: cloneBins(),
    activeBin: -1,
    finished: true,
    note:
      n > k
        ? `Even the most balanced spread forces at least one container to hold ⌈${n}/${k}⌉ = ${ceilVal} items.`
        : `${n} ≤ ${k}, so each item fits in its own container without sharing.`,
  });

  return { steps };
}

export const PigeonholeModule: React.FC<{ module: ModuleDefinition }> = ({ module }) => {
  const [nStr, setNStr] = useState('11');
  const [kStr, setKStr] = useState('4');
  const [error, setError] = useState('');

  const player = useStepPlayer<PigeonStep>([]);

  const run = (nVal = nStr, kVal = kStr) => {
    const res = buildPigeonSteps(Number(nVal), Number(kVal));
    if (res.err || !res.steps) {
      setError(res.err || 'Invalid values');
      return;
    }
    setError('');
    player.loadSteps(res.steps);
  };

  useEffect(() => {
    run('11', '4');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = player.currentStep;
  const bins = current?.bins || [];
  const maxLoad = bins.length ? Math.max(...bins.map((b) => b.length)) : 0;

  const presets = [
    {
      label: '8 people, 7 weekdays',
      apply: () => {
        setNStr('8');
        setKStr('7');
        run('8', '7');
      },
    },
    {
      label: '17 items in 4 boxes (⌈17/4⌉ = 5)',
      apply: () => {
        setNStr('17');
        setKStr('4');
        run('17', '4');
      },
    },
    {
      label: '13 items in 6 containers',
      apply: () => {
        setNStr('13');
        setKStr('6');
        run('13', '6');
      },
    },
  ];

  return (
    <ModuleFrame
      module={module}
      presets={presets}
      error={error}
      steps={player.steps}
      stepIndex={player.stepIndex}
      isPlaying={player.isPlaying}
      speed={player.speed}
      givenSummary={`Items n = ${nStr}, Containers k = ${kStr}`}
      onStepChange={player.goToStep}
      onTogglePlay={player.togglePlay}
      onSpeedChange={player.setSpeed}
      controls={
        <>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="pg-n" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                Items (n)
              </label>
              <input
                id="pg-n"
                type="number"
                min={1}
                max={60}
                value={nStr}
                onChange={(e) => {
                  setNStr(e.target.value);
                  setError('');
                }}
                className="font-mono-tabular w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label htmlFor="pg-k" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                Containers (k)
              </label>
              <input
                id="pg-k"
                type="number"
                min={1}
                max={16}
                value={kStr}
                onChange={(e) => {
                  setKStr(e.target.value);
                  setError('');
                }}
                className="font-mono-tabular w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => run()}
            className="w-full rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:opacity-95 cursor-pointer"
          >
            Distribute Items
          </button>
        </>
      }
      stage={
        <div className="flex flex-wrap items-end justify-center gap-4 py-4">
          {bins.map((bin, idx) => {
            const isMaxBin =
              current?.finished && Number(nStr) > Number(kStr) && bin.length === maxLoad;
            return (
              <div key={idx} className="flex flex-col items-center gap-2">
                <div
                  className={`flex min-h-[120px] w-16 flex-col-reverse items-center gap-1.5 rounded-lg border-2 p-2 transition-colors ${
                    isMaxBin
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                  }`}
                >
                  {bin.map((item, q) => {
                    const isNew = idx === current?.activeBin && q === bin.length - 1;
                    return (
                      <div
                        key={item}
                        className={`font-mono-tabular flex h-7 w-full items-center justify-center rounded-md border text-xs font-semibold ${
                          isNew
                            ? 'cell-reveal border-[var(--warn)] bg-[var(--warn-soft)] text-[var(--warn-text)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                        }`}
                      >
                        {item}
                      </div>
                    );
                  })}
                </div>
                <span className="font-mono-tabular text-xs font-medium text-[var(--text-muted)]">
                  Hole {idx + 1} ({bin.length})
                </span>
              </div>
            );
          })}
        </div>
      }
    />
  );
};
