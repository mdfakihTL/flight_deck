import { motion } from 'framer-motion';
import { Moon, Pause, UserRound } from 'lucide-react';
import { memo, type KeyboardEvent } from 'react';
import { iconFor } from '../../../ui/Icon';
import { alpha, laneVar } from '../../../ui/colors';
import { HUB, type AgentSlot, type Pt, R, type SubSlot, trim, VB } from './geometry';
import type { HoverTarget } from './layers';
import type { HAgent, HSub } from './useHarmonyData';

/** Agents, subagents, spokes and highlight connectors for the crew map. */

export interface NodeProps {
  agent: HAgent;
  slot: AgentSlot;
  moons: { sub: HSub; slot: SubSlot }[];
  nodeR: number;
  labels: boolean;
  dimmed: boolean;
  focused: boolean;
  motionOn: boolean;
  interactive: boolean;
  onHover: (t: HoverTarget | null) => void;
  onSelect: (id: string) => void;
}

function statusWord(a: HAgent): string {
  if (a.planned) return `joins in Phase ${a.phase}`;
  if (a.status === 'paused') return 'paused';
  if (a.status === 'resting') return 'resting until midnight';
  return a.active > 0 ? `${a.active} job${a.active > 1 ? 's' : ''} now` : 'idle';
}

function AgentNodeImpl({ agent, slot, moons, nodeR, labels, dimmed, focused, motionOn, interactive, onHover, onSelect }: NodeProps) {
  const I = iconFor(agent.icon);
  const off = agent.status === 'paused' || agent.status === 'resting';
  const body = agent.planned ? alpha(agent.fill, 14) : off ? 'var(--faint)' : agent.fill;
  const hover = { kind: 'agent' as const, id: agent.id, x: slot.x, y: slot.y - nodeR };
  const onKey = (e: KeyboardEvent<SVGGElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(agent.id);
    }
  };
  return (
    <motion.g
      initial={false}
      animate={{ x: slot.x, y: slot.y, opacity: dimmed ? 0.3 : 1 }}
      transition={{ type: 'spring', stiffness: 120, damping: 20 }}
      style={{ cursor: interactive ? 'pointer' : undefined, outline: 'none' }}
      tabIndex={interactive ? 0 : -1}
      role={interactive ? 'button' : undefined}
      aria-label={interactive ? `${agent.name} agent, ${statusWord(agent)}` : undefined}
      onMouseEnter={interactive ? () => onHover(hover) : undefined}
      onMouseLeave={interactive ? () => onHover(null) : undefined}
      onFocus={interactive ? () => onHover(hover) : undefined}
      onBlur={interactive ? () => onHover(null) : undefined}
      onClick={interactive ? () => onSelect(agent.id) : undefined}
      onKeyDown={interactive ? onKey : undefined}
    >
      {agent.active > 0 && !agent.planned && !off && (
        <circle r={nodeR + 11} fill={alpha(agent.fill, 26)} className={motionOn ? 'animate-pulse-soft' : undefined} style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
      )}
      {focused && <circle r={nodeR + 6} fill="none" stroke="var(--accent)" strokeWidth={2.5} />}
      {moons.length > 0 && <Moons moons={moons} color={agent.fill} spin={motionOn && !agent.planned} />}
      <circle r={nodeR} fill={body} stroke={agent.planned ? agent.fill : 'var(--surface)'} strokeWidth={agent.planned ? 2 : 2.5} strokeDasharray={agent.planned ? '4 4' : undefined} />
      {!agent.planned && <circle r={nodeR - 3} fill="none" stroke="white" strokeOpacity={0.25} strokeWidth={1} />}
      <I x={-nodeR * 0.5} y={-nodeR * 0.5} width={nodeR} height={nodeR} color={agent.planned ? 'var(--muted)' : 'white'} strokeWidth={2.2} />
      {agent.active > 0 && !agent.planned && (
        <g transform={`translate(${nodeR * 0.78},${-nodeR * 0.78})`}>
          <circle r={9.5} fill="var(--surface)" stroke={agent.fill} strokeWidth={2} />
          <text textAnchor="middle" y={4} fontSize={11} fontWeight={800} fill="var(--ink)">
            {agent.active}
          </text>
        </g>
      )}
      {off && (
        <g transform={`translate(${nodeR * 0.78},${-nodeR * 0.78})`}>
          <circle r={9.5} fill="var(--surface)" stroke="var(--warn)" strokeWidth={2} />
          {agent.status === 'paused' ? <Pause x={-6} y={-6} width={12} height={12} color="var(--warn-ink)" /> : <Moon x={-6} y={-6} width={12} height={12} color="var(--warn-ink)" />}
        </g>
      )}
      {agent.planned && (
        <g transform={`translate(${nodeR * 0.8},${-nodeR * 0.85})`}>
          <rect x={-12} y={-9} width={24} height={17} rx={8.5} fill="var(--surface-3)" stroke="var(--line-2)" />
          <text textAnchor="middle" y={4} fontSize={10} fontWeight={800} fill="var(--ink-2)">
            P{agent.phase}
          </text>
        </g>
      )}
      {labels && (!agent.planned || focused) && (
        <text y={moons.length ? nodeR + 31 : nodeR + 19} textAnchor="middle" fontSize={13.5} fontWeight={700} fill={agent.planned ? 'var(--muted)' : 'var(--ink)'} paintOrder="stroke" stroke="var(--surface)" strokeWidth={4.5} strokeLinejoin="round">
          {agent.name}
        </text>
      )}
    </motion.g>
  );
}

export const AgentNode = memo(AgentNodeImpl);

/** Exclusive subagents orbit their agent (SMIL rotation about the agent's centre). */
function Moons({ moons, color, spin }: { moons: { sub: HSub; slot: SubSlot }[]; color: string; spin: boolean }) {
  return (
    <g>
      <circle r={R.moon} fill="none" stroke={alpha(color, 35)} strokeWidth={1} strokeDasharray="2 4" />
      <g>
        {moons.map(({ sub, slot }) => {
          const a = ((slot.orbitAngle ?? 0) * Math.PI) / 180;
          const I = iconFor(sub.icon);
          return (
            <g key={sub.id} transform={`translate(${R.moon * Math.cos(a)},${R.moon * Math.sin(a)})`}>
              <title>{`${sub.name} (exclusive)`}</title>
              <circle r={8.5} fill="var(--surface)" stroke={color} strokeWidth={2} />
              <I x={-5.5} y={-5.5} width={11} height={11} color="var(--ink-2)" />
            </g>
          );
        })}
        {spin && <animateTransform attributeName="transform" type="rotate" from="0 0 0" to="360 0 0" dur={`${36 + moons.length * 6}s`} repeatCount="indefinite" />}
      </g>
    </g>
  );
}

export interface SubNodeProps {
  sub: HSub;
  slot: SubSlot;
  labels: boolean;
  dimmed: boolean;
  focused: boolean;
  interactive: boolean;
  onHover: (t: HoverTarget | null) => void;
}

function SubNodeImpl({ sub, slot, labels, dimmed, focused, interactive, onHover }: SubNodeProps) {
  const I = iconFor(sub.icon);
  const shared = slot.ring === 'shared';
  const stroke = shared ? 'var(--fc)' : laneVar(sub.lane);
  const size = shared ? 14 : 10;
  const hover = { kind: 'sub' as const, id: sub.id, x: slot.x, y: slot.y - size };
  const side = slot.x < VB.cx - 30 ? 'end' : slot.x > VB.cx + 30 ? 'start' : 'middle';
  const dx = side === 'end' ? -(size + 7) : side === 'start' ? size + 7 : 0;
  const dy = side === 'middle' ? (slot.y < VB.cy ? -(size + 8) : size + 16) : 4;
  return (
    <g
      transform={`translate(${slot.x},${slot.y})`}
      opacity={dimmed ? 0.28 : sub.planned ? 0.55 : 1}
      style={{ cursor: interactive ? 'help' : undefined, transition: 'opacity 200ms' }}
      onMouseEnter={interactive ? () => onHover(hover) : undefined}
      onMouseLeave={interactive ? () => onHover(null) : undefined}
    >
      {!interactive && <title>{sub.name}</title>}
      {focused && <circle r={size + 6} fill="none" stroke="var(--accent)" strokeWidth={2} />}
      {shared ? (
        <circle r={size} fill="var(--surface)" stroke={stroke} strokeWidth={2.2} />
      ) : (
        <rect x={-size} y={-size} width={size * 2} height={size * 2} rx={5} fill="var(--surface)" stroke={stroke} strokeWidth={2} strokeDasharray={sub.wallSafe ? undefined : '3 2'} />
      )}
      <I x={-size * 0.62} y={-size * 0.62} width={size * 1.24} height={size * 1.24} color={shared ? 'var(--fc)' : 'var(--ink-2)'} />
      {labels && shared && (
        <text x={dx} y={dy} textAnchor={side} fontSize={11.5} fontWeight={600} fill="var(--muted)" paintOrder="stroke" stroke="var(--surface)" strokeWidth={4} strokeLinejoin="round">
          {sub.name}
        </text>
      )}
    </g>
  );
}

export const SubNode = memo(SubNodeImpl);

export interface SpokeProps {
  agent: HAgent;
  slot: AgentSlot;
  nodeR: number;
  focused: boolean;
  dimmed: boolean;
}

export function Spoke({ agent, slot, nodeR, focused, dimmed }: SpokeProps) {
  const [a, b] = trim(HUB, slot, R.hub + 2, nodeR + 2);
  return (
    <line
      x1={a.x}
      y1={a.y}
      x2={b.x}
      y2={b.y}
      stroke={focused ? agent.fill : alpha(agent.fill, agent.planned ? 22 : 40)}
      strokeWidth={focused ? 3 : 1.6}
      strokeDasharray={agent.planned ? '3 5' : focused ? '6 6' : undefined}
      className={focused ? 'fd-dash' : undefined}
      opacity={dimmed ? 0.25 : 1}
      style={{ transition: 'opacity 200ms' }}
    />
  );
}

/** Highlight lines: an agent to its helpers and to shared memory (or a subagent to its users). */
export function Connector({ from, to, color, memory }: { from: Pt; to: Pt; color: string; memory?: boolean }) {
  const mx = (from.x + to.x) / 2 + (to.y - from.y) * 0.12;
  const my = (from.y + to.y) / 2 - (to.x - from.x) * 0.12;
  return (
    <path
      d={`M${from.x},${from.y} Q${mx},${my} ${to.x},${to.y}`}
      fill="none"
      stroke={memory ? 'var(--memory)' : color}
      strokeWidth={1.8}
      strokeDasharray="5 5"
      className="fd-dash"
      opacity={0.85}
      pointerEvents="none"
    />
  );
}

/** A person at the rim of a lane: a human gate during "Play a request". */
export function GateMarker({ at, motionOn }: { at: Pt; motionOn: boolean }) {
  return (
    <g transform={`translate(${at.x},${at.y})`} pointerEvents="none">
      <circle r={26} fill={alpha('var(--person)', 18)} className={motionOn ? 'animate-pulse-soft' : undefined} style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
      <circle r={17} fill="var(--person)" stroke="var(--surface)" strokeWidth={3} />
      <UserRound x={-9} y={-9} width={18} height={18} color="white" strokeWidth={2.4} />
    </g>
  );
}
