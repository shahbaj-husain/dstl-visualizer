import React, { useEffect, useState } from 'react';
import type { BaseStep, ModuleDefinition } from '../../types/dstl';
import { ModuleFrame } from '../../components/ModuleFrame';
import { useStepPlayer } from '../../hooks/useStepPlayer';

type CellHighlight = 'op' | 'nw' | 'bad';

interface RelationStep extends BaseStep {
  matrix: number[][];
  highlights: Record<string, CellHighlight>;
}

function makeChainMatrix(size: number): number[][] {
  return Array.from({ length: size }, (_, a) =>
    Array.from({ length: size }, (_, b) => (b === a + 1 ? 1 : 0))
  );
}

function makeIdentityMatrix(size: number): number[][] {
  return Array.from({ length: size }, (_, a) =>
    Array.from({ length: size }, (_, b) => (a === b ? 1 : 0))
  );
}

function buildPropertySteps(M: number[][]): RelationStep[] {
  const n = M.length;
  const pairs: [number, number][] = [];
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) pairs.push([a, b]);
  }
  const key = (a: number, b: number) => `${a},${b}`;
  const fmt = (p: [number, number]) => `(${p[0] + 1},${p[1] + 1})`;
  const steps: RelationStep[] = [];

  const pushStep = (
    opCells: [number, number][],
    badCells: [number, number][],
    note: string
  ) => {
    const highlights: Record<string, CellHighlight> = {};
    opCells.forEach(([a, b]) => {
      highlights[key(a, b)] = 'op';
    });
    badCells.forEach(([a, b]) => {
      highlights[key(a, b)] = 'bad';
    });
    steps.push({ matrix: M.map((r) => [...r]), highlights, note });
  };

  const ones = pairs.filter(([a, b]) => M[a][b] === 1);
  steps.push({
    matrix: M.map((r) => [...r]),
    highlights: {},
    note: 'M[a][b] = 1 means a R b. We inspect Reflexive, Symmetric, Antisymmetric, and Transitive properties one at a time.',
  });

  // Reflexive
  const diag = pairs.filter(([a, b]) => a === b);
  const diagMissing = diag.filter(([a, b]) => M[a][b] === 0);
  const isRef = diagMissing.length === 0;
  pushStep(
    diag,
    diagMissing,
    isRef
      ? 'Reflexive: every diagonal entry (a,a) is 1.'
      : `Not reflexive: missing diagonal entries ${diagMissing.map(fmt).join(', ')}.`
  );

  // Symmetric
  const symMissing = ones.filter(([a, b]) => M[b][a] === 0);
  const isSym = symMissing.length === 0;
  pushStep(
    ones,
    symMissing.flatMap(([a, b]) => [
      [a, b] as [number, number],
      [b, a] as [number, number],
    ]),
    isSym
      ? 'Symmetric: every (a,b) ∈ R also has (b,a) ∈ R.'
      : `Not symmetric: ${fmt(symMissing[0])} ∈ R, but ${fmt([symMissing[0][1], symMissing[0][0]])} ∉ R.`
  );

  // Antisymmetric
  const antiFail = ones.filter(([a, b]) => a < b && M[b][a] === 1);
  const isAnti = antiFail.length === 0;
  pushStep(
    ones,
    antiFail.flatMap(([a, b]) => [
      [a, b] as [number, number],
      [b, a] as [number, number],
    ]),
    isAnti
      ? 'Antisymmetric: no two distinct elements satisfy both a R b and b R a.'
      : `Not antisymmetric: both ${fmt(antiFail[0])} and ${fmt([antiFail[0][1], antiFail[0][0]])} belong to R with distinct elements.`
  );

  // Transitive
  let transFail: [number, number, number] | null = null;
  for (const [a, b] of ones) {
    for (let c = 0; c < n; c++) {
      if (M[b][c] === 1 && M[a][c] === 0) {
        transFail = [a, b, c];
        break;
      }
    }
    if (transFail) break;
  }
  const isTrans = transFail === null;
  pushStep(
    transFail ? [[transFail[0], transFail[1]], [transFail[1], transFail[2]]] : ones,
    transFail ? [[transFail[0], transFail[2]]] : [],
    transFail === null
      ? 'Transitive: whenever (a,b) and (b,c) are in R, (a,c) is also in R.'
      : `Not transitive: ${fmt([transFail[0], transFail[1]])} and ${fmt([transFail[1], transFail[2]])} ∈ R, but ${fmt([transFail[0], transFail[2]])} ∉ R.`
  );

  const summary =
    isRef && isSym && isTrans
      ? 'an equivalence relation (reflexive, symmetric, transitive).'
      : isRef && isAnti && isTrans
      ? 'a partial order (reflexive, antisymmetric, transitive).'
      : `reflexive: ${isRef ? 'yes' : 'no'}, symmetric: ${isSym ? 'yes' : 'no'}, antisymmetric: ${isAnti ? 'yes' : 'no'}, transitive: ${isTrans ? 'yes' : 'no'}.`;

  steps.push({
    matrix: M.map((r) => [...r]),
    highlights: {},
    note: `Conclusion: R is ${summary}`,
  });

  return steps;
}

function buildWarshallSteps(M: number[][]): RelationStep[] {
  const n = M.length;
  const C = M.map((r) => [...r]);
  const steps: RelationStep[] = [
    {
      matrix: C.map((r) => [...r]),
      highlights: {},
      note: 'Warshall’s Algorithm: for each intermediate element k, if a → k and k → b exist, add (a, b).',
    },
  ];

  for (let k = 0; k < n; k++) {
    const added: [number, number][] = [];
    const highlights: Record<string, CellHighlight> = {};

    for (let t = 0; t < n; t++) {
      highlights[`${t},${k}`] = 'op';
      highlights[`${k},${t}`] = 'op';
    }

    for (let a = 0; a < n; a++) {
      for (let b = 0; b < n; b++) {
        if (C[a][k] === 1 && C[k][b] === 1 && C[a][b] === 0) {
          C[a][b] = 1;
          added.push([a, b]);
          highlights[`${a},${b}`] = 'nw';
        }
      }
    }

    const addedText = added.length
      ? added.map(([a, b]) => `${a + 1}→${k + 1}→${b + 1} adds (${a + 1},${b + 1})`).join('; ') + '.'
      : 'no new pairs added.';

    steps.push({
      matrix: C.map((r) => [...r]),
      highlights,
      note: `Intermediate k = ${k + 1}: ${addedText}${k === n - 1 ? ' This final matrix is the transitive closure R⁺.' : ''}`,
    });
  }

  return steps;
}

export const RelationsModule: React.FC<{ module: ModuleDefinition }> = ({ module }) => {
  const [size, setSize] = useState(4);
  const [matrix, setMatrix] = useState<number[][]>(() => makeChainMatrix(4));
  const [isEditing, setIsEditing] = useState(true);
  const [mode, setMode] = useState<'props' | 'warshall'>('props');
  const [hoverCell, setHoverCell] = useState<[number, number] | null>(null);

  const player = useStepPlayer<RelationStep>([
    {
      matrix: makeChainMatrix(4),
      highlights: {},
      note: 'Click cells to toggle 0 or 1 (1 means a R b), then choose Check Properties or Warshall Closure.',
    },
  ]);

  useEffect(() => {
    if (isEditing) {
      player.loadSteps([
        {
          matrix,
          highlights: {},
          note: 'Click any cell to toggle (a, b) between 0 and 1, then run Check Properties or Warshall Closure.',
        },
      ]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matrix, isEditing]);

  const handleResize = (nextSize: number) => {
    setSize(nextSize);
    setIsEditing(true);
    setMatrix(makeChainMatrix(nextSize));
  };

  const toggleCell = (r: number, c: number) => {
    if (!isEditing) setIsEditing(true);
    setMatrix((prev) =>
      prev.map((row, ri) => row.map((v, ci) => (ri === r && ci === c ? v ^ 1 : v)))
    );
  };

  const runAnalysis = (kind: 'props' | 'warshall', customMatrix?: number[][]) => {
    const target = customMatrix ?? matrix;
    setMode(kind);
    setIsEditing(false);
    player.loadSteps(kind === 'props' ? buildPropertySteps(target) : buildWarshallSteps(target));
  };

  const activeMatrix = isEditing ? matrix : player.currentStep?.matrix ?? matrix;
  const highlights = isEditing ? {} : player.currentStep?.highlights ?? {};

  const presets = [
    {
      label: 'Equivalence relation on {1, 2, 3}',
      apply: () => {
        const m = [
          [1, 1, 0],
          [1, 1, 0],
          [0, 0, 1],
        ];
        setSize(3);
        setMatrix(m);
        runAnalysis('props', m);
      },
    },
    {
      label: 'Divisibility on {1, 2, 3, 4} (Partial Order)',
      apply: () => {
        const m = [
          [1, 1, 1, 1],
          [0, 1, 0, 1],
          [0, 0, 1, 0],
          [0, 0, 0, 1],
        ];
        setSize(4);
        setMatrix(m);
        runAnalysis('props', m);
      },
    },
    {
      label: 'Chain {(1,2), (2,3)} — Warshall Closure',
      apply: () => {
        const m = [
          [0, 1, 0],
          [0, 0, 1],
          [0, 0, 0],
        ];
        setSize(3);
        setMatrix(m);
        runAnalysis('warshall', m);
      },
    },
  ];

  const relationPairs = activeMatrix
    .flatMap((row, r) => row.map((v, c) => (v ? `(${r + 1},${c + 1})` : null)))
    .filter(Boolean);

  return (
    <ModuleFrame
      module={module}
      presets={presets}
      steps={player.steps}
      stepIndex={player.stepIndex}
      isPlaying={player.isPlaying}
      speed={player.speed}
      givenSummary={`Set A = {1..${size}}, R = {${relationPairs.join(', ') || '∅'}}`}
      onStepChange={player.goToStep}
      onTogglePlay={player.togglePlay}
      onSpeedChange={player.setSpeed}
      controls={
        <>
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
              Set Size |A|
            </span>
            <div className="grid grid-cols-6 gap-1.5">
              {[3, 4, 5, 6, 7, 8].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleResize(k)}
                  className={`font-mono-tabular flex-1 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                    size === k
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-canvas)]'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
              Quick Matrix Templates
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setIsEditing(true);
                  setMatrix(makeIdentityMatrix(size));
                }}
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] cursor-pointer"
              >
                Identity
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsEditing(true);
                  setMatrix(makeChainMatrix(size));
                }}
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] cursor-pointer"
              >
                Chain
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsEditing(true);
                  setMatrix(Array.from({ length: size }, () => Array(size).fill(0)));
                }}
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={() => runAnalysis('props')}
              className={`w-full rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                !isEditing && mode === 'props'
                  ? 'bg-[var(--accent)] text-white'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)]'
              }`}
            >
              Check Relation Properties
            </button>
            <button
              type="button"
              onClick={() => runAnalysis('warshall')}
              className={`w-full rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                !isEditing && mode === 'warshall'
                  ? 'bg-[var(--accent)] text-white'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)]'
              }`}
            >
              Run Warshall Closure
            </button>
            {!isEditing && (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Back to Edit Matrix
              </button>
            )}
          </div>
        </>
      }
      stage={
        <div className="flex flex-col items-center gap-3">
          <div className="text-xs font-medium text-[var(--text-muted)]">
            {isEditing
              ? 'Interactive Mode — click any cell to toggle 0 / 1'
              : hoverCell
              ? `Inspecting pair (${hoverCell[0] + 1}, ${hoverCell[1] + 1}) = ${activeMatrix[hoverCell[0]][hoverCell[1]]}`
              : mode === 'warshall'
              ? 'Warshall Transitive Closure Matrix'
              : 'Relation Matrix M[a][b]'}
          </div>
          <div className="max-w-full overflow-x-auto">
            <table
              className={`dstl-table bg-[var(--bg-surface)] ${size > 5 ? 'compact' : ''}`}
            >
            <thead>
              <tr>
                <th>R</th>
                {activeMatrix.map((_, c) => (
                  <th
                    key={c}
                    className={
                      hoverCell && hoverCell[1] === c ? 'text-[var(--accent)]!' : undefined
                    }
                  >
                    {c + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {activeMatrix.map((row, r) => (
                <tr key={r}>
                  <th
                    className={
                      hoverCell && hoverCell[0] === r ? 'text-[var(--accent)]!' : undefined
                    }
                  >
                    {r + 1}
                  </th>
                  {row.map((val, c) => {
                    const hl = highlights[`${r},${c}`];
                    const isHoverCross =
                      hoverCell && (hoverCell[0] === r || hoverCell[1] === c);
                    let cellCls = '';
                    if (hl === 'nw') {
                      cellCls = 'cell-reveal bg-[var(--warn-soft)] text-[var(--warn-text)] font-semibold';
                    } else if (hl === 'bad') {
                      cellCls = 'cell-reveal bg-[var(--bad)] text-white font-semibold';
                    } else if (hl === 'op') {
                      cellCls = 'bg-[var(--accent-soft)] text-[var(--accent)]';
                    } else if (isHoverCross) {
                      cellCls = 'bg-[var(--bg-subtle)]';
                    }

                    return (
                      <td
                        key={c}
                        onClick={() => toggleCell(r, c)}
                        onMouseEnter={() => setHoverCell([r, c])}
                        onMouseLeave={() => setHoverCell(null)}
                        title={`Pair (${r + 1}, ${c + 1})`}
                        className={`cursor-pointer select-none ${cellCls} ${
                          val === 1 && !hl ? 'font-semibold text-[var(--text-primary)]' : ''
                        } ${val === 0 && !hl ? 'text-[var(--text-muted)]' : ''}`}
                      >
                        {val}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      }
      summary={
        <div className="font-mono-tabular flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-[var(--text-muted)]">Pairs in R:</span>
          <span>{relationPairs.length ? `{ ${relationPairs.join(', ')} }` : '∅ (Empty relation)'}</span>
        </div>
      }
    />
  );
};
