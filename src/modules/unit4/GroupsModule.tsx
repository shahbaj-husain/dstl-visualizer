import React, { useEffect, useState } from 'react';
import type { BaseStep, ModuleDefinition } from '../../types/dstl';
import { ModuleFrame } from '../../components/ModuleFrame';
import { useStepPlayer } from '../../hooks/useStepPlayer';

interface GroupStep extends BaseStep {
  showValues: boolean;
  animateReveal: boolean;
  highlightFn: (a: number, b: number, val: number) => 'op' | 'nw' | '';
  sideBadges?: { text: string; highlight?: boolean }[];
  cosets?: number[][];
}

interface GroupBuild {
  elements: number[];
  symbol: '+' | '×';
  op: (a: number, b: number) => number;
  steps: GroupStep[];
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

function buildGroupSteps(n: number, multiplicative: boolean): { data?: GroupBuild; err?: string } {
  if (!Number.isInteger(n) || n < 2 || n > 30) {
    return { err: 'Enter an integer n between 2 and 30.' };
  }

  const elements = [...Array(n).keys()].filter((a) => !multiplicative || gcd(a, n) === 1);
  const op = (a: number, b: number) => (multiplicative ? (a * b) % n : (a + b) % n);
  const e = multiplicative ? 1 : 0;
  const symbol: '+' | '×' = multiplicative ? '×' : '+';

  const inv = (a: number) => elements.find((b) => op(a, b) === e)!;
  const orderOf = (a: number) => {
    let x = a;
    let k = 1;
    while (x !== e) {
      x = op(x, a);
      k++;
    }
    return k;
  };
  const generators = elements.filter((a) => orderOf(a) === elements.length);

  const closureOf = (seed: number[]) => {
    const s = new Set(seed);
    let changed = true;
    while (changed) {
      changed = false;
      for (const a of [...s]) {
        for (const b of [...s]) {
          const prod = op(a, b);
          if (!s.has(prod)) {
            s.add(prod);
            changed = true;
          }
        }
      }
    }
    return [...s].sort((x, y) => x - y);
  };

  const subgroups: number[][] = [];
  const seenKey = new Set<string>();
  const addSubgroup = (seed: number[]) => {
    const sub = closureOf(seed);
    const k = sub.join(',');
    if (!seenKey.has(k)) {
      seenKey.add(k);
      subgroups.push(sub);
    }
  };
  addSubgroup([e]);
  elements.forEach((a) => {
    addSubgroup([a]);
    elements.forEach((b) => addSubgroup([a, b]));
  });
  addSubgroup(elements);
  subgroups.sort((a, b) => a.length - b.length);

  const steps: GroupStep[] = [
    {
      showValues: false,
      animateReveal: false,
      highlightFn: () => '',
      note: `G = {${elements.join(', ')}} under ${
        multiplicative ? 'multiplication' : 'addition'
      } mod ${n}. Each cell holds a ${symbol} b.`,
    },
    {
      showValues: true,
      animateReveal: true,
      highlightFn: () => '',
      note: `Closure & Associativity: every entry in the Cayley table belongs to G, and modular ${
        multiplicative ? 'multiplication' : 'addition'
      } is associative.`,
    },
    {
      showValues: true,
      animateReveal: false,
      highlightFn: (a, b) => (a === e || b === e ? 'op' : ''),
      note: `Identity element e = ${e}: its row and column echo the table headings.`,
    },
    {
      showValues: true,
      animateReveal: false,
      highlightFn: (_a, _b, v) => (v === e ? 'nw' : ''),
      note: `Inverses: highlighted cells equal ${e}. ${elements
        .map((a) => `${a}⁻¹ = ${inv(a)}`)
        .join(', ')}.`,
    },
    {
      showValues: true,
      animateReveal: false,
      highlightFn: () => '',
      sideBadges: elements.map((a) => ({
        text: `ord(${a}) = ${orderOf(a)}`,
        highlight: generators.includes(a),
      })),
      note: generators.length
        ? `Element orders computed. Generators of order ${elements.length}: {${generators.join(
            ', '
          )}}, so G is cyclic.`
        : `Element orders computed. No element has order ${elements.length}, so G is not cyclic.`,
    },
  ];

  subgroups.slice(0, 14).forEach((H) => {
    const cosets: number[][] = [];
    const covered = new Set<number>();
    elements.forEach((a) => {
      if (!covered.has(a)) {
        const c = H.map((h) => op(a, h)).sort((x, y) => x - y);
        c.forEach((x) => covered.add(x));
        cosets.push(c);
      }
    });

    steps.push({
      showValues: true,
      animateReveal: false,
      highlightFn: (a, b) => (H.includes(a) && H.includes(b) ? 'op' : ''),
      cosets,
      note: `Subgroup H = {${H.join(', ')}} of order ${H.length}. Lagrange’s Theorem: ${
        cosets.length
      } disjoint left cosets × ${H.length} = ${elements.length}, so |H| divides |G|.`,
    });
  });

  return { data: { elements, symbol, op, steps } };
}

export const GroupsModule: React.FC<{ module: ModuleDefinition }> = ({ module }) => {
  const [nVal, setNVal] = useState('6');
  const [multMode, setMultMode] = useState(false);
  const [error, setError] = useState('');
  const [group, setGroup] = useState<GroupBuild | null>(null);
  const [hoverCell, setHoverCell] = useState<[number, number] | null>(null);

  const player = useStepPlayer<GroupStep>([]);

  const run = (nStr = nVal, isMult = multMode) => {
    setMultMode(isMult);
    const n = Number(nStr);
    const res = buildGroupSteps(n, isMult);
    if (res.err || !res.data) {
      setError(res.err || 'Invalid n');
      return;
    }
    setError('');
    setGroup(res.data);
    player.loadSteps(res.data.steps);
  };

  useEffect(() => {
    run('6', false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = player.currentStep;
  const elements = group?.elements || [];

  const presets = [
    {
      label: 'Z₆ under addition (Cyclic)',
      apply: () => {
        setNVal('6');
        run('6', false);
      },
    },
    {
      label: 'U(10) units under multiplication',
      apply: () => {
        setNVal('10');
        run('10', true);
      },
    },
    {
      label: 'U(15) units (Non-cyclic)',
      apply: () => {
        setNVal('15');
        run('15', true);
      },
    },
    {
      label: 'Z₁₂ subgroups & Lagrange cosets',
      apply: () => {
        setNVal('12');
        run('12', false);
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
      givenSummary={`${multMode ? `U(${nVal}) under × mod ${nVal}` : `Z_${nVal} under + mod ${nVal}`}`}
      onStepChange={player.goToStep}
      onTogglePlay={player.togglePlay}
      onSpeedChange={player.setSpeed}
      controls={
        <>
          <div>
            <label htmlFor="grp-n" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Modulus n (2 to 30)
            </label>
            <input
              id="grp-n"
              type="number"
              min={2}
              max={30}
              value={nVal}
              onChange={(e) => {
                setNVal(e.target.value);
                setError('');
              }}
              className="font-mono-tabular w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => run(nVal, false)}
              className={`w-full rounded-lg px-3.5 py-2 text-sm font-semibold cursor-pointer ${
                !multMode
                  ? 'bg-[var(--accent)] text-white'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
              }`}
            >
              Integers Zₙ (Addition mod n)
            </button>
            <button
              type="button"
              onClick={() => run(nVal, true)}
              className={`w-full rounded-lg px-3.5 py-2 text-sm font-semibold cursor-pointer ${
                multMode
                  ? 'bg-[var(--accent)] text-white'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
              }`}
            >
              Units U(n) (Multiplication mod n)
            </button>
          </div>
        </>
      }
      stage={
        group && (
          <div className="flex flex-col items-center gap-3">
            <div className="font-mono-tabular text-xs text-[var(--text-muted)]">
              {hoverCell
                ? `${hoverCell[0]} ${group.symbol} ${hoverCell[1]} ≡ ${group.op(
                    hoverCell[0],
                    hoverCell[1]
                  )} (mod ${nVal})`
                : `Cayley Table (${elements.length} × ${elements.length})`}
            </div>
            <div className="max-w-full overflow-x-auto">
              <table
                className={`dstl-table bg-[var(--bg-surface)] ${
                  elements.length > 9 ? 'compact' : ''
                }`}
              >
                <thead>
                  <tr>
                    <th>{group.symbol}</th>
                    {elements.map((b) => (
                      <th
                        key={b}
                        className={
                          hoverCell && hoverCell[1] === b ? 'text-[var(--accent)]!' : undefined
                        }
                      >
                        {b}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {elements.map((a, r) => (
                    <tr key={a}>
                      <th
                        className={
                          hoverCell && hoverCell[0] === a ? 'text-[var(--accent)]!' : undefined
                        }
                      >
                        {a}
                      </th>
                      {elements.map((b, c) => {
                        const val = group.op(a, b);
                        const hl = current?.highlightFn(a, b, val) || '';
                        const isCross = hoverCell && (hoverCell[0] === a || hoverCell[1] === b);
                        let cls = '';
                        if (hl === 'nw') {
                          cls = 'bg-[var(--warn-soft)] text-[var(--warn-text)] font-semibold';
                        } else if (hl === 'op') {
                          cls = 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold';
                        } else if (isCross) {
                          cls = 'bg-[var(--bg-subtle)]';
                        }
                        return (
                          <td
                            key={b}
                            onMouseEnter={() => setHoverCell([a, b])}
                            onMouseLeave={() => setHoverCell(null)}
                            style={
                              current?.animateReveal
                                ? { animationDelay: `${(r + c) * 35}ms` }
                                : undefined
                            }
                            className={`${current?.animateReveal ? 'cell-reveal ' : ''}${cls}`}
                          >
                            {current?.showValues ? val : '·'}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      }
      summary={
        (current?.sideBadges || current?.cosets) && (
          <div className="space-y-2 text-xs">
            {current.sideBadges && (
              <div className="font-mono-tabular flex flex-wrap gap-x-4 gap-y-1">
                {current.sideBadges.map((b) => (
                  <span
                    key={b.text}
                    className={
                      b.highlight
                        ? 'font-semibold text-[var(--warn)]'
                        : 'text-[var(--text-primary)]'
                    }
                  >
                    {b.text}
                    {b.highlight ? ' (generator)' : ''}
                  </span>
                ))}
              </div>
            )}
            {current.cosets && (
              <div className="font-mono-tabular flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold text-[var(--text-muted)]">Left Cosets aH:</span>
                {current.cosets.map((c, idx) => (
                  <span key={idx} className="font-medium text-[var(--text-primary)]">
                    {'{'}
                    {c.join(', ')}
                    {'}'}
                    {idx < current.cosets!.length - 1 ? '  ∪' : ''}
                  </span>
                ))}
              </div>
            )}
          </div>
        )
      }
    />
  );
};
