import { motion } from 'framer-motion';
import { Bot, Coffee, Inbox, MessagesSquare, Moon, Sunrise } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { rupees } from '../domain/format';
import { fmtDayTime, fmtDuration } from '../domain/time';
import { useStore } from '../store/useStore';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

/** "While you slept": what the agents did between 6 PM and 9 AM. */
export function NightReportModal() {
  const open = useStore((s) => s.nightReportOpen);
  const report = useStore((s) => s.sim.nightReport);
  const dismiss = useStore((s) => s.actions.dismissNightReport);
  const navigate = useNavigate();
  if (!report) return null;
  const tiles = [
    { icon: Bot, label: 'Agent steps finished', value: report.agentSteps.toLocaleString('en-IN') },
    { icon: MessagesSquare, label: 'Hand-offs and readbacks', value: report.messages.toLocaleString('en-IN') },
    { icon: Inbox, label: 'Decisions in your morning list', value: String(report.gatesWaiting) },
    { icon: Coffee, label: 'AI spend overnight', value: rupees(report.cost) },
  ];
  return (
    <Modal
      open={open}
      onClose={dismiss}
      size="lg"
      icon={<Sunrise size={20} className="text-[#f5b544]" />}
      title="Good morning. The work didn’t sleep."
      subtitle={`${fmtDayTime(report.from)} → ${fmtDayTime(report.to)} · ${fmtDuration(report.to - report.from)} with no people online`}
      footer={
        <>
          <Button variant="ghost" onClick={dismiss}>
            Close
          </Button>
          <Button
            variant="primary"
            icon={<Inbox size={16} />}
            onClick={() => {
              dismiss();
              navigate('/approvals');
            }}
          >
            Open my morning list
          </Button>
        </>
      }
    >
      <div className="relative mb-5 overflow-hidden rounded-2xl bg-[linear-gradient(180deg,#0b1430,#1d2b5a_55%,#f5b54433)] p-5 text-white">
        <Moon size={60} className="absolute -top-3 right-6 text-white/15" aria-hidden="true" />
        <div className="text-[12px] font-bold uppercase tracking-[0.12em] text-white/70">Pipelines that never sleep</div>
        <div className="mt-1 font-display text-[26px] font-extrabold leading-tight">People rested {fmtDuration(report.to - report.from)}. Agents didn’t.</div>
        <p className="mt-1 max-w-[56ch] text-[13.5px] text-white/80">Every decision still waited for a person. Agents only did the work that needs no judgement, read back every hand-off, and asked when unsure.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((t, i) => (
          <motion.div key={t.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 * i }} className="rounded-2xl border border-line bg-surface-2 p-3">
            <t.icon size={16} className="text-accent" />
            <div className="mt-2 font-display text-2xl font-extrabold text-ink">{t.value}</div>
            <div className="text-[12px] text-muted">{t.label}</div>
          </motion.div>
        ))}
      </div>
      {report.highlights.length > 0 && (
        <div className="mt-5">
          <div className="mb-2 text-[12px] font-bold uppercase tracking-widest text-faint">Highlights</div>
          <ul className="space-y-1.5">
            {report.highlights.map((h) => (
              <li key={h} className="flex gap-2 text-[13.5px] text-ink-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                {h}
              </li>
            ))}
          </ul>
        </div>
      )}
      {report.questions > 0 && <p className="mt-4 text-[13px] text-muted">{report.questions} agent question{report.questions > 1 ? 's' : ''} waiting: agents asked instead of guessing.</p>}
    </Modal>
  );
}
