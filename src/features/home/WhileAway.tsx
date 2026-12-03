import { Bot, Coins, FastForward, Inbox, MessagesSquare, Moon, Sunrise } from 'lucide-react';
import type { ReactNode } from 'react';
import { rupees } from '../../domain/format';
import { fmtDayTime, fmtDuration } from '../../domain/time';
import { useActions } from '../../store/hooks';
import { useStore } from '../../store/useStore';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { ProgressBar } from '../../ui/Meters';

function Tile({ icon, value, label }: { icon: ReactNode; value: string; label: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2.5">
      <div className="flex items-center gap-1.5 text-white/70">{icon}</div>
      <div className="mt-1 font-display text-[clamp(16px,1.35vw,22px)] leading-none font-extrabold whitespace-nowrap text-white tabular-nums">{value}</div>
      <div className="mt-1 text-[11.5px] text-white/70">{label}</div>
    </div>
  );
}

/** "While you were away": what agents did since people logged off, and the Skip-the-night button. */
export function WhileAway() {
  const report = useStore((s) => s.sim.nightReport);
  const counter = useStore((s) => s.sim.nightCounter);
  const now = useStore((s) => s.sim.now);
  const ff = useStore((s) => s.clock.fastForwardTo);
  const { skipNight } = useActions();
  const live = counter.since > 0;
  const from = live ? counter.since : report?.from;
  const to = live ? now : report?.to;
  const steps = live ? counter.agentSteps : report?.agentSteps ?? 0;
  const messages = live ? counter.messages : report?.messages ?? 0;
  const cost = live ? counter.cost : report?.cost ?? 0;
  return (
    <Card padded={false} className="overflow-hidden">
      <div className="relative bg-[linear-gradient(160deg,#0b1430,#1b2a57_60%,#3b2d5a)] p-5 text-white">
        <Moon size={74} className="absolute -top-4 -right-3 text-white/10" aria-hidden="true" />
        <div className="text-[11.5px] font-bold tracking-[0.12em] text-white/70 uppercase">{live ? 'Right now, while people are away' : 'While you were away'}</div>
        <div className="mt-1 font-display text-[21px] leading-tight font-extrabold">
          {from && to ? `${fmtDuration(to - from)} with no people online.` : 'No night run yet.'}
        </div>
        {from && to && (
          <div className="mt-0.5 text-[12px] text-white/70">
            {fmtDayTime(from)} → {live ? 'now' : fmtDayTime(to)}
          </div>
        )}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Tile icon={<Bot size={14} />} value={steps.toLocaleString('en-IN')} label="agent steps done" />
          <Tile icon={<MessagesSquare size={14} />} value={messages.toLocaleString('en-IN')} label="hand-offs, readbacks" />
          <Tile icon={<Coins size={14} />} value={rupees(cost)} label="AI spend" />
        </div>
        {!live && report && (
          <div className="mt-3 flex items-center gap-1.5 text-[12.5px] text-white/80">
            <Inbox size={14} aria-hidden="true" /> {report.gatesWaiting} decisions were waiting in the morning list.
          </div>
        )}
      </div>
      <div className="p-4">
        {ff ? (
          <div>
            <div className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-ink">
              <Sunrise size={15} className="text-warn-ink" aria-hidden="true" /> The night is passing… agents are working.
            </div>
            <ProgressBar value={1} striped color="var(--accent)" label="Fast-forwarding the night" />
          </div>
        ) : (
          <>
            <p className="text-[13px] text-muted">
              Skip the night fast-forwards to 9 AM tomorrow. Agents keep working on what needs no judgement; every decision waits for a person.
            </p>
            <Button className="mt-3 w-full" variant="primary" icon={<FastForward size={16} />} onClick={skipNight}>
              Skip the night
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}
