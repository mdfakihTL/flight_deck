import { ExternalLink, FileCode2, GitPullRequestDraft, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { homeWord, pushWord } from '../../domain/codePlace';
import { isUnderWay, requirementName, versionsOf } from '../../domain/deliveryCode';
import type { LiveCode, LiveRequest, LiveStory } from '../../integrations/deliveryApi';
import { openPull, stopCode, undoCode } from '../../integrations/deliveryCodeApi';
import { useExpert } from '../../store/hooks';
import { Button } from '../../ui/Button';
import { inputClass } from '../../ui/Controls';
import { cn } from '../../ui/cn';
import { AskCode, NoRepository } from './AskCode';
import { Stamp } from './bits';
import { Findings, Verdict } from './CodeFindings';
import { CodeReviewForm } from './CodeReviewForm';
import { CodeViewer } from './CodeViewer';
import type { RequestHandle } from './useDelivery';

interface StoryCodeProps {
  r: LiveRequest;
  s: LiveStory;
  sending: boolean;
  send: RequestHandle['send'];
}

const quoted = (note: string | null): string => (note ? `: “${note}”` : '.');

/** Where this version stands, in one sentence. */
export function codeStatusLine(c: LiveCode): string {
  const by = `${c.decidedBy ?? 'a person'}${c.decidedVia === 'jira' ? ' in Jira' : ''}`;
  switch (c.status) {
    case 'asked': return 'The Coding agent has it. It writes one story at a time.';
    case 'written': return 'It is written. The Testing agent reads it next.';
    case 'checked': return 'It waits for a review by a developer or a tech lead who did not ask for it.';
    case 'approved': return `Approved by ${by}${quoted(c.note)}`;
    case 'changes_requested': return c.decidedBy === null ? 'The Testing agent found something wrong, so it went back to the Coding agent.' : `Changes asked by ${by}${quoted(c.note)}`;
    case 'stopped': return `Taken back by ${by}. People build this story.`;
  }
}

function Lines({ title, items }: { title: string; items: readonly string[] }) {
  if (items.length === 0) return null;
  return <div><h6 className="text-[12px] font-bold text-muted">{title}</h6><ul className="mt-0.5 list-disc space-y-0.5 pl-4 text-[13px] text-ink-2">{items.map((t) => <li key={t} className="break-words">{t}</li>)}</ul></div>;
}

/** What the agent wrote about its own code. A seat that does not see code gets one line that says so. */
function Inside({ c, s, onRead }: { c: LiveCode; s: LiveStory; onRead: () => void }) {
  const expert = useExpert();
  const x = c.inside;
  if (!x) return <p className="text-[12.5px] text-muted" data-testid="code-not-shown">Your seat follows how far the code is, not the code itself.</p>;
  const n = x.files.length;
  return (
    <>
      <Findings c={c} story={s} />
      {n > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Button size="sm" icon={<FileCode2 size={14} />} onClick={onRead} data-testid="code-read">Read the code</Button>
          <span className="text-[12.5px] text-muted">{n} {n === 1 ? 'file' : 'files'}, {x.files.reduce((sum, f) => sum + f.lines, 0)} lines</span>
        </div>
      )}
      {n > 0 && !x.readRepository && <p className="text-[12.5px] text-warn-ink" data-testid="code-blind">Written without seeing the project’s own code, as no repository was connected. Check that it fits before you use it.</p>}
      <Lines title="Notes from the Coding agent" items={x.notes} />
      <Lines title="New packages it uses" items={x.packages.map((p) => (p.why ? `${p.name}: ${p.why}` : p.name))} />
      {expert && x.feedback && <Lines title="What it was asked to change" items={[x.feedback]} />}
      {expert && <Lines title="Unit tests it wrote" items={x.covers.map((v) => `${requirementName(`C${v.criterion}`, s)} → ${v.test}`)} />}
    </>
  );
}

function Actions({ r, s, c, sending, send }: StoryCodeProps & { c: LiveCode }) {
  const back = r.can.askCode && isUnderWay(c);
  const pull = r.can.openPull && c.status === 'approved' && c.pullUrl === null;
  if (!back && !pull && !c.pullUrl && !c.canTakeBack) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {c.pullUrl && <a href={c.pullUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent hover:underline" data-testid="code-pull-link"><GitPullRequestDraft size={14} aria-hidden="true" /> Open the pull request <ExternalLink size={12} aria-hidden="true" /></a>}
      {pull && <Button size="sm" icon={<GitPullRequestDraft size={14} />} disabled={sending} onClick={() => void send(() => openPull(r.id, s.ref), { title: `Pushed to ${homeWord(r.codePlace)}`, body: 'It waits there as a pull request. A person reads it and merges it: the Coding agent never merges.' })} data-testid="code-pull">{pushWord(r.codePlace)}</Button>}
      {back && <Button size="sm" variant="ghost" icon={<Undo2 size={14} />} disabled={sending} onClick={() => void send(() => stopCode(r.id, s.ref), { title: `${s.ref} is with people again`, body: 'The agents leave it alone until someone asks them again.' })} data-testid="code-stop">Take the story back</Button>}
      {c.canTakeBack && <Button size="sm" variant="ghost" icon={<Undo2 size={14} />} disabled={sending} onClick={() => void send(() => undoCode(r.id, s.ref, c.version), { title: 'Approval taken back', body: `The code for ${s.ref} waits for a review again.` })} data-testid="code-back">Take back the approval</Button>}
    </div>
  );
}

/** The code for one story: every version, what the Testing agent made of it, and what this person can do with it. */
export function StoryCode({ r, s, sending, send }: StoryCodeProps) {
  const versions = versionsOf(r.code, s.ref);
  const [version, setVersion] = useState<number | null>(null);
  const [reading, setReading] = useState(false);
  const newest = versions[0];
  const c = versions.find((x) => x.version === version) ?? newest;
  const ask = r.can.askCode && (s.status === 'todo' || s.status === 'doing') && !isUnderWay(newest);
  if (!c && !ask) return null;
  return (
    <section className="space-y-3 border-t border-line pt-3" aria-label={`Code for ${s.ref}`} data-testid="story-code">
      {c && (
        <>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h5 className="text-[13.5px] font-bold text-ink">Code, version {c.version}</h5>
            <span className="text-[12.5px] text-muted">asked by {c.askedBy ?? 'a person'} <Stamp at={c.createdAt} /></span>
            {versions.length > 1 && (
              <select className={cn(inputClass, 'ml-auto w-auto! py-1 text-[12.5px]')} aria-label={`Version of the code for ${s.ref}`} value={c.version} onChange={(e) => setVersion(Number(e.target.value))} data-testid="code-version">
                {versions.map((x) => <option key={x.version} value={x.version}>Version {x.version}{x === newest ? ' (newest)' : ''}</option>)}
              </select>
            )}
          </div>
          <p className="text-[13.5px] break-words text-ink-2" data-testid="code-status">
            {codeStatusLine(c)}{c.autoRound > 0 ? ' Flight Control asked for this version by itself, after what the Testing agent found in the one before.' : ''}
          </p>
          {c.summary && <p className="text-[13.5px] break-words text-ink-2">{c.summary}</p>}
          <Verdict c={c} />
          <Inside c={c} s={s} onRead={() => setReading(true)} />
          {c.canDecide && <CodeReviewForm key={c.version} id={r.id} c={c} sending={sending} send={send} />}
          {c === newest && <Actions r={r} s={s} c={c} sending={sending} send={send} />}
          <CodeViewer id={r.id} c={c} open={reading} onClose={() => setReading(false)} />
        </>
      )}
      {ask && <AskCode id={r.id} refs={[s.ref]} label={newest ? 'Ask the Coding agent again' : 'Ask the Coding agent to write it'} sending={sending} send={send} testId="code-ask" />}
      {ask && <NoRepository r={r} />}
    </section>
  );
}
