/**
 * Writes the agent cards of the team's builds (and every seeded agent) to agent-cards/.
 * Run: npx vite-node scripts/export-cards.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { SEED_AGENTS } from '../src/data/agents';
import { SEED_SUBAGENTS } from '../src/data/subagents';
import { agentToCard } from '../src/domain/agentCard';
import { MANIFEST_TEMPLATE } from '../src/domain/agentManifest';

const TEAM = ['poa', 'architecture', 'context-agent'];
const ARTIFACT: Record<string, string> = { architecture: 'https://claude.ai/artifact/DFSpfrKaL4oXSEsJQfxnTb' };

mkdirSync('agent-cards/team', { recursive: true });
mkdirSync('agent-cards/crew', { recursive: true });
for (const a of SEED_AGENTS) {
  const card = agentToCard({ ...a, artifactUrl: ARTIFACT[a.id] ?? a.artifactUrl }, SEED_SUBAGENTS);
  const dir = TEAM.includes(a.id) ? 'agent-cards/team' : 'agent-cards/crew';
  writeFileSync(`${dir}/${a.id}.json`, `${JSON.stringify(card, null, 2)}\n`);
}
writeFileSync('agent-cards/poa-manifest.example.toml', MANIFEST_TEMPLATE);
process.stdout.write(`wrote ${SEED_AGENTS.length} cards\n`);
