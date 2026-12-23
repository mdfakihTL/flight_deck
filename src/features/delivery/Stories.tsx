import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { blockedBy, MOVES, storyAnchor, STORY_WORD } from '../../domain/delivery';
import { askableTogether, codePill, MAX_ASK, versionsOf } from '../../domain/deliveryCode';
import { moveStory, type LiveRequest, type LiveStory, type MoveTo } from '../../integrations/deliveryApi';
import { useExpert } from '../../store/hooks';
import { Badge } from '../../ui/Badge';
import { inputClass } from '../../ui/Controls';
import { cn } from '../../ui/cn';
import { ProgressBar } from '../../ui/Meters';
import { AskCode, NoRepository } from './AskCode';
import { JiraLinkOut, PillBadge, Stamp } from './bits';
import { StoryCode } from './StoryCode';
import type { RequestHandle } from './useDelivery';

function Lines({ title, items }: { title: string; items: readonly string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h5 className="text-[12px] font-bold text-muted">{title}</h5>
      <ul className="mt-0.5 list-disc space-y-0.5 pl-4 text-[13px] text-ink-2">{items.map((t) => <li key={t} className="break-words">{t}</li>)}</ul>
    </div>
  );
}

interface StoriesProps {
  r: LiveRequest;
  sending: boolean;
  send: RequestHandle['send'];
}

/** The words of the story itself, with what counts as done. */
function StoryWords({ s }: { s: LiveStory }) {
  return (
    <>
      {s.detail.description && <p className="text-[13.5px] break-words text-ink-2">{s.detail.description}</p>}
      <Lines title="Done when" items={s.detail.acceptance} />
      <Lines title="Tests" items={s.detail.tests} />
      <p className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-muted">
        {s.detail.requirements.map((r) => <Badge key={r}>{r}</Badge>)}
        <span>Last change <Stamp at={s.updatedAt} />{s.jira?.status ? ` · “${s.jira.status}” in Jira` : ''}</span>
      </p>
    </>
  );
}

/** One story. It opens by itself when its code waits for this person, so the review is never hidden. */
function StoryRow({ r, s, sending, send }: StoriesProps & { s: LiveStory }) {
  const expert = useExpert();
  const waits = blockedBy(s, r.stories);
  const code = versionsOf(r.code, s.ref)[0];
  const [choice, setOpen] = useState<boolean | null>(null);
  const open = choice ?? (code?.canDecide === true);
  const gone = s.status === 'removed';
  const move = (to: MoveTo) => void send(() => moveStory(r.id, s.ref, to));
  return (
    <li id={storyAnchor(s.ref)} tabIndex={-1} className={cn('scroll-mt-20 py-3 outline-none', gone && 'opacity-60')} data-testid="live-story" data-ref={s.ref} data-status={s.status}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button type="button" className="flex min-w-0 flex-1 basis-[240px] items-start gap-2 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
          <ChevronDown size={15} className={cn('mt-0.5 shrink-0 text-muted transition-transform', open && 'rotate-180')} aria-hidden="true" />
          <span className="min-w-0">
            <span className="block text-[14px] font-semibold break-words text-ink">{s.title}</span>
            <span className="block text-[12.5px] text-muted">
              {s.ref}{s.detail.project ? ` · ${s.detail.project}` : ''}{expert && s.detail.size ? ` · ${s.detail.size}` : ''}{s.origin === 'jira' ? ' · added in Jira' : ''}
              {waits.length > 0 && s.status !== 'done' && !gone ? ` · waits for ${waits.join(', ')}` : ''}
            </span>
          </span>
        </button>
        {code && !gone && <PillBadge pill={codePill(code)} testId="code-pill" />}
        {s.jira && <JiraLinkOut jira={s.jira} />}
        {r.can.moveStories && !gone ? (
          <select className={cn(inputClass, 'w-auto! py-1.5 text-[13px] font-semibold')} aria-label={`Status of ${s.ref}`} value={s.status} disabled={sending} onChange={(e) => move(e.target.value as MoveTo)} data-testid="story-move">
            {MOVES.map((m) => <option key={m} value={m}>{STORY_WORD[m].word}</option>)}
          </select>
        ) : (
          <PillBadge pill={STORY_WORD[s.status]} />
        )}
      </div>
      {open && (
        <div className="mt-2 ml-2 space-y-3 border-l-2 border-line pl-3 sm:ml-6 sm:pl-4">
          <StoryWords s={s} />
          {!gone && <StoryCode r={r} s={s} sending={sending} send={send} />}
        </div>
      )}
    </li>
  );
}

/** With several stories nobody works on, one press gives them all to the Coding agent. */
function AskForAll({ r, sending, send }: StoriesProps) {
  const open = r.can.askCode ? askableTogether(r.stories, r.code).map((s) => s.ref) : [];
  const refs = open.slice(0, MAX_ASK);
  if (refs.length < 2) return null;
  return (
    <div className="mb-3 space-y-2 rounded-xl bg-surface-2 px-4 py-3" data-testid="live-ask-all">
      <p className="text-[13.5px] text-ink-2">The Coding agent can write the first version of each story. People review all of it, and only a person merges.</p>
      <AskCode id={r.id} refs={refs} label={`Ask for ${open.length > refs.length ? 'the first' : 'all'} ${refs.length} open stories`} sending={sending} send={send} testId="code-ask-all" />
      <NoRepository r={r} />
    </div>
  );
}

/** The work itself: each story with its status, kept the same here and in Jira, and the code for it. */
export function Stories(p: StoriesProps) {
  const { stories, storyCount: count } = p.r;
  const live = stories.filter((s) => s.status !== 'removed');
  const removed = stories.filter((s) => s.status === 'removed');
  return (
    <div>
      {count.total > 0 && (
        <div className="mb-3">
          <ProgressBar value={count.done / count.total} height={6} color="var(--good)" label={`${count.done} of ${count.total} stories done`} />
          <p className="mt-1.5 text-[12.5px] text-muted">{count.done} of {count.total} done</p>
        </div>
      )}
      <AskForAll {...p} />
      <ul className="divide-y divide-line">{live.map((s) => <StoryRow key={s.ref} {...p} s={s} />)}</ul>
      {removed.length > 0 && (
        <details className={cn(live.length > 0 && 'border-t border-line pt-3')} data-testid="live-stories-removed">
          <summary className="cursor-pointer text-[13px] text-muted">{removed.length === 1 ? '1 story that was set aside' : `${removed.length} stories that were set aside`}</summary>
          <ul className="divide-y divide-line">{removed.map((s) => <StoryRow key={s.ref} {...p} s={s} />)}</ul>
        </details>
      )}
    </div>
  );
}
