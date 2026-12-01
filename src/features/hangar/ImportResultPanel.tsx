import { ClipboardPaste, MapPin, PackagePlus, Rocket } from 'lucide-react';
import { LaneBadge, LevelBadge } from '../../components/badges';
import { NeedRole } from '../../components/RoleHints';
import { LEVELS } from '../../domain/levels';
import { LANES } from '../../domain/roles';
import type { Subagent } from '../../domain/types';
import { useCan } from '../../store/hooks';
import { SubagentGlyph } from '../../ui/Avatar';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/Layout';
import { ProblemList, WarningList } from './CheckList';
import { riskiest } from './draft';
import type { ImportResult } from './importFormats';
import { PreviewCard, previewFromAgent } from './PreviewCard';

export function ImportResultPanel({ result, floorSubs, onImport }: { result: ImportResult; floorSubs: Subagent[]; onImport: () => void }) {
  const canManage = useCan('agents.manage');
  if (!result.ok && result.errors.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardPaste size={22} />}
        title="Waiting for a card"
        body="Paste an agent card, upload the .json file, or try the example card. FlightDeck checks it the moment it arrives."
      />
    );
  }
  if (!result.ok) return <ProblemList errors={result.errors} title="This card needs fixing" />;
  const agent = result.agent;
  const risk = riskiest(agent.commandIds);
  return (
    <div className="space-y-3">
      <PreviewCard model={previewFromAgent(agent, floorSubs, result.newSubagents)} />
      <div className="rounded-2xl border border-line bg-surface p-4">
        <div className="mb-2 flex items-center gap-2 text-[12px] font-bold uppercase tracking-widest text-faint">
          <MapPin size={13} /> Where it sits
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[13.5px] text-ink">
          <LaneBadge lane={agent.lane} />
          <span className="text-ink-2">Sees {LANES[agent.lane].sees.toLowerCase()}.</span>
        </div>
        {risk && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-ink-2">
            Riskiest command: <LevelBadge level={risk.level} showName /> {risk.label} · {LEVELS[risk.level].who}
          </div>
        )}
      </div>
      {result.newSubagents.length > 0 && (
        <div className="rounded-2xl border border-line bg-surface p-4">
          <div className="mb-2 flex items-center gap-2 text-[12px] font-bold uppercase tracking-widest text-faint">
            <PackagePlus size={13} /> Brings {result.newSubagents.length} subagent{result.newSubagents.length > 1 ? 's' : ''} of its own
          </div>
          <ul className="space-y-2">
            {result.newSubagents.map((s) => (
              <li key={s.id} className="flex items-start gap-2.5">
                <SubagentGlyph sub={s} size="sm" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-[13.5px] font-bold text-ink">
                    {s.name} <Badge>{s.scope}</Badge> {s.wallSafe && <Badge tone="good">Wall-safe</Badge>}
                  </div>
                  <p className="text-[12.5px] text-muted">{s.purpose}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      <WarningList warnings={result.warnings} />
      {canManage ? (
        <Button variant="primary" size="lg" className="w-full" icon={<Rocket size={17} />} onClick={onImport}>
          Add {agent.name} to the floor as a draft
        </Button>
      ) : (
        <NeedRole permission="agents.manage" why="Anyone can check a card. Only the pipeline owner adds it to the floor." />
      )}
    </div>
  );
}
