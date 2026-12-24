import { motion } from 'framer-motion';
import { Bot, CheckCircle2, Laptop, Terminal } from 'lucide-react';
import { useState } from 'react';
import { NeedRole } from '../../../components/RoleHints';
import { DEMO_DATA } from '../../../config/demoData';
import type { RequestItem } from '../../../domain/types';
import { useActions, useCan, usePersona, useSending } from '../../../store/hooks';
import { ActorAvatar } from '../../../ui/Avatar';
import { Button } from '../../../ui/Button';
import { CodeBlock } from '../../../ui/Layout';
import { TechReveal } from '../../../components/RoleHints';
import { firstName, lastMessage } from '../shared/requestHelpers';

/** The Coding agent read back its plan; only the person who typed /agent build can /confirm. */
function ConfirmReadback({ request }: { request: RequestItem }) {
  const persona = usePersona();
  const { confirmBuild } = useActions();
  const rb = lastMessage(request, 'READBACK', 'coding');
  const mine = request.builderId === persona.id;
  const sending = useSending(request.id);
  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-[color-mix(in_srgb,var(--agent)_45%,transparent)] bg-[color-mix(in_srgb,var(--agent)_7%,var(--surface))] p-3">
        <div className="mb-1.5 flex items-center gap-2 text-[12.5px] font-bold text-ink-2">
          <ActorAvatar id="coding" size="xs" />
          The Coding agent read back its plan
        </div>
        <p className="text-[14px] text-ink">{rb?.text ?? 'I will change only the files in context.md and add unit tests.'}</p>
        {rb?.tech && (
          <TechReveal className="mt-2" label="See the structured readback">
            <CodeBlock code={rb.tech} title="readback.yaml" />
          </TechReveal>
        )}
      </div>
      {mine ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" size="lg" icon={<Terminal size={16} />} disabled={sending} onClick={() => confirmBuild(request.id)}>
            /confirm
          </Button>
          <span className="text-[12.5px] text-muted">{DEMO_DATA ? 'Nothing starts until you confirm. It runs in a short-lived workspace with only this branch.' : 'Nothing starts until you confirm. It writes on this branch only, and a colleague reviews it.'}</span>
        </div>
      ) : (
        <NeedRole roles={['developer']} why={`Waiting for ${firstName(request.builderId)} to type /confirm. Only the person who typed /agent build can confirm.`} />
      )}
    </div>
  );
}

/** H3: Way B (/agent build → readback → /confirm) or Way A (build it yourself, the spec pack is in the branch). */
export function BuildChoice({ request }: { request: RequestItem }) {
  const canBuild = useCan('cmd.build');
  const canChoose = useCan('gate.H3');
  const { agentBuild, buildMyself } = useActions();
  const sending = useSending(request.id);
  /** Building it yourself starts with one click, so it asks once more. Way B has its own second step: /confirm. */
  const [sure, setSure] = useState(false);
  if (request.awaitingConfirm) return <ConfirmReadback request={request} />;
  if (!canChoose && !canBuild) return <NeedRole permission="gate.H3" why="A developer chooses how to build." />;
  const ways = [
    {
      key: 'B',
      icon: Bot,
      title: 'Way B · Hand it to the Coding agent',
      body: 'Type /agent build. The agent reads back what it will change and waits for your /confirm. It works on this branch only, with no production access.',
      action: () => agentBuild(request.id),
      label: '/agent build',
      allowed: canBuild,
    },
    {
      key: 'A',
      icon: Laptop,
      title: 'Way A · I’ll build it',
      body: 'Use your own AI assistant. The spec pack and context.md are already in the branch, so it knows exactly what to do.',
      action: () => (sure ? buildMyself(request.id) : setSure(true)),
      label: sure ? 'Yes, I build it' : 'I’ll build it',
      allowed: canChoose,
    },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {ways.map((w, i) => (
        <motion.div key={w.key} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 * i }} className="flex flex-col rounded-2xl border border-line bg-surface-2 p-4">
          <w.icon size={20} className="text-accent" aria-hidden="true" />
          <div className="mt-2 text-[14.5px] font-bold text-ink">{w.title}</div>
          <p className="mt-1 flex-1 text-[13px] text-muted">{w.body}</p>
          <Button className="mt-3 self-start" variant={i === 0 ? 'primary' : 'secondary'} icon={i === 0 ? <Terminal size={14} /> : <CheckCircle2 size={14} />} onClick={w.action} disabled={!w.allowed || sending}>
            {w.label}
          </Button>
        </motion.div>
      ))}
    </div>
  );
}
