import { UserSearch } from 'lucide-react';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { LocalOnlyNote } from '../../components/LocalOnlyNote';
import { RUNNING_AGENT_IDS } from '../../data/liveStart';
import { useAgent } from '../../store/hooks';
import { LinkButton } from '../../ui/Button';
import { Tabs } from '../../ui/Controls';
import { EmptyState } from '../../ui/Layout';
import { ActivityTab } from './detail/ActivityTab';
import { BrainTab } from './detail/BrainTab';
import { BudgetTab } from './detail/BudgetTab';
import { CardTab } from './detail/CardTab';
import { CrewTab } from './detail/CrewTab';
import { DetailHeader } from './detail/DetailHeader';
import { KnowledgeTab } from './detail/KnowledgeTab';
import { OverviewTab } from './detail/OverviewTab';
import { PermissionsTab } from './detail/PermissionsTab';

type TabId = 'overview' | 'brain' | 'crew' | 'knowledge' | 'permissions' | 'budget' | 'activity' | 'card';

/** An agent's character sheet. */
export function AgentDetailPage() {
  const { id } = useParams();
  const agent = useAgent(id);
  const [tab, setTab] = useState<TabId>('overview');
  if (!agent) {
    return (
      <EmptyState
        icon={<UserSearch size={22} />}
        title="No agent by that name"
        body="It may have been retired, or the link is old. The crew page lists every agent on the floor."
        action={<LinkButton to="/crew">Back to the crew</LinkButton>}
      />
    );
  }
  const tabs: { id: TabId; label: string; count?: number }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'brain', label: 'Brain' },
    { id: 'crew', label: 'Subagents', count: agent.subagentIds.length },
    { id: 'knowledge', label: 'Knowledge' },
    { id: 'permissions', label: 'Permissions', count: agent.commandIds.length },
    { id: 'budget', label: 'Budget' },
    { id: 'activity', label: 'Activity' },
    { id: 'card', label: 'Agent card' },
  ];
  return (
    <>
      <DetailHeader agent={agent} />
      <LocalOnlyNote>{RUNNING_AGENT_IDS.has(agent.id) ? 'Pausing this agent and changing its ceiling works for real. Its card is the Blueprint’s design: other changes here are kept in this browser only.' : 'This agent is a design: it does not run yet. Changes here are kept in this browser only.'}</LocalOnlyNote>
      <Tabs tabs={tabs} value={tab} onChange={setTab} className="mb-5" />
      {tab === 'overview' && <OverviewTab agent={agent} />}
      {tab === 'brain' && <BrainTab agent={agent} />}
      {tab === 'crew' && <CrewTab agent={agent} />}
      {tab === 'knowledge' && <KnowledgeTab agent={agent} />}
      {tab === 'permissions' && <PermissionsTab agent={agent} />}
      {tab === 'budget' && <BudgetTab agent={agent} />}
      {tab === 'activity' && <ActivityTab agentId={agent.id} />}
      {tab === 'card' && <CardTab agent={agent} />}
    </>
  );
}
