import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import { LocalOnlyNote } from '../../components/LocalOnlyNote';
import { Tabs } from '../../ui/Controls';
import { PageHeader } from '../../ui/Layout';
import { CommandCatalogue } from './CommandCatalogue';
import { ImpactCalculator } from './ImpactCalculator';
import { LevelsTab } from './LevelsTab';
import { PermissionMatrix } from './PermissionMatrix';
import { WallsTab } from './WallsTab';

type TabId = 'matrix' | 'walls' | 'levels' | 'calculator' | 'catalogue';

const TABS: { id: TabId; label: string }[] = [
  { id: 'matrix', label: 'Who can do what' },
  { id: 'walls', label: 'Walls' },
  { id: 'levels', label: 'Approval levels' },
  { id: 'calculator', label: 'Impact calculator' },
  { id: 'catalogue', label: 'Command catalogue' },
];

export function RulesPage() {
  const [tab, setTab] = useState<TabId>('matrix');
  return (
    <>
      <PageHeader
        eyebrow="Rules"
        icon={<KeyRound size={14} />}
        title="Who can do what, and who says yes"
        lede="Flight Control enforces these in plain code, not AI: walls between lanes, a matrix of permissions, and approval levels set by how risky a command is."
      />
      <LocalOnlyNote>These are the rules as designed. Changes you make here are kept in this browser only.</LocalOnlyNote>
      <Tabs tabs={TABS} value={tab} onChange={setTab} className="mb-6" />
      <div role="tabpanel">
        {tab === 'matrix' && <PermissionMatrix />}
        {tab === 'walls' && <WallsTab />}
        {tab === 'levels' && <LevelsTab />}
        {tab === 'calculator' && <ImpactCalculator />}
        {tab === 'catalogue' && <CommandCatalogue />}
      </div>
    </>
  );
}
