import { AlertTriangle, Brain, Cloud, Cpu, ShieldCheck } from 'lucide-react';
import { ExpertOnly, TechReveal } from '../../../components/RoleHints';
import { DEMO_DATA } from '../../../config/demoData';
import { RUNNING_AGENT_IDS } from '../../../data/liveStart';
import { checkerModelWarning } from '../../../domain/crew';
import type { Agent } from '../../../domain/types';
import { useStore } from '../../../store/useStore';
import { Badge } from '../../../ui/Badge';
import { Card, CardHeader } from '../../../ui/Card';
import { CodeBlock } from '../../../ui/Layout';
import { cn } from '../../../ui/cn';
import { PROVIDER_INFO, TIER_INFO } from '../crewHelpers';

const TIERS = ['fast', 'balanced', 'deep'] as const;

/** The Blueprint gives each agent an AWS role. The agents that run today have none: FlightDeck's server does the reaching. */
const PLANNED = 'Each agent has its own AWS role. The Coding agent can write only to its story branch; Testing agents only reach dev, UAT and sandboxes; nobody holds production credentials.';
const TODAY = 'This agent has no access of its own: FlightDeck’s server gives it text and gets text back. The server holds the keys, and people carry out what changes a real system.';

function LeastPrivilege({ agent }: { agent: Agent }) {
  const runs = !DEMO_DATA && RUNNING_AGENT_IDS.has(agent.id);
  const facts = runs ? ['no AWS access', 'no keys', 'every run is recorded'] : [agent.awsRole, 'bedrock: india-geo profile only', 'logs: append-only'];
  return (
    <Card className="lg:col-span-2">
      <CardHeader icon={<Cpu size={18} />} eyebrow="Expert" title="Least privilege" subtitle={runs ? TODAY : PLANNED} />
      <div className="flex flex-wrap gap-1.5 font-mono text-[12px]">
        {facts.map((x) => <Badge key={x}>{x}</Badge>)}
      </div>
    </Card>
  );
}

export function BrainTab({ agent }: { agent: Agent }) {
  const agents = useStore((s) => s.sim.agents);
  const builderModels = agents.filter((a) => a.lane === 'build' && a.status !== 'planned').map((a) => a.model.model);
  const warning = checkerModelWarning(agent.lane, agent.model.model, builderModels);
  const provider = PROVIDER_INFO[agent.model.provider];
  const inIndia = agent.model.provider === 'bedrock-india';
  const place = inIndia ? 'Data stays in India' : agent.model.provider === 'open-webui' ? 'What it reads leaves India' : 'Needs security sign-off';
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader icon={<Brain size={18} />} eyebrow="Model" title={agent.model.model} subtitle={TIER_INFO[agent.model.tier].plain} />
        <div className="grid grid-cols-3 gap-2" role="list" aria-label="Model tier">
          {TIERS.map((t) => (
            <div key={t} role="listitem" className={cn('rounded-xl border p-2.5 text-center', agent.model.tier === t ? 'border-accent bg-accent-soft' : 'border-line bg-surface-2 opacity-70')}>
              <div className="text-[13px] font-bold text-ink">{TIER_INFO[t].label}</div>
              {agent.model.tier === t && <div className="text-[11.5px] text-muted">this agent</div>}
            </div>
          ))}
        </div>
        {agent.model.note && (
          <p className="mt-3 flex gap-2 rounded-xl bg-surface-2 p-3 text-[13px] text-ink-2">
            <ShieldCheck size={16} className="mt-0.5 shrink-0 text-good" />
            {agent.model.note}
          </p>
        )}
        {warning && (
          <p className="mt-3 flex gap-2 rounded-xl border border-[color-mix(in_srgb,var(--warn)_50%,transparent)] bg-[color-mix(in_srgb,var(--warn)_10%,var(--surface))] p-3 text-[13px] text-ink-2">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warn-ink" />
            {warning}
          </p>
        )}
      </Card>
      <Card>
        <CardHeader icon={<Cloud size={18} />} eyebrow="Where it thinks" title={provider.label} subtitle={provider.plain} />
        <p className="text-[13.5px] text-ink-2">Every model call goes through one function, <code className="rounded bg-surface-3 px-1 font-mono text-[12.5px]">ask_ai()</code>, so the provider can change in one place. Personal data is removed before any call (PII Shield), and only the small piece of work needed is sent.</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Badge tone={inIndia ? 'good' : 'warn'}>{place}</Badge>
          <Badge>Inputs named by exact version</Badge>
          <Badge>Readback before work</Badge>
        </div>
        <TechReveal className="mt-4">
          <CodeBlock
            title="agent runtime"
            code={[`id: ${agent.id}`, `version: ${agent.version}`, `aws_role: ${agent.awsRole}`, `provider: ${agent.model.provider}`, `model: ${agent.model.model}`, `tier: ${agent.model.tier}`, `source: ${agent.source}`, `owner: ${agent.ownerId}`].join('\n')}
          />
        </TechReveal>
      </Card>
      <ExpertOnly>
        <LeastPrivilege agent={agent} />
      </ExpertOnly>
    </div>
  );
}
