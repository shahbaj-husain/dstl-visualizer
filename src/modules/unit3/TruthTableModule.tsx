import React, { useEffect, useState } from 'react';
import type { BaseStep, ModuleDefinition } from '../../types/dstl';
import { ModuleFrame } from '../../components/ModuleFrame';
import { useStepPlayer } from '../../hooks/useStepPlayer';
import {
  astLabel,
  collectSubformulas,
  evaluateAst,
  LOGIC_RULES,
  parseLogicFormula,
  type SubformulaEntry,
} from '../../utils/logicParser';

interface TruthTableStep extends BaseStep {
  visibleCols: number;
  newCol: number;
  operandCols: number[];
}

interface TruthTableBuild {
  headers: string[];
  rows: boolean[][];
  steps: TruthTableStep[];
}

function buildTruthTable(rawFormula: string): { data?: TruthTableBuild; err?: string } {
  let ast;
  const vars: string[] = [];
  const subs: SubformulaEntry[] = [];
  try {
    ast = parseLogicFormula(rawFormula);
    collectSubformulas(ast, vars, subs);
  } catch {
    return { err: 'Invalid propositional formula. Example: (p->q)&!r' };
  }

  if (!subs.length) {
    return { err: 'Include at least one operator such as ¬, ∧, ∨, →, or ↔.' };
  }
  if (vars.length > 5) {
    return { err: 'Use at most 5 variables (up to 32 rows) so the truth table remains readable.' };
  }

  vars.sort();
  const m = vars.length;
  const totalRows = 1 << m;
  const headers = [...vars, ...subs.map((s) => s.key)];
  const rows: boolean[][] = [];

  for (let r = 0; r < totalRows; r++) {
    const env: Record<string, boolean> = {};
    vars.forEach((v, j) => {
      env[v] = !((r >> (m - 1 - j)) & 1);
    });
    rows.push([...vars.map((v) => env[v]), ...subs.map((s) => evaluateAst(s.node, env))]);
  }

  const steps: TruthTableStep[] = [
    {
      visibleCols: m,
      newCol: -1,
      operandCols: [],
      note: `${m} variable${m > 1 ? 's' : ''} → ${totalRows} truth assignments (T = true, F = false).`,
    },
  ];

  subs.forEach((sub, j) => {
    const operands =
      sub.node.o === '!'
        ? [sub.node.a]
        : sub.node.o !== 'v'
        ? [sub.node.a, sub.node.b]
        : [];
    const operandCols = operands
      .map((opNode) => headers.indexOf(astLabel(opNode)))
      .filter((idx) => idx >= 0);

    steps.push({
      visibleCols: m + j + 1,
      newCol: m + j,
      operandCols,
      note: `Column "${sub.key}": ${LOGIC_RULES[sub.node.o as keyof typeof LOGIC_RULES]}.`,
    });
  });

  const lastColValues = rows.map((r) => r[r.length - 1]);
  const classification = lastColValues.every(Boolean)
    ? 'Result: Tautology (true in every row).'
    : lastColValues.some(Boolean)
    ? 'Result: Contingency (mixed true and false rows).'
    : 'Result: Contradiction (false in every row).';

  steps[steps.length - 1].note += ' ' + classification;

  return { data: { headers, rows, steps } };
}

export const TruthTableModule: React.FC<{ module: ModuleDefinition }> = ({ module }) => {
  const [formula, setFormula] = useState('(p->q)&!r');
  const [error, setError] = useState('');
  const [tableData, setTableData] = useState<{ headers: string[]; rows: boolean[][] }>({
    headers: [],
    rows: [],
  });

  const player = useStepPlayer<TruthTableStep>([]);

  const run = (expr = formula) => {
    const res = buildTruthTable(expr);
    if (res.err || !res.data) {
      setError(res.err || 'Invalid formula');
      return;
    }
    setError('');
    setTableData({ headers: res.data.headers, rows: res.data.rows });
    player.loadSteps(res.data.steps);
  };

  useEffect(() => {
    run('(p->q)&!r');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = player.currentStep;
  const visibleCols = current?.visibleCols ?? tableData.headers.length;

  const presets = [
    {
      label: 'De Morgan: ¬(p∧q) ↔ (¬p∨¬q)',
      apply: () => {
        setFormula('!(p&q)<->(!p|!q)');
        run('!(p&q)<->(!p|!q)');
      },
    },
    {
      label: 'Hypothetical Syllogism: ((p→q)∧(q→r))→(p→r)',
      apply: () => {
        setFormula('((p->q)&(q->r))->(p->r)');
        run('((p->q)&(q->r))->(p->r)');
      },
    },
    {
      label: 'Contradiction: p ∧ ¬p',
      apply: () => {
        setFormula('p&!p');
        run('p&!p');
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
      givenSummary={`Formula: ${formula}`}
      onStepChange={player.goToStep}
      onTogglePlay={player.togglePlay}
      onSpeedChange={player.setSpeed}
      controls={
        <>
          <div>
            <label htmlFor="tt-expr" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Propositional Formula
            </label>
            <input
              id="tt-expr"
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

          <button
            type="button"
            onClick={() => run()}
            className="w-full rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:opacity-95 cursor-pointer"
          >
            Build Truth Table
          </button>
          <p className="text-xs text-[var(--text-muted)]">
            ASCII shortcuts supported: <code className="font-mono-tabular">!</code>,{' '}
            <code className="font-mono-tabular">&amp;</code>,{' '}
            <code className="font-mono-tabular">|</code>,{' '}
            <code className="font-mono-tabular">-&gt;</code>,{' '}
            <code className="font-mono-tabular">&lt;-&gt;</code>.
          </p>
        </>
      }
      stage={
        <div className="max-h-[460px] w-full overflow-auto">
          <table
            className={`dstl-table mx-auto bg-[var(--bg-surface)] ${
              tableData.rows.length > 16 ? 'compact' : ''
            }`}
          >
            <thead className="sticky top-0 z-10">
              <tr>
                {tableData.headers.slice(0, visibleCols).map((h, c) => {
                  const isNew = c === current?.newCol;
                  const isOp = current?.operandCols.includes(c);
                  return (
                    <th
                      key={h}
                      className={
                        isNew
                          ? 'cell-reveal bg-[var(--warn-soft)]! text-[var(--warn-text)]!'
                          : isOp
                          ? 'bg-[var(--accent-soft)]! text-[var(--accent)]!'
                          : undefined
                      }
                    >
                      {h}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {tableData.rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.slice(0, visibleCols).map((val, c) => {
                    const isNew = c === current?.newCol;
                    const isOp = current?.operandCols.includes(c);
                    return (
                      <td
                        key={c}
                        style={isNew ? { animationDelay: `${rIdx * 45}ms` } : undefined}
                        className={`${
                          isNew
                            ? 'cell-reveal bg-[var(--warn-soft)] text-[var(--warn-text)] font-semibold'
                            : isOp
                            ? 'bg-[var(--accent-soft)]'
                            : ''
                        } ${val ? 'text-[var(--ok)] font-semibold' : 'text-[var(--bad)] font-semibold'}`}
                      >
                        {val ? 'T' : 'F'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      }
    />
  );
};
