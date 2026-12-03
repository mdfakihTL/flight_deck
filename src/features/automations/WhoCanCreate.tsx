import { Check, Lock, X } from 'lucide-react';
import { can, ROLES, ROLE_ORDER } from '../../domain/roles';
import type { Level, Permission, Role } from '../../domain/types';
import { LevelBadge } from '../../components/badges';
import { usePersona } from '../../store/hooks';
import { useStore } from '../../store/useStore';
import { Card } from '../../ui/Card';
import { cn } from '../../ui/cn';

interface Row {
  id: string;
  what: string;
  examples: string;
  levels: Level[];
  needs: Permission[];
  never?: boolean;
  note: string;
}

const ROWS: Row[] = [
  { id: 'do', what: 'Just do it', examples: 'Run tests in a sandbox, draft a fix branch, file a bug, send a message', levels: [0], needs: ['automations.manage'], note: 'Nothing running changes.' },
  { id: 'ask', what: 'Get it ready, then ask', examples: 'Prepare a production rollback, a promotion to UAT', levels: [2, 3], needs: ['automations.manage'], note: 'The right person still says yes every time.' },
  { id: 'tell-np', what: 'Do it, then tell · dev and UAT', examples: 'Roll UAT back, re-run failed tests, restart a dev service', levels: [1], needs: ['automations.manage', 'switches.nonProd'], note: 'You say yes once, in advance, with an Undo.' },
  { id: 'tell-prod', what: 'Do it, then tell · production', examples: 'Roll production back when /health fails', levels: [1], needs: ['automations.manage', 'switches.prod'], note: 'Same as the production switches.' },
  { id: 'never', what: 'Owner-key actions', examples: 'Delete production data, switch off a scan gate, message every student', levels: [4], needs: [], never: true, note: 'Never automated. Two or three people, every time.' },
];

/** Who may create which kind of automation. Follows the permission matrix, so Rules changes show here at once. */
export function WhoCanCreate() {
  const perms = useStore((s) => s.sim.perms);
  const me = usePersona().role;
  const holders = (needs: Permission[]): Role[] => ROLE_ORDER.filter((r) => needs.every((p) => can(perms, r, p)));
  return (
    <Card padded={false}>
      <ul className="divide-y divide-line">
        {ROWS.map((row) => {
          const roles = row.never ? [] : holders(row.needs);
          const mine = roles.includes(me);
          return (
            <li key={row.id} className="grid gap-2 px-4 py-3 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_auto] md:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {row.levels.map((l) => <LevelBadge key={l} level={l} />)}
                  <span className="text-[14px] font-bold text-ink">{row.what}</span>
                </div>
                <div className="mt-0.5 text-[12.5px] text-muted">{row.note}</div>
              </div>
              <div className="min-w-0">
                <div className="text-[12.5px] text-ink-2">{row.examples}</div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {row.never ? (
                    <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-bad-ink">
                      <Lock size={12} aria-hidden="true" /> Nobody
                    </span>
                  ) : (
                    roles.map((r) => (
                      <span key={r} className={cn('rounded-full border px-2 py-0.5 text-[11.5px] font-semibold', r === me ? 'border-accent bg-accent-soft text-ink' : 'border-line bg-surface-2 text-ink-2')}>
                        {ROLES[r].short}
                      </span>
                    ))
                  )}
                </div>
              </div>
              <div className={cn('inline-flex items-center gap-1 text-[12.5px] font-semibold', mine ? 'text-good-ink' : 'text-muted')}>
                {mine ? <Check size={14} aria-hidden="true" /> : <X size={14} aria-hidden="true" />}
                {mine ? 'You can' : 'Not your seat'}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
