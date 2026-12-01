import { AnimatePresence, useReducedMotion } from 'framer-motion';
import { Play } from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { EV } from '../../../domain/missions';
import { useActions, useNames } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { Button } from '../../../ui/Button';
import { cn } from '../../../ui/cn';
import { FilterChips, MapLegend, MapTooltip, type MapFilters, PlayBar } from './chrome';
import { layoutHarmony, polar, R, VB } from './geometry';
import type { HoverTarget } from './layers';
import { MapCanvas } from './MapCanvas';
import { buildFrames } from './playScript';
import { tooltipContent } from './tooltips';
import { useBoxFit, toBox } from './useBoxFit';
import { useHarmonyData } from './useHarmonyData';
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
}

const DEFAULT_FILTERS: MapFilters = { walls: true, shared: true, memory: true, messages: true, future: false };

function layoutKeyOf(agents: { id: string; lane: string }[], subs: { id: string; scope: string; lane: string; ownerAgentId?: string }[]): string {
  return `${agents.map((a) => `${a.id}:${a.lane}`).join(',')}|${subs.map((s) => `${s.id}:${s.scope}:${s.lane}:${s.ownerAgentId ?? ''}`).join(',')}`;
}

export function HarmonyMap({ mode = 'full', height, autoplay = true, onSelectAgent, className, selectedId }: HarmonyMapProps) {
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
  const fit = useBoxFit(boxRef, VB.w, VB.h);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHover(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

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

  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" size="sm" icon={<Play size={14} />} onClick={play.start} disabled={play.playing}>
          {play.index >= 0 ? 'Play again' : 'Play a request'}
        </Button>
        <span className="hidden text-[12.5px] text-muted md:inline">Watch one request cross the crew, gate by gate.</span>
        <div className="ml-auto">
          <FilterChips value={filters} onChange={setFilters} />
        </div>
      </div>
      <div
        ref={boxRef}
        className="relative overflow-hidden rounded-2xl border border-line bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--fc)_6%,var(--surface))_0%,var(--surface)_62%)] shadow-card"
        style={{ height: height ?? 640 }}
        onMouseLeave={() => setHover(null)}
      >
        {canvas}
        <AnimatePresence>
          {hover && (
            <MapTooltip key={`${hover.kind}-${hover.id}`} fit={fit} x={hover.x} y={hover.y}>
              {tooltipContent(hover, agents, subs, names)}
            </MapTooltip>
          )}
        </AnimatePresence>
        {gatePos && frame?.gate && <GateLabel left={toBox(fit, gatePos.x, gatePos.y).left} top={toBox(fit, gatePos.x, gatePos.y).top} gate={frame.gate as GateId} />}
        <div className="pointer-events-none absolute top-3 left-3 rounded-lg border border-line bg-surface/80 px-2.5 py-1 text-[11.5px] font-semibold text-muted backdrop-blur">
          {agents.filter((a) => !a.planned).length} agents live · {subs.filter((s) => !s.planned).length} subagents
        </div>
      </div>
      <PlayBar frames={frames} index={play.index} playing={play.playing} onPlayPause={play.toggle} onBack={play.back} onNext={play.next} onStop={play.stop} />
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
