import { BookOpenCheck, BrickWall, FileText, Network, TowerControl, UserRound } from 'lucide-react';
import { memo } from 'react';
import { LANES } from '../../../domain/roles';
import type { Lane } from '../../../domain/types';
import { alpha, laneVar } from '../../../ui/colors';
import { HUB, type MemoryNode, polar, R, type Sector, textArc, VB, type WallLine, annulus } from './geometry';

/** Static layers of the crew map: field, lane sectors, walls, shared memory ring and the Flight Control hub. */

export interface HoverHandlers {
  onHover: (target: HoverTarget | null) => void;
}

export interface HoverTarget {
  kind: 'agent' | 'sub' | 'wall' | 'memory' | 'hub' | 'lane';
  id: string;
  x: number;
  y: number;
}

export function MapDefs({ uid }: { uid: string }) {
  return (
    <defs>
      <radialGradient id={`${uid}-hub`}>
        <stop offset="0%" style={{ stopColor: 'var(--fc)', stopOpacity: 0.55 }} />
        <stop offset="70%" style={{ stopColor: 'var(--fc)', stopOpacity: 0.08 }} />
        <stop offset="100%" style={{ stopColor: 'var(--fc)', stopOpacity: 0 }} />
      </radialGradient>
      <radialGradient id={`${uid}-field`} cx="50%" cy="50%" r="55%">
        <stop offset="0%" style={{ stopColor: 'var(--fc)', stopOpacity: 0.07 }} />
        <stop offset="60%" style={{ stopColor: 'var(--fc)', stopOpacity: 0.015 }} />
        <stop offset="100%" style={{ stopColor: 'var(--fc)', stopOpacity: 0 }} />
      </radialGradient>
      <filter id={`${uid}-glow`} x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="3.2" result="b" />
        <feMerge>
          <feMergeNode in="b" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  );
}

/** Radar field: faint rings and, when motion is allowed, a slow sweep. */
export const Field = memo(function Field({ uid, sweep }: { uid: string; sweep: boolean }) {
  const wedges = [0, 1, 2, 3, 4, 5];
  return (
    <g pointerEvents="none">
      <circle cx={VB.cx} cy={VB.cy} r={R.shared + 30} fill={`url(#${uid}-field)`} />
      {[R.laneIn, R.laneOut, R.shared].map((r) => (
        <circle key={r} cx={VB.cx} cy={VB.cy} r={r} fill="none" stroke="var(--line-2)" strokeWidth={1} strokeDasharray={r === R.shared ? '2 6' : undefined} opacity={0.55} />
      ))}
      {sweep && (
        <g>
          {wedges.map((i) => {
            const a0 = -i * 7;
            const a1 = a0 - 7;
            const p0 = polar(R.shared + 8, a0);
            const p1 = polar(R.shared + 8, a1);
            return <path key={i} d={`M${VB.cx},${VB.cy} L${p0.x},${p0.y} A${R.shared + 8},${R.shared + 8} 0 0 0 ${p1.x},${p1.y} Z`} fill="var(--fc)" opacity={0.075 - i * 0.011} />;
          })}
          <line x1={VB.cx} y1={VB.cy} x2={polar(R.shared + 8, 0).x} y2={polar(R.shared + 8, 0).y} stroke="var(--fc)" strokeWidth={1.2} opacity={0.35} />
          <animateTransform attributeName="transform" type="rotate" from={`0 ${VB.cx} ${VB.cy}`} to={`360 ${VB.cx} ${VB.cy}`} dur="14s" repeatCount="indefinite" />
        </g>
      )}
    </g>
  );
});

export const Sectors = memo(function Sectors({ uid, sectors, labels, emptyHints }: { uid: string; sectors: Sector[]; labels: boolean; emptyHints: Partial<Record<Lane, string>> }) {
  return (
    <g>
      {sectors.map((s) => (
        <g key={s.lane}>
          <path d={annulus(R.laneIn, R.laneOut, s.a0 + 0.7, s.a1 - 0.7)} fill={alpha(laneVar(s.lane), 8)} stroke={alpha(laneVar(s.lane), 28)} strokeWidth={1} />
          <path d={annulus(R.laneOut - 3, R.laneOut, s.a0 + 0.7, s.a1 - 0.7)} fill={laneVar(s.lane)} opacity={0.85} />
          {labels && (
            <>
              <path id={`${uid}-arc-${s.lane}`} d={textArc(R.label, s.a0 + 1, s.a1 - 1)} fill="none" />
              <text fontSize={13} fontWeight={800} letterSpacing={3.2} fill="var(--muted)" style={{ textTransform: 'uppercase' }}>
                <textPath href={`#${uid}-arc-${s.lane}`} startOffset="50%" textAnchor="middle">
                  {LANES[s.lane].label}
                </textPath>
              </text>
            </>
          )}
          {emptyHints[s.lane] && <EmptyLaneHint sector={s} text={emptyHints[s.lane] as string} />}
        </g>
      ))}
    </g>
  );
});

function EmptyLaneHint({ sector, text }: { sector: Sector; text: string }) {
  const p = polar(R.agent, sector.mid);
  return (
    <g transform={`translate(${p.x},${p.y})`} opacity={0.9}>
      <circle r={20} fill="var(--surface)" stroke={laneVar(sector.lane)} strokeWidth={2} strokeDasharray="4 4" />
      <UserRound x={-10} y={-10} width={20} height={20} color="var(--ink-2)" />
      <text y={38} textAnchor="middle" fontSize={11.5} fontWeight={600} fill="var(--muted)">
        {text}
      </text>
    </g>
  );
}

export const Walls = memo(function Walls({ walls, onHover, interactive }: { walls: WallLine[]; interactive: boolean } & HoverHandlers) {
  return (
    <g>
      {walls.map((w) => (
        <g key={w.angle}>
          <line x1={w.from.x} y1={w.from.y} x2={w.to.x} y2={w.to.y} stroke="var(--wall)" strokeWidth={2.4} strokeDasharray="7 6" strokeLinecap="round" opacity={0.9} />
          <g transform={`translate(${w.icon.x},${w.icon.y})`}>
            <circle r={11} fill="var(--surface)" stroke="var(--wall)" strokeWidth={1.5} />
            <BrickWall x={-7} y={-7} width={14} height={14} color="var(--wall)" />
          </g>
          {interactive && (
            <line
              x1={w.from.x}
              y1={w.from.y}
              x2={w.icon.x}
              y2={w.icon.y}
              stroke="transparent"
              strokeWidth={18}
              style={{ cursor: 'help' }}
              onMouseEnter={() => onHover({ kind: 'wall', id: `${w.between[0]}|${w.between[1]}`, x: w.icon.x, y: w.icon.y })}
              onMouseLeave={() => onHover(null)}
            />
          )}
        </g>
      ))}
    </g>
  );
});

const MEMORY_ICON = { graph: Network, case: FileText, lessons: BookOpenCheck } as const;

export const MemoryRing = memo(function MemoryRing({ nodes, labels, onHover, interactive, highlight }: { nodes: MemoryNode[]; labels: boolean; interactive: boolean; highlight: boolean } & HoverHandlers) {
  return (
    <g>
      <circle cx={VB.cx} cy={VB.cy} r={R.memory} fill="none" stroke="var(--memory)" strokeWidth={highlight ? 2.4 : 1.6} strokeDasharray="3 5" opacity={highlight ? 0.95 : 0.6} />
      {nodes.map((n) => {
        const I = MEMORY_ICON[n.id];
        const below = n.y > VB.cy;
        return (
          <g
            key={n.id}
            transform={`translate(${n.x},${n.y})`}
            style={{ cursor: interactive ? 'help' : undefined }}
            onMouseEnter={interactive ? () => onHover({ kind: 'memory', id: n.id, x: n.x, y: n.y }) : undefined}
            onMouseLeave={interactive ? () => onHover(null) : undefined}
          >
            <circle r={16} fill="var(--surface)" stroke="var(--memory)" strokeWidth={2} />
            <I x={-8} y={-8} width={16} height={16} color="var(--memory)" />
            {labels && (
              <text y={below ? 31 : -23} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--ink-2)" paintOrder="stroke" stroke="var(--surface)" strokeWidth={4} strokeLinejoin="round">
                {n.label}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
});

export const Hub = memo(function Hub({ uid, labels, spin, onHover, interactive }: { uid: string; labels: boolean; spin: boolean; interactive: boolean } & HoverHandlers) {
  return (
    <g
      style={{ cursor: interactive ? 'help' : undefined }}
      onMouseEnter={interactive ? () => onHover({ kind: 'hub', id: 'fc', x: HUB.x, y: HUB.y - R.hub }) : undefined}
      onMouseLeave={interactive ? () => onHover(null) : undefined}
    >
      <circle cx={HUB.x} cy={HUB.y} r={R.hub + 22} fill={`url(#${uid}-hub)`} className={spin ? 'animate-pulse-soft' : undefined} style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
      <circle cx={HUB.x} cy={HUB.y} r={R.hub} fill="var(--surface)" stroke="var(--fc)" strokeWidth={3} />
      <g>
        <circle cx={HUB.x} cy={HUB.y} r={R.hub - 7} fill="none" stroke="var(--fc)" strokeWidth={1.2} strokeDasharray="2 5" opacity={0.7} />
        {spin && <animateTransform attributeName="transform" type="rotate" from={`0 ${HUB.x} ${HUB.y}`} to={`-360 ${HUB.x} ${HUB.y}`} dur="30s" repeatCount="indefinite" />}
      </g>
      <TowerControl x={HUB.x - 17} y={HUB.y - 19} width={34} height={34} color="var(--fc)" strokeWidth={1.8} />
      {labels && (
        <g textAnchor="middle" paintOrder="stroke" stroke="var(--surface)" strokeWidth={4} strokeLinejoin="round">
          <text x={HUB.x} y={HUB.y + R.hub + 19} fontSize={14} fontWeight={800} fill="var(--ink)">
            Flight Control
          </text>
          <text x={HUB.x} y={HUB.y + R.hub + 33} fontSize={11} fontWeight={600} fill="var(--muted)">
            rules, not AI
          </text>
        </g>
      )}
    </g>
  );
});
