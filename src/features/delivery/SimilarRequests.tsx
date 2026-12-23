import { ExternalLink, History } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { liveRequestPath } from '../../domain/delivery';
import { findSimilar, type AlikeRequest } from '../../integrations/crewApi';
import { Stamp } from './bits';

const PAUSE_MS = 600;
const MIN_TITLE = 3;
const MIN_TEXT = 20;
const NONE: readonly AlikeRequest[] = [];

/**
 * Earlier requests like the one being typed, asked for once the person pauses. A newer look cancels an older one.
 * It is only a hint: when it fails it stays quiet, and POA looks again once the request is raised.
 */
export function useSimilar(title: string, text: string, on: boolean): readonly AlikeRequest[] {
  const [found, setFound] = useState<readonly AlikeRequest[]>(NONE);
  const name = title.trim();
  const words = text.trim();
  const enough = on && (name.length >= MIN_TITLE || words.length >= MIN_TEXT);
  useEffect(() => {
    if (!enough) {
      setFound(NONE);
      return undefined;
    }
    const out = new AbortController();
    const timer = window.setTimeout(() => {
      void findSimilar(name, words, out.signal).then((r) => {
        if (!out.signal.aborted) setFound(r.ok ? r.data.similar : NONE);
      });
    }, PAUSE_MS);
    return () => {
      window.clearTimeout(timer);
      out.abort();
    };
  }, [enough, name, words]);
  return found;
}

function One({ x }: { x: AlikeRequest }) {
  return (
    <li className="py-2 text-[13.5px] text-ink-2" data-testid="similar-request" data-id={x.id}>
      <span className="font-semibold break-words text-ink">{x.title}</span>
      <span className="block text-[12.5px] text-muted">
        <span className="font-mono">{x.id}</span> · {x.stageLabel}{x.askedByName ? ` · asked by ${x.askedByName}` : ' · asked'} <Stamp at={x.createdAt} />
      </span>
      {x.mayOpen ? (
        // A tab of its own, so what was typed here stays.
        <Link to={liveRequestPath(x.id)} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent hover:underline">Open it in a new tab <ExternalLink size={12} aria-hidden="true" /></Link>
      ) : (
        <span className="block text-[12.5px]">Your seat can’t open it. Your product owner can tell you more about it.</span>
      )}
    </li>
  );
}

/** "Looks like it was asked before", next to the form. It never stops anybody from sending. */
export function SimilarRequests({ found }: { found: readonly AlikeRequest[] }) {
  return (
    <div aria-live="polite">
      {found.length > 0 && (
        <div className="rounded-xl border border-line-2 bg-surface-2 px-4 py-3" data-testid="live-similar">
          <p className="flex items-center gap-2 text-[14px] font-semibold text-ink"><History size={15} className="text-accent" aria-hidden="true" /> Looks like it was asked before</p>
          <ul className="mt-1 divide-y divide-line">{found.map((x) => <One key={x.id} x={x} />)}</ul>
          <p className="mt-1 text-[12.5px] text-muted">If yours is different, just send it.</p>
        </div>
      )}
    </div>
  );
}
