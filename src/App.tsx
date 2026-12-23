import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { DEMO_DATA } from './config/demoData';
import { NEW_REQUEST_PATH } from './config/newRequest';
import { ApprovalsPage } from './features/approvals/ApprovalsPage';
import { AuditPage } from './features/audit/AuditPage';
import { AutomationsPage } from './features/automations/AutomationsPage';
import { BudgetsPage } from './features/budgets/BudgetsPage';
import { ControlsPage } from './features/controls/ControlsPage';
import { AgentDetailPage } from './features/crew/AgentDetailPage';
import { CrewPage } from './features/crew/CrewPage';
import { SubagentsPage } from './features/crew/SubagentsPage';
import { TeamPage } from './features/team/TeamPage';
import { JiraLinkPage } from './features/delivery/JiraLinkPage';
import { LiveRequestPage } from './features/delivery/LiveRequestPage';
import { LiveRequestsPage } from './features/delivery/LiveRequestsPage';
import { NewLiveRequestPage } from './features/delivery/NewLiveRequestPage';
import { OrchestratorPage } from './features/delivery/OrchestratorPage';
import { HangarPage } from './features/hangar/HangarPage';
import { ImportCardPage } from './features/hangar/ImportCardPage';
import { HomePage } from './features/home/HomePage';
import { MemoryPage } from './features/memory/MemoryPage';
import { NotFoundPage } from './features/PageStub';
import { NewRequestPage } from './features/requests/NewRequestPage';
import { RequestDetailPage } from './features/requests/RequestDetailPage';
import { RequestsPage } from './features/requests/RequestsPage';
import { LiveRadarPage } from './features/radar/live/LiveRadarPage';
import { RadarUnderstandPage } from './features/radar/RadarUnderstandPage';
import { RoadmapPage } from './features/roadmap/RoadmapPage';
import { RulesPage } from './features/rules/RulesPage';
import { ScoreboardPage } from './features/scoreboard/ScoreboardPage';
import { WelcomePage } from './features/welcome/WelcomePage';
import { JIRA_LINK_PATH, OPPORTUNITY_RADAR_CONTEXT_PATH, OPPORTUNITY_RADAR_PATH, OPPORTUNITY_RADAR_UNDERSTAND_PATH } from './domain/screens';
import { ContextPage } from './features/radar/context/ContextPage';
import { AuthGate } from './auth/AuthGate';
import { AppShell } from './layout/AppShell';

/** Hash routing, so the single-file build works from any static host (Render static site) or folder. Sign-in first. */
export function App() {
  return (
    <HashRouter>
      <AuthGate>
        <AppShell>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/welcome" element={<WelcomePage />} />
            <Route path="/requests" element={<RequestsPage />} />
            <Route path="/requests/new" element={DEMO_DATA ? <NewRequestPage /> : <Navigate to={NEW_REQUEST_PATH} replace />} />
            <Route path="/requests/:id" element={<RequestDetailPage />} />
            {/* Live: five agents on FlightDeck's server, in step with Jira, and the orchestrator that routes between them. */}
            <Route path="/delivery" element={<LiveRequestsPage />} />
            <Route path="/delivery/new" element={<NewLiveRequestPage />} />
            <Route path="/delivery/crew" element={<OrchestratorPage />} />
            <Route path="/delivery/:id" element={<LiveRequestPage />} />
            <Route path="/approvals" element={<ApprovalsPage />} />
            <Route path="/crew" element={<CrewPage />} />
            <Route path="/crew/agents/:id" element={<AgentDetailPage />} />
            <Route path="/crew/subagents" element={<SubagentsPage />} />
            <Route path="/team" element={<TeamPage />} />
            <Route path="/hangar" element={<HangarPage />} />
            <Route path="/hangar/import" element={<ImportCardPage />} />
            <Route path="/rules" element={<RulesPage />} />
            <Route path="/memory" element={<MemoryPage />} />
            <Route path="/budgets" element={<BudgetsPage />} />
            <Route path="/controls" element={<ControlsPage />} />
            <Route path="/automations" element={<AutomationsPage />} />
            <Route path="/audit" element={<AuditPage />} />
            <Route path="/scoreboard" element={<ScoreboardPage />} />
            <Route path="/roadmap" element={<RoadmapPage />} />
            {/* Super admin only: ScreenGate closes it to every other account, and the API refuses its calls. */}
            <Route path={OPPORTUNITY_RADAR_PATH} element={<LiveRadarPage />} />
            <Route path={OPPORTUNITY_RADAR_UNDERSTAND_PATH} element={DEMO_DATA ? <RadarUnderstandPage /> : <Navigate to={OPPORTUNITY_RADAR_PATH} replace />} />
            <Route path={OPPORTUNITY_RADAR_CONTEXT_PATH} element={<ContextPage />} />
            <Route path={JIRA_LINK_PATH} element={<JiraLinkPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </AppShell>
      </AuthGate>
    </HashRouter>
  );
}
