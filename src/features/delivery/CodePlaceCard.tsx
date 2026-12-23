import { ExternalLink, FolderGit2, FolderPlus, Loader2 } from 'lucide-react';
import { useId, useState } from 'react';
import { homeWord, isRepositoryName, placeLine } from '../../domain/codePlace';
import type { CodeHome, CodePlace, LiveRequest } from '../../integrations/deliveryApi';
import { makeRepository } from '../../integrations/deliveryCodeApi';
import { useExpert } from '../../store/hooks';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card, CardHeader } from '../../ui/Card';
import { inputClass } from '../../ui/Controls';
import { cn } from '../../ui/cn';
import { Problem, Stamp } from './bits';
import type { RequestHandle } from './useDelivery';

interface MakeProps {
  id: string;
  p: CodePlace;
  homes: readonly CodeHome[];
  sending: boolean;
  send: RequestHandle['send'];
}

/** Makes the repository now. Until then a developer can still give it another name or place. */
function MakeForm({ id, p, homes, sending, send }: MakeProps) {
  const [changing, setChanging] = useState(!p.connected);
  const [name, setName] = useState(p.name);
  const [home, setHome] = useState<CodeHome['id']>(p.connected ? p.home : homes.find((h) => h.connected)?.id ?? p.home);
  const nameId = useId();
  const chosen = homes.find((h) => h.id === home);
  const usable = chosen?.connected ?? p.connected;
  const nameOk = isRepositoryName(name);
  const change = { ...(changing && name !== p.name ? { name } : {}), ...(changing && home !== p.home ? { home } : {}) };
  const make = () => void send(() => makeRepository(id, change), { title: `Private repository made on ${homeWord({ home: changing ? home : p.home })}`, body: 'Every agent reads there from now on, and approved code is pushed there.' });
  return (
    <div className="mt-3 space-y-3 border-t border-line pt-3" data-testid="place-make">
      {changing && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor={nameId} className="mb-1 block text-[13px] font-semibold text-ink-2">Name of the repository</label>
            <input id={nameId} className={cn(inputClass, 'font-mono text-[13px]')} value={name} maxLength={60} disabled={sending} onChange={(e) => setName(e.target.value.trim().toLowerCase())} data-testid="place-name" />
          </div>
          <fieldset>
            <legend className="mb-1 text-[13px] font-semibold text-ink-2">Where it lives</legend>
            {homes.map((h) => (
              <label key={h.id} className={cn('flex items-center gap-2 py-1 text-[13.5px]', h.connected ? 'text-ink' : 'text-muted')}>
                <input type="radio" name={`${nameId}-home`} value={h.id} checked={home === h.id} disabled={sending || !h.connected} onChange={() => setHome(h.id)} />
                {h.name}{h.connected ? '' : ' (not connected)'}
              </label>
            ))}
          </fieldset>
        </div>
      )}
      {changing && !nameOk && <Problem>Use a name like visitor-log: small letters, digits and dashes.</Problem>}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="accent" disabled={sending || !usable || !nameOk} icon={sending ? <Loader2 size={14} className="animate-spin" /> : <FolderPlus size={14} />} onClick={make} data-testid="place-make-button">Make the private repository now</Button>
        {!changing && <Button size="sm" variant="ghost" disabled={sending} onClick={() => setChanging(true)} data-testid="place-change">Change the name or place</Button>}
      </div>
    </div>
  );
}

/** What was written down about the project: every agent is given these lines before its next job. */
function Remembered({ p }: { p: CodePlace }) {
  if (p.remembered.length === 0) return null;
  return (
    <details className="mt-3" data-testid="place-remembered">
      <summary className="cursor-pointer text-[13px] font-semibold text-ink">What the agents are told about it</summary>
      <ul className="mt-2 space-y-1.5 text-[13px] text-ink-2">
        {p.remembered.map((n) => <li key={`${n.kind}-${n.at}-${n.text}`} className="break-words">{n.text} <Stamp at={n.at} className="text-[12px] text-muted" /></li>)}
      </ul>
    </details>
  );
}

/** For a new project: where its code lives, a link to it, and the button that makes it. */
export function CodePlaceCard({ r, sending, send }: { r: LiveRequest; sending: boolean; send: RequestHandle['send'] }) {
  const expert = useExpert();
  const p = r.codePlace;
  if (!p) return null;
  return (
    <Card data-testid="live-code-place" data-home={p.home}>
      <CardHeader icon={<FolderGit2 size={18} />} title="Where the code lives" className="mb-1" actions={<Badge tone={p.made ? 'good' : p.connected ? 'neutral' : 'warn'}>{p.made ? 'Repository made' : p.connected ? 'Not made yet' : 'Not connected'}</Badge>} />
      <p className="text-[14px] break-words text-ink-2" data-testid="place-line">{placeLine(p)}</p>
      {p.url && p.repository && (
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
          <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-mono font-semibold break-all text-accent hover:underline" data-testid="place-link">{p.repository} <ExternalLink size={12} aria-hidden="true" /></a>
          {p.branch && <span className="text-muted">Work starts from the branch <span className="font-mono">{p.branch}</span>.</span>}
        </p>
      )}
      {expert && p.made && <p className="mt-2 text-[12.5px] text-muted" data-testid="place-team-memory">{p.inTeamMemory ? 'The team’s project memory knows this project, so the agents ask it there too.' : 'The team’s project memory does not know this project yet. Until it does, the agents read FlightDeck’s own notes and the repository itself.'}</p>}
      <Remembered p={p} />
      {r.can.makeRepository && <MakeForm key={`${p.name}-${p.home}-${p.connected}`} id={r.id} p={p} homes={r.homes} sending={sending} send={send} />}
    </Card>
  );
}
