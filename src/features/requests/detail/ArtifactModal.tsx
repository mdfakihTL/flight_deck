import { Loader2 } from 'lucide-react';
import { useEffect } from 'react';
import { LaneBadge } from '../../../components/badges';
import { Markdown } from '../../../components/Markdown';
import { WallNotice } from '../../../components/RoleHints';
import { DEMO_DATA } from '../../../config/demoData';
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
import { DownloadButtons } from './DownloadButtons';
import { MockupFrame, MockupPage } from './MockupFrame';
import { useArtifactBody, type ArtifactText } from './useArtifactBody';

/** Shown as plain text in a code box. On the real floor the agents write documents, and only the change itself is code. */
const DEMO_CODE_KINDS = new Set(['context_pack', 'hidden_tests', 'agent_prompts', 'spec', 'scan_summary', 'code_diff', 'branch', 'test_report']);
const CODE_KINDS = DEMO_DATA ? DEMO_CODE_KINDS : new Set(['code_diff']);

function ArtifactBody({ artifact, text }: { artifact: Artifact; text: ArtifactText }) {
  if (text.status === 'loading') return <p className="flex items-center gap-2 py-6 text-[14px] text-muted" role="status"><Loader2 size={16} className="animate-spin" aria-hidden="true" /> Opening it…</p>;
  if (text.status === 'failed') return <p className="text-[14px] font-semibold text-bad-ink" role="alert">{text.reason}</p>;
  if (artifact.kind === 'mockup') return artifact.format === 'html' ? <MockupPage html={text.body} title={artifact.title} /> : <MockupFrame artifact={artifact} />;
  if (CODE_KINDS.has(artifact.kind)) return <CodeBlock code={text.body} title={`${artifact.kind.replace('_', '-')}.${artifact.kind === 'context_pack' ? 'md' : 'txt'} · ${artifact.version}`} maxHeight={460} />;
  if (!DEMO_DATA) return <Markdown text={text.body} className="rounded-2xl border border-line bg-surface p-4 sm:p-5" />;
  return <p className="rounded-2xl border border-line bg-surface-2 p-4 text-[14px] leading-relaxed whitespace-pre-wrap text-ink-2">{text.body}</p>;
}

/** Opens one artifact. Walls apply: hidden content is never rendered, only the reason. */
export function ArtifactModal({ requestId, artifact, onClose }: { requestId: string; artifact: Artifact | undefined; onClose: () => void }) {
  const persona = usePersona();
  const perms = useStore((s) => s.sim.perms);
  const names = useNames();
  const { emit } = useActions();
  const vis = artifact ? canSeeArtifact(perms, persona.role, artifact.kind) : { visible: false };
  const kind = artifact?.kind;
  const visible = vis.visible;
  const text = useArtifactBody(requestId, artifact, visible, persona.id);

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
      footer={
        <>
          {artifact && visible && !DEMO_DATA && text.status === 'ready' && <DownloadButtons requestId={requestId} artifact={artifact} />}
          <Button onClick={onClose}>Close</Button>
        </>
      }
    >
      {artifact && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
            <ActorAvatar id={artifact.by} size="xs" />
            <span>Owned by the</span>
            <LaneBadge lane={artifact.lane} />
            <span>lane</span>
          </div>
          {vis.visible ? <ArtifactBody artifact={artifact} text={text} /> : <WallNotice reason={vis.reason ?? 'Hidden by a wall.'} />}
        </div>
      )}
    </Modal>
  );
}
