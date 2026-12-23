import { ArrowLeft, Loader2, Send } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DELIVERY_PATH, liveRequestPath } from '../../domain/delivery';
import { loadListing, raiseRequest, type LiveListing } from '../../integrations/deliveryApi';
import { useActions } from '../../store/hooks';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Field, inputClass } from '../../ui/Controls';
import { cn } from '../../ui/cn';
import { PageHeader } from '../../ui/Layout';
import { Problem } from './bits';
import { FilePicker, type ReadFile } from './FilePicker';
import { SimilarRequests, useSimilar } from './SimilarRequests';

const MAX_TEXT = 60_000;
const MIN_TEXT = 20;

const NEXT: readonly string[] = [
  'POA reads it, checks what TLE already has, and asks only what it must know.',
  'It writes the BRD, with a mockup when a screen changes. A product owner approves it.',
  'If data or services change, the Architecture agent asks the team and writes the design. A tech lead approves it.',
  'POA splits the work into stories. The Testing agent writes the tests before any code, and the AWS DevOps agent plans the release.',
  'The team builds the stories, with the Coding agent where a developer asks for it. QA accepts the result.',
];

/** Why it can't be sent yet, or an empty string. */
export function whatIsMissing(title: string, text: string, files: number): string {
  if (title.trim().length < 3) return 'Give the request a short name.';
  if (text.trim().length < MIN_TEXT && files === 0) return 'Describe what you need in a sentence or more, or add a file that does.';
  return '';
}

/** What the server says about this seat and the agents. Null until it answers, and while it does not. */
function useStanding(): LiveListing | null {
  const [listing, setListing] = useState<LiveListing | null>(null);
  useEffect(() => {
    const out = new AbortController();
    void loadListing(out.signal).then((r) => {
      if (r.ok && !out.signal.aborted) setListing(r.data);
    });
    return () => out.abort();
  }, []);
  return listing;
}

/** Why this person can't raise one at all, or an empty string. */
function whatBlocks(listing: LiveListing | null): string {
  if (listing === null) return '';
  if (!listing.can.raise) return 'Your seat follows requests but does not raise them.';
  return listing.agentsConnected ? '' : 'The agents are not connected on FlightDeck’s server yet.';
}

interface Draft {
  title: string;
  text: string;
  files: readonly ReadFile[];
}

/** Sends the draft once, and opens the new request. */
function useRaise(): { busy: boolean; problem: string; raise: (d: Draft) => Promise<void> } {
  const navigate = useNavigate();
  const { toast } = useActions();
  // One key per wording: pressing Send twice raises one request, and changed words after a cut-off send are a new one.
  const sentAs = useRef<{ words: string; key: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const raise = async ({ title, text, files }: Draft): Promise<void> => {
    if (busy) return;
    const missing = whatIsMissing(title, text, files.length);
    setProblem(missing);
    if (missing) return;
    setBusy(true);
    const asked = { title: title.trim(), text: text.trim(), files: files.map(({ name, text: words }) => ({ name, text: words })) };
    const words = JSON.stringify(asked);
    const key = sentAs.current?.words === words ? sentAs.current.key : crypto.randomUUID();
    sentAs.current = { words, key };
    const r = await raiseRequest({ ...asked, key });
    setBusy(false);
    if (!r.ok) return setProblem(r.message);
    toast({ tone: 'good', title: `${r.data.id} is with POA`, body: 'It is reading it now. Follow it on this page.' });
    navigate(liveRequestPath(r.data.id));
  };
  return { busy, problem, raise };
}

function WhatHappensNext({ jira }: { jira: boolean }) {
  return (
    <Card className="self-start">
      <h2 className="font-display text-[16.5px] font-bold text-ink">What happens next</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-4 text-[13.5px] text-ink-2">{NEXT.map((t) => <li key={t}>{t}</li>)}</ol>
      {jira && <p className="mt-3 text-[13px] text-muted">It shows in Jira too, and what people do there counts here.</p>}
    </Card>
  );
}

/** One form, in the person's own words. Files are read on the spot, so they see what POA will see. */
export function NewLiveRequestPage() {
  const listing = useStanding();
  const { busy, problem, raise } = useRaise();
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [files, setFiles] = useState<ReadFile[]>([]);
  const [reading, setReading] = useState(false);
  const blocked = whatBlocks(listing);
  const off = busy || blocked !== '';
  const alike = useSimilar(title, [text, ...files.map((f) => f.text)].join('\n').slice(0, MAX_TEXT), blocked === '');
  return (
    <div>
      <Link to={DELIVERY_PATH} className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink"><ArrowLeft size={14} /> All live requests</Link>
      <PageHeader eyebrow="New request" icon={<Send size={14} />} title="What do you need?" lede="Write it the way you would message a colleague: who it is for, what is wrong today, and what good looks like." />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (!reading) void raise({ title, text, files }); }}>
            <Field label="A short name">
              <input className={inputClass} value={title} maxLength={200} disabled={off} placeholder="eg Event reminders for alumni" onChange={(e) => setTitle(e.target.value)} data-testid="live-title" />
            </Field>
            <Field label="What do you need?" hint="Leave out phone numbers, ID numbers and other personal details. Any that slip in are hidden before an agent reads it.">
              <textarea className={cn(inputClass, 'min-h-[260px]')} value={text} maxLength={MAX_TEXT} disabled={off} onChange={(e) => setText(e.target.value)} data-testid="live-text" />
            </Field>
            <FilePicker files={files} onChange={setFiles} onReading={setReading} disabled={off} />
            <SimilarRequests found={alike} />
            {(problem || blocked) && <Problem>{problem || blocked}</Problem>}
            <div className="flex justify-end border-t border-line pt-4">
              <Button type="submit" variant="primary" disabled={off || reading} icon={busy || reading ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} data-testid="live-send">{busy ? 'Sending…' : reading ? 'Reading the files…' : 'Send to POA'}</Button>
            </div>
          </form>
        </Card>
        <WhatHappensNext jira={listing?.jiraConnected === true} />
      </div>
    </div>
  );
}
