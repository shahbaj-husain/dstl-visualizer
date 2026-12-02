import React, { useEffect, useState } from 'react';
import type { BaseStep, ModuleDefinition } from '../../types/dstl';
import { ModuleFrame } from '../../components/ModuleFrame';
import { useStepPlayer } from '../../hooks/useStepPlayer';
import {
  collectSubformulas,
  distributeOperator,
  eliminateImplications,
  evaluateAst,
  flattenOperator,
  parseLogicFormula,
  prettyAst,
  pushNegationInward,
} from '../../utils/logicParser';

interface NormalFormStep extends BaseStep {
  lines: string[];
}

function buildNormalFormSteps(
  rawFormula: string,
  targetDnf: boolean
): { steps?: NormalFormStep[]; err?: string } {
  let ast;
  const vars: string[] = [];
  try {
    ast = parseLogicFormula(rawFormula);
    collectSubformulas(ast, vars, []);
  } catch {
    return { err: 'Invalid formula. Example: (p->q)&!r' };
  }
  if (vars.length > 6) {
    return { err: 'Use at most 6 propositional variables.' };
  }
  vars.sort();

  const outerOp: '&' | '|' = targetDnf ? '|' : '&';
  const innerOp: '&' | '|' = targetDnf ? '&' : '|';
  const formName = targetDnf ? 'DNF' : 'CNF';

  const e1 = eliminateImplications(ast);
  const e2 = pushNegationInward(e1, false);
  const e3 = distributeOperator(e2, outerOp);

  const joinInner = targetDnf ? ' ∧ ' : ' ∨ ';
  const joinOuter = targetDnf ? ' ∨ ' : ' ∧ ';

  const rawClauses = flattenOperator(e3, outerOp)
    .map((c) => [...new Set(flattenOperator(c, innerOp).map((lit) => prettyAst(lit)))])
    .filter((clause) => !clause.some((lit) => clause.includes('¬' + lit)));

  const uniqueClauses = rawClauses.filter(
    (c, idx) =>
      rawClauses.findIndex(
        (d) => d.length === c.length && d.every((lit) => c.includes(lit))
      ) === idx
  );

  const simplifiedClauses = uniqueClauses.filter(
    (c) =>
      !uniqueClauses.some(
        (d) => d !== c && d.length < c.length && d.every((lit) => c.includes(lit))
      )
  );

  const simplifiedStr = simplifiedClauses.length
    ? simplifiedClauses
        .map((c) =>
          c.length > 1 && simplifiedClauses.length > 1
            ? `(${c.join(joinInner)})`
            : c.join(joinInner)
        )
        .join(joinOuter)
    : targetDnf
    ? 'F (Contradiction)'
    : 'T (Tautology)';

  const trueRows: number[] = [];
  const falseRows: number[] = [];
  const minterms: string[] = [];
  const maxterms: string[] = [];

  for (let n = 0; n < 1 << vars.length; n++) {
    const env: Record<string, boolean> = {};
    vars.forEach((v, j) => {
      env[v] = Boolean((n >> (vars.length - 1 - j)) & 1);
    });
    if (evaluateAst(ast, env)) {
      trueRows.push(n);
      minterms.push(`(${vars.map((v) => (env[v] ? v : `¬${v}`)).join(' ∧ ')})`);
    } else {
      falseRows.push(n);
      maxterms.push(`(${vars.map((v) => (env[v] ? `¬${v}` : v)).join(' ∨ ')})`);
    }
  }

  const canonical = targetDnf
    ? minterms.join(' ∨ ') || 'F'
    : maxterms.join(' ∧ ') || 'T';

  const lines: string[] = [];
  const steps: NormalFormStep[] = [];
  const push = (line: string, note: string) => {
    lines.push(line);
    steps.push({ lines: [...lines], note });
  };

  push(
    `F = ${prettyAst(ast)}`,
    `Convert F to ${formName} (${
      targetDnf ? 'Disjunctive Normal Form: OR of ANDs' : 'Conjunctive Normal Form: AND of ORs'
    }).`
  );
  push(
    `1. Eliminate →, ↔ :  ${prettyAst(e1)}`,
    'Apply p → q ≡ ¬p ∨ q and p ↔ q ≡ (¬p ∨ q) ∧ (¬q ∨ p).'
  );
  push(
    `2. Push ¬ inward :  ${prettyAst(e2)}`,
    'Apply De Morgan’s laws and double negation ¬¬p ≡ p until ¬ sits only on atoms.'
  );
  push(
    `3. Distribute ${targetDnf ? '∧ over ∨' : '∨ over ∧'} :  ${prettyAst(e3)}`,
    `Apply distributivity until the outer connective is ${targetDnf ? '∨' : '∧'}.`
  );
  push(
    `4. Simplify (${formName}) :  ${simplifiedStr}`,
    'Remove duplicate literals, tautological/contradictory clauses, and absorbed terms.'
  );
  push(
    `5. Principal ${formName} (Table Check) :  ${canonical}`,
    `True rows: {${trueRows.join(', ') || 'none'}}, False rows: {${
      falseRows.join(', ') || 'none'
    }}. Canonical ${formName} matches every assignment.`
  );

  return { steps };
}

export const NormalFormsModule: React.FC<{ module: ModuleDefinition }> = ({ module }) => {
  const [formula, setFormula] = useState('(p->q)&!r');
  const [mode, setMode] = useState<'cnf' | 'dnf'>('cnf');
  const [error, setError] = useState('');

  const player = useStepPlayer<NormalFormStep>([]);

  const run = (expr = formula, targetMode: 'cnf' | 'dnf' = mode) => {
    setMode(targetMode);
    const res = buildNormalFormSteps(expr, targetMode === 'dnf');
    if (res.err || !res.steps) {
      setError(res.err || 'Invalid formula');
      return;
    }
    setError('');
    player.loadSteps(res.steps);
  };

  useEffect(() => {
    run('(p->q)&!r', 'cnf');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lines = player.currentStep?.lines || [];

  const presets = [
    {
      label: '(p → q) ∧ ¬r to CNF',
      apply: () => {
        setFormula('(p->q)&!r');
        run('(p->q)&!r', 'cnf');
      },
    },
    {
      label: 'p ↔ q to DNF',
      apply: () => {
        setFormula('p<->q');
        run('p<->q', 'dnf');
      },
    },
    {
      label: '¬(p ∧ q) → r to DNF',
      apply: () => {
        setFormula('!(p&q)->r');
        run('!(p&q)->r', 'dnf');
      },
    },
    {
      label: '(p ∨ q) ∧ (¬p ∨ r) to CNF',
      apply: () => {
        setFormula('(p|q)&(!p|r)');
        run('(p|q)&(!p|r)', 'cnf');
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
      givenSummary={`Formula: ${formula}, Target: ${mode.toUpperCase()}`}
      onStepChange={player.goToStep}
      onTogglePlay={player.togglePlay}
      onSpeedChange={player.setSpeed}
      controls={
        <>
          <div>
            <label htmlFor="nf-expr" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Propositional Formula
            </label>
            <input
              id="nf-expr"
              type="text"
              value={formula}
              autoCapitalize="off"
              autoComplete="off"
              onChange={(e) => {
                setFormula(e.target.value);
                setError('');
              }}
              className="font-mono-tabular w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['¬', '∧', '∨', '→', '↔', '(', ')'].map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => setFormula((prev) => prev + sym)}
                className="font-mono-tabular rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
              >
                {sym}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => run(formula, 'cnf')}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold cursor-pointer ${
                mode === 'cnf'
                  ? 'bg-[var(--accent)] text-white'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
              }`}
            >
              Convert to CNF
            </button>
            <button
              type="button"
              onClick={() => run(formula, 'dnf')}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold cursor-pointer ${
                mode === 'dnf'
                  ? 'bg-[var(--accent)] text-white'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
              }`}
            >
              Convert to DNF
            </button>
          </div>
        </>
      }
      stage={
        <div className="space-y-2">
          {lines.map((line, idx) => {
            const isLatest = idx === lines.length - 1;
            return (
              <div
                key={idx}
                className={`font-mono-tabular overflow-x-auto rounded-lg border px-3.5 py-2.5 text-xs sm:text-sm ${
                  isLatest
                    ? 'cell-reveal border-[var(--warn)] bg-[var(--warn-soft)] text-[var(--warn-text)] font-semibold'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                }`}
              >
                {line}
              </div>
            );
          })}
        </div>
      }
    />
  );
};
