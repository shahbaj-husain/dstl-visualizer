import React, { useEffect, useRef, useState } from 'react';
import { Move, PlusCircle, Link2, Trash2 } from 'lucide-react';
import type { NodeState } from '../types/dstl';

export interface GraphRenderEdge {
  a: string;
  b: string;
  weight?: number | string;
  state?: 'default' | 'tree' | 'rejected' | 'highlight';
  directed?: boolean;
}

export interface InteractiveGraphCanvasProps {
  vertices: string[];
  edges: GraphRenderEdge[];
  positions: Record<string, [number, number]>;
  onPositionsChange?: (next: Record<string, [number, number]>) => void;
  nodeStates?: Record<string, NodeState>;
  nodeFillColors?: Record<string, string>;
  nodeLabels?: Record<string, string>;
  tourPath?: string[];
  speed?: number;
  width?: number;
  height?: number;
  editable?: boolean;
  weighted?: boolean;
  directed?: boolean;
  maxVertices?: number;
  onAddVertex?: (id: string, pos: [number, number]) => void;
  onToggleEdge?: (a: string, b: string, weight?: number) => void;
  onDeleteVertex?: (id: string) => void;
  onDeleteEdge?: (a: string, b: string) => void;
  ariaLabel?: string;
}

type EditorTool = 'move' | 'node' | 'edge' | 'delete';

export const InteractiveGraphCanvas: React.FC<InteractiveGraphCanvasProps> = ({
  vertices,
  edges,
  positions,
  onPositionsChange,
  nodeStates = {},
  nodeFillColors = {},
  nodeLabels = {},
  tourPath,
  speed = 1,
  width = 440,
  height = 310,
  editable = false,
  weighted = false,
  directed = false,
  maxVertices = 10,
  onAddVertex,
  onToggleEdge,
  onDeleteVertex,
  onDeleteEdge,
  ariaLabel = 'Interactive graph diagram',
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [tool, setTool] = useState<EditorTool>('move');
  const [edgeSource, setEdgeSource] = useState<string | null>(null);
  const [pendingWeightPair, setPendingWeightPair] = useState<{ a: string; b: string; val: string } | null>(null);
  const [dragState, setDragState] = useState<{
    id: string;
    moved: boolean;
    startX: number;
    startY: number;
  } | null>(null);
  const [tokenPos, setTokenPos] = useState<[number, number] | null>(null);

  // Smooth animated token along tourPath
  useEffect(() => {
    if (!tourPath || tourPath.length < 2) {
      setTokenPos(null);
      return;
    }
    let cancelled = false;
    let rafId = 0;
    const pts = tourPath.map((id) => positions[id]).filter(Boolean);
    if (pts.length < 2) {
      setTokenPos(null);
      return;
    }

    const segDuration = Math.max(180, 420 / speed);
    const totalSegments = pts.length - 1;
    const startTime = performance.now();

    const step = (now: number) => {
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
        rafId = requestAnimationFrame(step);
      } else {
        setTimeout(() => {
          if (!cancelled) setTokenPos(null);
        }, 260);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [tourPath, positions, speed]);

  const toSvgCoords = (clientX: number, clientY: number): [number, number] => {
    const svg = svgRef.current;
    if (!svg) return [width / 2, height / 2];
    const ctm = svg.getScreenCTM();
    if (!ctm) return [width / 2, height / 2];
    const pt = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    return [
      Math.max(22, Math.min(width - 22, pt.x)),
      Math.max(22, Math.min(height - 22, pt.y)),
    ];
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const target = e.target as Element;
    const nodeEl = target.closest('[data-node-id]');
    const nodeId = nodeEl?.getAttribute('data-node-id') || null;
    const coords = toSvgCoords(e.clientX, e.clientY);

    if (tool === 'move' || !editable) {
      if (nodeId) {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragState({ id: nodeId, moved: false, startX: coords[0], startY: coords[1] });
      }
      return;
    }

    if (tool === 'node' && !nodeId) {
      if (vertices.length >= maxVertices || !onAddVertex) return;
      const numeric = vertices.every((v) => /^\d+$/.test(v));
      const nextId = numeric
        ? String(Math.max(0, ...vertices.map(Number)) + 1)
        : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find((ch) => !vertices.includes(ch)) ||
          `V${vertices.length + 1}`;
      onAddVertex(nextId, [Math.round(coords[0]), Math.round(coords[1])]);
      return;
    }

    if (tool === 'edge' && nodeId) {
      if (!edgeSource) {
        setEdgeSource(nodeId);
      } else if (edgeSource === nodeId) {
        setEdgeSource(null);
      } else {
        const exists = edges.some((ed) =>
          directed
            ? ed.a === edgeSource && ed.b === nodeId
            : (ed.a === edgeSource && ed.b === nodeId) || (ed.a === nodeId && ed.b === edgeSource)
        );
        if (weighted && (!exists || directed)) {
          const existing = edges.find((ed) =>
            directed
              ? ed.a === edgeSource && ed.b === nodeId
              : (ed.a === edgeSource && ed.b === nodeId) ||
                (ed.a === nodeId && ed.b === edgeSource)
          );
          setPendingWeightPair({
            a: edgeSource,
            b: nodeId,
            val: existing?.weight !== undefined ? String(existing.weight) : '1',
          });
          setEdgeSource(null);
        } else {
          onToggleEdge?.(edgeSource, nodeId);
          setEdgeSource(null);
        }
      }
      return;
    }

    if (tool === 'delete') {
      if (nodeId) {
        onDeleteVertex?.(nodeId);
        return;
      }
      const edgeEl = target.closest('[data-edge-key]');
      const eKey = edgeEl?.getAttribute('data-edge-key');
      if (eKey) {
        const [a, b] = eKey.split('|');
        onDeleteEdge?.(a, b);
      }
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState || !onPositionsChange) return;
    const coords = toSvgCoords(e.clientX, e.clientY);
    if (!dragState.moved && Math.hypot(coords[0] - dragState.startX, coords[1] - dragState.startY) < 3) {
      return;
    }
    setDragState((prev) => (prev ? { ...prev, moved: true } : null));
    onPositionsChange({
      ...positions,
      [dragState.id]: [Math.round(coords[0]), Math.round(coords[1])],
    });
  };

  const handleCanvasPointerUp = () => {
    setDragState(null);
  };

  const getNodeStyle = (id: string) => {
    const customFill = nodeFillColors[id];
    const state = edgeSource === id ? 'cur' : nodeStates[id] || 'default';

    if (customFill) {
      return {
        fill: customFill,
        stroke: state === 'bad' ? 'var(--bad)' : state === 'cur' ? 'var(--accent)' : 'var(--text-primary)',
        strokeWidth: state === 'bad' || state === 'cur' ? 3 : 1.75,
        textFill: '#ffffff',
      };
    }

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
    <div className="relative flex flex-col gap-2">
      {editable && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setTool('move');
                setEdgeSource(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                tool === 'move'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Move className="h-3.5 w-3.5" />
              <span>Move</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTool('node');
                setEdgeSource(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                tool === 'node'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>Add Node</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTool('edge');
                setEdgeSource(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                tool === 'edge'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>{weighted ? 'Add / Edit Edge' : 'Toggle Edge'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTool('delete');
                setEdgeSource(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                tool === 'delete'
                  ? 'bg-[var(--bad-soft)] text-[var(--bad)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </button>
          </div>
          <span className="text-xs text-[var(--text-muted)]">
            {tool === 'move' && 'Drag vertices to rearrange'}
            {tool === 'node' && `Click empty canvas to add (${vertices.length}/${maxVertices})`}
            {tool === 'edge' &&
              (edgeSource
                ? `Selected ${edgeSource} — click target vertex`
                : 'Click source then target vertex')}
            {tool === 'delete' && 'Click a vertex or edge to remove'}
          </span>
        </div>
      )}

      {/* Inline weight editor popover (replaces window.prompt safely) */}
      {pendingWeightPair && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const num = Number(pendingWeightPair.val);
            if (Number.isFinite(num) && (directed || num >= 0)) {
              onToggleEdge?.(pendingWeightPair.a, pendingWeightPair.b, num);
            }
            setPendingWeightPair(null);
          }}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-2 text-xs"
        >
          <span className="font-medium text-[var(--text-primary)]">
            Weight for {pendingWeightPair.a} {directed ? '→' : '—'} {pendingWeightPair.b}:
          </span>
          <input
            type="number"
            step="any"
            autoFocus
            value={pendingWeightPair.val}
            onChange={(e) =>
              setPendingWeightPair((prev) => (prev ? { ...prev, val: e.target.value } : null))
            }
            className="font-mono-tabular w-20 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--text-primary)]"
          />
          <button
            type="submit"
            className="rounded-md bg-[var(--accent)] px-2.5 py-1 font-semibold text-white cursor-pointer"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={() => setPendingWeightPair(null)}
            className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[var(--text-primary)] cursor-pointer"
          >
            Cancel
          </button>
        </form>
      )}

      <div className="w-full overflow-x-auto">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={ariaLabel}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerCancel={handleCanvasPointerUp}
          className="mx-auto block w-full select-none touch-none overflow-visible"
          style={{
            minWidth: width > 620 ? `${width}px` : undefined,
            maxHeight: '480px',
          }}
        >
        <defs>
          <marker
            id="dstl-arrow-default"
            markerWidth="7"
            markerHeight="7"
            refX="6"
            refY="3.5"
            orient="auto"
          >
            <path d="M0,0 L7,3.5 L0,7 z" fill="var(--border-strong)" />
          </marker>
          <marker
            id="dstl-arrow-tree"
            markerWidth="7"
            markerHeight="7"
            refX="6"
            refY="3.5"
            orient="auto"
          >
            <path d="M0,0 L7,3.5 L0,7 z" fill="var(--ok)" />
          </marker>
          <marker
            id="dstl-arrow-highlight"
            markerWidth="7"
            markerHeight="7"
            refX="6"
            refY="3.5"
            orient="auto"
          >
            <path d="M0,0 L7,3.5 L0,7 z" fill="var(--accent)" />
          </marker>
        </defs>

        {/* Edges */}
        {edges.map((e) => {
          const pA = positions[e.a];
          const pB = positions[e.b];
          if (!pA || !pB) return null;

          const dx = pB[0] - pA[0];
          const dy = pB[1] - pA[1];
          const len = Math.max(1, Math.hypot(dx, dy));
          const ux = dx / len;
          const uy = dy / len;

          const hasReverse =
            (directed || e.directed) && edges.some((x) => x.a === e.b && x.b === e.a);
          const curveOffset = hasReverse ? 22 : 0;

          const rStart = 18;
          const rEnd = directed || e.directed ? 22 : 18;
          const sx = pA[0] + ux * rStart;
          const sy = pA[1] + uy * rStart;
          const ex = pB[0] - ux * rEnd;
          const ey = pB[1] - uy * rEnd;

          const cx = (pA[0] + pB[0]) / 2 - uy * curveOffset;
          const cy = (pA[1] + pB[1]) / 2 + ux * curveOffset;

          const pathD = hasReverse
            ? `M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`
            : `M ${sx} ${sy} L ${ex} ${ey}`;

          const lx = hasReverse ? 0.25 * sx + 0.5 * cx + 0.25 * ex : (sx + ex) / 2;
          const ly = hasReverse ? 0.25 * sy + 0.5 * cy + 0.25 * ey : (sy + ey) / 2;

          let stroke = 'var(--border-strong)';
          let strokeWidth = 2;
          let dash = '';
          let markerId = 'url(#dstl-arrow-default)';

          if (e.state === 'tree') {
            stroke = 'var(--ok)';
            strokeWidth = 3.25;
            markerId = 'url(#dstl-arrow-tree)';
          } else if (e.state === 'highlight') {
            stroke = 'var(--accent)';
            strokeWidth = 3;
            markerId = 'url(#dstl-arrow-highlight)';
          } else if (e.state === 'rejected') {
            stroke = 'var(--bad)';
            strokeWidth = 2.25;
            dash = '5 4';
          }

          return (
            <g
              key={`${e.a}|${e.b}`}
              data-edge-key={`${e.a}|${e.b}`}
              className={editable && tool === 'delete' ? 'cursor-pointer' : ''}
            >
              <path
                d={pathD}
                fill="none"
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={dash}
                markerEnd={directed || e.directed ? markerId : undefined}
                style={{ transition: 'stroke 180ms ease, stroke-width 180ms ease' }}
              />
              <path d={pathD} fill="none" stroke="transparent" strokeWidth={18} />
              {e.weight !== undefined && (
                <text
                  x={lx}
                  y={ly - 6}
                  textAnchor="middle"
                  className="font-mono-tabular text-[12px] font-semibold"
                  style={{
                    fill: 'var(--text-primary)',
                    paintOrder: 'stroke',
                    stroke: 'var(--bg-subtle)',
                    strokeWidth: 4,
                    strokeLinejoin: 'round',
                  }}
                >
                  {e.weight}
                </text>
              )}
            </g>
          );
        })}

        {/* Vertices */}
        {vertices.map((id) => {
          const pos = positions[id];
          if (!pos) return null;
          const st = getNodeStyle(id);
          const label = nodeLabels[id];

          return (
            <g
              key={id}
              data-node-id={id}
              transform={`translate(${pos[0]}, ${pos[1]})`}
              className={
                tool === 'move' || !editable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
              }
            >
              <title>{id}</title>
              <circle
                r={18}
                fill={st.fill}
                stroke={st.stroke}
                strokeWidth={st.strokeWidth}
                style={{ transition: 'fill 180ms ease, stroke 180ms ease' }}
              />
              <text
                textAnchor="middle"
                dominantBaseline="central"
                className="font-mono-tabular text-[13px] font-semibold select-none"
                fill={st.textFill}
              >
                {id}
              </text>
              {label !== undefined && label !== '' && (
                <text
                  x={21}
                  y={-15}
                  className="font-mono-tabular text-[11px] font-medium"
                  fill="var(--text-muted)"
                  style={{
                    paintOrder: 'stroke',
                    stroke: 'var(--bg-subtle)',
                    strokeWidth: 3,
                  }}
                >
                  {label}
                </text>
              )}
            </g>
          );
        })}

        {/* Animated traversal token */}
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
    </div>
  );
};
