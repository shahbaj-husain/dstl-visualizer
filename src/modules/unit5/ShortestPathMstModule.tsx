import React, { useEffect, useState } from 'react';
import type { BaseStep, ModuleDefinition, NodeState } from '../../types/dstl';
import { InteractiveGraphCanvas, type GraphRenderEdge } from '../../components/InteractiveGraphCanvas';
import { ModuleFrame } from '../../components/ModuleFrame';
import { useStepPlayer } from '../../hooks/useStepPlayer';
import { circularLayout, parseWeightedGraph } from '../../utils/graphParser';

interface WeightedStep extends BaseStep {
  treeEdgeKeys: string[];
  rejectedEdgeKeys: string[];
  nodeStates: Record<string, NodeState>;
  nodeLabels: Record<string, string>;
}

function buildWeightedSteps(
  vertices: string[],
  edges: [string, string][],
  weights: Record<string, number>,
  start: string,
  algo: 0 | 1 | 2
): WeightedStep[] {
  const findKey = (a: string, b: string) =>
    edges.find(([u, v]) => (u === a && v === b) || (u === b && v === a))!.join('|');
  const weightOf = (a: string, b: string) => weights[findKey(a, b)];

  const adj: Record<string, string[]> = {};
  vertices.forEach((v) => {
    adj[v] = [];
  });
  edges.forEach(([a, b]) => {
    adj[a].push(b);
    adj[b].push(a);
  });

  const steps: WeightedStep[] = [];
  const treeKeys: string[] = [];
  const rejKeys: string[] = [];
  const states: Record<string, NodeState> = {};
  const labels: Record<string, string> = {};

  const snap = (note: string) =>
    steps.push({
      treeEdgeKeys: [...treeKeys],
      rejectedEdgeKeys: [...rejKeys],
      nodeStates: { ...states },
      nodeLabels: { ...labels },
      note,
    });

  if (algo === 0) {
    const dist: Record<string, number> = {};
    const prev: Record<string, string | undefined> = {};
    const done = new Set<string>();
    const fmt = (x: number) => (x === Infinity ? '∞' : String(x));
    const refreshLabels = () => {
      vertices.forEach((v) => {
        labels[v] = fmt(dist[v]);
      });
    };

    vertices.forEach((v) => {
      dist[v] = Infinity;
    });
    dist[start] = 0;
    refreshLabels();
    states[start] = 'new';
    snap(`Dijkstra from ${start}: initialize dist[${start}] = 0 and all others to ∞.`);

    while (done.size < vertices.length) {
      const u = vertices.filter((v) => !done.has(v)).sort((a, b) => dist[a] - dist[b])[0];
      if (!u || dist[u] === Infinity) break;
      done.add(u);
      states[u] = 'cur';

      const relaxed: string[] = [];
      for (const x of adj[u]) {
        if (!done.has(x) && dist[u] + weightOf(u, x) < dist[x]) {
          dist[x] = dist[u] + weightOf(u, x);
          prev[x] = u;
          relaxed.push(`${x} → ${dist[x]}`);
        }
      }
      refreshLabels();
      snap(
        `Finalize ${u} (distance ${dist[u]}). ${
          relaxed.length ? `Relaxed: ${relaxed.join('; ')}.` : 'No shorter paths found.'
        }`
      );
      states[u] = 'ok';
    }

    vertices.forEach((v) => {
      if (prev[v]) treeKeys.push(findKey(v, prev[v]!));
    });

    const pathStr = (v: string) => {
      const p = [v];
      while (prev[p[0]]) p.unshift(prev[p[0]]!);
      return p.join('→');
    };
    snap(
      `Shortest paths complete: ${vertices
        .filter((v) => v !== start)
        .map((v) => (dist[v] === Infinity ? `${v}: ∞` : `${v}: ${dist[v]} (${pathStr(v)})`))
        .join('; ')}.`
    );
  } else if (algo === 1) {
    const parent: Record<string, string> = {};
    vertices.forEach((v) => {
      parent[v] = v;
    });
    const find = (x: string): string => (parent[x] === x ? x : (parent[x] = find(parent[x])));
    const sorted = edges.slice().sort(([a1, b1], [a2, b2]) => weightOf(a1, b1) - weightOf(a2, b2));
    let total = 0;

    snap(
      `Kruskal’s MST: sorted edges — ${sorted
        .map(([a, b]) => `${a}${b}(${weightOf(a, b)})`)
        .join(', ')}.`
    );

    for (const [a, b] of sorted) {
      const key = `${a}|${b}`;
      const w = weightOf(a, b);
      if (find(a) === find(b)) {
        rejKeys.push(key);
        snap(`Edge ${a}–${b} (${w}): forms a cycle — reject.`);
      } else {
        parent[find(a)] = find(b);
        treeKeys.push(key);
        total += w;
        snap(`Edge ${a}–${b} (${w}): connects two components — accept. Weight = ${total}.`);
      }
    }
    snap(
      `Kruskal complete: ${treeKeys.length} edges selected${
        treeKeys.length < vertices.length - 1 ? ' (spanning forest)' : ''
      }. Total MST weight = ${total}.`
    );
  } else {
    const inTree = new Set<string>([start]);
    states[start] = 'ok';
    let total = 0;
    snap(`Prim’s MST starting at ${start}: repeatedly add the cheapest crossing edge.`);

    while (inTree.size < vertices.length) {
      const crossing = edges.filter(([x, y]) => inTree.has(x) !== inTree.has(y));
      if (!crossing.length) break;
      const best = crossing.reduce((minE, e) =>
        weightOf(e[0], e[1]) < weightOf(minE[0], minE[1]) ? e : minE
      );
      const nextV = inTree.has(best[0]) ? best[1] : best[0];
      inTree.add(nextV);
      treeKeys.push(`${best[0]}|${best[1]}`);
      total += weightOf(best[0], best[1]);
      inTree.forEach((v) => {
        states[v] = 'ok';
      });
      states[nextV] = 'new';
      snap(
        `Cheapest frontier edge is ${best[0]}–${best[1]} (${weightOf(
          best[0],
          best[1]
        )}). Add ${nextV}. Total = ${total}.`
      );
    }

    inTree.forEach((v) => {
      states[v] = 'ok';
    });
    snap(`Prim complete: minimum spanning tree total weight = ${total}.`);
  }

  return steps;
}

export const ShortestPathMstModule: React.FC<{ module: ModuleDefinition }> = ({ module }) => {
  const [edgeStr, setEdgeStr] = useState('A-B:4,A-C:2,B-C:1,B-D:5,C-D:8,C-E:10,D-E:2');
  const [startV, setStartV] = useState('A');
  const [algo, setAlgo] = useState<0 | 1 | 2>(0);
  const [error, setError] = useState('');
  const [vertices, setVertices] = useState<string[]>(['A', 'B', 'C', 'D', 'E']);
  const [edges, setEdges] = useState<[string, string][]>([]);
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [positions, setPositions] = useState<Record<string, [number, number]>>({});

  const player = useStepPlayer<WeightedStep>([]);

  const run = (raw = edgeStr, preferredStart = startV, nextAlgo: 0 | 1 | 2 = algo) => {
    setAlgo(nextAlgo);
    const parsed = parseWeightedGraph(raw, 14);
    if (parsed.err) {
      setError(parsed.err);
      return;
    }
    setError('');
    setVertices(parsed.vertices);
    setEdges(parsed.edges);
    setWeights(parsed.weights);
    setPositions((prev) => {
      const defaults = circularLayout(parsed.vertices);
      const next: Record<string, [number, number]> = {};
      parsed.vertices.forEach((v) => {
        next[v] = prev[v] || defaults[v];
      });
      return next;
    });
    const actualStart = parsed.vertices.includes(preferredStart)
      ? preferredStart
      : parsed.vertices[0];
    setStartV(actualStart);
    player.loadSteps(
      buildWeightedSteps(parsed.vertices, parsed.edges, parsed.weights, actualStart, nextAlgo)
    );
  };

  useEffect(() => {
    run('A-B:4,A-C:2,B-C:1,B-D:5,C-D:8,C-E:10,D-E:2', 'A', 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncAfterCanvasEdit = (
    nextV: string[],
    nextE: [string, string][],
    nextW: Record<string, number>
  ) => {
    const str = nextE.map(([a, b]) => `${a}-${b}:${nextW[`${a}|${b}`] ?? 1}`).join(',');
    setEdgeStr(str);
    setVertices(nextV);
    setEdges(nextE);
    setWeights(nextW);
    if (nextE.length) {
      const validStart = nextV.includes(startV) ? startV : nextV[0];
      setStartV(validStart);
      setError('');
      player.loadSteps(buildWeightedSteps(nextV, nextE, nextW, validStart, algo));
    } else {
      setError('Add at least one weighted edge to run.');
    }
  };

  const current = player.currentStep;
  const renderEdges: GraphRenderEdge[] = edges.map(([a, b]) => {
    const key = `${a}|${b}`;
    const state = current?.treeEdgeKeys.includes(key)
      ? 'tree'
      : current?.rejectedEdgeKeys.includes(key)
      ? 'rejected'
      : 'default';
    return { a, b, weight: weights[key], state };
  });

  const presets = [
    {
      label: 'Dijkstra from A (5-vertex network)',
      apply: () => {
        const s = 'A-B:4,A-C:2,B-C:1,B-D:5,C-D:8,C-E:10,D-E:2';
        setEdgeStr(s);
        setPositions({});
        run(s, 'A', 0);
      },
    },
    {
      label: 'Kruskal MST (7-vertex network)',
      apply: () => {
        const s = 'A-B:7,A-D:5,B-C:8,B-D:9,B-E:7,C-E:5,D-E:15,D-F:6,E-F:8,E-G:9,F-G:11';
        setEdgeStr(s);
        setPositions({});
        run(s, 'A', 1);
      },
    },
    {
      label: 'Prim MST (7-vertex network)',
      apply: () => {
        const s = 'A-B:7,A-D:5,B-C:8,B-D:9,B-E:7,C-E:5,D-E:15,D-F:6,E-F:8,E-G:9,F-G:11';
        setEdgeStr(s);
        setPositions({});
        run(s, 'A', 2);
      },
    },
  ];

  const algoNames = ['Dijkstra', 'Kruskal MST', 'Prim MST'] as const;

  return (
    <ModuleFrame
      module={module}
      presets={presets}
      error={error}
      steps={player.steps}
      stepIndex={player.stepIndex}
      isPlaying={player.isPlaying}
      speed={player.speed}
      givenSummary={`Weighted edges: ${edgeStr}, Start: ${startV}, Algorithm: ${algoNames[algo]}`}
      onStepChange={player.goToStep}
      onTogglePlay={player.togglePlay}
      onSpeedChange={player.setSpeed}
      controls={
        <>
          <div>
            <label htmlFor="sp-edges" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Weighted Edges (A-B:weight)
            </label>
            <input
              id="sp-edges"
              type="text"
              value={edgeStr}
              onChange={(e) => {
                setEdgeStr(e.target.value);
                setError('');
              }}
              className="font-mono-tabular w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label htmlFor="sp-start" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Start Vertex (Dijkstra / Prim)
            </label>
            <select
              id="sp-start"
              value={startV}
              onChange={(e) => run(edgeStr, e.target.value, algo)}
              className="font-mono-tabular w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
            >
              {vertices.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2">
            {([0, 1, 2] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => run(edgeStr, startV, m)}
                className={`w-full rounded-lg px-3.5 py-2 text-sm font-semibold cursor-pointer ${
                  algo === m
                    ? 'bg-[var(--accent)] text-white'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                }`}
              >
                {algoNames[m]}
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
          nodeLabels={current?.nodeLabels || {}}
          editable
          weighted
          width={vertices.length > 8 ? 540 : 440}
          height={vertices.length > 8 ? 360 : 310}
          maxVertices={14}
          onAddVertex={(id, pos) => {
            setPositions((p) => ({ ...p, [id]: pos }));
            setVertices((prev) => [...prev, id]);
          }}
          onToggleEdge={(a, b, w) => {
            const existing = edges.find(([x, y]) => (x === a && y === b) || (x === b && y === a));
            if (existing) {
              const key = `${existing[0]}|${existing[1]}`;
              const nextW = { ...weights, [key]: w ?? 1 };
              syncAfterCanvasEdit(vertices, edges, nextW);
            } else {
              const key = `${a}|${b}`;
              const nextE: [string, string][] = [...edges, [a, b]];
              const nextW = { ...weights, [key]: w ?? 1 };
              syncAfterCanvasEdit(vertices, nextE, nextW);
            }
          }}
          onDeleteVertex={(id) => {
            const nextV = vertices.filter((v) => v !== id);
            const nextE = edges.filter(([a, b]) => a !== id && b !== id);
            const nextW: Record<string, number> = {};
            nextE.forEach(([a, b]) => {
              nextW[`${a}|${b}`] = weights[`${a}|${b}`] ?? 1;
            });
            syncAfterCanvasEdit(nextV, nextE, nextW);
          }}
          onDeleteEdge={(a, b) => {
            const nextE = edges.filter(
              ([x, y]) => !((x === a && y === b) || (x === b && y === a))
            );
            const nextW: Record<string, number> = {};
            nextE.forEach(([u, v]) => {
              nextW[`${u}|${v}`] = weights[`${u}|${v}`] ?? 1;
            });
            syncAfterCanvasEdit(vertices, nextE, nextW);
          }}
          ariaLabel="Weighted graph for shortest path and MST"
        />
      }
    />
  );
};
