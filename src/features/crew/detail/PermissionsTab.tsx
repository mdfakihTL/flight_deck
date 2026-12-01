import { Ban, KeyRound, Store } from 'lucide-react';
import { LevelBadge } from '../../../components/badges';
import { commandById } from '../../../data/commands';
import { LEVELS, scoreCatalogCommand } from '../../../domain/levels';
import type { Agent } from '../../../domain/types';
import { Badge } from '../../../ui/Badge';
import { Card, CardHeader } from '../../../ui/Card';
import { LinkButton } from '../../../ui/Button';

/** The commands this agent may ask for, each with the approval level the system sets. */
export function PermissionsTab({ agent }: { agent: Agent }) {
  const rows = agent.commandIds.map((id) => ({ id, cmd: commandById(id) }));
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          icon={<KeyRound size={18} />}
          eyebrow="Approval by impact"
          title="Who says yes is set by the system, never by the agent asking"
          subtitle="Each command is scored on where it runs, how hard it is to undo, what data it touches, how far it reaches and what it costs. The highest factor wins. Trust never lowers a level."
          actions={
            <LinkButton to="/rules" size="sm" variant="ghost">
              L0–L4 rules →
            </LinkButton>
          }
        />
        <ul className="divide-y divide-line">
          {rows.map(({ id, cmd }) => {
            if (!cmd) {
              return (
                <li key={id} className="flex items-start gap-3 py-3">
                  <Ban size={18} className="mt-0.5 shrink-0 text-bad-ink" />
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-[13px] font-bold text-ink">{id}</div>
                    <p className="text-[13px] text-muted">Not in the command catalogue: blocked and sent to L3 until someone adds and scores it.</p>
                  </div>
                  <LevelBadge level={3} />
                </li>
              );
            }
            const base = scoreCatalogCommand(cmd, false);
            const switched = cmd.switchable ? scoreCatalogCommand(cmd, true) : null;
            const info = LEVELS[base.level];
            return (
              <li key={id} className="flex flex-wrap items-start gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-bold text-ink">{cmd.label}</span>
                    {cmd.slash && <code className="rounded bg-surface-3 px-1.5 font-mono text-[12px] text-ink-2">{cmd.slash}</code>}
                  </div>
                  <p className="text-[13px] text-ink-2">{cmd.plain}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-muted">
                    <Store size={13} aria-hidden="true" /> Like a shop: {info.shop.toLowerCase()}. {info.who}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <LevelBadge level={base.level} showName />
                  {switched && switched.level !== base.level && <Badge tone="good">L1 if a person switches it on</Badge>}
                </div>
              </li>
            );
          })}
        </ul>
        {!rows.length && <p className="text-[13.5px] text-muted">This agent asks for no commands. It only reads and drafts.</p>}
      </Card>
    </div>
  );
}
