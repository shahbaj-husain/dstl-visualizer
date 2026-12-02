import React, { useEffect, useState } from 'react';
import { Shuffle } from 'lucide-react';
import type { BaseStep, ModuleDefinition, NodeState } from '../../types/dstl';
import { AnimatedTreeSvg, type TreeLayoutEdge, type TreeLayoutNode } from '../../components/AnimatedTreeSvg';
import { ModuleFrame } from '../../components/ModuleFrame';
import { useStepPlayer } from '../../hooks/useStepPlayer';

interface TreeNode {
  v: string;
  h: number;
  b: number;
  l: TreeNode | null;
  r: TreeNode | null;
}

interface TreeSnap {
  v: string;
  b: number;
  l: TreeSnap | null;
  r: TreeSnap | null;
}

interface AvlStep extends BaseStep {
  tree: TreeSnap | null;
  highlights: Record<string, NodeState>;
  activeIndex: number;
  balancedMode: boolean;
  tourPath?: string[];
}

function buildAvlBstSteps(
  values: string[],
  balanced: boolean
): { steps: AvlStep[]; maxDepth: number } {
  let root: TreeNode | null = null;
  const steps: AvlStep[] = [];

  const cmp = (a: string, b: string) =>
    Number.isFinite(Number(a)) && Number.isFinite(Number(b))
      ? Math.sign(Number(a) - Number(b))
      : a.localeCompare(b, undefined, { numeric: true });

  const ht = (t: TreeNode | null) => (t ? t.h : 0);
  const update = (t: TreeNode) => {
    t.h = 1 + Math.max(ht(t.l), ht(t.r));
    t.b = ht(t.l) - ht(t.r);
  };
  const snapTree = (t: TreeNode | null): TreeSnap | null =>
    t ? { v: t.v, b: t.b, l: snapTree(t.l), r: snapTree(t.r) } : null;

  const rotateRight = (y: TreeNode): TreeNode => {
    const x = y.l!;
    y.l = x.r;
    x.r = y;
    update(y);
    update(x);
    return x;
  };

  const rotateLeft = (x: TreeNode): TreeNode => {
    const y = x.r!;
    x.r = y.l;
    y.l = x;
    update(x);
    update(y);
    return y;
  };

  values.forEach((val, idx) => {
    if (!root) {
      root = { v: val, l: null, r: null, h: 1, b: 0 };
      steps.push({
        tree: snapTree(root),
        highlights: { [val]: 'new' },
        note: `Insert ${val}: becomes the root node.`,
        activeIndex: idx,
        balancedMode: balanced,
      });
      return;
    }

    const path: TreeNode[] = [];
    const comparisons: string[] = [];
    let cur: TreeNode | null = root;
    let duplicate = false;

    while (cur) {
      path.push(cur);
      const c = cmp(val, cur.v);
      if (c === 0) {
        duplicate = true;
        break;
      }
      comparisons.push(`${val} ${c < 0 ? '<' : '>'} ${cur.v}`);
      const side: 'l' | 'r' = c < 0 ? 'l' : 'r';
      if (!cur[side]) {
        cur[side] = { v: val, l: null, r: null, h: 1, b: 0 };
        break;
      }
      cur = cur[side];
    }

    if (duplicate) {
      steps.push({
        tree: snapTree(root),
        highlights: {},
        note: `${val} is already present in the tree and is skipped.`,
        activeIndex: idx,
        balancedMode: balanced,
        tourPath: path.map((p) => p.v),
      });
      return;
    }

    for (let j = path.length - 1; j >= 0; j--) update(path[j]);
    let unbalancedIdx = path.length - 1;
    while (unbalancedIdx >= 0 && (!balanced || Math.abs(path[unbalancedIdx].b) < 2)) {
      unbalancedIdx--;
    }

    steps.push({
      tree: snapTree(root),
      highlights: { [val]: 'new' },
      note: `Insert ${val}: ${comparisons.join(', ')}. Placed as leaf.${
        balanced
          ? unbalancedIdx < 0
            ? ' All balance factors stay within [−1, 1].'
            : ' Balance factors updated.'
          : ''
      }`,
      activeIndex: idx,
      balancedMode: balanced,
      tourPath: [...path.map((p) => p.v), val],
    });

    if (unbalancedIdx < 0) return;

    const z = path[unbalancedIdx];
    const caseType =
      z.b > 1 ? (z.l!.b >= 0 ? 'LL' : 'LR') : z.r!.b <= 0 ? 'RR' : 'RL';

    steps.push({
      tree: snapTree(root),
      highlights: { [val]: 'new', [z.v]: 'bad' },
      note: `Node ${z.v} has balance factor ${z.b} (${caseType} imbalance). Rotation required.`,
      activeIndex: idx,
      balancedMode: balanced,
    });

    let rotated: TreeNode;
    if (caseType === 'LL') {
      rotated = rotateRight(z);
    } else if (caseType === 'RR') {
      rotated = rotateLeft(z);
    } else if (caseType === 'LR') {
      z.l = rotateLeft(z.l!);
      rotated = rotateRight(z);
    } else {
      z.r = rotateRight(z.r!);
      rotated = rotateLeft(z);
    }

    const parent = path[unbalancedIdx - 1];
    if (!parent) root = rotated;
    else if (parent.l === z) parent.l = rotated;
    else parent.r = rotated;

    for (let t = unbalancedIdx - 1; t >= 0; t--) update(path[t]);

    const rotLabel =
      caseType === 'LL'
        ? 'Right'
        : caseType === 'RR'
        ? 'Left'
        : caseType === 'LR'
        ? 'Left–Right'
        : 'Right–Left';

    steps.push({
      tree: snapTree(root),
      highlights: { [rotated.v]: 'ok' },
      note: `${rotLabel} rotation complete: ${rotated.v} becomes the subtree root and balance is restored.`,
      activeIndex: idx,
      balancedMode: balanced,
    });
  });

  let maxDepth = 0;
  const measureDepth = (t: TreeSnap | null, d: number) => {
    if (!t) return;
    maxDepth = Math.max(maxDepth, d);
    measureDepth(t.l, d + 1);
    measureDepth(t.r, d + 1);
  };
  steps.forEach((s) => measureDepth(s.tree, 0));

  return { steps, maxDepth };
}

function layoutTreeSnap(
  root: TreeSnap | null,
  highlights: Record<string, NodeState>,
  showBalance: boolean,
  minWidth: number
): { nodes: TreeLayoutNode[]; edges: TreeLayoutEdge[] } {
  if (!root) return { nodes: [], edges: [] };
  const raw: { node: TreeSnap; xIdx: number; depth: number }[] = [];
  let cursor = 0;
  const walkInorder = (t: TreeSnap | null, depth: number) => {
    if (!t) return;
    walkInorder(t.l, depth + 1);
    raw.push({ node: t, xIdx: cursor++, depth });
    walkInorder(t.r, depth + 1);
  };
  walkInorder(root, 0);

  const spacing = 48;
  const startX = (minWidth - raw.length * spacing) / 2 + spacing / 2;

  const nodes: TreeLayoutNode[] = raw.map(({ node, xIdx, depth }) => ({
    id: node.v,
    x: Math.round(startX + xIdx * spacing),
    y: Math.round(depth * 62 + 30),
    badge: showBalance ? String(node.b) : undefined,
    state: highlights[node.v] || 'default',
  }));

  const edges: TreeLayoutEdge[] = [];
  raw.forEach(({ node }) => {
    if (node.l) edges.push({ from: node.v, to: node.l.v });
    if (node.r) edges.push({ from: node.v, to: node.r.v });
  });

  return { nodes, edges };
}

export const AvlBstModule: React.FC<{ module: ModuleDefinition }> = ({ module }) => {
  const [seqStr, setSeqStr] = useState('12,15,11,24,74,7,9,21,26');
  const [mode, setMode] = useState<'avl' | 'bst'>('avl');
  const [error, setError] = useState('');
  const [sequence, setSequence] = useState<string[]>([]);
  const [maxDepth, setMaxDepth] = useState(4);

  const player = useStepPlayer<AvlStep>([]);

  const run = (raw = seqStr, targetMode: 'avl' | 'bst' = mode) => {
    setMode(targetMode);
    let tokens = raw.split(/[\s,;]+/).filter(Boolean);
    if (tokens.length === 1 && /^[A-Za-z]{2,}$/.test(tokens[0])) {
      tokens = tokens[0].split('');
    }
    if (!tokens.length) {
      setError('Enter values separated by commas, e.g., 10,20,30 or D,B,F.');
      return;
    }
    if (tokens.some((x) => x.length > 8)) {
      setError('Each node label can be at most 8 characters.');
      return;
    }
    if (tokens.length > 35) {
      setError('Use at most 35 values for clear tree layout.');
      return;
    }

    setError('');
    setSequence(tokens);
    const { steps, maxDepth: depth } = buildAvlBstSteps(tokens, targetMode === 'avl');
    setMaxDepth(depth);
    player.loadSteps(steps);
  };

  useEffect(() => {
    run('12,15,11,24,74,7,9,21,26', 'avl');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const randomize = () => {
    const useLetters = /[A-Za-z]/.test(seqStr);
    const pool = useLetters
      ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
      : Array.from({ length: 60 }, (_, idx) => String(idx + 1));
    for (let k = pool.length - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [pool[k], pool[j]] = [pool[j], pool[k]];
    }
    const next = pool.slice(0, 12).join(',');
    setSeqStr(next);
    run(next, mode);
  };

  const current = player.currentStep;
  const svgWidth = Math.max(sequence.length * 50, 340);
  const svgHeight = Math.max(200, maxDepth * 62 + 64);
  const { nodes, edges } = layoutTreeSnap(
    current?.tree || null,
    current?.highlights || {},
    current?.balancedMode ?? mode === 'avl',
    svgWidth
  );

  const presets = [
    {
      label: 'AVL: 10, 20, 30, 40, 50, 25',
      apply: () => {
        setSeqStr('10,20,30,40,50,25');
        run('10,20,30,40,50,25', 'avl');
      },
    },
    {
      label: 'AVL LR Rotation: 30, 10, 20',
      apply: () => {
        setSeqStr('30,10,20');
        run('30,10,20', 'avl');
      },
    },
    {
      label: 'Skewed BST: 1, 2, 3, 4, 5',
      apply: () => {
        setSeqStr('1,2,3,4,5');
        run('1,2,3,4,5', 'bst');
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
      givenSummary={`Sequence: [${seqStr}], Mode: ${mode.toUpperCase()}`}
      onStepChange={player.goToStep}
      onTogglePlay={player.togglePlay}
      onSpeedChange={player.setSpeed}
      controls={
        <>
          <div>
            <label htmlFor="avl-seq" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Insertion Sequence (numbers or letters)
            </label>
            <input
              id="avl-seq"
              type="text"
              value={seqStr}
              onChange={(e) => {
                setSeqStr(e.target.value);
                setError('');
              }}
              className="font-mono-tabular w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => run(seqStr, 'avl')}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold cursor-pointer ${
                mode === 'avl'
                  ? 'bg-[var(--accent)] text-white'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
              }`}
            >
              AVL Tree
            </button>
            <button
              type="button"
              onClick={() => run(seqStr, 'bst')}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold cursor-pointer ${
                mode === 'bst'
                  ? 'bg-[var(--accent)] text-white'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
              }`}
            >
              Plain BST
            </button>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => run()}
              className="flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
            >
              Rebuild
            </button>
            <button
              type="button"
              onClick={randomize}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>Random</span>
            </button>
          </div>
        </>
      }
      stage={
        <AnimatedTreeSvg
          nodes={nodes}
          edges={edges}
          width={svgWidth}
          height={svgHeight}
          tourPath={current?.tourPath}
          speed={player.speed}
          ariaLabel={`${mode.toUpperCase()} tree diagram`}
        />
      }
      summary={
        <div className="font-mono-tabular flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-semibold text-[var(--text-muted)] mr-1">Stream:</span>
          {sequence.map((val, idx) => {
            const active = current?.activeIndex ?? -1;
            const status =
              idx < active
                ? 'text-[var(--text-primary)] font-semibold'
                : idx === active
                ? 'text-[var(--warn)] font-bold underline underline-offset-4'
                : 'text-[var(--text-muted)]';
            return (
              <span key={`${val}-${idx}`} className={status}>
                {val}
                {idx < sequence.length - 1 ? ' →' : ''}
              </span>
            );
          })}
        </div>
      }
    />
  );
};
