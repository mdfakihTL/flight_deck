import { Network } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '../../store/useStore';
import { Tabs } from '../../ui/Controls';
import { PageHeader, Section } from '../../ui/Layout';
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
      {tab === 'atlas' && <AtlasSection />}
      {tab === 'fresh' && (
        <>
          <Section detail title="Freshness, repo by repo" subtitle="Every answer an agent gets carries the commit the graph was at. If the graph is behind, it says so.">
            <RepoSyncTable />
          </Section>
          <Section detail title="Watch the graph update" subtitle="Four things that change the graph, step by step: a merge, the nightly schema scan, a spec update, and a failed run.">
            <UpdateSimulator />
          </Section>
        </>
      )}
      {tab === 'lessons' && <Lessons />}
      {tab === 'cards' && <TableCards />}
      {tab === 'rules' && <RulesStructure />}
      {tab === 'gaps' && <DecisionsGaps />}
    </>
  );
}
