import { motion } from 'framer-motion';
import { BookOpen, CircleHelp, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { guideForPath, type ScreenGuide as Guide } from '../features/simple/screenGuide';
import { useExpert } from '../store/hooks';
import { KEYS, readJson, writeJson } from '../store/persist';

/** Simple view only: what this page is for and what to do here, in plain words. Expert view shows "Under the hood". */
export function ScreenGuide() {
  const expert = useExpert();
  const { pathname } = useLocation();
  const guide = guideForPath(pathname);
  if (expert || !guide) return null;
  return <GuideFor key={guide.path} guide={guide} />;
}

/** Open the first time someone sees a screen; after that a small link, so pages stay calm. */
function GuideFor({ guide }: { guide: Guide }) {
  const [open, setOpen] = useState(() => !(readJson<string[]>(KEYS.guidesSeen) ?? []).includes(guide.path));
  useEffect(() => {
    const seen = readJson<string[]>(KEYS.guidesSeen) ?? [];
    if (!seen.includes(guide.path)) writeJson(KEYS.guidesSeen, [...seen, guide.path]);
  }, [guide.path]);
  if (!open) {
    return (
      <div className="-mt-2 mb-2 flex justify-end">
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12.5px] font-semibold text-accent hover:bg-accent-soft">
          <CircleHelp size={14} aria-hidden="true" /> How to use this page
        </button>
      </div>
    );
  }
  return (
    <motion.section
      key={guide.path}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      aria-label="How to use this page"
      className="mb-6 rounded-2xl border border-[color-mix(in_srgb,var(--accent)_35%,transparent)] bg-[color-mix(in_srgb,var(--accent)_6%,var(--surface))] p-4"
    >
      <div className="flex items-start gap-3">
        <BookOpen size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-bold uppercase tracking-widest text-accent">How to use this page</div>
          <p className="mt-0.5 text-[15px] font-semibold text-ink">{guide.what}</p>
          <ol className="mt-2.5 grid gap-2 md:grid-cols-3">
            {guide.steps.map((step, i) => (
              <li key={step} className="flex gap-2 text-[13.5px] leading-snug text-ink-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-(--accent-ink)">{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
          {guide.words && (
            <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px]">
              {guide.words.map(([term, meaning]) => (
                <div key={term} className="flex gap-1">
                  <dt className="font-bold text-ink">{term}:</dt>
                  <dd className="text-muted">{meaning}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <button type="button" onClick={() => setOpen(false)} className="rounded-md p-1 text-muted hover:bg-surface-3 hover:text-ink" aria-label="Close the page guide">
          <X size={16} />
        </button>
      </div>
    </motion.section>
  );
}
