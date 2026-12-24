import { Smartphone } from 'lucide-react';
import { useState } from 'react';
import type { Artifact } from '../../../domain/types';
import { Segmented } from '../../../ui/Controls';
import { cn } from '../../../ui/cn';

/**
 * A browser-and-phone frame around the UX/UI agent's mockup notes, so the business sees
 * "the thing" on day one (the jury's first ask). Shapes are illustrative.
 */
export function MockupFrame({ artifact }: { artifact: Artifact }) {
  const lines = (artifact.body ?? artifact.preview).split('\n').filter(Boolean);
  return (
    <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_150px]">
      <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        <div className="flex items-center gap-1.5 border-b border-line bg-surface-2 px-3 py-2">
          <span className="h-2.5 w-2.5 rounded-full bg-bad/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-warn/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-good/70" />
          <span className="ml-2 flex-1 truncate rounded-md bg-surface px-2 py-0.5 font-mono text-[11px] text-muted">preview.flightdeck.local/{artifact.id}</span>
        </div>
        <div className="space-y-3 p-4">
          <div className="h-4 w-2/5 rounded bg-surface-3" />
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-14 rounded-xl border border-line bg-surface-2" />
            ))}
          </div>
          <ul className="space-y-1.5">
            {lines.map((l) => (
              <li key={l} className="rounded-lg bg-accent-soft px-2.5 py-1.5 text-[12.5px] text-ink">
                {l}
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <div className="h-8 w-24 rounded-lg bg-primary/80" />
            <div className="h-8 w-20 rounded-lg border border-line-2" />
          </div>
        </div>
      </div>
      <div className="mx-auto hidden w-37.5 rounded-[26px] border-4 border-line-2 bg-surface p-2 sm:block" aria-hidden="true">
        <div className="mb-2 flex justify-center text-faint">
          <Smartphone size={12} />
        </div>
        <div className="space-y-1.5">
          <div className="h-3 w-3/4 rounded bg-surface-3" />
          <div className="h-16 rounded-xl bg-accent-soft" />
          <div className="h-3 w-1/2 rounded bg-surface-3" />
          <div className="h-3 w-2/3 rounded bg-surface-3" />
          <div className="h-7 rounded-lg bg-primary/70" />
        </div>
      </div>
      <p className="text-[12px] text-muted sm:col-span-2">The requester and product owner comment right on the preview link; the UX/UI agent revises overnight. Includes empty, error and mobile states.</p>
    </div>
  );
}

/**
 * The real mockup in the same browser frame. An agent wrote it, so it runs in a closed box: no scripts, no forms, no
 * way out to the page around it.
 */
export function MockupPage({ html, title }: { html: string; title: string }) {
  const [phone, setPhone] = useState(false);
  return (
    <div>
      <div className="mb-3 flex justify-end">
        <Segmented<'desk' | 'phone'>
          size="sm"
          label="Screen size"
          value={phone ? 'phone' : 'desk'}
          onChange={(v) => setPhone(v === 'phone')}
          options={[{ value: 'desk', label: 'Computer' }, { value: 'phone', label: 'Phone' }]}
        />
      </div>
      <div className={cn('mx-auto overflow-hidden border border-line bg-surface shadow-card', phone ? 'max-w-97.5 rounded-[26px] border-4 border-line-2' : 'rounded-2xl')}>
        <div className="flex items-center gap-1.5 border-b border-line bg-surface-2 px-3 py-2">
          <span className="h-2.5 w-2.5 rounded-full bg-bad/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-warn/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-good/70" />
          <span className="ml-2 flex-1 truncate rounded-md bg-surface px-2 py-0.5 font-mono text-[11px] text-muted">a sketch, not a running application</span>
        </div>
        <iframe title={title} srcDoc={html} sandbox="" referrerPolicy="no-referrer" className="block h-[62vh] w-full bg-white" />
      </div>
      <p className="mt-2 text-[12px] text-muted">Drawn by the UX/UI agent’s Mockup Maker, with empty and error states. To have something changed, say it at the approval.</p>
    </div>
  );
}
