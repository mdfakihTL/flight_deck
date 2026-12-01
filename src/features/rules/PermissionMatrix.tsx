import { BrickWall, Check, Lock } from 'lucide-react';
import { Fragment, useMemo } from 'react';
import { NeedRole } from '../../components/RoleHints';
import { PERMISSIONS, ROLE_ORDER, ROLES, can, keepLockFor, wallLockFor } from '../../domain/roles';
import type { Permission, Role } from '../../domain/types';
import { useActions, useCan, usePersona } from '../../store/hooks';
import { useStore } from '../../store/useStore';
import { Badge } from '../../ui/Badge';
import { Card, CardHeader } from '../../ui/Card';
import { cn } from '../../ui/cn';
import { laneVar } from '../../ui/colors';
import { Tip } from '../../ui/Layout';

const GROUPS = Array.from(new Set(PERMISSIONS.map((p) => p.group)));

function Cell({ role, permission, on, editable, mine }: { role: Role; permission: Permission; on: boolean; editable: boolean; mine: boolean }) {
  const { setRolePermission } = useActions();
  const lock = wallLockFor(role, permission);
  const keep = keepLockFor(role, permission);
  const label = `${ROLES[role].label}: ${PERMISSIONS.find((p) => p.id === permission)?.label ?? permission}`;
  const body = lock ? (
    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border-2 border-dashed border-[color-mix(in_srgb,var(--wall)_60%,transparent)] bg-[color-mix(in_srgb,var(--wall)_8%,transparent)] text-wall">
      <BrickWall size={13} />
    </span>
  ) : (
    <span className={cn('inline-flex h-7 w-7 items-center justify-center rounded-lg border-2 transition-colors', on ? 'border-accent bg-accent text-accent-ink' : 'border-line-2 bg-surface')}>
      {on && (keep ? <Lock size={13} strokeWidth={2.5} /> : <Check size={14} strokeWidth={3} />)}
    </span>
  );
  const button = (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={lock ? `${label} (locked by a wall)` : keep ? `${label} (always on)` : label}
      disabled={!editable}
      onClick={() => setRolePermission(role, permission, !on)}
      className={cn('rounded-lg p-0.5', editable ? 'cursor-pointer hover:scale-105' : 'cursor-default', mine && 'ring-1 ring-accent/40')}
    >
      {body}
    </button>
  );
  return <td className={cn('px-1 py-1 text-center', mine && 'bg-accent-soft')}>{lock || keep ? <Tip text={(lock ?? keep)?.reason}>{button}</Tip> : button}</td>;
}

export function PermissionMatrix() {
  const perms = useStore((s) => s.sim.perms);
  const persona = usePersona();
  const editable = useCan('roles.manage');
  const counts = useMemo(() => Object.fromEntries(ROLE_ORDER.map((r) => [r, PERMISSIONS.filter((p) => can(perms, r, p.id)).length])) as Record<Role, number>, [perms]);
  return (
    <Card padded={false}>
      <div className="px-5 pt-5">
        <CardHeader
          eyebrow="Who can do what"
          title="Eleven roles, one matrix, enforced by Flight Control"
          subtitle="The pipeline owner can change any cell except the ones a wall locks. Every change is logged in the black box."
          actions={<Badge tone="accent">You: {ROLES[persona.role].label}</Badge>}
        />
        {!editable && <NeedRole permission="roles.manage" why="Only the pipeline owner changes this matrix." className="mb-4" />}
      </div>
      <div className="max-h-[70vh] overflow-auto border-t border-line">
        <table className="w-full min-w-270 border-separate border-spacing-0 text-[13px]">
          <thead>
            <tr>
              <th className="sticky top-0 left-0 z-20 min-w-57.5 border-b border-line bg-surface px-4 py-2 text-left text-[12px] font-semibold text-muted">Permission</th>
              {ROLE_ORDER.map((r) => (
                <th key={r} scope="col" className={cn('sticky top-0 z-10 min-w-19.5 border-b border-line bg-surface px-1 py-2 text-center align-bottom', r === persona.role && 'bg-accent-soft')}>
                  <span className="mx-auto mb-1 block h-1.5 w-6 rounded-full" style={{ background: laneVar(ROLES[r].lane) }} aria-hidden="true" />
                  <span className="block text-[12px] leading-tight font-bold text-ink">{ROLES[r].short}</span>
                  <span className="block text-[11px] font-medium text-faint">{counts[r]} on</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {GROUPS.map((g) => (
              <Fragment key={g}>
                <tr>
                  <th colSpan={ROLE_ORDER.length + 1} className="sticky left-0 bg-surface-2 px-4 pt-3 pb-1 text-left text-[11px] font-bold uppercase tracking-widest text-faint">
                    {g}
                  </th>
                </tr>
                {PERMISSIONS.filter((p) => p.group === g).map((p) => (
                  <tr key={p.id} className="hover:bg-surface-2">
                    <th scope="row" className="sticky left-0 z-10 border-b border-line bg-surface px-4 py-1.5 text-left font-semibold text-ink-2">
                      {p.label}
                    </th>
                    {ROLE_ORDER.map((r) => (
                      <Cell key={r} role={r} permission={p.id} on={can(perms, r, p.id)} editable={editable} mine={r === persona.role} />
                    ))}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-4 border-t border-line px-5 py-3 text-[12.5px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-accent text-accent-ink">
            <Check size={12} strokeWidth={3} />
          </span>
          Allowed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-5 w-5 rounded-md border-2 border-line-2" /> Not allowed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <BrickWall size={14} className="text-wall" /> Locked by a wall: nobody can switch it on
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Lock size={13} /> Hover a locked cell to see why
        </span>
      </div>
    </Card>
  );
}
