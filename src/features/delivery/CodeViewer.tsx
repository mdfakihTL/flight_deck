import { FileCode2, Loader2, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { openFirst, OUTCOME_WORD } from '../../domain/deliveryCode';
import type { LiveCode } from '../../integrations/deliveryApi';
import { loadCode, type CodeFile, type CodeInFull, type HiddenResult } from '../../integrations/deliveryCodeApi';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Segmented } from '../../ui/Controls';
import { cn } from '../../ui/cn';
import { CodeBlock } from '../../ui/Layout';
import { Modal } from '../../ui/Modal';
import { PillBadge, Problem } from './bits';

type Loaded = { status: 'loading' } | { status: 'failed'; reason: string } | { status: 'ready'; data: CodeInFull };

/** The files are only asked for when someone opens them. */
function useCode(id: string, c: LiveCode, open: boolean): { load: Loaded; again: () => void } {
  const [load, setLoad] = useState<Loaded>({ status: 'loading' });
  const [turn, setTurn] = useState(0);
  const { ref, version, status } = c;
  useEffect(() => {
    if (!open) return undefined;
    const out = new AbortController();
    setLoad({ status: 'loading' });
    void loadCode(id, ref, version, out.signal).then((r) => {
      if (!out.signal.aborted) setLoad(r.ok ? { status: 'ready', data: r.data } : { status: 'failed', reason: r.message });
    });
    return () => out.abort();
    // The status is here because a check that ends while this is open adds the results of the hidden tests.
  }, [id, ref, version, status, open, turn]);
  return { load, again: () => setTurn((t) => t + 1) };
}

/** The files of one version: which there are, and the words of the one picked. Text only; an agent wrote it. */
function Files({ files }: { files: readonly CodeFile[] }) {
  const [path, setPath] = useState('');
  const file = files.find((f) => f.path === path) ?? files[0];
  if (!file) return <p className="text-[13.5px] text-muted">There are no files in this version.</p>;
  return (
    <div className="grid gap-3 md:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
      <ul className="space-y-1" aria-label="Files">
        {files.map((f) => (
          <li key={f.path}>
            <button type="button" aria-pressed={f === file} onClick={() => setPath(f.path)} className={cn('w-full rounded-lg border px-2.5 py-1.5 text-left', f === file ? 'border-accent bg-accent-soft' : 'border-line hover:border-line-2')} data-testid="code-file">
              <span className="block font-mono text-[12px] break-all text-ink">{f.path}</span>
              <span className="text-[12px] text-muted">{f.action === 'new' ? 'New file' : 'Changed file'}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="min-w-0" data-testid="code-content"><CodeBlock key={file.path} code={file.content} title={file.path} maxHeight={520} /></div>
    </div>
  );
}

/** For QA and above only: what each hidden test found. The server leaves it out for everybody else. */
function HiddenTests({ results }: { results: readonly HiddenResult[] }) {
  if (results.length === 0) return <p className="text-[13.5px] text-muted">No results: the Testing agent has not checked this version, or there was no hidden test for this story.</p>;
  return (
    <div data-testid="code-hidden">
      <p className="mb-3 text-[13px] text-muted">Only QA, the Head of Technology and Security see these. Do not pass them on to whoever writes the code.</p>
      <ul className="space-y-3">
        {openFirst(results).map((x) => (
          <li key={x.test} className="rounded-xl border border-line p-3 text-[13px] text-ink-2">
            <span className="flex flex-wrap items-center gap-2"><PillBadge pill={OUTCOME_WORD[x.verdict]} /><strong className="text-ink">{x.test}: {x.title}</strong>{x.requirement && <Badge>{x.requirement}</Badge>}</span>
            {x.why && <p className="mt-1 break-words">{x.why}</p>}
            {x.quote && <code className="mt-1.5 block overflow-x-auto rounded-lg bg-surface-2 px-2 py-1 font-mono text-[12px] whitespace-pre text-ink">{x.quote}</code>}
            {x.file && <span className="font-mono text-[12px] break-all text-muted">{x.file}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CodeViewer({ id, c, open, onClose }: { id: string; c: LiveCode; open: boolean; onClose: () => void }) {
  const { load, again } = useCode(id, c, open);
  const [part, setPart] = useState<'files' | 'hidden'>('files');
  const hidden = load.status === 'ready' ? load.data.hiddenResults : null;
  return (
    <Modal open={open} onClose={onClose} size="xl" icon={<FileCode2 size={18} />} title={`The code for ${c.ref}`} subtitle={`Version ${c.version}, written by the Coding agent. It has not been run.`}>
      <div className="space-y-3" data-testid="code-viewer">
        {load.status === 'loading' && <p className="flex items-center gap-2 text-[14px] text-muted" role="status"><Loader2 size={16} className="animate-spin" /> Opening the code…</p>}
        {load.status === 'failed' && <div className="space-y-3"><Problem>{load.reason}</Problem><Button size="sm" icon={<RefreshCw size={14} />} onClick={again}>Try again</Button></div>}
        {hidden !== null && <Segmented label="What to show" size="sm" value={part} onChange={setPart} options={[{ value: 'files', label: 'Files' }, { value: 'hidden', label: `Hidden tests (${hidden.length})` }]} />}
        {load.status === 'ready' && (hidden !== null && part === 'hidden' ? <HiddenTests results={hidden} /> : <Files files={load.data.files} />)}
      </div>
    </Modal>
  );
}
