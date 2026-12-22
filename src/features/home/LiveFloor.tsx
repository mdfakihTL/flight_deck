import { LayoutGroup, motion } from 'framer-motion';
import { Activity, Bot, CircleAlert, Moon, UserRound } from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { DEMO_DATA } from '../../config/demoData';
import { FeedList } from '../../components/FeedList';
import { RECIPE, stepById } from '../../domain/pipeline';
import { isNight } from '../../domain/time';
import type { RecipePhase, RequestItem } from '../../domain/types';
import { useNames } from '../../store/hooks';
import { isOpenRequest, waitingOn } from '../../store/selectors';
import { useStore } from '../../store/useStore';
import { Card, CardHeader } from '../../ui/Card';
import { cn } from '../../ui/cn';

type DotKind = 'agent' | 'person' | 'stuck';

function dotKind(r: RequestItem, who: 'agent' | 'person' | 'none'): DotKind {
  if (r.stepState === 'hold' || r.stepState === 'question') return 'stuck';
  return who === 'agent' ? 'agent' : 'person';
}

const DOT_STYLE: Record<DotKind, { bg: string; ring: string; word: string }> = {
  agent: { bg: 'var(--agent)', ring: 'color-mix(in srgb, var(--agent) 45%, transparent)', word: 'Agent working' },
  person: { bg: 'var(--person)', ring: 'color-mix(in srgb, var(--person) 40%, transparent)', word: 'Waiting for a person' },
  stuck: { bg: 'var(--warn)', ring: 'color-mix(in srgb, var(--warn) 45%, transparent)', word: 'Question or on hold' },
};

function Dot({ r, kind, label }: { r: RequestItem; kind: DotKind; label: string }) {
  const navigate = useNavigate();
  const s = DOT_STYLE[kind];
  return (
    <motion.button
      layout
      layoutId={`floor-${r.id}`}
      type="button"
      onClick={() => navigate(`/requests/${r.id}`)}
      title={`${r.key} · ${r.title}\n${s.word}: ${label}`}
      aria-label={`${r.key}, ${r.title}. ${s.word}: ${label}`}
      transition={{ type: 'spring', stiffness: 160, damping: 22 }}
      className={cn('relative flex h-5.5 w-5.5 items-center justify-center rounded-full outline-offset-2', r.focus && 'h-6.5 w-6.5')}
      style={{ background: s.bg, boxShadow: `0 0 0 3px ${s.ring}` }}
    >
      {kind === 'agent' && <span className="absolute inset-0 animate-ping rounded-full opacity-40" style={{ background: s.bg }} aria-hidden="true" />}
      {kind === 'agent' ? <Bot size={12} className="relative text-white" /> : kind === 'person' ? <UserRound size={12} className="relative text-white" /> : <CircleAlert size={12} className="relative text-[#1a1200]" />}
    </motion.button>
  );
}

/** The floor at a glance: every open request as a dot in its recipe phase. Dots glide as work moves. */
export function LiveFloor() {
  const requests = useStore((s) => s.sim.requests);
  const night = useStore((s) => isNight(s.sim.now));
  const names = useNames();
  const columns = useMemo(() => {
    const open = requests.filter(isOpenRequest);
    return RECIPE.map((phase) => {
      const items = open
        .filter((r) => stepById(r.stepId).recipe === phase.id)
        .map((r) => {
          const w = waitingOn(r, names);
          return { r, kind: dotKind(r, w.who), label: w.text };
        });
      return { phase, items };
    });
  }, [requests, names]);
  return (
    <Card>
      <CardHeader
        icon={<Activity size={18} />}
        eyebrow="Live floor"
        title="Where every request is right now"
        subtitle="Each dot is a request. Click one to open its case file. Dots move as steps finish."
        actions={
          night ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--platform)_16%,transparent)] px-2.5 py-1 text-[12px] font-semibold text-ink">
              <Moon size={13} aria-hidden="true" /> Night shift: agents only
            </span>
          ) : undefined
        }
      />
      <LayoutGroup id="live-floor">
        <div className="relative grid grid-cols-2 gap-2 sm:grid-cols-5">
          <div className="fd-shimmer pointer-events-none absolute inset-x-0 -top-1 h-0.5 rounded-full" aria-hidden="true" />
          {columns.map(({ phase, items }) => (
            <PhaseColumn key={phase.id} id={phase.id} label={phase.label} plain={phase.plain} items={items} />
          ))}
        </div>
      </LayoutGroup>
      <Legend />
    </Card>
  );
}

function PhaseColumn({ id, label, plain, items }: { id: RecipePhase; label: string; plain: string; items: { r: RequestItem; kind: DotKind; label: string }[] }) {
  const people = items.filter((i) => i.kind === 'person').length;
  return (
    <div className="flex min-h-37.5 flex-col rounded-2xl border border-line bg-surface-2 p-3" aria-label={`${label}: ${items.length} requests`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-bold text-ink">{label}</span>
        <span className="font-mono text-[13px] font-bold text-ink-2">{items.length}</span>
      </div>
      <div className="text-[11.5px] leading-snug text-muted">{plain}</div>
      <div className="mt-3 flex flex-1 flex-wrap content-start gap-2.5">
        {items.map((i) => (
          <Dot key={i.r.id} r={i.r} kind={i.kind} label={i.label} />
        ))}
      </div>
      {id !== 'capture' && people > 0 && <div className="mt-2 text-[11.5px] font-semibold text-ink-2">{people} waiting for people</div>}
    </div>
  );
}

function Legend() {
  return (
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-2">
      {(Object.keys(DOT_STYLE) as DotKind[]).map((k) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full" style={{ background: DOT_STYLE[k].bg }} aria-hidden="true" />
          {DOT_STYLE[k].word}
        </span>
      ))}
      {DEMO_DATA && <span className="text-muted">Bigger dots are the guided-demo requests.</span>}
    </div>
  );
}

export function LiveFeed() {
  return (
    <Card>
      <CardHeader icon={<Bot size={18} />} eyebrow="Live" title="What just happened" subtitle="Agents, people and Flight Control, newest first." />
      <FeedList limit={8} compact />
    </Card>
  );
}
