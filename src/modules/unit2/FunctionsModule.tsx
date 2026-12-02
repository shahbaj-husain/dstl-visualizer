import React, { useEffect, useState } from 'react';
import type { BaseStep, ModuleDefinition, NodeState } from '../../types/dstl';
import { ModuleFrame } from '../../components/ModuleFrame';
import { useStepPlayer } from '../../hooks/useStepPlayer';

interface ArrowEdge {
  from: string;
  to: string;
  tone: 'default' | 'ok' | 'bad';
}

interface FunctionStep extends BaseStep {
  arrows: ArrowEdge[];
  nodeStates: Record<string, NodeState>;
}

interface FunctionBuild {
  domain: string[];
  codomain: string[];
  steps: FunctionStep[];
}

function buildFunctionSteps(
  rawA: string,
  rawB: string,
  rawMap: string
): { data?: FunctionBuild; err?: string } {
  const splitList = (s: string) => [...new Set(s.split(/[,\s]+/).filter(Boolean))];
  const A = splitList(rawA);
  const B = splitList(rawB);
  const pairs = splitList(rawMap).map((p) => p.split('-'));

  if (!A.length || !B.length || A.length > 16 || B.length > 16) {
    return { err: 'Use 1 to 16 elements in domain A and codomain B.' };
  }
  if (!pairs.length || pairs.some((p) => p.length !== 2 || !A.includes(p[0]) || !B.includes(p[1]))) {
    return { err: 'Write mapping pairs as 1-a, 2-b using elements from A and B.' };
  }

  const arrows: ArrowEdge[] = [];
  const steps: FunctionStep[] = [
    {
      arrows: [],
      nodeStates: {},
      note: 'Left column is domain A, right column is codomain B. A valid function maps every element of A to exactly one element in B.',
    },
  ];

  pairs.forEach(([a, b]) => {
    arrows.push({ from: a, to: b, tone: 'default' });
    steps.push({
      arrows: arrows.map((x) => ({ ...x })),
      nodeStates: { [a]: 'cur', [b]: 'new' },
      note: `Map ${a} → ${b}, i.e., f(${a}) = ${b}.`,
    });
  });

  const missing = A.filter((a) => !pairs.some(([x]) => x === a));
  const duplicate = A.filter((a) => pairs.filter(([x]) => x === a).length > 1);

  if (missing.length || duplicate.length) {
    const states: Record<string, NodeState> = {};
    missing.concat(duplicate).forEach((a) => {
      states[a] = 'bad';
    });
    const flaggedArrows = arrows.map((ar) => ({
      ...ar,
      tone: (duplicate.includes(ar.from) ? 'bad' : 'default') as ArrowEdge['tone'],
    }));
    steps.push({
      arrows: flaggedArrows,
      nodeStates: states,
      note: `Not a function: ${missing.length ? `${missing.join(', ')} has no outgoing arrow. ` : ''}${
        duplicate.length ? `${duplicate.join(', ')} maps to multiple outputs.` : ''
      }`,
    });
  } else {
    const preimages = B.map((b) => A.filter((a) => pairs.some(([x, y]) => x === a && y === b)));
    const isInj = preimages.every((xs) => xs.length <= 1);
    const isSur = preimages.every((xs) => xs.length >= 1);

    const injStates: Record<string, NodeState> = {};
    B.forEach((b, idx) => {
      if (preimages[idx].length > 1) {
        injStates[b] = 'bad';
        preimages[idx].forEach((a) => {
          injStates[a] = 'bad';
        });
      }
    });

    const injArrows: ArrowEdge[] = arrows.map((ar) => ({
      ...ar,
      tone: preimages[B.indexOf(ar.to)].length > 1 ? 'bad' : 'ok',
    }));

    steps.push({
      arrows: injArrows,
      nodeStates: injStates,
      note: isInj
        ? 'One-one (injective): distinct inputs in A map to distinct outputs in B.'
        : `Not one-one: ${B.filter((_, j) => preimages[j].length > 1)
            .map((b) => `${preimages[B.indexOf(b)].join(' and ')} both map to ${b}`)
            .join('; ')}.`,
    });

    const surStates: Record<string, NodeState> = {};
    B.forEach((b, j) => {
      surStates[b] = preimages[j].length > 0 ? 'ok' : 'bad';
    });
    const unhit = B.filter((_, j) => preimages[j].length === 0);

    steps.push({
      arrows: arrows.map((x) => ({ ...x, tone: 'default' })),
      nodeStates: surStates,
      note: isSur
        ? 'Onto (surjective): every element in codomain B is reached (Range = B).'
        : `Not onto: ${unhit.join(', ')} ${unhit.length > 1 ? 'have' : 'has'} no preimage in A.`,
    });

    const range = B.filter((_, j) => preimages[j].length > 0);
    const verdict =
      isInj && isSur
        ? 'bijective (one-one and onto), so f⁻¹ exists'
        : isInj
        ? 'one-one (injective) but not onto'
        : isSur
        ? 'onto (surjective) but not one-one'
        : 'neither one-one nor onto';

    steps.push({
      arrows: arrows.map((x) => ({ ...x, tone: isInj && isSur ? 'ok' : 'default' })),
      nodeStates: {},
      note: `Summary: f is ${verdict}. Range = {${range.join(', ')}}, |A| = ${A.length}, |B| = ${B.length}.`,
    });
  }

  return { data: { domain: A, codomain: B, steps } };
}

export const FunctionsModule: React.FC<{ module: ModuleDefinition }> = ({ module }) => {
  const [domStr, setDomStr] = useState('1,2,3,4');
  const [codStr, setCodStr] = useState('a,b,c,d,e');
  const [mapStr, setMapStr] = useState('1-a,2-b,3-c,4-d');
  const [error, setError] = useState('');
  const [sets, setSets] = useState<{ domain: string[]; codomain: string[] }>({
    domain: ['1', '2', '3', '4'],
    codomain: ['a', 'b', 'c', 'd', 'e'],
  });

  const player = useStepPlayer<FunctionStep>([]);

  const run = (a = domStr, b = codStr, f = mapStr) => {
    const res = buildFunctionSteps(a, b, f);
    if (res.err || !res.data) {
      setError(res.err || 'Invalid input');
      return;
    }
    setError('');
    setSets({ domain: res.data.domain, codomain: res.data.codomain });
    player.loadSteps(res.data.steps);
  };

  useEffect(() => {
    run('1,2,3,4', 'a,b,c,d,e', '1-a,2-b,3-c,4-d');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = player.currentStep;
  const rowStep = 48;
  const height = Math.max(sets.domain.length, sets.codomain.length) * rowStep + 28;
  const yA = (idx: number) =>
    (height - sets.domain.length * rowStep) / 2 + rowStep / 2 + idx * rowStep;
  const yB = (idx: number) =>
    (height - sets.codomain.length * rowStep) / 2 + rowStep / 2 + idx * rowStep;

  const getNodeStyle = (id: string) => {
    const st = current?.nodeStates[id];
    if (st === 'bad') return { fill: 'var(--bad)', stroke: 'var(--bad)', text: '#ffffff' };
    if (st === 'ok') return { fill: 'var(--ok)', stroke: 'var(--ok)', text: '#ffffff' };
    if (st === 'new') return { fill: 'var(--warn-soft)', stroke: 'var(--warn)', text: 'var(--warn-text)' };
    if (st === 'cur') return { fill: 'var(--accent-soft)', stroke: 'var(--accent)', text: 'var(--accent)' };
    return { fill: 'var(--bg-surface)', stroke: 'var(--text-primary)', text: 'var(--text-primary)' };
  };

  const presets = [
    {
      label: 'Bijection (One-One & Onto)',
      apply: () => {
        setDomStr('1,2,3');
        setCodStr('a,b,c');
        setMapStr('1-a,2-b,3-c');
        run('1,2,3', 'a,b,c', '1-a,2-b,3-c');
      },
    },
    {
      label: 'One-One, not Onto',
      apply: () => {
        setDomStr('1,2');
        setCodStr('a,b,c');
        setMapStr('1-a,2-c');
        run('1,2', 'a,b,c', '1-a,2-c');
      },
    },
    {
      label: 'Onto, not One-One',
      apply: () => {
        setDomStr('1,2,3');
        setCodStr('a,b');
        setMapStr('1-a,2-a,3-b');
        run('1,2,3', 'a,b', '1-a,2-a,3-b');
      },
    },
    {
      label: 'Not a Function (one input mapped twice)',
      apply: () => {
        setDomStr('1,2,3');
        setCodStr('a,b');
        setMapStr('1-a,1-b,2-a');
        run('1,2,3', 'a,b', '1-a,1-b,2-a');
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
      givenSummary={`A = {${domStr}}, B = {${codStr}}, f = {${mapStr}}`}
      onStepChange={player.goToStep}
      onTogglePlay={player.togglePlay}
      onSpeedChange={player.setSpeed}
      controls={
        <>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="fn-a" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                Domain A
              </label>
              <input
                id="fn-a"
                type="text"
                value={domStr}
                onChange={(e) => {
                  setDomStr(e.target.value);
                  setError('');
                }}
                className="font-mono-tabular w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-sm text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label htmlFor="fn-b" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                Codomain B
              </label>
              <input
                id="fn-b"
                type="text"
                value={codStr}
                onChange={(e) => {
                  setCodStr(e.target.value);
                  setError('');
                }}
                className="font-mono-tabular w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-sm text-[var(--text-primary)]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="fn-map" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Pairs f: A → B
            </label>
            <input
              id="fn-map"
              type="text"
              value={mapStr}
              onChange={(e) => {
                setMapStr(e.target.value);
                setError('');
              }}
              className="font-mono-tabular w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
            />
          </div>

          <button
            type="button"
            onClick={() => run()}
            className="w-full rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:opacity-95 cursor-pointer"
          >
            Classify Function
          </button>
        </>
      }
      stage={
        <div className="max-h-[480px] w-full overflow-y-auto">
        <svg viewBox={`0 0 380 ${height}`} className="mx-auto w-full max-w-[440px]" role="img" aria-label="Function mapping diagram">
          <defs>
            <marker id="fn-arrow-def" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0 0L10 5L0 10z" fill="var(--border-strong)" />
            </marker>
            <marker id="fn-arrow-ok" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0 0L10 5L0 10z" fill="var(--ok)" />
            </marker>
            <marker id="fn-arrow-bad" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0 0L10 5L0 10z" fill="var(--bad)" />
            </marker>
          </defs>

          <text x={85} y={14} textAnchor="middle" className="text-xs font-semibold" fill="var(--text-muted)">
            Domain A
          </text>
          <text x={295} y={14} textAnchor="middle" className="text-xs font-semibold" fill="var(--text-muted)">
            Codomain B
          </text>

          {(current?.arrows || []).map((ar, idx) => {
            const iA = sets.domain.indexOf(ar.from);
            const iB = sets.codomain.indexOf(ar.to);
            if (iA < 0 || iB < 0) return null;
            const stroke =
              ar.tone === 'ok'
                ? 'var(--ok)'
                : ar.tone === 'bad'
                ? 'var(--bad)'
                : 'var(--border-strong)';
            const marker =
              ar.tone === 'ok'
                ? 'url(#fn-arrow-ok)'
                : ar.tone === 'bad'
                ? 'url(#fn-arrow-bad)'
                : 'url(#fn-arrow-def)';
            return (
              <line
                key={`${ar.from}-${ar.to}-${idx}`}
                x1={103}
                y1={yA(iA)}
                x2={273}
                y2={yB(iB)}
                stroke={stroke}
                strokeWidth={ar.tone === 'default' ? 2 : 2.75}
                markerEnd={marker}
              />
            );
          })}

          {sets.domain.map((a, idx) => {
            const st = getNodeStyle(a);
            return (
              <g key={a} transform={`translate(85, ${yA(idx)})`}>
                <circle r={17} fill={st.fill} stroke={st.stroke} strokeWidth={2} />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="font-mono-tabular text-sm font-semibold"
                  fill={st.text}
                >
                  {a}
                </text>
              </g>
            );
          })}

          {sets.codomain.map((b, idx) => {
            const st = getNodeStyle(b);
            return (
              <g key={b} transform={`translate(295, ${yB(idx)})`}>
                <circle r={17} fill={st.fill} stroke={st.stroke} strokeWidth={2} />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="font-mono-tabular text-sm font-semibold"
                  fill={st.text}
                >
                  {b}
                </text>
              </g>
            );
          })}
        </svg>
        </div>
      }
    />
  );
};
