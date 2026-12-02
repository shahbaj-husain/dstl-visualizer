import React, { useEffect, useState } from 'react';
import type { BaseStep, ModuleDefinition, NodeState } from '../../types/dstl';
import { InteractiveGraphCanvas, type GraphRenderEdge } from '../../components/InteractiveGraphCanvas';
import { ModuleFrame } from '../../components/ModuleFrame';
import { useStepPlayer } from '../../hooks/useStepPlayer';
import { circularLayout, parseUndirectedGraph } from '../../utils/graphParser';

interface TraversalStep extends BaseStep {
  nodeStates: Record<string, NodeState>;
  treeEdges: [string, string][];
  frontier: string[];
  order: string[];
  tourPath?: string[];
}

function buildGraphTraversal(
  vertices: string[],
  edges: [string, string][],
  start: string,
  useDfs: boolean
): TraversalStep[] {
  const adj: Record<string, string[]> = {};
  vertices.forEach((v) => {
    adj[v] = [];
  });
  edges.forEach(([a, b]) => {
    if (a !== b && !adj[a].includes(b)) {
      adj[a].push(b);
      adj[b].push(a);
    }
  });
  vertices.forEach((v) =>
    adj[v].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  );

  const steps: TraversalStep[] = [];
  const states: Record<string, NodeState> = {};
  const treeEdges: [string, string][] = [];
  const order: string[] = [];
  let prevCur: string | null = null;

  const snap = (frontier: string[], note: string, curNode?: string) => {
    const tourPath = prevCur && curNode && prevCur !== curNode ? [prevCur, curNode] : undefined;
    if (curNode) prevCur = curNode;
    steps.push({
      nodeStates: { ...states },
      treeEdges: treeEdges.map((e) => [...e] as [string, string]),
      frontier: [...frontier],
      order: [...order],
      tourPath,
      note,
    });
  };

  if (!useDfs) {
    const queue = [start];
    const seen = new Set<string>([start]);
    states[start] = 'new';
    snap(queue, `Start at ${start}: mark as discovered and enqueue.`);

    while (queue.length) {
      const v = queue.shift()!;
      states[v] = 'cur';
      order.push(v);
      const discovered: string[] = [];

      for (const u of adj[v]) {
        if (!seen.has(u)) {
          seen.add(u);
          states[u] = 'new';
          queue.push(u);
          treeEdges.push([v, u]);
          discovered.push(u);
        }
      }

      snap(
        queue,
        `Dequeue ${v} and visit it. ${
          discovered.length
            ? `Discover ${discovered.join(', ')} and append to queue.`
            : 'No undiscovered neighbours.'
        }`,
        v
      );
      states[v] = 'ok';
    }
    snap([], 'Queue is empty — BFS complete.');
  } else {
    const stack: [string, string | null][] = [[start, null]];
    const seen = new Set<string>();
    states[start] = 'new';
    snap([start], `Start at ${start}: push onto stack.`);

    while (stack.length) {
      const [v, parent] = stack.pop()!;
      if (seen.has(v)) continue;
      seen.add(v);
      states[v] = 'cur';
      order.push(v);
      if (parent) treeEdges.push([parent, v]);

      const pushed: string[] = [];
      for (const u of adj[v].slice().reverse()) {
        if (!seen.has(u)) {
          stack.push([u, v]);
          if (!states[u]) states[u] = 'new';
          pushed.push(u);
        }
      }

      snap(
        stack.map((item) => item[0]),
        `Pop ${v} and visit it. ${
          pushed.length
            ? `Push unvisited neighbours ${pushed.slice().reverse().join(', ')} onto stack.`
            : 'No unvisited neighbours to push.'
        }`,
        v
      );
      states[v] = 'ok';
    }
    snap([], 'Stack is empty — DFS complete.');
  }

  const unreachable = vertices.filter((v) => !states[v]);
  if (unreachable.length && steps.length) {
    steps[steps.length - 1].note += ` Unreachable from ${start}: ${unreachable.join(', ')}.`;
  }

  return steps;
}

export const GraphTraversalModule: React.FC<{ module: ModuleDefinition }> = ({ module }) => {
  const [edgeStr, setEdgeStr] = useState('1-2,1-3,2-4,3-4,4-5');
  const [startV, setStartV] = useState('1');
  const [useDfs, setUseDfs] = useState(false);
  const [error, setError] = useState('');
  const [vertices, setVertices] = useState<string[]>(['1', '2', '3', '4', '5']);
  const [edges, setEdges] = useState<[string, string][]>([
    ['1', '2'],
    ['1', '3'],
    ['2', '4'],
    ['3', '4'],
    ['4', '5'],
  ]);
  const [positions, setPositions] = useState<Record<string, [number, number]>>(() =>
    circularLayout(['1', '2', '3', '4', '5'])
  );

  const player = useStepPlayer<TraversalStep>([]);

  const syncFromText = (raw = edgeStr, preferredStart = startV, dfs = useDfs) => {
    setUseDfs(dfs);
    const parsed = parseUndirectedGraph(raw, 16);
    if (parsed.err) {
      setError(parsed.err);
      return;
    }
    setError('');
    setVertices(parsed.vertices);
    setEdges(parsed.edges);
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
    player.loadSteps(buildGraphTraversal(parsed.vertices, parsed.edges, actualStart, dfs));
  };

  useEffect(() => {
    syncFromText('1-2,1-3,2-4,3-4,4-5', '1', false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const serializeAndRun = (nextV: string[], nextE: [string, string][], nextStart = startV) => {
    const isolated = nextV.filter((v) => !nextE.some(([a, b]) => a === v || b === v));
    const str = [...nextE.map(([a, b]) => `${a}-${b}`), ...isolated].join(',');
    setEdgeStr(str);
    setVertices(nextV);
    setEdges(nextE);
    const validStart = nextV.includes(nextStart) ? nextStart : nextV[0] || '';
    setStartV(validStart);
    if (nextV.length && validStart) {
      setError('');
      player.loadSteps(buildGraphTraversal(nextV, nextE, validStart, useDfs));
    }
  };

  const current = player.currentStep;
  const renderEdges: GraphRenderEdge[] = edges.map(([a, b]) => {
    const inTree = current?.treeEdges.some(
      ([x, y]) => (x === a && y === b) || (x === b && y === a)
    );
    return { a, b, state: inTree ? 'tree' : 'default' };
  });

  const presets = [
    {
      label: 'BFS from A on tree-like graph',
      apply: () => {
        const s = 'A-B,A-C,B-D,B-E,C-F,C-G';
        setEdgeStr(s);
        setPositions(circularLayout(['A', 'B', 'C', 'D', 'E', 'F', 'G']));
        syncFromText(s, 'A', false);
      },
    },
    {
      label: 'DFS on cycle with chord',
      apply: () => {
        const s = '1-2,2-3,3-4,4-5,5-1,2-5';
        setEdgeStr(s);
        setPositions(circularLayout(['1', '2', '3', '4', '5']));
        syncFromText(s, '1', true);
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
      givenSummary={`Edges: ${edgeStr}, Start: ${startV}, Algorithm: ${useDfs ? 'DFS' : 'BFS'}`}
      onStepChange={player.goToStep}
      onTogglePlay={player.togglePlay}
      onSpeedChange={player.setSpeed}
      controls={
        <>
          <div>
            <label htmlFor="gt-edges" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Undirected Edges
            </label>
            <input
              id="gt-edges"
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
            <label htmlFor="gt-start" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Start Vertex
            </label>
            <select
              id="gt-start"
              value={startV}
              onChange={(e) => syncFromText(edgeStr, e.target.value, useDfs)}
              className="font-mono-tabular w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
            >
              {vertices.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => syncFromText(edgeStr, startV, false)}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold cursor-pointer ${
                !useDfs
                  ? 'bg-[var(--accent)] text-white'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
              }`}
            >
              BFS (Queue)
            </button>
            <button
              type="button"
              onClick={() => syncFromText(edgeStr, startV, true)}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold cursor-pointer ${
                useDfs
                  ? 'bg-[var(--accent)] text-white'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
              }`}
            >
              DFS (Stack)
            </button>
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
            const nextV = vertices.filter((v) => v !== id);
            const nextE = edges.filter(([a, b]) => a !== id && b !== id);
            serializeAndRun(nextV, nextE);
          }}
          onDeleteEdge={(a, b) => {
            const nextE = edges.filter(
              ([x, y]) => !((x === a && y === b) || (x === b && y === a))
            );
            serializeAndRun(vertices, nextE);
          }}
          ariaLabel="Graph traversal canvas"
        />
      }
      summary={
        <div className="font-mono-tabular flex flex-col gap-1 text-xs sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="font-semibold text-[var(--text-muted)]">
              {useDfs ? 'Stack (top last): ' : 'Queue (front first): '}
            </span>
            <span>{current?.frontier.length ? current.frontier.join(', ') : 'empty'}</span>
          </div>
          <div>
            <span className="font-semibold text-[var(--text-muted)]">Visit Order: </span>
            <span className="font-semibold text-[var(--text-primary)]">
              {current?.order.length ? current.order.join(' → ') : '—'}
            </span>
          </div>
        </div>
      }
    />
  );
};
