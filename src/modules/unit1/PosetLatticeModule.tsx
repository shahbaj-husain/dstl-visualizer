import React, { useEffect, useState } from 'react';
import type { BaseStep, ModuleDefinition, NodeState } from '../../types/dstl';
import { InteractiveGraphCanvas, type GraphRenderEdge } from '../../components/InteractiveGraphCanvas';
import { ModuleFrame } from '../../components/ModuleFrame';
import { useStepPlayer } from '../../hooks/useStepPlayer';

interface PosetStep extends BaseStep {
  edges: [string, string][];
  treeEdgeKeys: string[];
  nodeStates: Record<string, NodeState>;
}

interface PosetData {
  ids: string[];
  positions: Record<string, [number, number]>;
  steps: PosetStep[];
  width: number;
  height: number;
}

function computePoset(subsetMode: boolean, rawNum: string, rawSet: string): { data?: PosetData; err?: string } {
  let elements: number[];
  let labelOf: (x: number) => string;
  let le: (a: number, b: number) => boolean;

  if (subsetMode) {
    const tokens = [...new Set(rawSet.split(/[,\s]+/).filter(Boolean))];
    if (tokens.length < 2 || tokens.length > 5 || tokens.some((t) => t.length > 4)) {
      return { err: 'Enter 2 to 5 distinct elements (up to 4 characters each), e.g., a,b,c,d.' };
    }
    elements = [...Array(1 << tokens.length).keys()];
    const useComma = tokens.some((t) => t.length > 1);
    labelOf = (x) =>
      x ? tokens.filter((_, j) => (x >> j) & 1).join(useComma ? ',' : '') : '∅';
    le = (a, b) => (a & b) === a;
  } else {
    elements = [...new Set(rawNum.split(/[,\s]+/).filter(Boolean).map(Number))].sort(
      (a, b) => a - b
    );
    if (
      elements.length < 2 ||
      elements.length > 24 ||
      elements.some((x) => !Number.isInteger(x) || x < 1)
    ) {
      return { err: 'Enter 2 to 24 positive integers, e.g., 1,2,3,4,6,12.' };
    }
    labelOf = String;
    le = (a, b) => b % a === 0;
  }

  const lt = (a: number, b: number) => a !== b && le(a, b);
  const covers: [number, number][] = elements.flatMap((a) =>
    elements
      .filter((b) => lt(a, b) && !elements.some((c) => lt(a, c) && lt(c, b)))
      .map((b) => [a, b] as [number, number])
  );

  const rank: Record<number, number> = {};
  elements.forEach((x) => {
    rank[x] = Math.max(
      0,
      ...covers.filter((e) => e[1] === x).map((e) => (rank[e[0]] ?? 0) + 1)
    );
  });

  const maxRank = Math.max(...elements.map((x) => rank[x]));
  const levels: number[][] = [];
  elements.forEach((x) => {
    const r = rank[x];
    if (!levels[r]) levels[r] = [];
    levels[r].push(x);
  });

  const maxPerLevel = Math.max(...levels.map((l) => (l ? l.length : 0)));
  const width = Math.max(400, 74 * maxPerLevel);
  const height = maxRank * 68 + 66;
  const positions: Record<string, [number, number]> = {};
  levels.forEach((lvl, l) => {
    if (!lvl) return;
    lvl.forEach((x, idx) => {
      positions[labelOf(x)] = [
        Math.round((width * (idx + 1)) / (lvl.length + 1)),
        Math.round(height - 34 - l * 68),
      ];
    });
  });

  const bound = (a: number, b: number, isUpper: boolean) => {
    const candidates = elements.filter((x) =>
      isUpper ? le(a, x) && le(b, x) : le(x, a) && le(x, b)
    );
    return candidates.find((x) =>
      candidates.every((y) => (isUpper ? le(x, y) : le(y, x)))
    );
  };

  const minimal = elements.filter((x) => !elements.some((y) => lt(y, x)));
  const maximal = elements.filter((x) => !elements.some((y) => lt(x, y)));
  const ids = elements.map(labelOf);

  const steps: PosetStep[] = [];
  const builtEdges: [string, string][] = [];

  const pushStep = (
    nodeStates: Record<string, NodeState>,
    note: string,
    treeEdgeKeys: string[] = []
  ) => {
    steps.push({
      edges: builtEdges.map((e) => [...e] as [string, string]),
      treeEdgeKeys,
      nodeStates,
      note,
    });
  };

  pushStep(
    {},
    `Each vertex is an element. Here a ≤ b means ${
      subsetMode ? 'a ⊆ b (subset)' : 'a | b (divides)'
    }. Larger elements sit higher.`
  );

  for (let l = 1; l <= maxRank; l++) {
    const levelEdges = covers.filter(([, b]) => rank[b] === l);
    levelEdges.forEach(([a, b]) => builtEdges.push([labelOf(a), labelOf(b)]));
    pushStep(
      {},
      `Level ${l}: connect elements to immediate covers (${levelEdges
        .map(([a, b]) => `${labelOf(a)}–${labelOf(b)}`)
        .join(', ')}).`,
      levelEdges.map(([a, b]) => `${labelOf(a)}|${labelOf(b)}`)
    );
  }

  const minMaxStates: Record<string, NodeState> = {};
  minimal.forEach((x) => {
    minMaxStates[labelOf(x)] = 'new';
  });
  maximal.forEach((x) => {
    minMaxStates[labelOf(x)] = 'cur';
  });

  pushStep(
    minMaxStates,
    `Minimal elements (amber): ${minimal.map(labelOf).join(', ')}. Maximal elements (blue): ${maximal
      .map(labelOf)
      .join(', ')}. ${minimal.length === 1 ? `Least = ${labelOf(minimal[0])}. ` : 'No least element. '}${
      maximal.length === 1 ? `Greatest = ${labelOf(maximal[0])}.` : 'No greatest element.'
    }`
  );

  const pairs = elements.flatMap((a, j) =>
    elements.slice(j + 1).map((b) => [a, b] as [number, number])
  );
  const badPair = pairs.find(
    ([a, b]) => bound(a, b, true) === undefined || bound(a, b, false) === undefined
  );

  if (badPair) {
    const [a, b] = badPair;
    const lub = bound(a, b, true);
    const glb = bound(a, b, false);
    pushStep(
      { [labelOf(a)]: 'bad', [labelOf(b)]: 'bad' },
      `Not a lattice. Counter-example pair: ${labelOf(a)} and ${labelOf(b)}. ${
        lub === undefined ? 'No least upper bound (LUB).' : `LUB = ${labelOf(lub)}.`
      } ${glb === undefined ? 'No greatest lower bound (GLB).' : `GLB = ${labelOf(glb)}.`}`
    );
  } else {
    const sample = pairs.find(([a, b]) => !le(a, b) && !le(b, a)) || pairs[0];
    const [a, b] = sample;
    const lub = bound(a, b, true)!;
    const glb = bound(a, b, false)!;
    const lo = minimal[0];
    const hi = maximal[0];

    pushStep(
      {
        [labelOf(glb)]: 'new',
        [labelOf(lub)]: 'ok',
        [labelOf(a)]: 'cur',
        [labelOf(b)]: 'cur',
      },
      `Lattice confirmed: for pair ${labelOf(a)}, ${labelOf(b)}, join (${labelOf(a)} ∨ ${labelOf(
        b
      )}) = ${labelOf(lub)} and meet (${labelOf(a)} ∧ ${labelOf(b)}) = ${labelOf(glb)}. Every pair has both.`
    );

    pushStep(
      { [labelOf(lo)]: 'ok', [labelOf(hi)]: 'ok' },
      `Bounded lattice: least element 0 = ${labelOf(lo)}, greatest element 1 = ${labelOf(hi)}.`
    );

    const join = (x: number, y: number) => bound(x, y, true)!;
    const meet = (x: number, y: number) => bound(x, y, false)!;
    const complementsOf = (x: number) =>
      elements.filter((y) => join(x, y) === hi && meet(x, y) === lo);

    const compStates: Record<string, NodeState> = {};
    elements.forEach((x) => {
      compStates[labelOf(x)] = complementsOf(x).length ? 'ok' : 'bad';
    });
    const isComplemented = elements.every((x) => complementsOf(x).length > 0);

    pushStep(
      compStates,
      `Complements: ${elements
        .map((x) => {
          const cs = complementsOf(x);
          return `${labelOf(x)} ↔ ${cs.length ? cs.map(labelOf).join('/') : 'none'}`;
        })
        .join('; ')}. ${isComplemented ? 'Complemented lattice.' : 'Not complemented (red elements lack complements).'}`
    );

    let distFail: [number, number, number] | null = null;
    let modFail: [number, number, number] | null = null;
    for (const x of elements) {
      for (const y of elements) {
        for (const z of elements) {
          if (!distFail && meet(x, join(y, z)) !== join(meet(x, y), meet(x, z))) {
            distFail = [x, y, z];
          }
          if (!modFail && le(x, z) && join(x, meet(y, z)) !== meet(join(x, y), z)) {
            modFail = [x, y, z];
          }
        }
      }
    }

    const lawStates: Record<string, NodeState> = {};
    (distFail || modFail || []).forEach((x) => {
      lawStates[labelOf(x)] = 'bad';
    });

    const distMsg = distFail
      ? `Not distributive (counter-example x=${labelOf(distFail[0])}, y=${labelOf(
          distFail[1]
        )}, z=${labelOf(distFail[2])}).`
      : 'Distributive: x ∧ (y ∨ z) = (x ∧ y) ∨ (x ∧ z) holds for all triples.';
    const modMsg = modFail ? ' Not modular.' : ' Modular: yes.';
    const boolMsg = isComplemented && !distFail ? ' Therefore, this lattice is a Boolean algebra.' : '';

    pushStep(lawStates, `${distMsg}${modMsg}${boolMsg}`);
  }

  return {
    data: { ids, positions, steps, width, height },
  };
}

export const PosetLatticeModule: React.FC<{ module: ModuleDefinition }> = ({ module }) => {
  const [divInput, setDivInput] = useState('1,2,3,4,6,12');
  const [setInput, setSetInput] = useState('a,b,c');
  const [subsetMode, setSubsetMode] = useState(false);
  const [error, setError] = useState('');
  const [graphMeta, setGraphMeta] = useState<{ ids: string[]; width: number; height: number }>({
    ids: [],
    width: 400,
    height: 280,
  });
  const [positions, setPositions] = useState<Record<string, [number, number]>>({});

  const player = useStepPlayer<PosetStep>([]);

  const run = (useSubsets: boolean, numStr = divInput, setStr = setInput) => {
    setSubsetMode(useSubsets);
    const res = computePoset(useSubsets, numStr, setStr);
    if (res.err || !res.data) {
      setError(res.err || 'Invalid input');
      return;
    }
    setError('');
    setGraphMeta({ ids: res.data.ids, width: res.data.width, height: res.data.height });
    setPositions(res.data.positions);
    player.loadSteps(res.data.steps);
  };

  useEffect(() => {
    run(false, '1,2,3,4,6,12', 'a,b,c');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = player.currentStep;
  const renderEdges: GraphRenderEdge[] = (current?.edges || []).map(([a, b]) => ({
    a,
    b,
    state: current?.treeEdgeKeys.includes(`${a}|${b}`) ? 'tree' : 'default',
  }));

  const presets = [
    {
      label: 'D₃₀ divisors (Boolean algebra)',
      apply: () => {
        setDivInput('1,2,3,5,6,10,15,30');
        run(false, '1,2,3,5,6,10,15,30', setInput);
      },
    },
    {
      label: 'D₁₂ divisors (Lattice, not complemented)',
      apply: () => {
        setDivInput('1,2,3,4,6,12');
        run(false, '1,2,3,4,6,12', setInput);
      },
    },
    {
      label: 'Non-distributive pentagon/diamond {1,2,3,5,30}',
      apply: () => {
        setDivInput('1,2,3,5,30');
        run(false, '1,2,3,5,30', setInput);
      },
    },
    {
      label: 'Not a lattice: {2, 3, 12, 18}',
      apply: () => {
        setDivInput('2,3,12,18');
        run(false, '2,3,12,18', setInput);
      },
    },
    {
      label: 'Power set of {a, b, c, d}',
      apply: () => {
        setSetInput('a,b,c,d');
        run(true, divInput, 'a,b,c,d');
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
      givenSummary={
        subsetMode ? `Power set P({${setInput}}), relation ⊆` : `Set {${divInput}}, relation | (divides)`
      }
      onStepChange={player.goToStep}
      onTogglePlay={player.togglePlay}
      onSpeedChange={player.setSpeed}
      controls={
        <>
          <div>
            <label
              htmlFor="poset-div-input"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
            >
              Divisibility Poset (positive integers)
            </label>
            <div className="flex gap-2">
              <input
                id="poset-div-input"
                type="text"
                value={divInput}
                onChange={(e) => {
                  setDivInput(e.target.value);
                  setError('');
                }}
                className="font-mono-tabular min-w-0 flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={() => run(false)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  !subsetMode
                    ? 'bg-[var(--accent)] text-white'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                }`}
              >
                Divides
              </button>
            </div>
          </div>

          <div className="border-t border-[var(--border-hairline)] pt-3">
            <label
              htmlFor="poset-set-input"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
            >
              Power Set Poset P(S)
            </label>
            <div className="flex gap-2">
              <input
                id="poset-set-input"
                type="text"
                value={setInput}
                onChange={(e) => {
                  setSetInput(e.target.value);
                  setError('');
                }}
                className="font-mono-tabular min-w-0 flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={() => run(true)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  subsetMode
                    ? 'bg-[var(--accent)] text-white'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                }`}
              >
                Subsets
              </button>
            </div>
            <div className="mt-2 flex items-center gap-1.5">
              <span className="text-xs text-[var(--text-muted)]">Quick size:</span>
              {[2, 3, 4, 5].map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => {
                    const str = 'a,b,c,d,e'.slice(0, 2 * sz - 1);
                    setSetInput(str);
                    run(true, divInput, str);
                  }}
                  className="font-mono-tabular rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Tip: drag any vertex on the Hasse diagram to inspect overlapping lines.
          </p>
        </>
      }
      stage={
        <InteractiveGraphCanvas
          vertices={graphMeta.ids}
          edges={renderEdges}
          positions={positions}
          onPositionsChange={setPositions}
          nodeStates={current?.nodeStates || {}}
          width={graphMeta.width}
          height={graphMeta.height}
          ariaLabel="Hasse diagram"
        />
      }
    />
  );
};
