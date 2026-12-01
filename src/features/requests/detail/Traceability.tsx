import { motion } from 'framer-motion';
import { ChevronRight, Lock, Route } from 'lucide-react';
import { Fragment } from 'react';
import { canSeeArtifact } from '../../../domain/roles';
import type { ArtifactKind, RequestItem } from '../../../domain/types';
import { usePersona } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { Card, CardHeader } from '../../../ui/Card';
import { cn } from '../../../ui/cn';
import { latestArtifact } from '../shared/requestHelpers';

const CHAIN: { label: string; plain: string; kinds: ArtifactKind[] }[] = [
  { label: 'BRD item', plain: 'What was asked', kinds: ['brd'] },
  { label: 'Spec', plain: 'What was designed', kinds: ['spec'] },
  { label: 'Test case', plain: 'How it is checked', kinds: ['hidden_tests', 'acceptance'] },
  { label: 'Commit', plain: 'What was built', kinds: ['code_diff'] },
  { label: 'Test result', plain: 'Proof it works', kinds: ['test_report'] },
  { label: 'Release', plain: 'What shipped', kinds: ['release_notes', 'rollback_point'] },
];

/** One row links each BRD item to its spec, test, commit, result and release (the answer to "diluted deliverables"). */
export function Traceability({ request, onOpen }: { request: RequestItem; onOpen: (id: string) => void }) {
  const persona = usePersona();
  const perms = useStore((s) => s.sim.perms);
  const filled = CHAIN.filter((c) => c.kinds.some((k) => latestArtifact(request, k))).length;
  return (
    <Card className="mb-4">
      <CardHeader icon={<Route size={17} />} eyebrow={`Traceability · ${filled} of ${CHAIN.length}`} title="What was signed off is what shipped" subtitle="Anyone can follow one need from the BRD to the release." />
      <ol className="flex flex-wrap items-center gap-1.5">
        {CHAIN.map((c, i) => {
          const a = c.kinds.map((k) => latestArtifact(request, k)).find(Boolean);
          const hidden = a ? !canSeeArtifact(perms, persona.role, a.kind).visible : false;
          return (
            <Fragment key={c.label}>
              <li>
                <motion.button
                  type="button"
                  disabled={!a}
                  onClick={() => a && onOpen(a.id)}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.05 }}
                  className={cn('flex min-w-24 flex-col rounded-xl border px-2.5 py-1.5 text-left', a ? 'border-[color-mix(in_srgb,var(--good)_50%,transparent)] bg-[color-mix(in_srgb,var(--good)_8%,var(--surface))] hover:border-good' : 'border-dashed border-line-2 bg-surface opacity-70')}
                  title={a ? `Open ${a.title} ${a.version}` : 'Not yet'}
                >
                  <span className="flex items-center gap-1 text-[12px] font-bold text-ink">
                    {hidden && <Lock size={11} className="text-wall" aria-label="hidden for your role" />}
                    {c.label}
                  </span>
                  <span className="text-[11px] text-muted">{a ? `${a.version}${hidden ? ' · hidden' : ''}` : c.plain}</span>
                </motion.button>
              </li>
              {i < CHAIN.length - 1 && <ChevronRight size={14} className="text-faint" aria-hidden="true" />}
            </Fragment>
          );
        })}
      </ol>
    </Card>
  );
}
