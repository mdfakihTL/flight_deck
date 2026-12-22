import { AnimatePresence, useReducedMotion } from 'framer-motion';
import { Maximize2, Play } from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { DEMO_DATA } from '../../../config/demoData';
import { EV } from '../../../domain/missions';
import { useActions, useNames } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { Button } from '../../../ui/Button';
import { cn } from '../../../ui/cn';
import { FilterChips, MapLegend, MapTooltip, type MapFilters, PlayBar } from './chrome';
import { layoutHarmony, polar, R, VB } from './geometry';
import type { HoverTarget } from './layers';
import { MapCanvas } from './MapCanvas';
import { ExploreHint, FullScreenButton, ZoomControls } from './MapControls';
import { buildFrames } from './playScript';
import { tooltipContent } from './tooltips';
import { toBox } from './useBoxFit';
import { useHarmonyData } from './useHarmonyData';
import { useMapZoom } from './useMapZoom';
import { usePlayback } from './usePlayback';
import { GATE_INFO } from '../../../domain/pipeline';
import type { GateId } from '../../../domain/types';

/**
 * The crew map: Flight Control at the centre, shared memory around it, main agents in their
 * walled lanes, exclusive subagents orbiting their agent and shared subagents on an outer ring.
 * Messages pulse along the spokes (agents never talk to each other directly).
 */
export interface HarmonyMapProps {
  /** hero: decorative and self-playing, minimal labels. full: interactive, legend, filters. */
  mode?: 'hero' | 'full';
  height?: number;
  /** Keep message pulses flowing on their own (hero mode always does). */
  autoplay?: boolean;
  onSelectAgent?: (agentId: string) => void;
  className?: string;
  /** Optional: control which agent is highlighted (full mode). Omit to let the map keep its own selection. */
  selectedId?: string | null;
  /** Full mode: a panel shown on top of the map, at the right (eg the selected agent). */
  aside?: ReactNode;
}

const DEFAULT_FILTERS: MapFilters = { walls: true, shared: true, memory: true, messages: true, future: false };

function layoutKeyOf(agents: { id: string; lane: string }[], subs: { id: string; scope: string; lane: string; ownerAgentId?: string }[]): string {
  return `${agents.map((a) => `${a.id}:${a.lane}`).join(',')}|${subs.map((s) => `${s.id}:${s.scope}:${s.lane}:${s.ownerAgentId ?? ''}`).join(',')}`;
}

export function HarmonyMap({ mode = 'full', height, autoplay = true, onSelectAgent, className, selectedId, aside }: HarmonyMapProps) {
  const hero = mode === 'hero';
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const osReduce = useReducedMotion();
  const prefReduce = useStore((s) => s.prefs.reduceMotion);
  const motionOn = !osReduce && !prefReduce;
  const { emit } = useActions();
  const names = useNames();

  const [filters, setFilters] = useState<MapFilters>(DEFAULT_FILTERS);
  const { agents, subs } = useHarmonyData(!hero && filters.future);
  const layoutKey = layoutKeyOf(agents, subs);
  const layout = useMemo(
    () => layoutHarmony(agents.map((a) => ({ id: a.id, lane: a.lane })), subs.map((s) => ({ id: s.id, lane: s.lane, scope: s.scope, ownerAgentId: s.ownerAgentId }))),
    // layoutKey holds every input the layout depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layoutKey],
  );

  const liveKey = agents.filter((a) => !a.planned).map((a) => a.id).join(',');
  const frames = useMemo(() => buildFrames(new Set(liveKey.split(',').filter(Boolean))), [liveKey]);
  const finish = useCallback(() => emit({ type: EV.harmonyPlayed }), [emit]);
  const play = usePlayback(frames, finish);
  const frame = play.index >= 0 ? frames[play.index] : undefined;

  const [hover, setHover] = useState<HoverTarget | null>(null);
  const [ownSelected, setOwnSelected] = useState<string | null>(null);
  const selected = selectedId !== undefined ? selectedId : ownSelected;
  const select = useCallback(
    (id: string) => {
      setOwnSelected((cur) => (cur === id ? null : id));
      onSelectAgent?.(id);
    },
    [onSelectAgent],
  );

  const boxRef = useRef<HTMLDivElement>(null);

  const [full, setFull] = useState(false);
  const zoom = useMapZoom(VB.w, VB.h, { freeWheel: full });
  const fullButton = useRef<HTMLDivElement>(null);
  const native = useRef(false);

  const enterFull = useCallback(() => {
    setFull(true);
    // Best effort: real full screen hides the browser's own bars. The overlay works without it.
    const root = document.documentElement;
    if (root.requestFullscreen && !document.fullscreenElement) {
      root.requestFullscreen().then(() => { native.current = true; }).catch(() => { native.current = false; });
    }
  }, []);
  const exitFull = useCallback(() => {
    setFull(false);
    setHover(null);
    if (native.current && document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    native.current = false;
    requestAnimationFrame(() => fullButton.current?.querySelector('button')?.focus());
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setHover(null);
      if (full) exitFull();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [full, exitFull]);

  // Esc in real full screen is taken by the browser: leave the overlay with it.
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement && native.current) {
        native.current = false;
        setFull(false);
      }
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // While full screen: no page scroll behind it. Leaving the page leaves full screen too.
  useEffect(() => {
    if (!full) return undefined;
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = before;
    };
  }, [full]);
  useEffect(
    () => () => {
      if (native.current && document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    },
    [],
  );

  const interactive = !hero || Boolean(onSelectAgent);
  const canvas = (
    <MapCanvas
      uid={uid}
      hero={hero}
      agents={agents}
      subs={subs}
      layout={layout}
      filters={hero ? DEFAULT_FILTERS : filters}
      motionOn={motionOn}
      ambient={motionOn && (hero || autoplay) && !frame}
      hover={hover}
      selected={selected}
      frame={frame}
      burstKey={`${play.index}:${play.nonce}`}
      interactive={interactive}
      onHover={setHover}
      onSelect={select}
      view={hero ? undefined : zoom.view}
    />
  );

  if (hero) {
    return (
      <div ref={boxRef} className={cn('relative w-full', className)} style={{ height: height ?? 420, pointerEvents: interactive ? undefined : 'none' }} aria-hidden={interactive ? undefined : true}>
        {canvas}
      </div>
    );
  }

  const gatePos = frame?.kind === 'gate' && frame.gate ? polar(R.laneOut - 6, layout.sectors.find((s) => s.lane === frame.lane)?.mid ?? -90) : null;
  const gateBox = gatePos ? toBox(zoom.fit, gatePos.x, gatePos.y) : null;

  const toolbar = (
    <div className="flex flex-wrap items-center gap-2">
      {/* It plays a scripted request, so it comes and goes with the demo data. */}
      {DEMO_DATA && (
        <>
          <Button variant="primary" size="sm" icon={<Play size={14} />} onClick={play.start} disabled={play.playing}>
            {play.index >= 0 ? 'Play again' : 'Play a request'}
          </Button>
          <span className="hidden text-[12.5px] text-muted 2xl:inline">Watch one request cross the crew, gate by gate.</span>
        </>
      )}
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <FilterChips value={filters} onChange={setFilters} />
        <ZoomControls zoom={zoom} />
        <div ref={fullButton}>
          <FullScreenButton full={full} onToggle={full ? exitFull : enterFull} />
        </div>
      </div>
    </div>
  );

  const mapBox = (
    <div
      ref={zoom.setBox}
      tabIndex={0}
      aria-label="Crew map. Plus and minus zoom, the arrow keys move it, 0 shows the whole map."
      {...zoom.handlers}
      className={cn(
        'relative overflow-hidden rounded-2xl border border-line bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--fc)_6%,var(--surface))_0%,var(--surface)_62%)] shadow-card outline-none focus-visible:ring-2 focus-visible:ring-accent',
        full ? 'min-h-0 flex-1' : 'w-full',
        zoom.zoom > 1 && (zoom.dragging ? 'cursor-grabbing select-none' : 'cursor-grab'),
      )}
      style={full ? undefined : height ? { height } : { aspectRatio: '5 / 4', maxHeight: 'calc(100vh - 150px)', minHeight: 520 }}
      onMouseLeave={() => setHover(null)}
      data-testid="crew-map"
      data-zoom={zoom.zoom.toFixed(2)}
    >
      {canvas}
      <AnimatePresence>
        {hover && !zoom.dragging && (
          <MapTooltip key={`${hover.kind}-${hover.id}`} fit={zoom.fit} x={hover.x} y={hover.y}>
            {tooltipContent(hover, agents, subs, names)}
          </MapTooltip>
        )}
      </AnimatePresence>
      {gateBox && frame?.gate && <GateLabel left={gateBox.left} top={gateBox.top} gate={frame.gate as GateId} />}
      <div className="pointer-events-none absolute top-3 left-3 rounded-lg border border-line bg-surface/80 px-2.5 py-1 text-[11.5px] font-semibold text-muted backdrop-blur">
        {agents.filter((a) => !a.planned).length} agents live · {subs.filter((s) => !s.planned).length} subagents
      </div>
      <ExploreHint full={full} zoomed={zoom.zoom > 1} />
      {aside && (
        <div className="absolute top-3 right-3 bottom-3 z-30 w-[min(360px,calc(100%-24px))] overflow-y-auto rounded-2xl shadow-pop" onPointerDown={(e) => e.stopPropagation()}>
          {aside}
        </div>
      )}
    </div>
  );

  const playBar = <PlayBar frames={frames} index={play.index} playing={play.playing} onPlayPause={play.toggle} onBack={play.back} onNext={play.next} onStop={play.stop} />;

  if (full) {
    return (
      <>
        <div className={cn('flex min-h-60 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line-2 bg-surface-2 p-6 text-center', className)}>
          <Maximize2 size={20} className="text-muted" aria-hidden="true" />
          <p className="text-[14px] text-ink-2">The crew map is open in full screen.</p>
          <Button size="sm" onClick={exitFull}>
            Bring it back here
          </Button>
        </div>
        {createPortal(
          <div role="dialog" aria-modal="true" aria-label="Crew map, full screen" className="fixed inset-0 z-80 flex flex-col gap-3 bg-bg p-3 sm:p-4">
            {toolbar}
            {mapBox}
            {playBar}
          </div>,
          document.body,
        )}
      </>
    );
  }

  return (
    <div className={cn('space-y-3', className)}>
      {toolbar}
      {mapBox}
      {playBar}
      <details className="group rounded-2xl border border-line bg-surface px-4 py-3">
        <summary className="cursor-pointer list-none text-[13px] font-bold text-ink">
          How to read the map <span className="font-semibold text-muted group-open:hidden">· show the key</span>
        </summary>
        <div className="mt-3">
          <MapLegend />
        </div>
      </details>
    </div>
  );
}

function GateLabel({ left, top, gate }: { left: number; top: number; gate: GateId }) {
  return (
    <div className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-full border border-[color-mix(in_srgb,var(--person)_50%,transparent)] bg-surface px-3 py-1 text-[12px] font-bold whitespace-nowrap text-ink shadow-pop" style={{ left, top: top + 30 }}>
      {GATE_INFO[gate].label} · {GATE_INFO[gate].who} decide
    </div>
  );
}
