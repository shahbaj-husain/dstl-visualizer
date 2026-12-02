import React, { useEffect, useState } from 'react';
import type { BaseStep, ModuleDefinition } from '../../types/dstl';
import { ModuleFrame } from '../../components/ModuleFrame';
import { useStepPlayer } from '../../hooks/useStepPlayer';

interface VennStep extends BaseStep {
  highlightedMasks: number[];
  tone: 'new' | 'bad' | 'ok' | 'none';
  formula: string;
}

interface VennData {
  k: 2 | 3;
  names: string;
  regionCounts: Record<number, number>;
  steps: VennStep[];
}

function buildVennData(rawA: string, rawB: string, rawC: string): { data?: VennData; err?: string } {
  const parseSet = (s: string) => [...new Set(s.split(/[,\s]+/).filter(Boolean))];
  const setsRaw = [parseSet(rawA), parseSet(rawB), parseSet(rawC)];

  if (!setsRaw[0].length || !setsRaw[1].length || setsRaw.some((s) => s.length > 100)) {
    return { err: 'Enter elements for sets A and B (up to 100 elements per set). Set C is optional.' };
  }

  const k: 2 | 3 = setsRaw[2].length > 0 ? 3 : 2;
  const sets = setsRaw.slice(0, k);
  const names = 'ABC'.slice(0, k);
  const union = [...new Set(sets.flat())];

  const intersectionSize = (mask: number) =>
    union.filter((el) => sets.every((s, j) => !((mask >> j) & 1) || s.includes(el))).length;

  const exactRegionCount = (regionMask: number) =>
    union.filter((el) => sets.every((s, j) => s.includes(el) === Boolean((regionMask >> j) & 1)))
      .length;

  const regionCounts: Record<number, number> = {};
  for (let r = 1; r < 1 << k; r++) {
    regionCounts[r] = exactRegionCount(r);
  }

  const maskName = (m: number) =>
    [0, 1, 2]
      .filter((j) => (m >> j) & 1)
      .map((j) => names[j])
      .join('∩');

  const M1 = k === 3 ? [1, 2, 4] : [1, 2];
  const M2 = k === 3 ? [3, 5, 6] : [3];
  const M3 = k === 3 ? [7] : [];

  const sz1 = M1.map(intersectionSize);
  const sz2 = M2.map(intersectionSize);
  const sz3 = M3.map(intersectionSize);

  const sum = (arr: number[]) => arr.reduce((a, b) => a + b, 0);
  const s1 = sum(sz1);
  const s2 = s1 - sum(sz2);
  const s3 = s2 + sum(sz3);
  const unionLabel = names.split('').join(' ∪ ');

  const steps: VennStep[] = [
    {
      highlightedMasks: [],
      tone: 'none',
      formula: `Target: |${unionLabel}|`,
      note: `Count every element in ${unionLabel} exactly once. Numbers inside regions show disjoint element counts.`,
    },
    {
      highlightedMasks: M1,
      tone: 'new',
      formula: `${sz1.join(' + ')} = ${s1}`,
      note: `Step 1 (Add singles): ${M1.map((m, idx) => `|${maskName(m)}| = ${sz1[idx]}`).join(', ')}. Overlaps are over-counted.`,
    },
    {
      highlightedMasks: M2,
      tone: 'bad',
      formula: `${s1} − (${sz2.join(' + ')}) = ${s2}`,
      note: `Step 2 (Subtract pairs): ${M2.map((m, idx) => `|${maskName(m)}| = ${sz2[idx]}`).join(', ')}. Running total = ${s2}.`,
    },
  ];

  if (k === 3) {
    steps.push({
      highlightedMasks: M3,
      tone: 'new',
      formula: `${s2} + ${sz3[0]} = ${s3}`,
      note: `Step 3 (Add triple overlap): A∩B∩C was added 3 times and subtracted 3 times (net 0), so add |A∩B∩C| = ${sz3[0]}. Running total = ${s3}.`,
    });
  }

  steps.push({
    highlightedMasks: [1, 2, 3, 4, 5, 6, 7].filter((m) => m < 1 << k),
    tone: 'ok',
    formula: `|${unionLabel}| = ${s3}`,
    note: `Result: |${unionLabel}| = ${s3}. Direct union count: {${union.join(', ')}} has ${union.length} elements.`,
  });

  return {
    data: { k, names, regionCounts, steps },
  };
}

export const InclusionExclusionModule: React.FC<{ module: ModuleDefinition }> = ({ module }) => {
  const [aStr, setAStr] = useState('1,2,3,4,5,6');
  const [bStr, setBStr] = useState('4,5,6,7,8');
  const [cStr, setCStr] = useState('6,8,9,10');
  const [error, setError] = useState('');
  const [vennMeta, setVennMeta] = useState<{ k: 2 | 3; names: string; regionCounts: Record<number, number> }>({
    k: 3,
    names: 'ABC',
    regionCounts: {},
  });

  const player = useStepPlayer<VennStep>([]);

  const run = (a = aStr, b = bStr, c = cStr) => {
    const res = buildVennData(a, b, c);
    if (res.err || !res.data) {
      setError(res.err || 'Invalid sets');
      return;
    }
    setError('');
    setVennMeta({
      k: res.data.k,
      names: res.data.names,
      regionCounts: res.data.regionCounts,
    });
    player.loadSteps(res.data.steps);
  };

  useEffect(() => {
    run('1,2,3,4,5,6', '4,5,6,7,8', '6,8,9,10');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = player.currentStep;
  const k = vennMeta.k;
  const circles: [number, number][] =
    k === 3
      ? [
          [145, 95],
          [235, 95],
          [190, 172],
        ]
      : [
          [145, 130],
          [235, 130],
        ];
  const labelCoords: Record<number, [number, number]> =
    k === 3
      ? {
          1: [106, 80],
          2: [274, 80],
          4: [190, 218],
          3: [190, 62],
          5: [142, 146],
          6: [238, 146],
          7: [190, 118],
        }
      : {
          1: [106, 130],
          2: [274, 130],
          3: [190, 130],
        };
  const radius = 74;

  const fillColor =
    current?.tone === 'new'
      ? 'var(--warn)'
      : current?.tone === 'bad'
      ? 'var(--bad)'
      : current?.tone === 'ok'
      ? 'var(--ok)'
      : 'transparent';

  const renderIntersectionShape = (mask: number, idx: number) => {
    const activeBits = [0, 1, 2].filter((j) => (mask >> j) & 1);
    if (!activeBits.length) return null;
    const baseCircle = (
      <circle
        cx={circles[activeBits[0]][0]}
        cy={circles[activeBits[0]][1]}
        r={radius}
        fill={fillColor}
        fillOpacity={0.38}
        clipPath={activeBits[1] !== undefined ? `url(#venn-clip-${activeBits[1]})` : undefined}
      />
    );
    return (
      <g
        key={`${mask}-${idx}`}
        clipPath={activeBits[2] !== undefined ? `url(#venn-clip-${activeBits[2]})` : undefined}
      >
        {baseCircle}
      </g>
    );
  };

  const presets = [
    {
      label: 'Three overlapping sets (A, B, C)',
      apply: () => {
        setAStr('1,2,3,4,5,6');
        setBStr('4,5,6,7,8');
        setCStr('6,8,9,10');
        run('1,2,3,4,5,6', '4,5,6,7,8', '6,8,9,10');
      },
    },
    {
      label: 'Multiples of 2 or 3 up to 20 (2 sets)',
      apply: () => {
        setAStr('2,4,6,8,10,12,14,16,18,20');
        setBStr('3,6,9,12,15,18');
        setCStr('');
        run('2,4,6,8,10,12,14,16,18,20', '3,6,9,12,15,18', '');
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
      givenSummary={`A = {${aStr}}, B = {${bStr}}${cStr.trim() ? `, C = {${cStr}}` : ''}`}
      onStepChange={player.goToStep}
      onTogglePlay={player.togglePlay}
      onSpeedChange={player.setSpeed}
      controls={
        <>
          <div>
            <label htmlFor="ie-a" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Set A
            </label>
            <input
              id="ie-a"
              type="text"
              value={aStr}
              onChange={(e) => {
                setAStr(e.target.value);
                setError('');
              }}
              className="font-mono-tabular w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label htmlFor="ie-b" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Set B
            </label>
            <input
              id="ie-b"
              type="text"
              value={bStr}
              onChange={(e) => {
                setBStr(e.target.value);
                setError('');
              }}
              className="font-mono-tabular w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label htmlFor="ie-c" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Set C (leave blank for 2-set Venn)
            </label>
            <input
              id="ie-c"
              type="text"
              value={cStr}
              placeholder="Optional"
              onChange={(e) => {
                setCStr(e.target.value);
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
            Count Union
          </button>
        </>
      }
      stage={
        <svg viewBox="0 0 380 270" className="mx-auto w-full max-w-[460px]" role="img" aria-label="Venn diagram">
          <defs>
            {circles.map(([cx, cy], idx) => (
              <clipPath key={idx} id={`venn-clip-${idx}`}>
                <circle cx={cx} cy={cy} r={radius} />
              </clipPath>
            ))}
          </defs>

          {(current?.highlightedMasks || []).map((m, idx) => renderIntersectionShape(m, idx))}

          {circles.map(([cx, cy], idx) => (
            <g key={idx}>
              <circle
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke="var(--text-primary)"
                strokeWidth={2}
              />
              <text
                x={cx + (idx === 0 ? -86 : idx === 1 ? 86 : 0)}
                y={cy + (idx === 2 ? 92 : -68)}
                textAnchor="middle"
                className="text-sm font-bold"
                fill="var(--text-primary)"
              >
                {vennMeta.names[idx]}
              </text>
            </g>
          ))}

          {Object.entries(labelCoords).map(([maskKey, [x, y]]) => (
            <text
              key={maskKey}
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="central"
              className="font-mono-tabular text-sm font-semibold"
              fill="var(--text-primary)"
            >
              {vennMeta.regionCounts[Number(maskKey)] ?? 0}
            </text>
          ))}
        </svg>
      }
      summary={
        current?.formula && (
          <div className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)]">
            {current.formula}
          </div>
        )
      }
    />
  );
};
