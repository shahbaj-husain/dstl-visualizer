import React, { useEffect, useState } from 'react';
import type { BaseStep, ModuleDefinition } from '../../types/dstl';
import { ModuleFrame } from '../../components/ModuleFrame';
import { useStepPlayer } from '../../hooks/useStepPlayer';
import { formatFraction, formatSignedTerm } from '../../utils/mathFormat';

interface RecurrenceStep extends BaseStep {
  lines: string[];
  showVerifyTable: boolean;
}

interface RecurrenceBuild {
  seq: number[];
  evalFormula: (n: number) => number;
  steps: RecurrenceStep[];
}

function solveRecurrence(
  c1: number,
  c2: number,
  k: number,
  r: number,
  a0: number,
  a1: number
): { data?: RecurrenceBuild; err?: string } {
  if ([c1, c2, k, r, a0, a1].some((x) => !Number.isFinite(x)) || (!c1 && !c2) || (k !== 0 && r === 0)) {
    return {
      err: 'Enter valid numbers. At least one of c₁, c₂ must be non-zero, and r ≠ 0 when k ≠ 0.',
    };
  }

  const order2 = c2 !== 0;
  const D = c1 * c1 + 4 * c2;
  const q = Math.sqrt(Math.abs(D));
  const paren = (x: number) =>
    x < 0 || formatFraction(x).includes('/') ? `(${formatFraction(x)})` : formatFraction(x);
  const charPoly = (x: number) => (order2 ? x * x - c1 * x - c2 : x - c1);

  let rootType: 0 | 1 | 2 | 3 = 0;
  let roots: number[] = [];
  let homoExpr = '';
  let basis: (n: number) => number[];

  if (!order2) {
    rootType = 0;
    roots = [c1];
    homoExpr = `A·${paren(c1)}ⁿ`;
    basis = (n) => [c1 ** n];
  } else if (D > 1e-9) {
    rootType = 1;
    roots = [(c1 + q) / 2, (c1 - q) / 2];
    homoExpr = `A·${paren(roots[0])}ⁿ + B·${paren(roots[1])}ⁿ`;
    basis = (n) => [roots[0] ** n, roots[1] ** n];
  } else if (Math.abs(D) <= 1e-9) {
    rootType = 2;
    roots = [c1 / 2];
    homoExpr = `(A + B·n)·${paren(roots[0])}ⁿ`;
    basis = (n) => [roots[0] ** n, n * roots[0] ** n];
  } else {
    rootType = 3;
    const re = c1 / 2;
    const im = q / 2;
    const rho = Math.hypot(re, im);
    const theta = Math.atan2(im, re);
    roots = [re, im, rho, theta];
    homoExpr = `${formatFraction(rho)}ⁿ·(A·cos(nθ) + B·sin(nθ))`;
    basis = (n) => [rho ** n * Math.cos(n * theta), rho ** n * Math.sin(n * theta)];
  }

  let mult = 0;
  let C = 0;
  let partFn = (_n: number) => 0;
  let partExpr = '';

  if (k !== 0) {
    mult = Math.abs(charPoly(r)) < 1e-9 ? (order2 && Math.abs(2 * r - c1) < 1e-9 ? 2 : 1) : 0;
    C = mult
      ? -k / ((-1) ** mult * (c1 / r) + (-2) ** mult * (c2 / r ** 2))
      : k / (1 - c1 / r - c2 / r ** 2);
    partFn = (n) => C * (mult ? n ** mult : 1) * r ** n;
    partExpr = `${paren(C)}${mult ? `·n${mult > 1 ? '²' : ''}` : ''}·${paren(r)}ⁿ`;
  }

  let A = 0;
  let B = 0;
  if (!order2) {
    A = a0 - partFn(0);
  } else {
    const [x0, y0] = basis(0);
    const [x1, y1] = basis(1);
    const e0 = a0 - partFn(0);
    const e1 = a1 - partFn(1);
    const det = x0 * y1 - y0 * x1;
    A = (e0 * y1 - y0 * e1) / det;
    B = (x0 * e1 - x1 * e0) / det;
  }

  const cA = paren(A);
  const cB = paren(B);
  const homoSolved =
    rootType === 0
      ? `${cA}·${paren(c1)}ⁿ`
      : rootType === 1
      ? `${cA}·${paren(roots[0])}ⁿ + ${cB}·${paren(roots[1])}ⁿ`
      : rootType === 2
      ? `(${cA} + ${cB}·n)·${paren(roots[0])}ⁿ`
      : `${formatFraction(roots[2])}ⁿ·(${cA}·cos(nθ) + ${cB}·sin(nθ))`;

  const closedForm = homoSolved + (k !== 0 ? ` + ${partExpr}` : '');
  const seq: number[] = [a0];
  if (order2) seq.push(a1);
  for (let n = order2 ? 2 : 1; n < 12; n++) {
    seq.push(c1 * seq[n - 1] + (order2 ? c2 * seq[n - 2] : 0) + k * r ** n);
  }

  const evalFormula = (n: number) => {
    const b = basis(n);
    return b[0] * A + (order2 ? b[1] * B : 0) + partFn(n);
  };

  const lines: string[] = [];
  const steps: RecurrenceStep[] = [];
  const push = (line: string, note: string, showVerifyTable = false) => {
    lines.push(line);
    steps.push({ lines: [...lines], note, showVerifyTable });
  };

  push(
    `a(n) = ${formatFraction(c1)}·a(n−1)${
      order2 ? ` ${formatSignedTerm(c2)}·a(n−2)` : ''
    }${k !== 0 ? ` ${formatSignedTerm(k)}·${paren(r)}ⁿ` : ''},  a(0)=${formatFraction(a0)}${
      order2 ? `, a(1)=${formatFraction(a1)}` : ''
    }`,
    k !== 0
      ? 'Non-homogeneous recurrence: solve the homogeneous part first, find a particular solution for the forcing term, then apply initial conditions.'
      : 'Homogeneous linear recurrence: find roots of the characteristic polynomial.'
  );

  push(
    `Characteristic eq: ${
      order2
        ? `x² ${formatSignedTerm(-c1)}x ${formatSignedTerm(-c2)} = 0`
        : `x ${formatSignedTerm(-c1)} = 0`
    }`,
    'Substitute a(n) = xⁿ into the homogeneous relation.'
  );

  push(
    rootType === 0
      ? `Root: x = ${formatFraction(c1)}`
      : rootType === 1
      ? `D = ${formatFraction(D)} > 0  ⇒  x₁ = ${formatFraction(roots[0])}, x₂ = ${formatFraction(roots[1])}`
      : rootType === 2
      ? `D = 0  ⇒  repeated root x = ${formatFraction(roots[0])}`
      : `D = ${formatFraction(D)} < 0  ⇒  x = ${formatFraction(roots[0])} ± ${formatFraction(
          roots[1]
        )}i (ρ = ${formatFraction(roots[2])}, θ = ${formatFraction(roots[3] / Math.PI)}π)`,
    rootType === 1
      ? 'Distinct real roots produce independent terms r₁ⁿ and r₂ⁿ.'
      : rootType === 2
      ? 'A repeated root of multiplicity 2 requires multiplying the second basis term by n.'
      : rootType === 3
      ? 'Complex conjugate roots give real polar terms ρⁿ·cos(nθ) and ρⁿ·sin(nθ).'
      : 'Single characteristic root gives xⁿ.'
  );

  push(`Homogeneous solution: h(n) = ${homoExpr}`, 'Constants A and B will be fixed by initial conditions.');

  if (k !== 0) {
    push(
      `Particular trial: p(n) = C${mult ? `·n${mult > 1 ? '²' : ''}` : ''}·${paren(r)}ⁿ  ⇒  C = ${formatFraction(C)}`,
      mult
        ? `Resonance: r = ${formatFraction(r)} is already a characteristic root (multiplicity ${mult}), so multiply the trial by n${
            mult > 1 ? '²' : ''
          }.`
        : `r = ${formatFraction(r)} is not a characteristic root, so p(n) = C·${paren(r)}ⁿ works directly.`
    );
  }

  push(
    `Initial conditions: A = ${formatFraction(A)}${order2 ? `, B = ${formatFraction(B)}` : ''}`,
    `Substitute n = 0${order2 ? ' and n = 1' : ''} into the general solution to solve for constants.`
  );

  push(
    `Closed form: a(n) = ${closedForm}`,
    'Closed-form solution derived. Verify values against direct recurrence iteration below (n = 0..11).',
    true
  );

  return { data: { seq, evalFormula, steps } };
}

export const RecurrenceModule: React.FC<{ module: ModuleDefinition }> = ({ module }) => {
  const [params, setParams] = useState({
    c1: '5',
    c2: '-6',
    k: '0',
    r: '1',
    a0: '1',
    a1: '0',
  });
  const [error, setError] = useState('');
  const [build, setBuild] = useState<RecurrenceBuild | null>(null);

  const player = useStepPlayer<RecurrenceStep>([]);

  const run = (p = params) => {
    const res = solveRecurrence(
      Number(p.c1),
      Number(p.c2),
      Number(p.k),
      Number(p.r),
      Number(p.a0),
      Number(p.a1)
    );
    if (res.err || !res.data) {
      setError(res.err || 'Invalid parameters');
      return;
    }
    setError('');
    setBuild(res.data);
    player.loadSteps(res.data.steps);
  };

  useEffect(() => {
    run(params);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = player.currentStep;
  const fmtNum = (x: number) => String(Number(x.toFixed(4)));

  const presets = [
    {
      label: 'a(n) = 5a(n−1) − 6a(n−2), a₀=1, a₁=0',
      apply: () => {
        const p = { c1: '5', c2: '-6', k: '0', r: '1', a0: '1', a1: '0' };
        setParams(p);
        run(p);
      },
    },
    {
      label: 'Fibonacci: a₀=0, a₁=1',
      apply: () => {
        const p = { c1: '1', c2: '1', k: '0', r: '1', a0: '0', a1: '1' };
        setParams(p);
        run(p);
      },
    },
    {
      label: 'Repeated root: a(n) = 4a(n−1) − 4a(n−2)',
      apply: () => {
        const p = { c1: '4', c2: '-4', k: '0', r: '1', a0: '1', a1: '3' };
        setParams(p);
        run(p);
      },
    },
    {
      label: 'Complex roots: a(n) = 2a(n−1) − 2a(n−2)',
      apply: () => {
        const p = { c1: '2', c2: '-2', k: '0', r: '1', a0: '1', a1: '2' };
        setParams(p);
        run(p);
      },
    },
    {
      label: 'Non-homogeneous: a(n) = 3a(n−1) + 2, a₀=1',
      apply: () => {
        const p = { c1: '3', c2: '0', k: '2', r: '1', a0: '1', a1: '0' };
        setParams(p);
        run(p);
      },
    },
    {
      label: 'Resonance: a(n) = 5a(n−1) − 6a(n−2) + 2ⁿ',
      apply: () => {
        const p = { c1: '5', c2: '-6', k: '1', r: '2', a0: '1', a1: '0' };
        setParams(p);
        run(p);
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
      givenSummary={`c1=${params.c1}, c2=${params.c2}, k=${params.k}, r=${params.r}, a0=${params.a0}, a1=${params.a1}`}
      onStepChange={player.goToStep}
      onTogglePlay={player.togglePlay}
      onSpeedChange={player.setSpeed}
      controls={
        <>
          <p className="font-mono-tabular text-xs text-[var(--text-muted)]">
            a(n) = c₁·a(n−1) + c₂·a(n−2) + k·rⁿ
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(['c1', 'c2', 'k', 'r', 'a0', 'a1'] as const).map((field) => (
              <div key={field}>
                <label
                  htmlFor={`rec-${field}`}
                  className="mb-1 block text-xs font-semibold text-[var(--text-muted)]"
                >
                  {field}
                </label>
                <input
                  id={`rec-${field}`}
                  type="number"
                  step="any"
                  value={params[field]}
                  onChange={(e) => {
                    setParams((prev) => ({ ...prev, [field]: e.target.value }));
                    setError('');
                  }}
                  className="font-mono-tabular w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-sm text-[var(--text-primary)]"
                />
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => run()}
            className="w-full rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:opacity-95 cursor-pointer"
          >
            Solve Recurrence
          </button>
        </>
      }
      stage={
        <div className="space-y-4">
          <div className="space-y-2">
            {(current?.lines || []).map((line, idx) => {
              const isLast = idx === (current?.lines.length ?? 0) - 1;
              return (
                <div
                  key={idx}
                  className={`font-mono-tabular overflow-x-auto rounded-lg border px-3.5 py-2 text-xs sm:text-sm ${
                    isLast
                      ? 'cell-reveal border-[var(--warn)] bg-[var(--warn-soft)] text-[var(--warn-text)] font-semibold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  }`}
                >
                  {line}
                </div>
              );
            })}
          </div>

          {current?.showVerifyTable && build && (
            <div className="overflow-x-auto">
              <table className="dstl-table mx-auto bg-[var(--bg-surface)]">
                <thead>
                  <tr>
                    <th>n</th>
                    {build.seq.map((_, n) => (
                      <th key={n}>{n}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>Recurrence</th>
                    {build.seq.map((val, n) => (
                      <td key={n}>{fmtNum(val)}</td>
                    ))}
                  </tr>
                  <tr>
                    <th>Formula</th>
                    {build.seq.map((_, n) => (
                      <td key={n} className="cell-reveal" style={{ animationDelay: `${n * 55}ms` }}>
                        {fmtNum(build.evalFormula(n))}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th>Match</th>
                    {build.seq.map((val, n) => {
                      const ok =
                        Math.abs(val - build.evalFormula(n)) < 1e-6 * Math.max(1, Math.abs(val));
                      return (
                        <td
                          key={n}
                          className={
                            ok ? 'text-[var(--ok)] font-semibold' : 'text-[var(--bad)] font-semibold'
                          }
                        >
                          {ok ? '✓' : '✕'}
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      }
    />
  );
};
