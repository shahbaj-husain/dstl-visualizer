import React, { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { BaseStep, DirectedWeightedEdge, ModuleDefinition, NodeState } from '../../types/dstl';
import { InteractiveGraphCanvas, type GraphRenderEdge } from '../../components/InteractiveGraphCanvas';
import { ModuleFrame } from '../../components/ModuleFrame';
import { useStepPlayer } from '../../hooks/useStepPlayer';
import { formatInfinite } from '../../utils/mathFormat';

interface FwStep extends BaseStep {
  matrix: number[][];
  ids: string[];
  stage: number;
  k: string | null;
  i: string | null;
  j: string | null;
  changed: { i: string; j: string } | null;
}

const NOTEBOOK_VERTICES = ['1', '2', '3', '4'];
const NOTEBOOK_POSITIONS: Record<string, [number, number]> = {
  '1': [110, 72],
  '2': [110, 232],
  '3': [320, 232],
  '4': [320, 72],
};
const NOTEBOOK_EDGES: DirectedWeightedEdge[] = [
  { from: '1', to: '2', w: 2 },
  { from: '1', to: '3', w: 6 },
  { from: '1', to: '4', w: 5 },
  { from: '2', to: '3', w: 3 },
  { from: '3', to: '1', w: 7 },
  { from: '3', to: '4', w: 1 },
  { from: '4', to: '1', w: 4 },
  { from: '4', to: '3', w: 12 },
];

function buildFloydWarshallSteps(
  rawIds: string[],
  edges: DirectedWeightedEdge[]
): FwStep[] {
  const ids = [...rawIds].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const n = ids.length;
  const idxMap = Object.fromEntries(ids.map((id, k) => [id, k]));

  const D: number[][] = Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => (r === c ? 0 : Infinity))
  );
  for (const e of edges) {
    if (e.from in idxMap && e.to in idxMap && Number.isFinite(e.w)) {
      const a = idxMap[e.from];
      const b = idxMap[e.to];
      D[a][b] = Math.min(D[a][b], e.w);
    }
  }

  const steps: FwStep[] = [];
  const push = (
    mat: number[][],
    props: Omit<FwStep, 'matrix' | 'ids'>
  ) => {
    steps.push({
      matrix: mat.map((r) => [...r]),
      ids,
      ...props,
    });
  };

  push(D, {
    stage: 0,
    k: null,
    i: null,
    j: null,
    changed: null,
    note: 'D⁽⁰⁾ initialized: diagonal D[i][i] = 0, directed edges i → j use their weight, missing edges are ∞.',
  });

  let cur = D.map((r) => [...r]);
  for (let k = 0; k < n; k++) {
    const prev = cur.map((r) => [...r]);
    const next = prev.map((r) => [...r]);

    push(next, {
      stage: k + 1,
      k: ids[k],
      i: null,
      j: null,
      changed: null,
      note: `Stage k = ${ids[k]}: test whether routing via ${ids[k]} improves D[i][j].`,
    });

    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i === j || i === k || j === k) continue;
        const oldVal = prev[i][j];
        const left = prev[i][k];
        const right = prev[k][j];
        const via =
          left === Infinity || right === Infinity ? Infinity : left + right;
        const updated = via < oldVal - 1e-10;
        if (updated) next[i][j] = via;

        push(next, {
          stage: k + 1,
          k: ids[k],
          i: ids[i],
          j: ids[j],
          changed: updated ? { i: ids[i], j: ids[j] } : null,
          note: `k=${ids[k]}, pair (${ids[i]}, ${ids[j]}): current ${formatInfinite(
            oldVal
          )} vs ${formatInfinite(left)} + ${formatInfinite(right)} = ${formatInfinite(via)}. ${
            updated ? `Update D[${ids[i]}][${ids[j]}] → ${formatInfinite(via)}.` : 'Keep current.'
          }`,
        });
      }
    }
    cur = next.map((r) => [...r]);
  }

  const neg = ids.filter((_, idx) => cur[idx][idx] < 0);
  push(cur, {
    stage: n,
    k: null,
    i: null,
    j: null,
    changed: null,
    note: neg.length
      ? `Negative cycle detected at vertex ${neg.join(', ')} (D[i][i] < 0).`
      : 'All intermediate vertices processed. Final matrix holds all-pairs shortest directed distances.',
  });

  return steps;
}

export const FloydWarshallModule: React.FC<{ module: ModuleDefinition }> = ({ module }) => {
  const [vertices, setVertices] = useState<string[]>(NOTEBOOK_VERTICES);
  const [positions, setPositions] = useState<Record<string, [number, number]>>(NOTEBOOK_POSITIONS);
  const [edges, setEdges] = useState<DirectedWeightedEdge[]>(NOTEBOOK_EDGES);
  const [error, setError] = useState('');

  const player = useStepPlayer<FwStep>([]);

  const run = (vList = vertices, eList = edges) => {
    if (!vList.length) {
      setError('Add at least one vertex.');
      return;
    }
    setError('');
    player.loadSteps(buildFloydWarshallSteps(vList, eList));
  };

  useEffect(() => {
    run(NOTEBOOK_VERTICES, NOTEBOOK_EDGES);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = player.currentStep;

  const nodeStates: Record<string, NodeState> = {};
  if (current?.k) nodeStates[current.k] = 'new';
  if (current?.i && current.i !== current.k) nodeStates[current.i] = 'cur';
  if (current?.j && current.j !== current.k) nodeStates[current.j] = 'cur';

  const renderEdges: GraphRenderEdge[] = edges.map((e) => {
    const isUpdated =
      current?.changed &&
      ((current.changed.i === e.from && current.changed.j === e.to) ||
        (current.i === e.from && current.k === e.to) ||
        (current.k === e.from && current.j === e.to));
    return {
      a: e.from,
      b: e.to,
      weight: e.w,
      directed: true,
      state: isUpdated ? 'highlight' : 'default',
    };
  });

  const presets = [
    {
      label: 'Notebook example (4 vertices)',
      apply: () => {
        setVertices(NOTEBOOK_VERTICES);
        setPositions(NOTEBOOK_POSITIONS);
        setEdges(NOTEBOOK_EDGES);
        run(NOTEBOOK_VERTICES, NOTEBOOK_EDGES);
      },
    },
    {
      label: '3-vertex cyclic graph',
      apply: () => {
        const v = ['1', '2', '3'];
        const p: Record<string, [number, number]> = {
          '1': [95, 165],
          '2': [220, 65],
          '3': [345, 165],
        };
        const e: DirectedWeightedEdge[] = [
          { from: '1', to: '2', w: 4 },
          { from: '1', to: '3', w: 10 },
          { from: '2', to: '3', w: 3 },
          { from: '3', to: '1', w: 2 },
        ];
        setVertices(v);
        setPositions(p);
        setEdges(e);
        run(v, e);
      },
    },
    {
      label: 'Graph with unreachable pairs',
      apply: () => {
        const v = ['1', '2', '3', '4'];
        const e: DirectedWeightedEdge[] = [
          { from: '1', to: '2', w: 5 },
          { from: '2', to: '3', w: 2 },
          { from: '4', to: '3', w: 1 },
        ];
        setVertices(v);
        setPositions(NOTEBOOK_POSITIONS);
        setEdges(e);
        run(v, e);
      },
    },
  ];

  const ids = current?.ids || vertices;
  const iIdx = current?.i ? ids.indexOf(current.i) : -1;
  const jIdx = current?.j ? ids.indexOf(current.j) : -1;
  const kIdx = current?.k ? ids.indexOf(current.k) : -1;

  return (
    <ModuleFrame
      module={module}
      presets={presets}
      error={error}
      steps={player.steps}
      stepIndex={player.stepIndex}
      isPlaying={player.isPlaying}
      speed={player.speed}
      givenSummary={`${vertices.length} vertices, directed edges: ${edges
        .map((e) => `${e.from}→${e.to}:${e.w}`)
        .join(', ')}`}
      onStepChange={player.goToStep}
      onTogglePlay={player.togglePlay}
      onSpeedChange={player.setSpeed}
      controls={
        <>
          <p className="text-xs leading-relaxed text-[var(--text-muted)]">
            Edit the directed weighted graph directly on the canvas using the toolbar above the
            diagram. Directed edges <code className="font-mono-tabular">1→2</code> and{' '}
            <code className="font-mono-tabular">2→1</code> are independent.
          </p>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => run()}
              className="w-full rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:opacity-95 cursor-pointer"
            >
              Solve Floyd–Warshall
            </button>
            <button
              type="button"
              onClick={() => presets[0].apply()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Starter Example</span>
            </button>
          </div>
        </>
      }
      stage={
        <div className="grid grid-cols-1 items-center gap-6 xl:grid-cols-[minmax(0,1fr)_auto]">
          <InteractiveGraphCanvas
            vertices={vertices}
            edges={renderEdges}
            positions={positions}
            onPositionsChange={setPositions}
            nodeStates={nodeStates}
            editable
            weighted
            directed
            maxVertices={10}
            onAddVertex={(id, pos) => {
              const nextV = [...vertices, id];
              setPositions((p) => ({ ...p, [id]: pos }));
              setVertices(nextV);
              run(nextV, edges);
            }}
            onToggleEdge={(a, b, w) => {
              const existingIdx = edges.findIndex((e) => e.from === a && e.to === b);
              const nextE = [...edges];
              if (existingIdx >= 0) {
                nextE[existingIdx] = { from: a, to: b, w: w ?? 1 };
              } else {
                nextE.push({ from: a, to: b, w: w ?? 1 });
              }
              setEdges(nextE);
              run(vertices, nextE);
            }}
            onDeleteVertex={(id) => {
              const nextV = vertices.filter((v) => v !== id);
              const nextE = edges.filter((e) => e.from !== id && e.to !== id);
              setVertices(nextV);
              setEdges(nextE);
              if (nextV.length) run(nextV, nextE);
            }}
            onDeleteEdge={(a, b) => {
              const nextE = edges.filter((e) => !(e.from === a && e.to === b));
              setEdges(nextE);
              run(vertices, nextE);
            }}
            ariaLabel="Directed weighted graph for Floyd-Warshall"
          />

          {current && (
            <div className="flex flex-col items-center gap-2">
              <div className="font-mono-tabular text-xs font-semibold text-[var(--text-muted)]">
                Distance Matrix D⁽{current.stage}⁾{' '}
                {current.k ? `· k = ${current.k}` : current.stage === 0 ? '· Initial' : '· Final'}
              </div>
              <table className="dstl-table compact bg-[var(--bg-surface)]">
                <thead>
                  <tr>
                    <th>D</th>
                    {ids.map((id, colIdx) => (
                      <th
                        key={id}
                        className={colIdx === kIdx ? 'bg-[var(--accent-soft)]! text-[var(--accent)]!' : undefined}
                      >
                        {id}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {current.matrix.map((row, r) => (
                    <tr key={ids[r]}>
                      <th
                        className={r === kIdx ? 'bg-[var(--accent-soft)]! text-[var(--accent)]!' : undefined}
                      >
                        {ids[r]}
                      </th>
                      {row.map((val, c) => {
                        const isChanged =
                          current.changed?.i === ids[r] && current.changed?.j === ids[c];
                        const isPivot = r === iIdx && c === jIdx;
                        const isLine = r === kIdx || c === kIdx;
                        let cls = '';
                        if (isChanged) {
                          cls = 'cell-reveal bg-[var(--warn-soft)] text-[var(--warn-text)] font-bold';
                        } else if (isPivot) {
                          cls = 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold';
                        } else if (isLine) {
                          cls = 'bg-[var(--bg-subtle)]';
                        }
                        return (
                          <td key={c} className={cls}>
                            {formatInfinite(val)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      }
    />
  );
};
