import { Network } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { DEMO_DATA } from '../../config/demoData';
import { useStore } from '../../store/useStore';
import { Tabs } from '../../ui/Controls';
import { EmptyState, PageHeader, Section } from '../../ui/Layout';
import { AtlasSection } from './atlas/AtlasSection';
import { Lessons } from './cards/Lessons';
import { TableCards } from './cards/TableCards';
import { RepoSyncTable } from './fresh/RepoSync';
import { DecisionsGaps } from './gaps/DecisionsGaps';
import { MemoryHero } from './MemoryHero';
import { RulesStructure } from './rules/RulesStructure';
import { UpdateSimulator } from './sim/UpdateSimulator';

type TabId = 'atlas' | 'fresh' | 'lessons' | 'cards' | 'rules' | 'gaps';

const TAB_IDS: TabId[] = ['atlas', 'fresh', 'lessons', 'cards', 'rules', 'gaps'];

/** Memory: how agents remember, and the project graph they all read. */
export function MemoryPage() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab') as TabId | null;
  const tab: TabId = raw && TAB_IDS.includes(raw) ? raw : 'atlas';
  const pendingLessons = useStore((s) => s.sim.lessons.filter((l) => l.status === 'proposed').length);
  const pendingCards = useStore((s) => s.sim.tableCards.filter((c) => c.status !== 'approved').length);
  const behind = useStore((s) => s.sim.repos.filter((r) => r.status !== 'synced').length);
  const hasGraph = useStore((s) => s.sim.graph.nodes.length > 0);
  const repoCount = useStore((s) => s.sim.repos.length);
  const setTab = (id: TabId) => setParams(id === 'atlas' ? {} : { tab: id }, { replace: true });

  return (
    <>
      <PageHeader
        eyebrow="Memory"
        icon={<Network size={14} />}
        title="How agents remember"
        lede="Every agent works from the same picture of every project: the code, the database and the documents, kept as one graph and refreshed after every merge. Facts come from parsers and the database. AI adds meaning, with evidence, and stays proposed until checked."
      />
      <MemoryHero />
      <Tabs<TabId>
        className="mb-5"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'atlas', label: 'Atlas: the project graph' },
          { id: 'fresh', label: 'Keeping it fresh', count: behind || undefined },
          { id: 'lessons', label: 'Lessons', count: pendingLessons || undefined },
          { id: 'cards', label: 'Table cards', count: pendingCards || undefined },
          { id: 'rules', label: 'Rules & structure' },
          { id: 'gaps', label: 'Decisions & gaps' },
        ]}
      />
      {tab === 'atlas' && (hasGraph ? <AtlasSection /> : <EmptyState icon={<Network size={22} />} title="The project graph isn’t connected yet" body="It fills up when the graph’s indexer is connected to FlightDeck. Until then there is nothing to explore or ask here." />)}
      {tab === 'fresh' && (
        <>
          <Section detail title="Freshness, repo by repo" subtitle="Every answer an agent gets carries the commit the graph was at. If the graph is behind, it says so.">
            {repoCount > 0 ? <RepoSyncTable /> : <EmptyState title="No repos indexed yet" body="Each repo and branch shows here, with the commit the graph is at, once the indexer is connected." />}
          </Section>
          {DEMO_DATA && (
            <Section detail title="Watch the graph update" subtitle="Four things that change the graph, step by step: a merge, the nightly schema scan, a spec update, and a failed run.">
              <UpdateSimulator />
            </Section>
          )}
        </>
      )}
      {tab === 'lessons' && <Lessons />}
      {tab === 'cards' && <TableCards />}
      {tab === 'rules' && <RulesStructure />}
      {tab === 'gaps' && <DecisionsGaps />}
    </>
  );
}
