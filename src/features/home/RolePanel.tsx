import type { Role } from '../../domain/types';
import { usePersona } from '../../store/hooks';
import { DeveloperPanel, ManagerPanel, TechLeadPanel } from './panels/BuildPanels';
import { ProductOwnerPanel, RequesterPanel } from './panels/BusinessPanels';
import { QaPanel, SecurityPanel } from './panels/CheckPanels';
import { FinancePanel, HeadOfTechPanel } from './panels/LeadPanels';
import { AdminPanel, CloudPanel } from './panels/PlatformPanels';

const PANELS: Record<Role, () => JSX.Element> = {
  requester: RequesterPanel,
  product_owner: ProductOwnerPanel,
  developer: DeveloperPanel,
  tech_lead: TechLeadPanel,
  qa: QaPanel,
  manager: ManagerPanel,
  head_of_tech: HeadOfTechPanel,
  finance: FinancePanel,
  admin: AdminPanel,
  security: SecurityPanel,
  cloud: CloudPanel,
};

/** The part of Home that changes with the seat you are in. */
export function RolePanel() {
  const persona = usePersona();
  const Panel = PANELS[persona.role];
  return <Panel />;
}
