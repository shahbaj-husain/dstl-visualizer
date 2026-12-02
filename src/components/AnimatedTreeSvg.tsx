import React, { useEffect, useState } from 'react';
import type { NodeState } from '../types/dstl';

export interface TreeLayoutNode {
  id: string;
  x: number;
  y: number;
  badge?: string;
  state?: NodeState;
}

export interface TreeLayoutEdge {
  from: string;
  to: string;
  highlight?: boolean;
}

interface AnimatedTreeSvgProps {
  nodes: TreeLayoutNode[];
  edges: TreeLayoutEdge[];
  width: number;
  height: number;
  tourPath?: string[];
  speed?: number;
  ariaLabel?: string;
}

export const AnimatedTreeSvg: React.FC<AnimatedTreeSvgProps> = ({
  nodes,
  edges,
  width,
  height,
  tourPath,
  speed = 1,
  ariaLabel = 'Animated tree diagram',
}) => {
  const [tokenPos, setTokenPos] = useState<[number, number] | null>(null);

  const posMap = React.useMemo(() => {
    const map: Record<string, [number, number]> = {};
    for (const n of nodes) {
      map[n.id] = [n.x, n.y];
    }
    return map;
  }, [nodes]);

  useEffect(() => {
    if (!tourPath || tourPath.length < 2) {
      setTokenPos(null);
      return;
    }
    let cancelled = false;
    let rafId = 0;
    const pts = tourPath.map((id) => posMap[id]).filter(Boolean);
    if (pts.length < 2) {
      setTokenPos(null);
      return;
    }

    const segDuration = Math.max(160, 380 / speed);
    const totalSegments = pts.length - 1;
    const startTime = performance.now();

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsed = now - startTime;
      const segFloat = elapsed / segDuration;
      const segIndex = Math.min(totalSegments - 1, Math.floor(segFloat));
      const localT = Math.min(1, segFloat - segIndex);
      const ease = localT < 0.5 ? 2 * localT * localT : 1 - Math.pow(-2 * localT + 2, 2) / 2;
      const p1 = pts[segIndex];
      const p2 = pts[segIndex + 1];
      setTokenPos([p1[0] + (p2[0] - p1[0]) * ease, p1[1] + (p2[1] - p1[1]) * ease]);
      if (segFloat < totalSegments) {
        rafId = requestAnimationFrame(tick);
      } else {
        setTimeout(() => {
          if (!cancelled) setTokenPos(null);
        }, 250);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [tourPath, posMap, speed]);

  const getStyle = (state?: NodeState) => {
    switch (state) {
      case 'new':
        return {
          fill: 'var(--warn-soft)',
          stroke: 'var(--warn)',
          strokeWidth: 2.5,
          textFill: 'var(--warn-text)',
        };
      case 'cur':
        return {
          fill: 'var(--accent-soft)',
          stroke: 'var(--accent)',
          strokeWidth: 3,
          textFill: 'var(--accent)',
        };
      case 'ok':
        return {
          fill: 'var(--ok)',
          stroke: 'var(--ok)',
          strokeWidth: 2,
          textFill: '#ffffff',
        };
      case 'bad':
        return {
          fill: 'var(--bad)',
          stroke: 'var(--bad)',
          strokeWidth: 2.5,
          textFill: '#ffffff',
        };
      default:
        return {
          fill: 'var(--bg-surface)',
          stroke: 'var(--text-primary)',
          strokeWidth: 1.75,
          textFill: 'var(--text-primary)',
        };
    }
  };

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel}
        className="mx-auto block w-full select-none overflow-visible"
        style={{
          minWidth: width > 620 ? `${width}px` : undefined,
          maxHeight: '480px',
        }}
      >
        {edges.map((e) => {
          const a = posMap[e.from];
          const b = posMap[e.to];
          if (!a || !b) return null;
          return (
            <line
              key={`${e.from}|${e.to}`}
              x1={a[0]}
              y1={a[1]}
              x2={b[0]}
              y2={b[1]}
              stroke={e.highlight ? 'var(--ok)' : 'var(--border-strong)'}
              strokeWidth={e.highlight ? 3 : 2}
              style={{ transition: 'all 360ms cubic-bezier(0.16, 1, 0.3, 1)' }}
            />
          );
        })}

        {nodes.map((n) => {
          const st = getStyle(n.state);
          return (
            <g
              key={n.id}
              style={{
                transform: `translate(${n.x}px, ${n.y}px)`,
                transition: 'transform 420ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <circle
                r={17}
                fill={st.fill}
                stroke={st.stroke}
                strokeWidth={st.strokeWidth}
                style={{ transition: 'fill 200ms ease, stroke 200ms ease' }}
              />
              <text
                textAnchor="middle"
                dominantBaseline="central"
                className="font-mono-tabular text-[13px] font-semibold"
                fill={st.textFill}
              >
                {n.id}
              </text>
              {n.badge !== undefined && n.badge !== '' && (
                <text
                  x={20}
                  y={-14}
                  className="font-mono-tabular text-[11px] font-medium"
                  fill="var(--text-muted)"
                >
                  {n.badge}
                </text>
              )}
            </g>
          );
        })}

        {tokenPos && (
          <circle
            cx={tokenPos[0]}
            cy={tokenPos[1]}
            r={8}
            fill="var(--warn)"
            stroke="var(--warn-text)"
            strokeWidth={2}
            pointerEvents="none"
          />
        )}
      </svg>
    </div>
  );
};
