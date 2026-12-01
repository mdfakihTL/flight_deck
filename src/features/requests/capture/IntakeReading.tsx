import { motion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAgent } from '../../../store/hooks';
import { AgentAvatar } from '../../../ui/Avatar';
import { Card } from '../../../ui/Card';

const LINES = [
  'PII Shield checked the message',
  'Flight Control handed it to the Intake agent',
  'Intake read it back: change, bug or question?',
  'Checking the feature catalogue, open requests and JIRA bugs',
];

/** ~1.4 s of "Intake is reading…" so people see the readback protocol happen. */
export function IntakeReading({ redacted, onDone }: { redacted: number; onDone: () => void }) {
  const intake = useAgent('intake');
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const timers = LINES.map((_, i) => window.setTimeout(() => setShown(i + 1), 280 * (i + 1)));
    const done = window.setTimeout(onDone, 1450);
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      window.clearTimeout(done);
    };
  }, [onDone]);
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col items-center gap-4 py-6 text-center">
        {intake && (
          <motion.div animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 1.1, repeat: Infinity }}>
            <AgentAvatar agent={intake} size="xl" working />
          </motion.div>
        )}
        <div>
          <div className="font-display text-xl font-extrabold text-ink">Intake is reading…</div>
          <div className="text-[13px] text-muted">Every hand-off is read back before anyone acts, the way a pilot reads back a clearance.</div>
        </div>
        <ul className="w-full max-w-md space-y-2 text-left">
          {LINES.map((l, i) => (
            <motion.li key={l} initial={{ opacity: 0, x: -8 }} animate={i < shown ? { opacity: 1, x: 0 } : { opacity: 0.25, x: 0 }} className="flex items-center gap-2 text-[13.5px] text-ink-2">
              <CheckCircle2 size={16} className={i < shown ? 'text-good' : 'text-faint'} aria-hidden="true" />
              {l}
              {i === 0 && redacted > 0 && i < shown && <span className="font-semibold text-good-ink">· removed {redacted}</span>}
            </motion.li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
