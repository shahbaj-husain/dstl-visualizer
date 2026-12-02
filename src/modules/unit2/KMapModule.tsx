import React, { useEffect, useState } from 'react';
import type { BaseStep, ModuleDefinition } from '../../types/dstl';
import { ModuleFrame } from '../../components/ModuleFrame';
import { useStepPlayer } from '../../hooks/useStepPlayer';

interface KMapStep extends BaseStep {
  cellHighlights: Record<number, 'op' | 'nw'>;
  formula: string;
}

interface Implicant {
  mask: number;
  val: number;
  cov: number[];
}

type KMapVars = 2 | 3 | 4 | 5;

const DEFAULT_MINTERMS: Record<KMapVars, string> = {
  2: '1,2,3',
  3: '1,3,5,6,7',
  4: '0,1,2,5,8,9,10',
  5: '0,1,2,5,8,9,10,16,17,20,24,25',
};

function solveKMap(
  varsCount: KMapVars,
  minterms: number[]
): { ones: Set<number>; steps: KMapStep[] } {
  const N = 1 << varsCount;
  const ones = new Set(minterms);
  const vars = 'ABCDE'.slice(0, varsCount);

  const cubes: Implicant[] = [];
  for (let mask = 0; mask < N; mask++) {
    for (let val = 0; val < N; val++) {
      if ((val & mask) !== 0) continue;
      const cov: number[] = [];
      for (let m = 0; m < N; m++) {
        if ((m & ~mask) === val) cov.push(m);
      }
      if (cov.every((m) => ones.has(m))) {
        cubes.push({ mask, val, cov });
      }
    }
  }

  const primeImplicants = cubes.filter(
    (p) => !cubes.some((q) => q.cov.length > p.cov.length && p.cov.every((m) => q.cov.includes(m)))
  );

  const selected: Implicant[] = [];
  const essential = new Set<Implicant>();
  const remaining = new Set(minterms);

  minterms.forEach((m) => {
    const covering = primeImplicants.filter((p) => p.cov.includes(m));
    if (covering.length === 1 && !selected.includes(covering[0])) {
      selected.push(covering[0]);
      essential.add(covering[0]);
    }
  });

  selected.forEach((p) => p.cov.forEach((m) => remaining.delete(m)));

  while (remaining.size > 0) {
    const best = primeImplicants
      .filter((p) => !selected.includes(p))
      .sort(
        (a, b) =>
          b.cov.filter((m) => remaining.has(m)).length -
          a.cov.filter((m) => remaining.has(m)).length
      )[0];
    if (!best) break;
    selected.push(best);
    best.cov.forEach((m) => remaining.delete(m));
  }

  const toTerm = (p: Implicant) =>
    [...vars]
      .map((ch, idx) => {
        const bit = varsCount - 1 - idx;
        if ((p.mask >> bit) & 1) return '';
        return ch + ((p.val >> bit) & 1 ? '' : "'");
      })
      .join('') || '1';

  const steps: KMapStep[] = [
    {
      cellHighlights: {},
      formula: '',
      note: `${varsCount} variables (${N} cells) in Gray-code order. Click any cell directly to toggle its minterm, or step through prime implicants.`,
    },
  ];

  const terms: string[] = [];
  selected.forEach((p, idx) => {
    const hl: Record<number, 'op' | 'nw'> = {};
    selected.slice(0, idx).forEach((q) =>
      q.cov.forEach((m) => {
        hl[m] = 'op';
      })
    );
    p.cov.forEach((m) => {
      hl[m] = 'nw';
    });
    const term = toTerm(p);
    terms.push(term);
    steps.push({
      cellHighlights: hl,
      formula: terms.join(' + '),
      note: `Group ${idx + 1}: ${p.cov.length} cell${p.cov.length > 1 ? 's' : ''} (${p.cov.join(
        ', '
      )})${essential.has(p) ? ' — essential prime implicant' : ''}. Common literals yield ${term}.`,
    });
  });

  const allHl: Record<number, 'op' | 'nw'> = {};
  minterms.forEach((m) => {
    allHl[m] = 'op';
  });

  steps.push({
    cellHighlights: allHl,
    formula: terms.length ? terms.join(' + ') : '0',
    note: minterms.length
      ? `Minimal SOP: F = ${terms.join(' + ')} (${selected.length} group${
          selected.length > 1 ? 's' : ''
        } covering ${minterms.length} minterms).`
      : 'All cells are 0, so F = 0.',
  });

  return { ones, steps };
}

export const KMapModule: React.FC<{ module: ModuleDefinition }> = ({ module }) => {
  const [varsCount, setVarsCount] = useState<KMapVars>(4);
  const [inputStr, setInputStr] = useState(DEFAULT_MINTERMS[4]);
  const [error, setError] = useState('');
  const [ones, setOnes] = useState<Set<number>>(new Set());
  const [hoverMinterm, setHoverMinterm] = useState<number | null>(null);

  const player = useStepPlayer<KMapStep>([]);

  const run = (vc: KMapVars = varsCount, raw = inputStr) => {
    const N = 1 << vc;
    const parsed = [...new Set(raw.split(/[,\s]+/).filter(Boolean).map(Number))].sort(
      (a, b) => a - b
    );
    if (raw.trim() && parsed.some((m) => !Number.isInteger(m) || m < 0 || m >= N)) {
      setError(`Enter minterm numbers from 0 to ${N - 1}, e.g., 0,1,5.`);
      return;
    }
    setError('');
    const { ones: nextOnes, steps } = solveKMap(vc, parsed);
    setOnes(nextOnes);
    player.loadSteps(steps);
  };

  useEffect(() => {
    run(4, DEFAULT_MINTERMS[4]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleCell = (m: number) => {
    const next = new Set(ones);
    if (next.has(m)) next.delete(m);
    else next.add(m);
    const sorted = [...next].sort((a, b) => a - b);
    const nextStr = sorted.join(',');
    setInputStr(nextStr);
    const { ones: updatedOnes, steps } = solveKMap(varsCount, sorted);
    setOnes(updatedOnes);
    player.loadSteps(steps, Math.max(0, steps.length - 1));
  };

  const gray = (b: number) => (b === 1 ? ['0', '1'] : ['00', '01', '11', '10']);
  const current = player.currentStep;

  const renderGrid = (prefixBit: string, rowLabels: string[], colLabels: string[], rowHdr: string, colHdr: string) => (
    <table className={`dstl-table bg-[var(--bg-surface)] ${varsCount === 5 ? 'compact' : ''}`}>
      <thead>
        <tr>
          <th>
            {rowHdr} \ {colHdr}
          </th>
          {colLabels.map((c) => (
            <th key={c}>{c}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rowLabels.map((r) => (
          <tr key={r}>
            <th>{r}</th>
            {colLabels.map((c) => {
              const m = parseInt(prefixBit + r + c, 2);
              const isOne = ones.has(m);
              const hl = current?.cellHighlights[m];
              let cls = '';
              if (hl === 'nw') {
                cls = 'cell-reveal bg-[var(--warn-soft)] text-[var(--warn-text)] font-semibold';
              } else if (hl === 'op') {
                cls = 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold';
              }
              return (
                <td
                  key={c}
                  onClick={() => handleToggleCell(m)}
                  onMouseEnter={() => setHoverMinterm(m)}
                  onMouseLeave={() => setHoverMinterm(null)}
                  title={`Toggle minterm m${m}`}
                  className={`cursor-pointer select-none ${cls}`}
                >
                  <div className={`text-sm sm:text-base ${isOne ? 'font-bold' : 'text-[var(--text-muted)]'}`}>
                    {isOne ? '1' : '0'}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">m{m}</div>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );

  const presets = [
    {
      label: '4 variables: Σm(0,1,2,5,8,9,10)',
      apply: () => {
        setVarsCount(4);
        setInputStr('0,1,2,5,8,9,10');
        run(4, '0,1,2,5,8,9,10');
      },
    },
    {
      label: '5 variables: Σm(0,1,2,5,8,9,10,16,17,20,24,25)',
      apply: () => {
        setVarsCount(5);
        const s = DEFAULT_MINTERMS[5];
        setInputStr(s);
        run(5, s);
      },
    },
    {
      label: '3 variables: Σm(1,3,5,6,7)',
      apply: () => {
        setVarsCount(3);
        setInputStr('1,3,5,6,7');
        run(3, '1,3,5,6,7');
      },
    },
    {
      label: '4 variables: Σm(0,2,5,7,8,10,13,15)',
      apply: () => {
        setVarsCount(4);
        setInputStr('0,2,5,7,8,10,13,15');
        run(4, '0,2,5,7,8,10,13,15');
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
      givenSummary={`${varsCount} variables (${'ABCDE'.slice(0, varsCount)}), Σm(${inputStr || 'none'})`}
      onStepChange={player.goToStep}
      onTogglePlay={player.togglePlay}
      onSpeedChange={player.setSpeed}
      controls={
        <>
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
              Number of Variables
            </span>
            <div className="flex gap-1.5">
              {([2, 3, 4, 5] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setVarsCount(k);
                    setInputStr(DEFAULT_MINTERMS[k]);
                    run(k, DEFAULT_MINTERMS[k]);
                  }}
                  className={`font-mono-tabular flex-1 rounded-lg border px-3 py-1.5 text-sm font-medium cursor-pointer ${
                    varsCount === k
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="km-input" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Minterms Σm (0 to {(1 << varsCount) - 1})
            </label>
            <input
              id="km-input"
              type="text"
              value={inputStr}
              onChange={(e) => {
                setInputStr(e.target.value);
                setError('');
              }}
              placeholder="e.g., 0,1,2,5,8,9,10"
              className="font-mono-tabular w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
            />
          </div>

          <button
            type="button"
            onClick={() => run()}
            className="w-full rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:opacity-95 cursor-pointer"
          >
            Simplify K-Map
          </button>
          <p className="text-xs text-[var(--text-muted)]">
            Interactive map: click any cell to toggle 0 / 1 directly.
          </p>
        </>
      }
      stage={
        <div className="flex flex-col items-center gap-3">
          <div className="font-mono-tabular text-xs text-[var(--text-muted)]">
            {hoverMinterm !== null
              ? `m${hoverMinterm} = ${hoverMinterm.toString(2).padStart(varsCount, '0')}`
              : varsCount === 5
              ? '5-Variable Gray-code K-Map (Planes A = 0 and A = 1)'
              : 'Gray-code K-Map Grid'}
          </div>

          {varsCount === 5 ? (
            <div className="flex flex-wrap items-start justify-center gap-5">
              <div className="flex flex-col items-center gap-1.5">
                <span className="font-mono-tabular text-xs font-semibold text-[var(--text-muted)]">
                  A = 0 (m₀–m₁₅)
                </span>
                {renderGrid('0', gray(2), gray(2), 'BC', 'DE')}
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <span className="font-mono-tabular text-xs font-semibold text-[var(--text-muted)]">
                  A = 1 (m₁₆–m₃₁)
                </span>
                {renderGrid('1', gray(2), gray(2), 'BC', 'DE')}
              </div>
            </div>
          ) : (
            (() => {
              const rb = varsCount > 2 ? 2 : 1;
              const cb = varsCount - rb;
              return renderGrid(
                '',
                gray(rb),
                gray(cb),
                'ABCD'.slice(0, rb),
                'ABCD'.slice(rb, varsCount)
              );
            })()
          )}
        </div>
      }
      summary={
        current?.formula && (
          <div className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)]">
            F = {current.formula}
          </div>
        )
      }
    />
  );
};
