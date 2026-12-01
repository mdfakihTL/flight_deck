import { motion } from 'framer-motion';
import { MoveRight } from 'lucide-react';
import { useCalm, useReveal } from './reveal';
import { KEY_NUMBERS } from './welcomeData';

export function KeyNumbers() {
  const reveal = useReveal();
  const calm = useCalm();
  return (
    <section id="numbers" className="mx-auto max-w-325 scroll-mt-24 py-12" aria-labelledby="numbers-title">
      <motion.div {...reveal} className="mb-6 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-bold tracking-[0.12em] text-accent uppercase">What changes</div>
          <h2 id="numbers-title" className="mt-1 font-display text-[clamp(26px,3.2vw,40px)] leading-[1.05] font-extrabold tracking-[-0.02em] text-ink">
            The numbers we commit to.
          </h2>
        </div>
        <p className="max-w-[44ch] text-[13px] text-muted">* Estimates until the Auditor validates the baseline. Ages are from the live TDRF dashboard (23 Nov 2026).</p>
      </motion.div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {KEY_NUMBERS.map((k, i) => (
          <motion.li
            key={k.id}
            initial={calm ? false : { opacity: 0, y: 16 }}
            whileInView={calm ? undefined : { opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ delay: i * 0.06, duration: 0.5 }}
            className="relative overflow-hidden rounded-2xl border border-line bg-surface p-4 shadow-card"
          >
            <div className="absolute inset-x-0 top-0 h-0.75 bg-[linear-gradient(90deg,var(--accent),var(--memory))]" aria-hidden="true" />
            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-[22px] font-bold text-faint line-through decoration-2">{k.before}</span>
              <MoveRight size={18} className="text-muted" aria-hidden="true" />
              <span className="font-display text-[34px] leading-none font-extrabold tracking-[-0.02em] text-ink">
                {k.after}
                {k.estimate && <span className="align-top text-[16px] text-muted">*</span>}
              </span>
            </div>
            <div className="mt-2 text-[14px] font-semibold text-ink-2">{k.label}</div>
            <div className="mt-0.5 text-[12.5px] text-muted">{k.note}</div>
          </motion.li>
        ))}
      </ul>
    </section>
  );
}
