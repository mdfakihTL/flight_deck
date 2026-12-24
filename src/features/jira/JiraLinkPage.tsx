import { ArrowLeft, ExternalLink, Link2, Loader2, RefreshCw } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { ROLES } from '../../domain/roles';
import type { Role } from '../../domain/types';
import { fmtDuration, fmtDayTime, fmtRelative } from '../../domain/time';
import { linkJiraPerson, loadJiraLink, syncJira, type JiraLink } from '../../integrations/jiraApi';
import { useActions } from '../../store/hooks';
import { Button, LinkButton } from '../../ui/Button';
import { Card, CardHeader } from '../../ui/Card';
import { inputClass } from '../../ui/Controls';
import { cn } from '../../ui/cn';
import { EmptyState, PageHeader } from '../../ui/Layout';
import { Badge } from '../../ui/Badge';
import { jiraHealth } from './jiraHealth';
import { useLooking } from './useLooking';

const EVERY_MS = 30_000;
const every = (): number => EVERY_MS;

const Stamp = ({ at }: { at: number }) => <time className="whitespace-nowrap" title={fmtDayTime(at)} dateTime={new Date(at).toISOString()}>{fmtRelative(at, Date.now())}</time>;
const Problem = ({ children }: { children: ReactNode }) => <p className="text-[13px] font-semibold text-bad-ink" role="alert">{children}</p>;

const seatLabel = (role: string): string => (role === 'super_admin' ? 'Super admin' : ROLES[role as Role]?.label ?? role);

function NotConnected({ link }: { link: JiraLink }) {
  return (
    <EmptyState
      icon={<Link2 size={22} />}
      title="Jira is not connected"
      body={<>Requests work without it, but nothing goes to Jira. Set these on FlightDeck’s server, then restart it: <span className="font-mono text-[13px] text-ink" data-testid="jira-missing">{link.missing.join(', ')}</span></>}
    />
  );
}

function Health({ link, onSynced }: { link: JiraLink; onSynced: () => void }) {
  const { toast } = useActions();
  const [busy, setBusy] = useState(false);
  const health = jiraHealth(link.state, Date.now());
  const sync = async () => {
    setBusy(true);
    const r = await syncJira();
    setBusy(false);
    onSynced();
    if (!r.ok) return toast({ tone: 'bad', title: 'Jira did not sync', body: r.message });
    if (!r.data.ran) return toast({ tone: 'info', title: 'A sync is already running' });
    const { read, wrote, problems } = r.data;
    toast(problems[0] ? { tone: 'warn', title: 'Synced, with a problem', body: problems[0] } : { tone: 'good', title: 'In step with Jira', body: `${read} read, ${wrote} written.` });
  };
  return (
    <Card data-testid="jira-health">
      <CardHeader
        icon={<Link2 size={18} />}
        title={link.projectUrl ? <a href={link.projectUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-accent">Project {link.projectKey} <ExternalLink size={14} aria-hidden="true" /></a> : `Project ${link.projectKey}`}
        subtitle={<>
          {link.everySeconds > 0 ? `Looked at every ${(link.everySeconds < 60 ? `${link.everySeconds} s` : fmtDuration(link.everySeconds * 1000))}` : 'Looked at only when you press Sync now'}
          {link.webhook ? ', and at once when Jira says something changed.' : '. Set up the webhook to hear of changes at once.'}
          {link.state?.lastOkAt ? <> Last in step <Stamp at={link.state.lastOkAt} />.</> : null}
        </>}
        actions={<Badge tone={health.tone} data-testid="jira-pill">{health.word}</Badge>}
      />
      {link.state?.lastError && <Problem>{link.state.lastError}{link.state.lastErrorAt ? <> (<Stamp at={link.state.lastErrorAt} />)</> : null}</Problem>}
      {link.problem && <Problem>{link.problem}</Problem>}
      <div className="mt-3 flex justify-end">
        <Button variant="primary" size="sm" disabled={busy} icon={busy ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} onClick={() => void sync()} data-testid="jira-sync">{busy ? 'Syncing…' : 'Sync now'}</Button>
      </div>
    </Card>
  );
}

function People({ link, onLinked }: { link: JiraLink; onLinked: (accountId: string, userId: number | null) => void }) {
  const { toast } = useActions();
  const [busy, setBusy] = useState<string | null>(null);
  const choose = async (accountId: string, value: string) => {
    const userId = value ? Number(value) : null;
    setBusy(accountId);
    const r = await linkJiraPerson(accountId, userId);
    setBusy(null);
    if (!r.ok) return toast({ tone: 'bad', title: 'That was not saved', body: r.message });
    onLinked(accountId, userId);
    toast({ tone: 'good', title: userId ? 'Linked' : 'Link removed' });
  };
  return (
    <Card data-testid="jira-people">
      <CardHeader title="Who is who" subtitle="A linked person’s approval in Jira counts with their seat’s rights here. Anyone else’s is put back, with a comment that says who can." />
      {link.people.length === 0 ? (
        <p className="text-[13.5px] text-muted">Nobody can be assigned work on this project yet. Add people to it in Jira and they show here.</p>
      ) : (
        <ul className="divide-y divide-line">
          {link.people.map((p) => (
            <li key={p.accountId} className="flex flex-wrap items-center gap-3 py-2.5" data-testid="jira-person">
              <span className="min-w-0 flex-1 basis-[180px] text-[14px] font-semibold break-words text-ink">{p.name || p.accountId}</span>
              <select className={cn(inputClass, 'w-auto! max-w-full py-1.5 text-[13px]')} aria-label={`Seat of ${p.name}`} value={p.userId ?? ''} disabled={busy !== null} onChange={(e) => void choose(p.accountId, e.target.value)}>
                <option value="">Not linked</option>
                {link.seats.map((s) => <option key={s.id} value={s.id}>{s.name} · {seatLabel(s.role)}</option>)}
              </select>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Super admin: whether Jira and FlightDeck are in step, and whose Jira account is which seat. */
export function JiraLinkPage() {
  const { load, reload, show } = useLooking(loadJiraLink, every);
  const link = load.status === 'ready' ? load.data : null;
  return (
    <div data-testid="jira-link-page">
      <PageHeader
        eyebrow="Super admin · Jira link"
        icon={<Link2 size={14} />}
        title="One pipeline, two places to work"
        lede="Each request is an item in Jira, with its documents attached and its stories below it. People can decide in either place."
        actions={<LinkButton to="/requests" icon={<ArrowLeft size={15} />}>Requests</LinkButton>}
      />
      {load.status === 'loading' && <p className="flex items-center gap-2 text-[14px] text-muted" role="status"><Loader2 size={16} className="animate-spin" /> Asking the server…</p>}
      {load.status === 'failed' && <EmptyState icon={<Link2 size={22} />} title="The Jira link could not load" body={load.reason} action={<Button variant="primary" icon={<RefreshCw size={15} />} onClick={reload}>Try again</Button>} />}
      {link && !link.connected && <NotConnected link={link} />}
      {link?.connected && (
        <div className="space-y-4">
          <Health link={link} onSynced={reload} />
          <People link={link} onLinked={(accountId, userId) => show({ ...link, people: link.people.map((p) => (p.accountId === accountId ? { ...p, userId } : p)) })} />
        </div>
      )}
    </div>
  );
}
