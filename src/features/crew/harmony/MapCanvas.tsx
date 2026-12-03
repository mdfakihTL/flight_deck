import { useMemo, type ReactElement } from 'react';
import type { Lane } from '../../../domain/types';
import { HUB, type Layout, polar, R, VB } from './geometry';
import { Field, Hub, type HoverTarget, MapDefs, MemoryRing, Sectors, Walls } from './layers';
import { AgentNode, Connector, GateMarker, Spoke, SubNode } from './nodes';
import type { PlayFrame } from './playScript';
import { PulseLayer, type PulseTarget } from './Pulses';
import type { MapFilters } from './chrome';
import type { HAgent, HSub } from './useHarmonyData';
import type { MapView } from './useMapZoom';

export interface MapCanvasProps {
  uid: string;
  hero: boolean;
  agents: HAgent[];
  subs: HSub[];
  layout: Layout;
  filters: MapFilters;
  motionOn: boolean;
  ambient: boolean;
  hover: HoverTarget | null;
  selected: string | null;
  frame?: PlayFrame;
  burstKey: string;
  interactive: boolean;
  onHover: (t: HoverTarget | null) => void;
  onSelect: (id: string) => void;
  /** The part of the viewBox to show (zoom and pan). Omit for the whole map. */
  view?: MapView;
}

/** The SVG itself. Everything is in viewBox units (1000 × 800), scaled to fit its box. */
export function MapCanvas(p: MapCanvasProps) {
  const { uid, hero, agents, subs, layout, filters, motionOn, hover, selected, frame, interactive } = p;
  const nodeR = hero ? 22 : 25;
  const labels = !hero;

  const moonsByOwner = useMemo(() => {
    const out: Record<string, { sub: HSub; slot: NonNullable<Layout['subs'][string]> }[]> = {};
    for (const s of subs) {
      const slot = layout.subs[s.id];
      if (slot?.ring === 'orbit' && slot.ownerId) out[slot.ownerId] = [...(out[slot.ownerId] ?? []), { sub: s, slot }];
    }
    return out;
  }, [subs, layout]);

  const focus = useMemo(() => {
    const playing = frame !== undefined;
    const hoverAgent = hover?.kind === 'agent' ? hover.id : null;
    const hoverSub = hover?.kind === 'sub' ? hover.id : null;
    const agentFocus = playing ? null : hoverAgent ?? selected;
    const focusAgent = agentFocus ? agents.find((a) => a.id === agentFocus) : undefined;
    const sub = hoverSub ? subs.find((s) => s.id === hoverSub) : undefined;
    const lit = new Set<string>(frame ? frame.agents : focusAgent ? [focusAgent.id] : sub ? sub.usedBy : []);
    const litSubs = new Set<string>(focusAgent ? focusAgent.subagentIds : sub ? [sub.id] : []);
    const anyFocus = playing || Boolean(focusAgent) || Boolean(sub);
    return { playing, focusAgent, sub, lit, litSubs, anyFocus };
  }, [frame, hover, selected, agents, subs]);

  const pulseTargets: PulseTarget[] = useMemo(
    () =>
      agents
        .filter((a) => !a.planned && a.status !== 'paused' && a.status !== 'resting' && layout.agents[a.id])
        .map((a) => ({ id: a.id, x: layout.agents[a.id].x, y: layout.agents[a.id].y, fill: a.fill, active: a.active })),
    [agents, layout],
  );

  const emptyHints = useMemo(() => {
    const out: Partial<Record<Lane, string>> = {};
    if (hero) return out;
    if (!agents.some((a) => a.lane === 'uat')) out.uat = 'People accept here';
    if (!agents.some((a) => a.lane === 'platform')) out.platform = 'Crew joins in Phase 2';
    return out;
  }, [agents, hero]);

  const gateAt = frame?.kind === 'gate' ? polar(R.laneOut - 6, layout.sectors.find((s) => s.lane === frame.lane)?.mid ?? -90) : null;

  return (
    <svg viewBox={p.view ? `${p.view.x} ${p.view.y} ${p.view.w} ${p.view.h}` : `0 0 ${VB.w} ${VB.h}`} preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full" role="img" aria-label="Crew map: Flight Control at the centre, shared memory around it, agents in walled lanes, subagents orbiting their agents and a ring of shared helpers." style={{ fontFamily: 'inherit' }}>
      <MapDefs uid={uid} />
      <Field uid={uid} sweep={motionOn} />
      <Sectors uid={uid} sectors={layout.sectors} labels emptyHints={emptyHints} />
      {filters.walls && <Walls walls={layout.walls} onHover={p.onHover} interactive={interactive} />}
      <g>
        {agents.map((a) =>
          layout.agents[a.id] ? (
            <Spoke key={a.id} agent={a} slot={layout.agents[a.id]} nodeR={nodeR} focused={focus.lit.has(a.id)} dimmed={focus.anyFocus && !focus.lit.has(a.id)} />
          ) : null,
        )}
      </g>
      {filters.memory && <MemoryRing nodes={layout.memory} labels={labels} onHover={p.onHover} interactive={interactive} highlight={focus.lit.size > 0} />}
      <Highlights {...p} focus={focus} />
      <PulseLayer targets={pulseTargets} ambient={p.ambient && filters.messages} burst={frame && frame.agents.length ? { key: p.burstKey, agentIds: frame.agents } : undefined} nodeR={nodeR} glowFilter={`url(#${uid}-glow)`} />
      <Hub uid={uid} labels={labels} spin={motionOn} onHover={p.onHover} interactive={interactive} />
      {subs.map((s) => {
        const slot = layout.subs[s.id];
        if (!slot || slot.ring === 'orbit') return null;
        if (slot.ring === 'shared' && !filters.shared) return null;
        const lit = focus.litSubs.has(s.id);
        return <SubNode key={s.id} sub={s} slot={slot} labels={labels} dimmed={focus.anyFocus && !lit} focused={lit && Boolean(focus.sub)} interactive={interactive} onHover={p.onHover} />;
      })}
      {agents.map((a) => {
        const slot = layout.agents[a.id];
        if (!slot) return null;
        return (
          <AgentNode
            key={a.id}
            agent={a}
            slot={slot}
            moons={moonsByOwner[a.id] ?? []}
            nodeR={nodeR}
            labels={labels}
            dimmed={focus.anyFocus && !focus.lit.has(a.id)}
            focused={focus.lit.has(a.id)}
            motionOn={motionOn}
            interactive={interactive}
            onHover={p.onHover}
            onSelect={p.onSelect}
          />
        );
      })}
      {gateAt && <GateMarker at={gateAt} motionOn={motionOn} />}
      {frame?.kind === 'auto' && <circle cx={HUB.x} cy={HUB.y} r={R.hub + 10} fill="none" stroke="var(--good)" strokeWidth={3} pointerEvents="none" />}
    </svg>
  );
}

interface HighlightProps extends MapCanvasProps {
  focus: { focusAgent?: HAgent; sub?: HSub; playing: boolean };
}

/** Dashed links from the focused agent to its helpers and to shared memory (or from a helper to its users). */
function Highlights({ layout, filters, focus, frame, agents }: HighlightProps) {
  const graph = layout.memory.find((m) => m.id === 'graph');
  const caseFile = layout.memory.find((m) => m.id === 'case');
  const lines: ReactElement[] = [];
  const memoryLinks = (agentId: string) => {
    const slot = layout.agents[agentId];
    if (!slot || !filters.memory) return;
    if (graph) lines.push(<Connector key={`${agentId}-g`} from={slot} to={graph} color="var(--memory)" memory />);
    if (caseFile) lines.push(<Connector key={`${agentId}-c`} from={slot} to={caseFile} color="var(--memory)" memory />);
  };
  if (focus.playing && frame) {
    frame.agents.forEach(memoryLinks);
  } else if (focus.focusAgent) {
    const a = focus.focusAgent;
    const slot = layout.agents[a.id];
    if (slot) {
      for (const id of a.subagentIds) {
        const s = layout.subs[id];
        if (!s || s.ring === 'orbit' || (s.ring === 'shared' && !filters.shared)) continue;
        lines.push(<Connector key={`${a.id}-${id}`} from={slot} to={s} color={a.fill} />);
      }
      memoryLinks(a.id);
    }
  } else if (focus.sub) {
    const s = layout.subs[focus.sub.id];
    if (s && s.ring !== 'orbit') {
      for (const id of focus.sub.usedBy) {
        const slot = layout.agents[id];
        const a = agents.find((x) => x.id === id);
        if (slot && a) lines.push(<Connector key={`${focus.sub.id}-${id}`} from={s} to={slot} color={a.fill} />);
      }
    }
  }
  return <g pointerEvents="none">{lines}</g>;
}
