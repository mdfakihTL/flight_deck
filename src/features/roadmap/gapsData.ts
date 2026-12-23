/**
 * "Gaps we filled in this version": each item names a gap in the earlier designs
 * (Blueprint v4, jury response, knowledge-graph architecture) and what FlightDeck adds.
 * Data-driven so new items can be appended without touching the page.
 */

export type GapArea = 'Money' | 'Rules' | 'Agents' | 'Memory' | 'Process' | 'People';

export interface GapItem {
  id: string;
  area: GapArea;
  /** The gap, in one plain sentence. */
  gap: string;
  /** What FlightDeck adds, in one or two plain sentences. */
  adds: string;
  /** Where to see it in the demo. */
  to?: string;
  /** Roadmap phase it belongs to (1–4), if it is phase-specific. */
  phase?: 1 | 2 | 3 | 4;
}

export const GAPS: GapItem[] = [
  {
    id: 'who-pays',
    area: 'Money',
    gap: 'The designs said what agents cost, but not who pays or what happens when the money runs out.',
    adds: 'Each department has a monthly AI budget; a request is charged to the department that raised it, platform work to Technology. Alerts at 50/80/100%, a policy at 100%, and every agent stops for the day at ₹1,000.',
    to: '/budgets',
  },
  {
    id: 'l3-floor',
    area: 'Rules',
    gap: 'The jury examples put personal data and spend over ₹10,000 at L3, but their factor scores only reach L2.',
    adds: 'A catalogue floor: anything touching personal data, and any spend over ₹10,000, always needs at least the manager (L3).',
    to: '/rules',
  },
  {
    id: 'subagent-walls',
    area: 'Agents',
    gap: 'Subagents could be shared between agents, and lanes have walls, but nothing said how the two fit.',
    adds: 'Subagents hold no memory of their own. Shared services serve everyone; a lane-private subagent never crosses a wall — the Hidden Test Writer can never serve the Coding agent.',
    to: '/crew/subagents',
  },
  {
    id: 'graph-walls',
    area: 'Memory',
    gap: 'The project graph gave every agent the same view, including the tests the builders must not see.',
    adds: 'Walls apply to the graph too: hidden acceptance tests are filtered out of the build lane’s context pack, and the pack says how many were hidden.',
    to: '/memory',
  },
  {
    id: 'lifecycle',
    area: 'Agents',
    gap: 'A new or changed agent could go straight to live work, and there was no way back.',
    adds: 'Draft → Trial on 20–30 past requests → Shadow (suggests only) → Live. Every change is a new version, and an agent can be rolled back like a release.',
    to: '/hangar',
  },
  {
    id: 'agent-cards',
    area: 'Agents',
    gap: 'Each team describes its agent differently, so agents can’t be compared, checked or added the same way.',
    adds: 'One agent-card format for every team: lane, brain, triggers, readback contract, tools, subagents, budget and evaluation. Paste it in the Hangar and it joins the crew as a draft.',
    to: '/hangar/import',
  },
  {
    id: 'one-adapter',
    area: 'Process',
    gap: 'The Blueprint names Amazon Bedrock while the graph design names a third-party AI API.',
    adds: 'One ask_ai() adapter for every model call. Code and personal data stay on the India-only route until Security signs off; the provider can change in one place.',
    to: '/crew',
  },
  {
    id: 'retire-tools',
    area: 'Process',
    gap: 'Moving to one app had no path off TDRF and JIRA without a risky big bang.',
    adds: 'Four stages — Connect, Co-pilot, Own the record, Retire — each with exit criteria. History is imported and every old key still opens the right case file.',
    to: '/roadmap',
    phase: 4,
  },
  {
    id: 'uat-lane',
    area: 'People',
    gap: 'The UAT lane had no agent of its own in Phase 1.',
    adds: 'The Testing agent’s UAT Guide Writer writes the plain “how to check it” guide; only that finished guide crosses the wall to the business users who accept.',
    to: '/requests/r-1029',
    phase: 1,
  },
  {
    id: 'missions',
    area: 'People',
    gap: 'Eleven roles must learn a new way of working, and adoption was the biggest risk.',
    adds: 'Missions for every role: short, guided tasks that land on the walls, the approval levels, budgets, agents and memory — with badges and a rank.',
    to: '/',
  },
  {
    id: 'team-control-plane',
    area: 'Process',
    gap: 'The team’s POA has its own orchestrator and gates next to Flight Control.',
    adds: 'FlightDeck runs its own POA, which writes and plans but decides nothing. Flight Control keeps H0–H6, L0–L4, walls, budgets and the black box.',
    to: '/team',
  },
  {
    id: 'verification-names',
    area: 'Rules',
    gap: 'POA calls its verification levels L1–L4, the same names as the approval levels.',
    adds: 'FlightDeck calls them V1–V4 (tests, evidence, model review, a person). L0–L4 always means who says yes.',
    to: '/team',
  },
  {
    id: 'poa-manifests',
    area: 'Agents',
    gap: 'POA describes agents in TOML manifests; FlightDeck in JSON agent cards.',
    adds: 'The Hangar imports POA manifests directly, maps them onto the crew as drafts, and refuses pasted secrets.',
    to: '/hangar/import',
  },
  {
    id: 'needs-architect',
    area: 'Process',
    gap: 'The team’s Architecture Agent designs new data models, but the pilot fence forbids new tables.',
    adds: 'FlightDeck’s own Architecture agent runs when a BRD needs new tables, columns or repositories, and a tech lead decides on its document before any story is written.',
    to: '/requests/r-1065',
    phase: 1,
  },
  {
    id: 'provider-failover',
    area: 'Money',
    gap: 'POA stopped when its model account ran out of credits, with no warning.',
    adds: 'Budgets per provider with alerts, and one ask_ai() adapter that switches to the second provider on quota errors.',
    to: '/team',
  },
];
