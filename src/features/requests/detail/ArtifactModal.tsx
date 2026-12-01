import { useEffect } from 'react';
import { LaneBadge } from '../../../components/badges';
import { WallNotice } from '../../../components/RoleHints';
import { EV } from '../../../domain/missions';
import { canSeeArtifact } from '../../../domain/roles';
import { fmtDayTime } from '../../../domain/time';
import type { Artifact } from '../../../domain/types';
import { useActions, useNames, usePersona } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { ActorAvatar } from '../../../ui/Avatar';
import { Button } from '../../../ui/Button';
import { Icon } from '../../../ui/Icon';
import { CodeBlock } from '../../../ui/Layout';
import { Modal } from '../../../ui/Modal';
import { ARTIFACT_ICON } from './artifactMeta';
import { MockupFrame } from './MockupFrame';

const CODE_KINDS = new Set(['context_pack', 'hidden_tests', 'agent_prompts', 'spec', 'scan_summary', 'code_diff', 'branch', 'test_report']);

function ArtifactBody({ artifact }: { artifact: Artifact }) {
  if (artifact.kind === 'mockup') return <MockupFrame artifact={artifact} />;
  const body = artifact.body ?? artifact.preview;
  if (CODE_KINDS.has(artifact.kind)) return <CodeBlock code={body} title={`${artifact.kind.replace('_', '-')}.${artifact.kind === 'context_pack' ? 'md' : 'txt'} · ${artifact.version}`} maxHeight={460} />;
  return <p className="rounded-2xl border border-line bg-surface-2 p-4 text-[14px] leading-relaxed whitespace-pre-wrap text-ink-2">{body}</p>;
}

/** Opens one artifact. Walls apply: hidden content is never rendered, only the reason. */
export function ArtifactModal({ artifact, onClose }: { artifact: Artifact | undefined; onClose: () => void }) {
  const persona = usePersona();
  const perms = useStore((s) => s.sim.perms);
  const names = useNames();
  const { emit } = useActions();
  const vis = artifact ? canSeeArtifact(perms, persona.role, artifact.kind) : { visible: false };
  const kind = artifact?.kind;
  const visible = vis.visible;

  useEffect(() => {
    if (kind === 'hidden_tests' && visible) emit({ type: EV.artifactViewed, data: { kind: 'hidden_tests' } });
  }, [kind, visible, emit]);

  return (
    <Modal
      open={Boolean(artifact)}
      onClose={onClose}
      size="lg"
      icon={artifact ? <Icon name={ARTIFACT_ICON[artifact.kind]} size={18} /> : undefined}
      title={artifact ? `${artifact.title} · ${artifact.version}` : ''}
      subtitle={artifact ? `By ${names[artifact.by] ?? artifact.by} · ${fmtDayTime(artifact.at)}` : undefined}
      footer={<Button onClick={onClose}>Close</Button>}
    >
      {artifact && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
            <ActorAvatar id={artifact.by} size="xs" />
            <span>Owned by the</span>
            <LaneBadge lane={artifact.lane} />
            <span>lane</span>
          </div>
          {vis.visible ? <ArtifactBody artifact={artifact} /> : <WallNotice reason={vis.reason ?? 'Hidden by a wall.'} />}
        </div>
      )}
    </Modal>
  );
}
