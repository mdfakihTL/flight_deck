import { motion } from 'framer-motion';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { HUB, type Pt, R, trim } from './geometry';

/**
 * Message pulses along the spokes. Shapes, not colours, tell the messages apart:
 * HANDOFF ● and CONFIRM ○ come from Flight Control; READBACK ◆ and DONE ■ come back from the agent.
 */

export type PulseKind = 'HANDOFF' | 'READBACK' | 'CONFIRM' | 'DONE';

export interface PulseTarget {
  id: string;
  x: number;
  y: number;
  fill: string;
  active: number;
}

interface Pulse {
  id: number;
  kind: PulseKind;
  from: Pt;
  to: Pt;
  color: string;
  delay: number;
}

const SEQUENCE: { kind: PulseKind; outbound: boolean; delay: number }[] = [
  { kind: 'HANDOFF', outbound: true, delay: 0 },
  { kind: 'READBACK', outbound: false, delay: 0.75 },
  { kind: 'CONFIRM', outbound: true, delay: 1.5 },
  { kind: 'DONE', outbound: false, delay: 2.6 },
];

const DURATION = 0.72;

export function PulseShape({ kind, color, size = 6 }: { kind: PulseKind; color: string; size?: number }) {
  switch (kind) {
    case 'HANDOFF':
      return <circle r={size} fill={color} />;
    case 'CONFIRM':
      return <circle r={size} fill="var(--surface)" stroke={color} strokeWidth={2.4} />;
    case 'READBACK':
      return <path d={`M0,${-size - 1.5} L${size + 1.5},0 L0,${size + 1.5} L${-size - 1.5},0 Z`} fill={color} />;
    case 'DONE':
      return <rect x={-size + 0.5} y={-size + 0.5} width={(size - 0.5) * 2} height={(size - 0.5) * 2} rx={1.5} fill={color} />;
    default:
      return null;
  }
}

function endpoints(t: PulseTarget, nodeR: number): [Pt, Pt] {
  return trim(HUB, { x: t.x, y: t.y }, R.hub + 4, nodeR + 4);
}

export interface PulseLayerProps {
  targets: PulseTarget[];
  /** Keep sequences flowing on their own. */
  ambient: boolean;
  /** Fire one sequence for each listed agent whenever `key` changes. */
  burst?: { key: string; agentIds: string[] };
  nodeR: number;
  glowFilter?: string;
}

function PulseLayerImpl({ targets, ambient, burst, nodeR, glowFilter }: PulseLayerProps) {
  const [pulses, setPulses] = useState<Pulse[]>([]);
  const seq = useRef(0);
  const targetsRef = useRef(targets);
  targetsRef.current = targets;

  const fire = useCallback(
    (t: PulseTarget, stagger = 0) => {
      const [hubEdge, agentEdge] = endpoints(t, nodeR);
      const made = SEQUENCE.map((s) => {
        seq.current += 1;
        return {
          id: seq.current,
          kind: s.kind,
          from: s.outbound ? hubEdge : agentEdge,
          to: s.outbound ? agentEdge : hubEdge,
          color: s.outbound ? 'var(--fc)' : t.fill,
          delay: s.delay + stagger,
        };
      });
      setPulses((p) => [...p, ...made].slice(-48));
    },
    [nodeR],
  );

  // Ambient flow: busy agents talk more often.
  useEffect(() => {
    if (!ambient) return undefined;
    const tick = () => {
      if (document.visibilityState !== 'visible') return;
      const list = targetsRef.current;
      if (!list.length) return;
      const weighted = list.flatMap((t) => (t.active > 0 ? [t, t, t] : [t]));
      const pick = weighted[Math.floor(Math.random() * weighted.length)];
      if (pick) fire(pick);
    };
    tick();
    const id = window.setInterval(tick, 900);
    return () => window.clearInterval(id);
  }, [ambient, fire]);

  // Bursts (Play a request).
  const burstKey = burst?.key;
  useEffect(() => {
    if (!burstKey || !burst) return;
    burst.agentIds.forEach((id, i) => {
      const t = targetsRef.current.find((x) => x.id === id);
      if (t) fire(t, i * 0.35);
    });
    // Only re-fire when the key changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [burstKey, fire]);

  const remove = (id: number) => setPulses((p) => p.filter((x) => x.id !== id));

  return (
    <g pointerEvents="none" filter={glowFilter}>
      {pulses.map((p) => (
        <motion.g
          key={p.id}
          initial={{ x: p.from.x, y: p.from.y, opacity: 0 }}
          animate={{ x: p.to.x, y: p.to.y, opacity: [0, 1, 1, 0] }}
          transition={{
            x: { duration: DURATION, delay: p.delay, ease: 'easeInOut' },
            y: { duration: DURATION, delay: p.delay, ease: 'easeInOut' },
            opacity: { duration: DURATION, delay: p.delay, times: [0, 0.12, 0.85, 1] },
          }}
          onAnimationComplete={() => remove(p.id)}
        >
          <PulseShape kind={p.kind} color={p.color} />
        </motion.g>
      ))}
    </g>
  );
}

export const PulseLayer = memo(PulseLayerImpl);
