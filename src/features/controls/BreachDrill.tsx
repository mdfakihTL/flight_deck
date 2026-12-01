import { AnimatePresence, motion } from 'framer-motion';
import { Bot, CheckCircle2, ChevronRight, Cog, Play, RotateCcw, ShieldAlert, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useActions } from '../../store/hooks';
import { useStore } from '../../store/useStore';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { cn } from '../../ui/cn';
import { ProgressBar } from '../../ui/Meters';
import { DRILL_STEPS, type DrillStep } from './controlsData';

const WHO: Record<DrillStep['who'], { icon: typeof Bot; word: string; color: string }> = {
  rules: { icon: Cog, word: 'Rules', color: 'var(--fc)' },
  agent: { icon: Bot, word: 'Agent', color: 'var(--agent)' },
  person: { icon: UserRound, word: 'Person', color: 'var(--person)' },
};

const STEP_MS = 1100;

function StepRow({ step, state, index }: { step: DrillStep; state: 'todo' | 'now' | 'done'; index: number }) {
  const who = WHO[step.who];
  const I = who.icon;
  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      {index < DRILL_STEPS.length - 1 && <span className="absolute top-8 bottom-0 left-3.75 w-px bg-line" aria-hidden="true" />}
      <span
        className={cn('relative z-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors', state === 'now' && 'animate-pulse-soft')}
        style={{
          borderColor: state === 'todo' ? 'var(--line-2)' : who.color,
          background: state === 'done' ? who.color : 'var(--surface)',
          color: state === 'done' ? 'white' : state === 'now' ? who.color : 'var(--faint)',
        }}
      >
        {state === 'done' ? <CheckCircle2 size={16} aria-hidden="true" /> : <I size={15} aria-hidden="true" />}
      </span>
      <div className={cn('min-w-0 flex-1 transition-opacity', state === 'todo' && 'opacity-45')}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[14px] font-bold text-ink">{step.title}</span>
          <Badge>{who.word}</Badge>
          {step.control && <Badge tone="good">Control {step.control}</Badge>}
        </div>
        <AnimatePresence initial={false}>
          {state !== 'todo' && (
            <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mt-0.5 text-[13px] leading-snug text-ink-2">
              {step.body}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </li>
  );
}

/**
 * A rehearsal of the breach rules (DPDP review, Point 1 and control E9): agents contain,
 * people notify, nothing is deleted. Runs locally; nothing in the demo is changed.
 */
export function BreachDrill() {
  const { toast } = useActions();
  const reduce = useStore((s) => s.prefs.reduceMotion);
  const [at, setAt] = useState(-1);
  const [auto, setAuto] = useState(false);
  const done = at >= DRILL_STEPS.length - 1;

  useEffect(() => {
    if (!auto || done) return undefined;
    const t = window.setTimeout(() => setAt((v) => v + 1), at < 0 ? 150 : reduce ? 350 : STEP_MS);
    return () => window.clearTimeout(t);
  }, [auto, at, done, reduce]);

  useEffect(() => {
    if (done && auto) {
      setAuto(false);
      toast({ tone: 'good', title: 'Drill complete', body: 'Contained in 4 agent and rule steps; people decided the rest. Nothing was deleted.' });
    }
  }, [done, auto, toast]);

  const state = (i: number): 'todo' | 'now' | 'done' => (i < at ? 'done' : i === at ? (done ? 'done' : 'now') : 'todo');

  return (
    <Card>
      <div className="flex flex-wrap items-start gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--bad)_14%,transparent)] text-bad">
          <ShieldAlert size={22} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-bold uppercase tracking-widest text-muted">Drill · DPDP breach response</div>
          <h3 className="font-display text-[18px] font-bold text-ink">Student data found in a JIRA comment</h3>
          <p className="mt-0.5 max-w-[70ch] text-[13.5px] text-muted">
            Under the DPDP Act, personal data sent to the wrong place is a breach even when it’s an accident. Watch what the pipeline does in the first minutes. Agents contain; people notify; agents never delete logs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {at < 0 || done ? (
            <Button
              variant="primary"
              icon={done ? <RotateCcw size={15} /> : <Play size={15} />}
              onClick={() => {
                setAt(-1);
                setAuto(true);
              }}
            >
              {done ? 'Run it again' : 'Run the drill'}
            </Button>
          ) : (
            <Button variant="secondary" icon={<ChevronRight size={15} />} onClick={() => { setAuto(false); setAt((v) => Math.min(DRILL_STEPS.length - 1, v + 1)); }}>
              Next step
            </Button>
          )}
          {at < 0 && (
            <Button variant="ghost" onClick={() => setAt(0)}>
              Step by step
            </Button>
          )}
        </div>
      </div>
      <ProgressBar className="mt-4" value={(at + 1) / DRILL_STEPS.length} color="var(--good)" height={6} label="Drill progress" />
      <ol className="mt-4">
        {DRILL_STEPS.map((s, i) => (
          <StepRow key={s.id} step={s} index={i} state={state(i)} />
        ))}
      </ol>
      {done && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-xl border border-[color-mix(in_srgb,var(--good)_40%,transparent)] bg-[color-mix(in_srgb,var(--good)_8%,var(--surface))] px-4 py-3 text-[13.5px] text-ink-2">
          <b className="text-ink">Contained.</b> The item stopped moving, the agent cut its own access, the copy was quarantined and the right people were told within minutes. Whether it must be reported is a decision for the DPO and Legal, not an agent.
        </motion.div>
      )}
    </Card>
  );
}
