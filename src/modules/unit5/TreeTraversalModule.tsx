import React, { useEffect, useState } from 'react';
import type { BaseStep, ModuleDefinition } from '../../types/dstl';
import { AnimatedTreeSvg, type TreeLayoutEdge, type TreeLayoutNode } from '../../components/AnimatedTreeSvg';
import { ModuleFrame } from '../../components/ModuleFrame';
import { useStepPlayer } from '../../hooks/useStepPlayer';

interface TraversalStep extends BaseStep {
  visited: string[];
  current: string | null;
  tourPath: string[];
}

interface TraversalBuild {
  nodes: TreeLayoutNode[];
  edges: TreeLayoutEdge[];
  width: number;
  height: number;
  steps: TraversalStep[];
}

interface BinaryNode {
  id: string;
  l: BinaryNode | null;
  r: BinaryNode | null;
}

function buildTraversal(
  rawList: string,
  orderMode: 0 | 1 | 2
): { data?: TraversalBuild; err?: string } {
  const arr = rawList.split(/[,\s]+/).filter(Boolean);
  const real = arr.filter((x) => x !== '#');
  if (
    !arr.length ||
    arr.length > 31 ||
    arr[0] === '#' ||
    new Set(real).size !== real.length ||
    arr.some((x) => !/^(\w{1,6}|#|\*|\+|-|\/)$/.test(x))
  ) {
    return {
      err: 'Enter 1 to 31 unique node labels (root first, # for missing child), e.g., A,B,C,D,E,#,F.',
    };
  }

  const slots: (BinaryNode | null)[] = [];
  arr.forEach((tok, idx) => {
    slots[idx] =
      tok !== '#' && (!idx || slots[(idx - 1) >> 1]) ? { id: tok, l: null, r: null } : null;
  });
  if (arr.some((tok, idx) => tok !== '#' && !slots[idx])) {
    return { err: 'A child node cannot appear beneath a missing (#) parent.' };
  }

  slots.forEach((node, idx) => {
    if (node) {
      node.l = slots[2 * idx + 1] || null;
      node.r = slots[2 * idx + 2] || null;
    }
  });

  const euler: [string, 0 | 1 | 2][] = [];
  const baseNodes: TreeLayoutNode[] = [];
  const edges: TreeLayoutEdge[] = [];
  let xCursor = 0;
  let maxDepth = 0;

  const walk = (node: BinaryNode | null, depth: number) => {
    if (!node) return;
    maxDepth = Math.max(maxDepth, depth);
    euler.push([node.id, 0]);
    walk(node.l, depth + 1);
    euler.push([node.id, 1]);
    baseNodes.push({ id: node.id, x: 30 + xCursor++ * 48, y: depth * 62 + 30 });
    walk(node.r, depth + 1);
    euler.push([node.id, 2]);
    if (node.l) edges.push({ from: node.id, to: node.l.id });
    if (node.r) edges.push({ from: node.id, to: node.r.id });
  };

  walk(slots[0], 0);

  const names = ['Preorder (Root, Left, Right)', 'Inorder (Left, Root, Right)', 'Postorder (Left, Right, Root)'];
  const reasons = [
    'arriving at the node for the first time before descending left',
    'finishing its left subtree before descending right',
    'finishing both left and right subtrees',
  ];

  const out: string[] = [];
  const steps: TraversalStep[] = [
    {
      visited: [],
      current: null,
      tourPath: [],
      note: `${names[orderMode]}. Watch the walker loop around the tree from the root and emit each node at the required visit.`,
    },
  ];

  let prevEulerIdx = 0;
  euler.forEach(([id, phase], idx) => {
    if (phase === orderMode) {
      const segment = euler
        .slice(prevEulerIdx, idx + 1)
        .map((e) => e[0])
        .filter((v, q, arrSeq) => q === 0 || v !== arrSeq[q - 1]);
      prevEulerIdx = idx;
      out.push(id);
      steps.push({
        visited: [...out],
        current: id,
        tourPath: segment,
        note: `Visit ${id} (${reasons[orderMode]}). Output: ${out.join(' ')}.`,
      });
    }
  });

  const allOrders = [0, 1, 2].map((m) =>
    euler
      .filter((e) => e[1] === m)
      .map((e) => e[0])
      .join(' ')
  );

  steps.push({
    visited: [...out],
    current: null,
    tourPath: [],
    note: `Complete. Preorder: ${allOrders[0]} · Inorder: ${allOrders[1]} · Postorder: ${allOrders[2]}.`,
  });

  return {
    data: {
      nodes: baseNodes,
      edges,
      width: Math.max(320, baseNodes.length * 48 + 40),
      height: Math.max(190, maxDepth * 62 + 64),
      steps,
    },
  };
}

export const TreeTraversalModule: React.FC<{ module: ModuleDefinition }> = ({ module }) => {
  const [listStr, setListStr] = useState('A,B,C,D,E,#,F');
  const [orderMode, setOrderMode] = useState<0 | 1 | 2>(1);
  const [error, setError] = useState('');
  const [treeMeta, setTreeMeta] = useState<{
    nodes: TreeLayoutNode[];
    edges: TreeLayoutEdge[];
    width: number;
    height: number;
  }>({ nodes: [], edges: [], width: 360, height: 220 });

  const player = useStepPlayer<TraversalStep>([]);

  const run = (raw = listStr, m: 0 | 1 | 2 = orderMode) => {
    setOrderMode(m);
    const res = buildTraversal(raw, m);
    if (res.err || !res.data) {
      setError(res.err || 'Invalid tree');
      return;
    }
    setError('');
    setTreeMeta({
      nodes: res.data.nodes,
      edges: res.data.edges,
      width: res.data.width,
      height: res.data.height,
    });
    player.loadSteps(res.data.steps);
  };

  useEffect(() => {
    run('A,B,C,D,E,#,F', 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = player.currentStep;
  const styledNodes: TreeLayoutNode[] = treeMeta.nodes.map((n) => ({
    ...n,
    state:
      current?.current === n.id
        ? 'cur'
        : current?.visited.includes(n.id)
        ? 'ok'
        : 'default',
  }));

  const presets = [
    {
      label: 'Complete tree A..G (Inorder)',
      apply: () => {
        setListStr('A,B,C,D,E,F,G');
        run('A,B,C,D,E,F,G', 1);
      },
    },
    {
      label: 'Sparse tree with # gaps (Preorder)',
      apply: () => {
        setListStr('M,K,P,G,L,N,#,D,#,#,J');
        run('M,K,P,G,L,N,#,D,#,#,J', 0);
      },
    },
    {
      label: 'Expression tree +, *, −, a, b, c, d (Postorder)',
      apply: () => {
        setListStr('+,*,-,a,b,c,d');
        run('+,*,-,a,b,c,d', 2);
      },
    },
  ];

  const orderLabels = ['Preorder', 'Inorder', 'Postorder'] as const;

  return (
    <ModuleFrame
      module={module}
      presets={presets}
      error={error}
      steps={player.steps}
      stepIndex={player.stepIndex}
      isPlaying={player.isPlaying}
      speed={player.speed}
      givenSummary={`Level-order: [${listStr}], Traversal: ${orderLabels[orderMode]}`}
      onStepChange={player.goToStep}
      onTogglePlay={player.togglePlay}
      onSpeedChange={player.setSpeed}
      controls={
        <>
          <div>
            <label htmlFor="tr-input" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Level-Order Tree (# for empty child)
            </label>
            <input
              id="tr-input"
              type="text"
              value={listStr}
              onChange={(e) => {
                setListStr(e.target.value);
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
                onClick={() => run(listStr, m)}
                className={`w-full rounded-lg px-3.5 py-2 text-sm font-semibold cursor-pointer ${
                  orderMode === m
                    ? 'bg-[var(--accent)] text-white'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                }`}
              >
                {orderLabels[m]}
              </button>
            ))}
          </div>
        </>
      }
      stage={
        <AnimatedTreeSvg
          nodes={styledNodes}
          edges={treeMeta.edges}
          width={treeMeta.width}
          height={treeMeta.height}
          tourPath={current?.tourPath}
          speed={player.speed}
          ariaLabel="Binary tree traversal"
        />
      }
      summary={
        <div className="font-mono-tabular text-xs">
          <span className="font-semibold text-[var(--text-muted)]">
            {orderLabels[orderMode]} Output:{' '}
          </span>
          <span className="font-semibold text-[var(--text-primary)]">
            {current?.visited.length ? current.visited.join(' → ') : '—'}
          </span>
        </div>
      }
    />
  );
};
