import { AlertTriangle, Bot, ClipboardList, Inbox, Plus, RefreshCcw, UserRound } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { DEMO_DATA } from '../../config/demoData';
import { MODES, integrationMode } from '../../domain/era';
import type { RequestItem } from '../../domain/types';
import { useCan, useEra, useNow, usePersona } from '../../store/hooks';
import { inboxFor } from '../../store/selectors';
import { useStore } from '../../store/useStore';
import { Badge } from '../../ui/Badge';
import { LinkButton } from '../../ui/Button';
import { EmptyState, PageHeader, Tip } from '../../ui/Layout';
import { CountUp } from '../../ui/Meters';
import { DeparturesBoard } from './board/DeparturesBoard';
import { FilterBar, type BoardView } from './board/FilterBar';
import { agentIsWorking, applyFilters, countFor, type BoardFilter, type FilterState } from './board/filters';
import { StageBoard } from './board/StageBoard';
import { isClosed, isOverdue } from './shared/requestHelpers';

function MiniStat({ icon, label, value, tone }: { icon: ReactNode; label: string; value: number; tone: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-card">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: `color-mix(in srgb, ${tone} 16%, transparent)`, color: tone }}>
        {icon}
      </span>
      <span>
        <span className="block font-display text-[22px] leading-none font-extrabold text-ink">
          <CountUp value={value} />
        </span>
        <span className="text-[12.5px] text-muted">{label}</span>
      </span>
    </div>
  );
}

/** Who holds the record: on the demo floor the phase says so, on the real one what is connected. */
function useMode(): { label: string; plain: string; recordOwner: string } {
  const era = useEra();
  const links = useStore((s) => s.floor.connections);
  if (DEMO_DATA) return MODES[integrationMode(era)];
  return links?.jira
    ? { label: 'Two-way sync', plain: 'Every request is an item in JIRA too, with its documents and stories. People can decide in either place.', recordOwner: 'FlightDeck, mirrored in JIRA' }
    : { label: 'FlightDeck only', plain: 'FlightDeck holds every request. TDRF and JIRA are not connected yet.', recordOwner: 'FlightDeck' };
}

function ModeBanner() {
  const mode = useMode();
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-line-2 bg-surface-2 px-4 py-2.5 text-[13px] text-ink-2">
      <RefreshCcw size={14} className="text-accent" aria-hidden="true" />
      <Badge tone="accent">{mode.label}</Badge>
      <span className="flex-1">{mode.plain}</span>
      <Tip text={DEMO_DATA ? 'Who holds the official record in this phase of the roadmap. Change the phase with the time machine at the top.' : 'Who holds the official record today.'}>
        <span className="text-[12px] font-semibold text-muted">Record: {mode.recordOwner}</span>
      </Tip>
    </div>
  );
}

export function RequestsPage() {
  const requests = useStore((s) => s.sim.requests);
  const sim = useStore((s) => s.sim);
  const era = useEra();
  const now = useNow();
  const persona = usePersona();
  const canCreate = useCan('request.create');
  const [state, setState] = useState<FilterState>({ filter: 'all', dept: 'all', query: '' });
  const [view, setView] = useState<BoardView>('board');

  const toDo = useMemo(() => new Set(inboxFor(sim, persona).filter((i) => i.canAct && i.requestId).map((i) => i.requestId as string)), [sim, persona]);
  const shown = useMemo(() => applyFilters(requests, state, persona.id, toDo), [requests, state, persona.id, toDo]);
  const counts = useMemo(() => {
    const keys: BoardFilter[] = ['all', 'mine-to-do', 'mine', 'agents', 'done'];
    return Object.fromEntries(keys.map((k) => [k, countFor(requests, k, persona.id, toDo)])) as Record<BoardFilter, number>;
  }, [requests, persona.id, toDo]);
  const stats = useMemo(() => summarise(requests, now), [requests, now]);

  return (
    <>
      <PageHeader
        eyebrow="Requests"
        icon={<ClipboardList size={14} />}
        title="Every ask, start to finish"
        lede="One board for every request, wherever it started: email, Google Chat, the Request app, meeting notes, TDRF or JIRA. Agents move the work; people decide at the diamonds."
        actions={
          canCreate ? (
            <LinkButton to="/requests/new" variant="primary" size="lg" icon={<Plus size={17} />}>
              New request
            </LinkButton>
          ) : (
            <Tip text="Your role doesn’t raise requests. Switch persona at the top left.">
              <span className="inline-flex h-12 items-center rounded-xl border border-dashed border-line-2 px-4 text-sm font-semibold text-muted">New request</span>
            </Tip>
          )
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MiniStat icon={<ClipboardList size={17} />} label="In progress" value={stats.open} tone="var(--accent)" />
        <MiniStat icon={<Bot size={17} />} label="Agents working now" value={stats.agents} tone="var(--agent)" />
        <MiniStat icon={<UserRound size={17} />} label="Waiting for a person" value={stats.people} tone="var(--person)" />
        <MiniStat icon={stats.late ? <AlertTriangle size={17} /> : <Inbox size={17} />} label={stats.late ? 'Past their due date' : 'Nothing late'} value={stats.late} tone={stats.late ? 'var(--bad)' : 'var(--good)'} />
      </div>
      <ModeBanner />
      <FilterBar state={state} counts={counts} view={view} onChange={setState} onView={setView} />
      {requests.length === 0 ? (
        <EmptyState
          icon={<ClipboardList size={22} />}
          title="No requests yet"
          body="Every ask shows here from the first message to the day it goes live."
          action={canCreate ? <LinkButton to="/requests/new" variant="primary" icon={<Plus size={15} />}>Ask for something</LinkButton> : undefined}
        />
      ) : view === 'board' ? (
        <DeparturesBoard requests={shown} era={era} highlightIds={toDo} />
      ) : (
        <StageBoard requests={shown} />
      )}
    </>
  );
}

function summarise(list: RequestItem[], now: number) {
  const open = list.filter((r) => !isClosed(r));
  return {
    open: open.length,
    agents: open.filter(agentIsWorking).length,
    people: open.filter((r) => r.stepState === 'waiting' || r.stepState === 'question' || r.awaitingConfirm).length,
    late: open.filter((r) => isOverdue(r, now)).length,
  };
}
