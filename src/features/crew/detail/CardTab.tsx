import { Download, ExternalLink, FileJson, Upload } from 'lucide-react';
import { useMemo } from 'react';
import { agentToCard } from '../../../domain/agentCard';
import type { Agent } from '../../../domain/types';
import { useActions, useCanOpen } from '../../../store/hooks';
import { useStore } from '../../../store/useStore';
import { Button, LinkButton } from '../../../ui/Button';
import { Card, CardHeader } from '../../../ui/Card';
import { CodeBlock } from '../../../ui/Layout';

function download(name: string, text: string): boolean {
  try {
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

/** The agent as an agent card: the one format every team member uses to describe their agent. */
export function CardTab({ agent }: { agent: Agent }) {
  const canImport = useCanOpen()('/hangar/import');
  const subagents = useStore((s) => s.sim.subagents);
  const { toast } = useActions();
  const json = useMemo(() => JSON.stringify(agentToCard(agent, subagents), null, 2), [agent, subagents]);
  const save = () => {
    const ok = download(`${agent.id}.agent-card.json`, json);
    toast(ok ? { tone: 'good', title: 'Card downloaded', body: `${agent.id}.agent-card.json` } : { tone: 'bad', title: 'Download blocked', body: 'Copy the card from the box instead.' });
  };
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <CodeBlock code={json} title={`${agent.id}.agent-card.json`} maxHeight={560} />
      <div className="space-y-4">
        <Card>
          <CardHeader icon={<FileJson size={18} />} eyebrow="Agent card" title="One format for every agent" subtitle="Identity, lane, brain, triggers, reads and writes, never-do list, subagents, context pack, commands, budget, readback contract and test results." />
          <Button variant="primary" icon={<Download size={15} />} onClick={save} className="w-full">
            Download .json
          </Button>
          {agent.artifactUrl ? (
            <a href={agent.artifactUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-line-2 px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-2">
              <ExternalLink size={15} /> Open the team’s agent page
            </a>
          ) : (
            <p className="mt-3 text-[12.5px] text-muted">No team page linked yet. Set <code className="font-mono">artifactUrl</code> in the card to link the developer’s own agent page.</p>
          )}
        </Card>
        <Card>
          <CardHeader icon={<Upload size={18} />} eyebrow="Team agents plug in here" title="Bring your agent onto the floor" subtitle="Each developer describes their agent with this card. Paste it in the Hangar and it joins as a draft, then goes through trial and shadow before it is live." />
          {canImport ? (
            <LinkButton to="/hangar/import" className="w-full">
              Import a card
            </LinkButton>
          ) : (
            <p className="text-[12.5px] text-muted">The pipeline owner imports cards in the Hangar. Download this card and send it to them.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
