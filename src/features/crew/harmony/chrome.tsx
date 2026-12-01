import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { StepTrack } from '../../../components/StepTrack';
import { LANES, LANE_ORDER } from '../../../domain/roles';
import { IconButton } from '../../../ui/Button';
import { cn } from '../../../ui/cn';
import { laneVar } from '../../../ui/colors';
import { useExpert } from '../../../store/hooks';
import { PLAY_CASE, type PlayFrame } from './playScript';
import { PulseShape, type PulseKind } from './Pulses';
import { type BoxFit, toBox } from './useBoxFit';

/** HTML chrome around the crew map: filter chips, tooltip, legend and the "Play a request" bar. */

export interface MapFilters {
  walls: boolean;
  shared: boolean;
  memory: boolean;
  messages: boolean;
  future: boolean;
}

const CHIPS: { key: keyof MapFilters; label: string; hint: string }[] = [
  { key: 'walls', label: 'Walls', hint: 'The walls between lanes' },
  { key: 'shared', label: 'Shared crew', hint: 'Subagents every agent can call' },
  { key: 'memory', label: 'Memory', hint: 'Case file, project graph and lessons' },
  { key: 'messages', label: 'Messages', hint: 'Hand-offs and readbacks flowing' },
  { key: 'future', label: 'Future crew', hint: 'Agents joining in later phases' },
];

export function FilterChips({ value, onChange }: { value: MapFilters; onChange: (v: MapFilters) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="What to show on the map">
      {CHIPS.map((c) => {
        const on = value[c.key];
        return (
          <button
            key={c.key}
            type="button"
            title={c.hint}
            aria-pressed={on}
            onClick={() => onChange({ ...value, [c.key]: !on })}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-semibold transition-colors',
              on ? 'border-[color-mix(in_srgb,var(--accent)_45%,transparent)] bg-accent-soft text-ink' : 'border-line bg-surface text-muted hover:text-ink',
            )}
          >
            <span className={cn('flex h-4 w-4 items-center justify-center rounded-full border', on ? 'border-accent bg-accent text-accent-ink' : 'border-line-2')}>{on && <Check size={11} strokeWidth={3} />}</span>
            {c.label}
          </button>
        );
      })}
    </div>
  );
}

export function MapTooltip({ fit, x, y, children }: { fit: BoxFit; x: number; y: number; children: ReactNode }) {
  const p = toBox(fit, x, y);
  const nearTop = p.top < 120;
  const left = Math.min(Math.max(p.left, 150), Math.max(150, fit.width - 150));
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.12 }}
      className="pointer-events-none absolute z-20 w-[min(280px,80vw)] rounded-xl border border-line bg-surface px-3 py-2.5 text-[12.5px] shadow-pop"
      style={{ left, top: nearTop ? p.top + 34 : p.top - 12, transform: nearTop ? 'translate(-50%, 0)' : 'translate(-50%, -100%)' }}
      role="tooltip"
    >
      {children}
    </motion.div>
  );
}

const MESSAGES: { kind: PulseKind; label: string; from: string }[] = [
  { kind: 'HANDOFF', label: 'Hand-off', from: 'Flight Control → agent' },
  { kind: 'READBACK', label: 'Readback', from: 'agent → Flight Control' },
  { kind: 'CONFIRM', label: 'Confirm', from: 'Flight Control → agent' },
  { kind: 'DONE', label: 'Done + evidence', from: 'agent → Flight Control' },
];

function Swatch({ children }: { children: ReactNode }) {
  return (
    <svg width={18} height={18} viewBox="-9 -9 18 18" aria-hidden="true" className="shrink-0">
      {children}
    </svg>
  );
}

export function MapLegend() {
  return (
    <div className="grid gap-x-6 gap-y-2 text-[12.5px] text-ink-2 sm:grid-cols-2 xl:grid-cols-4">
      <div>
        <div className="mb-1 text-[11px] font-bold uppercase tracking-widest text-faint">Messages</div>
        <ul className="space-y-1">
          {MESSAGES.map((m) => (
            <li key={m.kind} className="flex items-center gap-2">
              <Swatch>
                <PulseShape kind={m.kind} color={m.kind === 'HANDOFF' || m.kind === 'CONFIRM' ? 'var(--fc)' : 'var(--ink-2)'} size={5} />
              </Swatch>
              <span>
                <b className="font-semibold text-ink">{m.label}</b> · {m.from}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <div className="mb-1 text-[11px] font-bold uppercase tracking-widest text-faint">Lanes</div>
        <ul className="space-y-1">
          {LANE_ORDER.map((l) => (
            <li key={l} className="flex items-center gap-2">
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: laneVar(l) }} aria-hidden="true" />
              <span>
                <b className="font-semibold text-ink">{LANES[l].label}</b> · {LANES[l].plain}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <div className="mb-1 text-[11px] font-bold uppercase tracking-widest text-faint">Crew</div>
        <ul className="space-y-1">
          <li className="flex items-center gap-2">
            <Swatch>
              <circle r={7} fill="var(--accent)" />
            </Swatch>
            Main agent (glows while working)
          </li>
          <li className="flex items-center gap-2">
            <Swatch>
              <circle r={4.5} fill="var(--surface)" stroke="var(--ink-2)" strokeWidth={1.6} />
            </Swatch>
            Exclusive subagent, orbiting its agent
          </li>
          <li className="flex items-center gap-2">
            <Swatch>
              <rect x={-6} y={-6} width={12} height={12} rx={3} fill="var(--surface)" stroke="var(--ink-2)" strokeWidth={1.6} />
            </Swatch>
            Lane helper (dashed = stays in its lane)
          </li>
          <li className="flex items-center gap-2">
            <Swatch>
              <circle r={6.5} fill="var(--surface)" stroke="var(--fc)" strokeWidth={1.8} />
            </Swatch>
            Shared by every agent (outer ring)
          </li>
        </ul>
      </div>
      <div>
        <div className="mb-1 text-[11px] font-bold uppercase tracking-widest text-faint">Rules you can see</div>
        <ul className="space-y-1">
          <li className="flex items-center gap-2">
            <Swatch>
              <line x1={-8} y1={0} x2={8} y2={0} stroke="var(--wall)" strokeWidth={2.4} strokeDasharray="3 3" />
            </Swatch>
            Wall: only finished work crosses
          </li>
          <li className="flex items-center gap-2">
            <Swatch>
              <circle r={7} fill="none" stroke="var(--memory)" strokeWidth={1.8} strokeDasharray="2 2" />
            </Swatch>
            Shared memory: case file, graph, lessons
          </li>
          <li className="flex items-center gap-2">
            <Swatch>
              <circle r={7} fill="none" stroke="var(--ink-2)" strokeWidth={1.6} strokeDasharray="3 3" />
            </Swatch>
            Future crew (P2, P3)
          </li>
          <li className="flex items-center gap-2">
            <Swatch>
              <circle r={7} fill="var(--person)" />
            </Swatch>
            A person decides (human gate)
          </li>
        </ul>
      </div>
    </div>
  );
}

export interface PlayBarProps {
  frames: PlayFrame[];
  index: number;
  playing: boolean;
  onPlayPause: () => void;
  onBack: () => void;
  onNext: () => void;
  onStop: () => void;
}

export function PlayBar({ frames, index, playing, onPlayPause, onBack, onNext, onStop }: PlayBarProps) {
  const expert = useExpert();
  const frame = frames[index];
  return (
    <AnimatePresence>
      {frame && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="rounded-2xl border border-line bg-surface p-3.5 shadow-card" aria-live="polite">
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-0 flex-1">
              <div className="text-[11.5px] font-bold uppercase tracking-widest text-accent">
                Playing {PLAY_CASE.key} · step {index + 1} of {frames.length}
              </div>
              <div className="truncate text-[12.5px] text-muted">{PLAY_CASE.title}</div>
            </div>
            <div className="flex items-center gap-1">
              <IconButton size="sm" label="Back one step" onClick={onBack} disabled={index <= 0}>
                <ChevronLeft size={16} />
              </IconButton>
              <IconButton size="sm" label={playing ? 'Pause' : 'Play'} onClick={onPlayPause} active={playing}>
                {playing ? <Pause size={15} /> : <Play size={15} />}
              </IconButton>
              <IconButton size="sm" label="Next step" onClick={onNext} disabled={index >= frames.length - 1}>
                <ChevronRight size={16} />
              </IconButton>
              <IconButton size="sm" label="Stop playing" onClick={onStop}>
                <X size={16} />
              </IconButton>
            </div>
          </div>
          <StepTrack request={{ stepId: frame.stepId, status: 'captured', stepState: frame.kind === 'agent' ? 'working' : 'waiting' }} size="sm" className="my-2.5" />
          <div className="flex items-start gap-2">
            <span className="mt-0.5 inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full border border-line px-2 text-[11.5px] font-bold text-ink">
              <span className="h-2 w-2 rounded-full" style={{ background: frame.kind === 'gate' ? 'var(--person)' : laneVar(frame.lane) }} aria-hidden="true" />
              {frame.kind === 'gate' ? 'People decide' : frame.kind === 'auto' ? 'Flight Control' : LANES[frame.lane].label}
            </span>
            <div className="min-w-0">
              <div className="font-display text-[16px] font-bold leading-snug text-ink">{frame.title}</div>
              <p className="text-[13.5px] text-ink-2">{frame.caption}</p>
            </div>
          </div>
          {expert && <pre className="mt-2 overflow-x-auto rounded-lg bg-surface-2 p-2.5 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap text-ink-2">{frame.tech}</pre>}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
