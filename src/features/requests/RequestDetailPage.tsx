import { ArrowLeft, Loader2, SearchX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { SimpleFold } from '../../components/SimpleFold';
import { DEMO_DATA } from '../../config/demoData';
import { useActions, usePersona, useRequest } from '../../store/hooks';
import { useStore } from '../../store/useStore';
import { LinkButton } from '../../ui/Button';
import { EmptyState } from '../../ui/Layout';
import { ArtifactModal } from './detail/ArtifactModal';
import { CaseFile } from './detail/CaseFile';
import { DetailHeader } from './detail/DetailHeader';
import { RightNowPanel } from './detail/RightNowPanel';
import { ArtifactsPanel, CostPanel, TouchedBy } from './detail/SidePanels';
import { StepTimeline } from './detail/StepTimeline';
import { Traceability } from './detail/Traceability';

/** The case file of one request: journey, what to do now, every message and every artifact. */
export function RequestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const request = useRequest(id);
  const [openId, setOpenId] = useState<string | null>(null);
  const seat = usePersona().id;
  const { openRequest } = useActions();
  const loading = useStore((s) => s.floor.status === 'loading');
  // The list brings the last messages only; the page wants the whole case file, as this seat may see it.
  useEffect(() => {
    if (id) void openRequest(id);
  }, [id, seat, openRequest]);

  if (!request && loading) return <p className="flex items-center gap-2 text-[14px] text-muted" role="status"><Loader2 size={16} className="animate-spin" aria-hidden="true" /> Looking for {id}…</p>;

  if (!request) {
    return (
      <>
        <LinkButton to="/requests" variant="ghost" size="sm" icon={<ArrowLeft size={14} />} className="mb-3 -ml-2">
          All requests
        </LinkButton>
        <EmptyState icon={<SearchX size={22} />} title="No request with that key" body={DEMO_DATA ? 'It may belong to another phase of the roadmap, or the demo was reset.' : 'There is none, or your seat does not see it: a requester sees their own requests.'} action={<LinkButton to="/requests" variant="primary">Back to the board</LinkButton>} />
      </>
    );
  }

  const artifact = openId ? request.artifacts.find((a) => a.id === openId) : undefined;
  return (
    <>
      <LinkButton to="/requests" variant="ghost" size="sm" icon={<ArrowLeft size={14} />} className="mb-3 -ml-2">
        All requests
      </LinkButton>
      <DetailHeader request={request} />
      <StepTimeline request={request} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)]">
        <div className="min-w-0">
          <RightNowPanel request={request} onOpenArtifact={setOpenId} />
          <SimpleFold title="The full record" summary={`${request.messages.length} messages between people, agents and Flight Control, in order.`}>
            <CaseFile request={request} />
          </SimpleFold>
        </div>
        <div className="min-w-0">
          <SimpleFold className="mb-4" title="Documents and proof" summary={`${request.artifacts.length} document${request.artifacts.length === 1 ? '' : 's'}: the write-up, the plan, tests and evidence.`}>
            <Traceability request={request} onOpen={setOpenId} />
            <ArtifactsPanel request={request} onOpen={setOpenId} />
          </SimpleFold>
          <CostPanel request={request} />
          <TouchedBy request={request} />
        </div>
      </div>
      <ArtifactModal requestId={request.id} artifact={artifact} onClose={() => setOpenId(null)} />
    </>
  );
}
