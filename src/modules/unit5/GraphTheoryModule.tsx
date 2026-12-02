import React, { useEffect, useState } from 'react';
import type { BaseStep, ModuleDefinition, NodeState } from '../../types/dstl';
import { InteractiveGraphCanvas, type GraphRenderEdge } from '../../components/InteractiveGraphCanvas';
import { ModuleFrame } from '../../components/ModuleFrame';
import { useStepPlayer } from '../../hooks/useStepPlayer';
import { circularLayout, parseUndirectedGraph } from '../../utils/graphParser';

const PALETTE = [
  '#e11d48',
  '#2563eb',
  '#059669',
  '#d97706',
  '#7c3aed',
  '#0891b2',
  '#65a30d',
  '#db2777',
  '#0d9488',
  '#ea580c',
  '#4f46e5',
  '#475569',
];

interface GraphTheoryStep extends BaseStep {
  nodeStates: Record<string, NodeState>;
  fillColors: Record<string, string>;
  nodeLabels: Record<string, string>;
  highlightEdges: string[];
  tourPath?: string[];
}

function buildGraphTheorySteps(
  verticesRaw: string[],
  edges: [string, string][],
  mode: 0 | 1 | 2
): { steps: GraphTheoryStep[]; sortedVertices: string[]; err?: string } {
  if (!edges.length || (mode === 2 && verticesRaw.some((v) => !edges.some((e) => e.includes(v))))) {
    return {
      steps: [],
      sortedVertices: verticesRaw,
      err: edges.length
        ? 'For an Euler path every vertex must have degree ≥ 1. Connect or remove isolated vertices.'
        : 'Add at least one edge first.',
    };
  }

  const V = [...verticesRaw].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const adj: Record<string, string[]> = {};
  const deg: Record<string, string> = {};
  V.forEach((v) => {
    adj[v] = [];
  });
  edges.forEach(([a, b]) => {
    if (!adj[a].includes(b)) {
      adj[a].push(b);
      adj[b].push(a);
    }
  });
  V.forEach((v) => {
    deg[v] = `d=${adj[v].length}`;
  });

  const steps: GraphTheoryStep[] = [];
  const colorIdx: Record<string, number> = {};
  const mapFills = () => {
    const f: Record<string, string> = {};
    for (const [k, idx] of Object.entries(colorIdx)) {
      f[k] = PALETTE[idx % PALETTE.length];
    }
    return f;
  };

  if (mode === 0) {
    steps.push({
      nodeStates: {},
      fillColors: {},
      nodeLabels: deg,
      highlightEdges: [],
      note: 'Greedy Welch–Powell colouring: sort vertices by descending degree and assign the lowest unused colour.',
    });

    V.slice()
      .sort((a, b) => adj[b].length - adj[a].length)
      .forEach((v) => {
        const used = new Set(
          adj[v].filter((u) => colorIdx[u] !== undefined).map((u) => colorIdx[u])
        );
        let c = 0;
        while (used.has(c)) c++;
        colorIdx[v] = c;
        steps.push({
          nodeStates: { [v]: 'new' },
          fillColors: mapFills(),
          nodeLabels: deg,
          highlightEdges: [],
          note: `Vertex ${v} (degree ${adj[v].length}): neighbours use ${
            used.size ? [...used].map((x) => `C${x + 1}`).join(', ') : 'none'
          } → assign Colour ${c + 1}.`,
        });
      });

    const total = Math.max(...Object.values(colorIdx)) + 1;
    steps.push({
      nodeStates: {},
      fillColors: mapFills(),
      nodeLabels: deg,
      highlightEdges: [],
      note: `Coloured with ${total} colour${total > 1 ? 's' : ''}. Chromatic number χ(G) ≤ ${total}.`,
    });
  } else if (mode === 1) {
    let oddEdge: [string, string] | null = null;
    for (const start of V) {
      if (colorIdx[start] !== undefined) continue;
      colorIdx[start] = 0;
      const queue = [start];
      steps.push({
        nodeStates: { [start]: 'new' },
        fillColors: mapFills(),
        nodeLabels: {},
        highlightEdges: [],
        note: `Start component at ${start}: place in Set 1 (Colour 1).`,
      });
      while (queue.length && !oddEdge) {
        const v = queue.shift()!;
        for (const u of adj[v]) {
          if (colorIdx[u] === undefined) {
            colorIdx[u] = 1 - colorIdx[v];
            queue.push(u);
            steps.push({
              nodeStates: { [u]: 'new' },
              fillColors: mapFills(),
              nodeLabels: {},
              highlightEdges: [],
              note: `${u} is adjacent to ${v}, so place ${u} in Set ${colorIdx[u] + 1}.`,
            });
          } else if (colorIdx[u] === colorIdx[v]) {
            oddEdge = [v, u];
            break;
          }
        }
      }
      if (oddEdge) break;
    }

    steps.push(
      oddEdge
        ? {
            nodeStates: { [oddEdge[0]]: 'bad', [oddEdge[1]]: 'bad' },
            fillColors: mapFills(),
            nodeLabels: {},
            highlightEdges: [`${oddEdge[0]}|${oddEdge[1]}`, `${oddEdge[1]}|${oddEdge[0]}`],
            note: `Conflict: ${oddEdge[0]} and ${oddEdge[1]} share an edge within the same set (odd cycle detected). Not bipartite.`,
          }
        : {
            nodeStates: {},
            fillColors: mapFills(),
            nodeLabels: {},
            highlightEdges: [],
            note: 'Every edge bridges Set 1 and Set 2 — graph is bipartite (2-colourable, no odd cycles).',
          }
    );
  } else {
    const oddVerts = V.filter((v) => adj[v].length % 2 === 1);
    const seen = new Set<string>([V[0]]);
    const stack = [V[0]];
    while (stack.length) {
      const v = stack.pop()!;
      adj[v].forEach((u) => {
        if (!seen.has(u)) {
          seen.add(u);
          stack.push(u);
        }
      });
    }
    const connected = seen.size === V.length;

    steps.push({
      nodeStates: {},
      fillColors: {},
      nodeLabels: deg,
      highlightEdges: [],
      note: 'An Euler path traverses every edge once. Connected graphs need 0 odd vertices (circuit) or 2 odd vertices (open path).',
    });

    const oddStates: Record<string, NodeState> = {};
    oddVerts.forEach((v) => {
      oddStates[v] = 'bad';
    });

    steps.push({
      nodeStates: oddStates,
      fillColors: {},
      nodeLabels: deg,
      highlightEdges: [],
      note: `Odd-degree vertices: ${oddVerts.length ? oddVerts.join(', ') : 'none'}. ${
        !connected
          ? 'Graph is disconnected — no Euler path.'
          : oddVerts.length === 0
          ? 'All degrees even — Euler circuit exists.'
          : oddVerts.length === 2
          ? 'Exactly two odd vertices — Euler path exists between them.'
          : 'More than two odd vertices — no Euler path or circuit.'
      }`,
    });

    if (connected && oddVerts.length <= 2) {
      const pool: Record<string, string[]> = {};
      V.forEach((v) => {
        pool[v] = [...adj[v]];
      });
      const start = oddVerts[0] || V[0];
      const st = [start];
      const path: string[] = [];
      while (st.length) {
        const v = st[st.length - 1];
        if (pool[v].length) {
          const u = pool[v].pop()!;
          pool[u].splice(pool[u].indexOf(v), 1);
          st.push(u);
        } else {
          path.push(st.pop()!);
        }
      }
      path.reverse();
      steps.push({
        nodeStates: { [start]: 'ok' },
        fillColors: {},
        nodeLabels: deg,
        highlightEdges: [],
        tourPath: path,
        note: `Euler ${oddVerts.length ? 'path' : 'circuit'}: ${path.join(' → ')}.`,
      });
    }
  }

  return { steps, sortedVertices: V };
}

export const GraphTheoryModule: React.FC<{ module: ModuleDefinition }> = ({ module }) => {
  const [edgeStr, setEdgeStr] = useState('1-2,2-3,3-4,4-1,1-3');
  const [mode, setMode] = useState<0 | 1 | 2>(0);
  const [error, setError] = useState('');
  const [vertices, setVertices] = useState<string[]>(['1', '2', '3', '4']);
  const [edges, setEdges] = useState<[string, string][]>([
    ['1', '2'],
    ['2', '3'],
    ['3', '4'],
    ['4', '1'],
    ['1', '3'],
  ]);
  const [positions, setPositions] = useState<Record<string, [number, number]>>(() =>
    circularLayout(['1', '2', '3', '4'])
  );

  const player = useStepPlayer<GraphTheoryStep>([]);

  const run = (raw = edgeStr, targetMode: 0 | 1 | 2 = mode) => {
    setMode(targetMode);
    const parsed = parseUndirectedGraph(raw, 16);
    if (parsed.err) {
      setError(parsed.err);
      return;
    }
    const res = buildGraphTheorySteps(parsed.vertices, parsed.edges, targetMode);
    if (res.err) {
      setError(res.err);
      return;
    }
    setError('');
    setVertices(res.sortedVertices);
    setEdges(parsed.edges);
    setPositions((prev) => {
      const defaults = circularLayout(res.sortedVertices);
      const next: Record<string, [number, number]> = {};
      res.sortedVertices.forEach((v) => {
        next[v] = prev[v] || defaults[v];
      });
      return next;
    });
    player.loadSteps(res.steps);
  };

  useEffect(() => {
    run('1-2,2-3,3-4,4-1,1-3', 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const serializeAndRun = (nextV: string[], nextE: [string, string][]) => {
    const isolated = nextV.filter((v) => !nextE.some(([a, b]) => a === v || b === v));
    const str = [...nextE.map(([a, b]) => `${a}-${b}`), ...isolated].join(',');
    setEdgeStr(str);
    run(str, mode);
  };

  const current = player.currentStep;
  const renderEdges: GraphRenderEdge[] = edges.map(([a, b]) => ({
    a,
    b,
    state: current?.highlightEdges.includes(`${a}|${b}`) ? 'rejected' : 'default',
  }));

  const presets = [
    {
      label: 'K₄ complete graph (4 colours)',
      apply: () => {
        const s = '1-2,1-3,1-4,2-3,2-4,3-4';
        setEdgeStr(s);
        setPositions(circularLayout(['1', '2', '3', '4']));
        run(s, 0);
      },
    },
    {
      label: 'Odd cycle C₅ (Not bipartite)',
      apply: () => {
        const s = '1-2,2-3,3-4,4-5,5-1';
        setEdgeStr(s);
        setPositions(circularLayout(['1', '2', '3', '4', '5']));
        run(s, 1);
      },
    },
    {
      label: 'House graph (Euler path)',
      apply: () => {
        const s = '1-2,2-3,3-4,4-1,3-5,4-5';
        setEdgeStr(s);
        setPositions(circularLayout(['1', '2', '3', '4', '5']));
        run(s, 2);
      },
    },
  ];

  const modeLabels = ['Greedy Colouring', 'Bipartite Check', 'Euler Path / Circuit'] as const;

  return (
    <ModuleFrame
      module={module}
      presets={presets}
      error={error}
      steps={player.steps}
      stepIndex={player.stepIndex}
      isPlaying={player.isPlaying}
      speed={player.speed}
      givenSummary={`Edges: ${edgeStr}, Check: ${modeLabels[mode]}`}
      onStepChange={player.goToStep}
      onTogglePlay={player.togglePlay}
      onSpeedChange={player.setSpeed}
      controls={
        <>
          <div>
            <label htmlFor="gth-edges" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Undirected Edges
            </label>
            <input
              id="gth-edges"
              type="text"
              value={edgeStr}
              onChange={(e) => {
                setEdgeStr(e.target.value);
                setError('');
              }}
              className="font-mono-tabular w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="flex flex-col gap-2">
            {([0, 1, 2] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => run(edgeStr, m)}
                className={`w-full rounded-lg px-3.5 py-2 text-sm font-semibold cursor-pointer ${
                  mode === m
                    ? 'bg-[var(--accent)] text-white'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                }`}
              >
                {modeLabels[m]}
              </button>
            ))}
          </div>
        </>
      }
      stage={
        <InteractiveGraphCanvas
          vertices={vertices}
          edges={renderEdges}
          positions={positions}
          onPositionsChange={setPositions}
          nodeStates={current?.nodeStates || {}}
          nodeFillColors={current?.fillColors || {}}
          nodeLabels={current?.nodeLabels || {}}
          tourPath={current?.tourPath}
          speed={player.speed}
          editable
          width={vertices.length > 9 ? 540 : 440}
          height={vertices.length > 9 ? 360 : 310}
          maxVertices={16}
          onAddVertex={(id, pos) => {
            setPositions((p) => ({ ...p, [id]: pos }));
            serializeAndRun([...vertices, id], edges);
          }}
          onToggleEdge={(a, b) => {
            const existsIdx = edges.findIndex(
              ([x, y]) => (x === a && y === b) || (x === b && y === a)
            );
            const nextE =
              existsIdx >= 0 ? edges.filter((_, idx) => idx !== existsIdx) : [...edges, [a, b] as [string, string]];
            serializeAndRun(vertices, nextE);
          }}
          onDeleteVertex={(id) => {
            serializeAndRun(
              vertices.filter((v) => v !== id),
              edges.filter(([a, b]) => a !== id && b !== id)
            );
          }}
          onDeleteEdge={(a, b) => {
            serializeAndRun(
              vertices,
              edges.filter(([x, y]) => !((x === a && y === b) || (x === b && y === a)))
            );
          }}
          ariaLabel="Graph colouring, bipartite and Euler canvas"
        />
      }
    />
  );
};
