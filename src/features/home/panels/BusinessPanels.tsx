import { ClipboardList, Copy, MessageCircleQuestion, PenLine, Target } from 'lucide-react';
import { NEW_REQUEST_PATH } from '../../../config/newRequest';
import type { RequestItem } from '../../../domain/types';
import { usePersona } from '../../../store/hooks';
import { isOpenRequest } from '../../../store/selectors';
import { LinkButton } from '../../../ui/Button';
import { useRequestsWhere } from '../homeHooks';
import { Panel, RequestList } from './shared';

function waitingAt(r: RequestItem, stepId: string): boolean {
  return isOpenRequest(r) && r.stepId === stepId && r.stepState === 'waiting';
}

/** Requester: my requests, wherever they are, and what each waits for. */
export function RequesterPanel() {
  const persona = usePersona();
  const mine = useRequestsWhere((r) => r.requesterId === persona.id, [persona.id]);
  const open = mine.filter(isOpenRequest);
  return (
    <Panel
      icon={<ClipboardList size={18} />}
      eyebrow="Business lane"
      title="My requests"
      subtitle="Every ask you made, from the first message to production. You hear back in the channel you used."
      to="/requests"
      toLabel="All requests"
    >
      <RequestList items={open} empty="You have no open requests." limit={5} />
      <LinkButton to={NEW_REQUEST_PATH} variant="primary" size="sm" className="mt-3" icon={<PenLine size={14} />}>
        Ask for something new
      </LinkButton>
    </Panel>
  );
}

/** Product owner: the triage desk, specs to approve and questions from agents. */
export function ProductOwnerPanel() {
  const triage = useRequestsWhere((r) => waitingAt(r, 'h1'), []);
  const specs = useRequestsWhere((r) => waitingAt(r, 'h2') && !r.approvals.some((a) => a.signatureKey === 'business'), []);
  const questions = useRequestsWhere((r) => isOpenRequest(r) && r.stepState === 'question' && r.question?.toRole === 'product_owner', []);
  const dupes = triage.filter((r) => r.artifacts.some((a) => a.kind === 'tdrf_item' && /duplicate/i.test(a.preview))).length;
  return (
    <div className="grid gap-4 2xl:grid-cols-2">
      <Panel icon={<Target size={18} />} eyebrow="H1 · Triage" title="Triage desk" subtitle={dupes ? `${dupes} with a likely duplicate already found by the agent.` : 'Open, merge or close. Research is already done.'} to="/approvals" toLabel="Decide">
        <RequestList items={triage} empty="Nothing to triage." />
      </Panel>
      <Panel icon={<Copy size={18} />} eyebrow="H2 · Business side" title="BRD and mockup to approve" subtitle="The tech lead signs the technical side; both are needed before JIRA." to="/approvals" toLabel="Approve">
        <RequestList items={specs} empty="No specs waiting for you." />
        {questions.length > 0 && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-[color-mix(in_srgb,var(--warn)_14%,transparent)] px-3 py-2 text-[12.5px] text-ink">
            <MessageCircleQuestion size={15} aria-hidden="true" /> {questions.length} agent question{questions.length > 1 ? 's' : ''} for you: agents ask instead of guessing.
          </div>
        )}
      </Panel>
    </div>
  );
}
