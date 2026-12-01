import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, GraduationCap, Lightbulb, X } from 'lucide-react';
import { NeedRole } from '../../../components/RoleHints';
import { personaById } from '../../../data/people';
import type { Lesson } from '../../../domain/types';
import { useActions, useCan } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { ActorAvatar } from '../../../ui/Avatar';
import { Badge } from '../../../ui/Badge';
import { Button } from '../../../ui/Button';
import { Card } from '../../../ui/Card';
import { EmptyState, TimeAgo } from '../../../ui/Layout';

function AgentName({ id }: { id: string }) {
  const name = useStore((s) => s.sim.agents.find((a) => a.id === id)?.name);
  return <>{name ? `${name} agent` : id}</>;
}

function LessonRow({ lesson, canDecide }: { lesson: Lesson; canDecide: boolean }) {
  const { decideLesson } = useActions();
  const decider = lesson.decidedBy ? personaById(lesson.decidedBy)?.name ?? lesson.decidedBy : null;
  return (
    <motion.li layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }} className="rounded-2xl border border-line bg-surface p-3.5">
      <div className="flex items-start gap-3">
        <ActorAvatar id={lesson.proposedBy} size="md" />
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-ink">{lesson.text}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted">
            <span>
              Proposed by the <AgentName id={lesson.proposedBy} />
            </span>
            <span>·</span>
            <span>
              learned on <span className="font-mono text-ink-2">{lesson.fromKey}</span>
            </span>
            <span>·</span>
            <TimeAgo at={lesson.at} />
            {decider && lesson.status !== 'proposed' && (
              <>
                <span>·</span>
                <span>
                  {lesson.status === 'approved' ? 'approved' : 'rejected'} by {decider}
                </span>
              </>
            )}
          </div>
        </div>
      </div>
      {lesson.status === 'proposed' && canDecide && (
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          <Button size="sm" variant="ghost" icon={<X size={14} />} onClick={() => decideLesson(lesson.id, false)}>
            Reject
          </Button>
          <Button size="sm" variant="good" icon={<CheckCircle2 size={14} />} onClick={() => decideLesson(lesson.id, true)}>
            Approve: make it a rule
          </Button>
        </div>
      )}
    </motion.li>
  );
}

/** Lessons from finished work become rules for every agent, only with a tech lead's yes. */
export function Lessons() {
  const lessons = useStore((s) => s.sim.lessons);
  const canDecide = useCan('memory.lessons');
  const proposed = lessons.filter((l) => l.status === 'proposed');
  const approved = lessons.filter((l) => l.status === 'approved');
  const rejected = lessons.filter((l) => l.status === 'rejected');
  return (
    <div className="space-y-3">
      <p className="max-w-[78ch] text-[14px] text-muted">
        A lesson such as “the Fees API needs an idempotency key” becomes a rule for every agent only after a tech lead approves it. Until then it is a note in one case file.
      </p>
      {!canDecide && proposed.length > 0 && <NeedRole permission="memory.lessons" why="A lesson becomes a rule only after a tech lead approves it." />}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center gap-2">
            <Lightbulb size={17} className="text-warn-ink" aria-hidden="true" />
            <h4 className="font-display text-[16px] font-bold text-ink">Waiting for a tech lead</h4>
            <Badge tone={proposed.length ? 'warn' : 'neutral'} className="ml-auto">
              {proposed.length}
            </Badge>
          </div>
          {proposed.length === 0 ? (
            <EmptyState icon={<CheckCircle2 size={20} />} title="Nothing waiting" body="Every lesson agents proposed has been decided." />
          ) : (
            <ul className="space-y-2">
              <AnimatePresence initial={false}>
                {proposed.map((l) => (
                  <LessonRow key={l.id} lesson={l} canDecide={canDecide} />
                ))}
              </AnimatePresence>
            </ul>
          )}
        </Card>
        <Card>
          <div className="mb-3 flex items-center gap-2">
            <GraduationCap size={17} className="text-accent" aria-hidden="true" />
            <h4 className="font-display text-[16px] font-bold text-ink">Rules every agent follows</h4>
            <Badge tone="good" className="ml-auto">
              {approved.length}
            </Badge>
          </div>
          <ul className="space-y-2">
            <AnimatePresence initial={false}>
              {approved.map((l) => (
                <LessonRow key={l.id} lesson={l} canDecide={false} />
              ))}
            </AnimatePresence>
          </ul>
          {rejected.length > 0 && (
            <details className="mt-3 text-[13px] text-muted">
              <summary className="cursor-pointer font-semibold">Rejected ({rejected.length})</summary>
              <ul className="mt-2 space-y-1">
                {rejected.map((l) => (
                  <li key={l.id} className="line-through">
                    {l.text}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </Card>
      </div>
    </div>
  );
}
