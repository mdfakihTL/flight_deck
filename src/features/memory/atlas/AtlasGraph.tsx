import { BrickWall, Maximize2, Minus, Plus } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from 'react';
import { isHiddenTest } from '../../../domain/graph/queries';
import type { KgEdge, KgGraph, KgNode } from '../../../domain/graph/types';
import { IconButton } from '../../../ui/Button';
import { edgeKey, type Highlight, neighbours } from './highlight';
import type { AtlasLayout } from './layout';
import { radiusOf } from './layout';
import { type View, wheelFactor, zoomAt } from './mapGeometry';
import { FAMILY_COLOR, familyOf, STATUS_DASH, TYPE_ICON } from './nodeStyle';
import { trimSegment, useMapLabels } from './useMapLabels';

export interface AtlasGraphProps {
  graph: KgGraph;
  layout: AtlasLayout;
  visible: ReadonlySet<string>;
  highlight: Highlight | null;
  matches: ReadonlySet<string> | null;
  selected: string | null;
  onSelect: (id: string | null) => void;
  /** The viewer's role can't see hidden acceptance tests: draw them as walled. */
  hideHiddenTests: boolean;
  /** Height classes for the map box (responsive). */
  className?: string;
  /** Extra controls in the map's top-right corner. */
  actions?: ReactNode;
}

const HOME: View = { k: 1, x: 0, y: 0 };
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent);
const MOD_KEY = IS_MAC ? '⌘' : 'Ctrl';

const FLOAT_CSS = `
@keyframes kgFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-2.2px); } }
.kg-float { animation: kgFloat 5.6s ease-in-out infinite; transform-box: fill-box; }
.kg-label { paint-order: stroke; stroke: var(--surface); stroke-linejoin: round; }
`;

function fitView(layout: AtlasLayout, ids: ReadonlySet<string>): View {
  const pts = Array.from(ids).map((id) => layout.pos[id]).filter(Boolean);
  if (pts.length === 0) return HOME;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const bw = Math.max(...xs) - Math.min(...xs) + 160;
  const bh = Math.max(...ys) - Math.min(...ys) + 160;
  const k = Math.max(1, Math.min(1.7, layout.width / bw, layout.height / bh));
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
  const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const vx = layout.minX + layout.width / 2;
  const vy = layout.minY + layout.height / 2;
  return { k, x: vx - k * cx, y: vy - k * cy };
}

function NodeShape({ node, r, color, dash, walled }: { node: KgNode; r: number; color: string; dash?: string; walled: boolean }) {
  const fill = `color-mix(in srgb, ${color} 17%, var(--surface))`;
  const common = { fill, stroke: color, strokeWidth: 1.8, strokeDasharray: walled ? '3 3' : dash };
  switch (walled ? 'code' : familyOf(node.type)) {
    case 'db':
      return <rect x={-r} y={-r} width={r * 2} height={r * 2} rx={r * 0.35} {...common} />;
    case 'ai': {
      const s = r * 1.18;
      return <polygon points={`0,${-s} ${s},0 0,${s} ${-s},0`} {...common} />;
    }
    case 'doc':
      return <rect x={-r * 0.9} y={-r * 1.1} width={r * 1.8} height={r * 2.2} rx={3} {...common} />;
    case 'source':
      return (
        <g>
          <circle r={r} {...common} />
          <circle r={r - 4} fill="none" stroke={color} strokeWidth={1} opacity={0.6} />
        </g>
      );
    default:
      return <circle r={r} {...common} />;
  }
}

function edgeStroke(e: KgEdge, inHighlight: boolean, risk: boolean): { stroke: string; width: number; dash?: string; marker: 'base' | 'hl' | 'risk' } {
  if (risk) return { stroke: 'var(--wall)', width: 2.4, dash: '6 6', marker: 'risk' };
  if (inHighlight) return { stroke: 'var(--accent)', width: 2.2, dash: STATUS_DASH[e.status], marker: 'hl' };
  return { stroke: 'var(--line-2)', width: 1.2, dash: STATUS_DASH[e.status], marker: 'base' };
}

/**
 * Ctrl/⌘ + wheel (and trackpad pinch, which arrives as ctrl + wheel) zooms around the cursor.
 * A plain wheel keeps scrolling the page and shows a short hint instead.
 */
function useWheelZoom(svgRef: RefObject<SVGSVGElement | null>, setView: (f: (v: View) => View) => void) {
  const [instant, setInstant] = useState(false);
  const [hint, setHint] = useState(false);
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    let instantTimer = 0;
    let hintTimer = 0;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) {
        setHint(true);
        window.clearTimeout(hintTimer);
        hintTimer = window.setTimeout(() => setHint(false), 1400);
        return;
      }
      e.preventDefault();
      const ctm = el.getScreenCTM();
      if (!ctm) return;
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
      const factor = wheelFactor(e.deltaY, e.deltaMode);
      setHint(false);
      setInstant(true);
      setView((v) => zoomAt(v, factor, { x: p.x, y: p.y }));
      window.clearTimeout(instantTimer);
      instantTimer = window.setTimeout(() => setInstant(false), 220);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      window.clearTimeout(instantTimer);
      window.clearTimeout(hintTimer);
    };
  }, [svgRef, setView]);
  return { instant, hint };
}

/** Screen pixels per viewBox unit (the SVG scales to fit its box), kept up to date as the box resizes. */
function usePxPerUnit(svgRef: RefObject<SVGSVGElement | null>, layout: AtlasLayout): number {
  const [ppu, setPpu] = useState(1);
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setPpu(Math.min(r.width / layout.width, r.height / layout.height));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [svgRef, layout]);
  return ppu;
}

export function AtlasGraph({ graph, layout, visible, highlight, matches, selected, onSelect, hideHiddenTests, className = 'h-120', actions }: AtlasGraphProps) {
  const uid = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [view, setView] = useState<View>(HOME);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const { instant, hint } = useWheelZoom(svgRef, setView);
  const pxPerUnit = usePxPerUnit(svgRef, layout);

  useEffect(() => {
    if (highlight && highlight.nodes.size > 0) setView(fitView(layout, highlight.nodes));
    else setView(HOME);
  }, [highlight, layout]);

  const hoverH = useMemo(() => (hover ? neighbours(graph, hover) : null), [graph, hover]);
  const active = highlight && highlight.nodes.size > 0 ? highlight : null;
  const emphNodes: ReadonlySet<string> | null = active?.nodes ?? (matches && matches.size > 0 ? matches : hoverH?.nodes ?? null);
  const emphEdges: ReadonlySet<string> | null = active?.edges ?? hoverH?.edges ?? null;
  const labelledEdges: ReadonlySet<string> = useMemo(() => {
    if (hoverH) return hoverH.edges;
    if (active && active.edges.size <= 12) return active.edges;
    return new Set<string>();
  }, [hoverH, active]);

  const edges = useMemo(() => graph.edges.filter((e) => visible.has(e.src) && visible.has(e.dst)), [graph, visible]);
  const nodes = useMemo(() => graph.nodes.filter((n) => visible.has(n.id) && !n.retired), [graph, visible]);
  const byId = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n] as const)), [graph]);
  const forced = useMemo(() => new Set([selected, hover, active?.focus].filter((id): id is string => Boolean(id))), [selected, hover, active?.focus]);
  const labels = useMapLabels({ nodes, edges, byId, layout, k: view.k, pxPerUnit, emphNodes, emphEdges, labelledEdges, forced, hideHiddenTests });
  const halo = { strokeWidth: labels.halo };
  const hoverNode = hover ? byId.get(hover) : undefined;

  const unitsPerPx = () => {
    const el = svgRef.current;
    if (!el) return 1;
    const r = el.getBoundingClientRect();
    return Math.max(layout.width / Math.max(1, r.width), layout.height / Math.max(1, r.height));
  };

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false };
  };
  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    if (!d.moved) {
      d.moved = true;
      setDragging(true);
      svgRef.current?.setPointerCapture(e.pointerId);
    }
    const u = unitsPerPx();
    setView((v) => ({ ...v, x: d.vx + dx * u, y: d.vy + dy * u }));
  };
  const onPointerUp = () => {
    if (drag.current?.moved) {
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 0);
    }
    drag.current = null;
    setDragging(false);
  };

  const zoom = (factor: number) => setView((v) => zoomAt(v, factor, { x: layout.minX + layout.width / 2, y: layout.minY + layout.height / 2 }));

  const select = (id: string | null) => {
    if (suppressClick.current) return;
    onSelect(id);
  };

  return (
    <div className={`relative overflow-hidden rounded-2xl border border-line bg-surface-2 fd-grid ${className}`}>
      <style>{FLOAT_CSS}</style>
      <svg
        ref={svgRef}
        viewBox={`${layout.minX} ${layout.minY} ${layout.width} ${layout.height}`}
        className="h-full w-full touch-pan-y select-none"
        style={{ cursor: dragging ? 'grabbing' : 'grab' }}
        role="img"
        aria-label={`Project graph: ${nodes.length} nodes and ${edges.length} links. ${MOD_KEY} + scroll to zoom, drag to move. Use the list below the map to browse it with a keyboard.`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
      >
        <defs>
          {(['base', 'hl', 'risk'] as const).map((m) => (
            <marker key={m} id={`${uid}-${m}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0 0 L10 5 L0 10 z" fill={m === 'risk' ? 'var(--wall)' : m === 'hl' ? 'var(--accent)' : 'var(--line-2)'} />
            </marker>
          ))}
        </defs>
        <rect x={layout.minX} y={layout.minY} width={layout.width} height={layout.height} fill="transparent" onClick={() => select(null)} />
        <g
          data-testid="atlas-zoom"
          data-zoom={view.k.toFixed(2)}
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`, transformOrigin: '0 0', transition: dragging || instant ? 'none' : 'transform 650ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        >
          {edges.map((e) => {
            const key = edgeKey(e);
            const a = layout.pos[e.src];
            const b = layout.pos[e.dst];
            const src = byId.get(e.src);
            const dst = byId.get(e.dst);
            if (!a || !b || !src || !dst) return null;
            const g = trimSegment(a, b, radiusOf(src.type), radiusOf(dst.type));
            const inH = Boolean(emphEdges?.has(key));
            const risk = Boolean(active?.risk.has(key));
            const st = edgeStroke(e, inH, risk);
            const dim = emphEdges !== null && !inH;
            return (
              <g key={key} opacity={dim ? 0.1 : 1}>
                <line {...g} stroke={st.stroke} strokeWidth={st.width} strokeDasharray={st.dash} className={risk ? 'fd-dash' : undefined} markerEnd={`url(#${uid}-${st.marker})`} />
              </g>
            );
          })}
          {nodes.map((n, i) => {
            const p = layout.pos[n.id];
            if (!p) return null;
            const r = radiusOf(n.type);
            const walled = hideHiddenTests && isHiddenTest(n);
            const color = walled ? 'var(--wall)' : FAMILY_COLOR[familyOf(n.type)];
            const I = walled ? BrickWall : TYPE_ICON[n.type];
            const emph = emphNodes?.has(n.id) ?? false;
            const dim = emphNodes !== null && !emph;
            const isSel = selected === n.id;
            const isFocus = active?.focus === n.id;
            const icon = Math.round(r * 1.05);
            return (
              <g
                key={n.id}
                transform={`translate(${p.x},${p.y})`}
                opacity={dim ? 0.16 : 1}
                style={{ cursor: 'pointer', transition: 'opacity 250ms' }}
                onClick={(ev) => {
                  ev.stopPropagation();
                  select(n.id);
                }}
                onMouseEnter={() => setHover(n.id)}
                onMouseLeave={() => setHover((h) => (h === n.id ? null : h))}
              >
                <g className="kg-float" style={{ animationDelay: `${-(i % 9) * 0.6}s` }}>
                  {(isSel || isFocus) && <circle r={r + 7} fill="none" stroke="var(--accent)" strokeWidth={2} opacity={0.9} />}
                  {isFocus && <circle r={r + 12} fill="none" stroke="var(--accent)" strokeWidth={1} opacity={0.35} className="animate-pulse-soft" />}
                  <NodeShape node={n} r={r} color={color} dash={STATUS_DASH[n.status]} walled={walled} />
                  <I x={-icon / 2} y={-icon / 2} width={icon} height={icon} color={color} strokeWidth={2.2} aria-hidden="true" />
                </g>
              </g>
            );
          })}
          {/* Labels last, so no line or node is ever drawn over them. */}
          {edges.map((e) => {
            const key = edgeKey(e);
            const l = labels.edges.get(key);
            if (!l) return null;
            const risk = Boolean(active?.risk.has(key));
            return (
              <text
                key={`l-${key}`}
                x={l.x}
                y={l.y}
                textAnchor={l.anchor}
                dominantBaseline={l.baseline === 'middle' ? 'central' : 'auto'}
                fontSize={labels.edgeFont}
                fontFamily="var(--font-mono)"
                fontWeight={600}
                fill={risk ? 'var(--bad-ink)' : 'var(--muted)'}
                className="kg-label pointer-events-none"
                style={halo}
              >
                {l.text}
              </text>
            );
          })}
          {nodes.map((n) => {
            const l = labels.nodes.get(n.id);
            const p = layout.pos[n.id];
            if (!l || !p) return null;
            const dim = emphNodes !== null && !emphNodes.has(n.id);
            return (
              <g key={`l-${n.id}`} transform={`translate(${p.x},${p.y})`} opacity={dim ? 0.16 : 1} className="pointer-events-none">
                <text y={l.y} textAnchor="middle" fontSize={labels.nodeFont} fontWeight={600} fill="var(--ink-2)" className="kg-label" style={halo}>
                  {l.text}
                </text>
                {l.proposed && (
                  <text y={l.y + labels.nodeFont * 1.05} textAnchor="middle" fontSize={labels.badgeFont} fontWeight={700} fill="var(--memory)" className="kg-label" letterSpacing="0.06em" style={halo}>
                    PROPOSED
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {hoverNode && (
        <div className="pointer-events-none absolute top-2 left-2 max-w-[70%] rounded-lg border border-line bg-surface/95 px-2.5 py-1.5 text-[12px] shadow-card" role="status">
          {hideHiddenTests && isHiddenTest(hoverNode) ? (
            <span className="font-semibold text-ink">Hidden acceptance test: behind the wall for your role</span>
          ) : (
            <>
              <span className="font-semibold text-ink">{hoverNode.name}</span>
              <span className="text-muted">
                {' '}
                · {hoverNode.type} · {hoverNode.status} · {hoverNode.project}
              </span>
            </>
          )}
        </div>
      )}
      {actions && <div className="absolute top-2 right-2 flex gap-1.5">{actions}</div>}
      {hint && (
        <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-center" aria-hidden="true">
          <span className="rounded-xl bg-[rgb(3_8_16/0.72)] px-3.5 py-2 text-[13px] font-semibold text-white shadow-card">Hold {MOD_KEY} and scroll to zoom the map</span>
        </div>
      )}
      <div className="pointer-events-none absolute bottom-2 left-2 hidden rounded-lg bg-surface/85 px-2 py-1 text-[11.5px] text-muted sm:block">
        {MOD_KEY} + scroll to zoom · drag to move · click a node
      </div>
      <div className="absolute right-2 bottom-2 flex gap-1 rounded-xl border border-line bg-surface/90 p-1 shadow-card">
        <IconButton size="sm" label="Zoom in" onClick={() => zoom(1.25)}>
          <Plus size={15} />
        </IconButton>
        <IconButton size="sm" label="Zoom out" onClick={() => zoom(1 / 1.25)}>
          <Minus size={15} />
        </IconButton>
        <IconButton size="sm" label="Show the whole graph" onClick={() => setView(HOME)}>
          <Maximize2 size={14} />
        </IconButton>
      </div>
    </div>
  );
}
