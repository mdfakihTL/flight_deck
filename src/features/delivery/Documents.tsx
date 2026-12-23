import { Download, FileText, Loader2, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Markdown } from '../../components/Markdown';
import { DOC_INFO, docPill, docsByKind, planLine } from '../../domain/delivery';
import { parseMarkdown, sectionsOf } from '../../domain/markdown';
import { downloadDocument, loadDocument, type DocKind, type FileFormat, type LiveDoc } from '../../integrations/deliveryApi';
import { useActions, useExpert } from '../../store/hooks';
import { Button } from '../../ui/Button';
import { inputClass } from '../../ui/Controls';
import { cn } from '../../ui/cn';
import { Modal } from '../../ui/Modal';
import { ScrollLink } from '../../ui/ScrollLink';
import { PillBadge, Problem, Stamp } from './bits';

type Body = { status: 'loading' } | { status: 'failed'; reason: string } | { status: 'ready'; body: string };

function useBody(id: string, doc: LiveDoc | null): { body: Body; again: () => void } {
  const [body, setBody] = useState<Body>({ status: 'loading' });
  const [turn, setTurn] = useState(0);
  const kind = doc?.kind;
  const version = doc?.version;
  useEffect(() => {
    if (!kind || version === undefined) return undefined;
    const out = new AbortController();
    setBody({ status: 'loading' });
    void loadDocument(id, kind, version, out.signal).then((r) => {
      if (!out.signal.aborted) setBody(r.ok ? { status: 'ready', body: r.data.body } : { status: 'failed', reason: r.message });
    });
    return () => out.abort();
  }, [id, kind, version, turn]);
  return { body, again: () => setTurn((t) => t + 1) };
}

/** Saves a document as a file. The sign-in goes with the call, so a plain link would not do. */
function useDownload(id: string): { busy: string | null; save: (doc: LiveDoc, format: FileFormat) => void } {
  const { toast } = useActions();
  const [busy, setBusy] = useState<string | null>(null);
  const save = useCallback((doc: LiveDoc, format: FileFormat) => {
    setBusy(format);
    void downloadDocument(id, doc.kind, doc.version, format).then((r) => {
      setBusy(null);
      if (!r.ok) return toast({ tone: 'bad', title: 'The file could not be downloaded', body: r.message });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${id}-${doc.kind}-v${doc.version}.${format}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1_000);
    });
  }, [id, toast]);
  return { busy, save };
}

/** An agent drew this page, so it is shown with everything off: no scripts, no forms, no reach into FlightDeck. */
function Mockup({ html, title }: { html: string; title: string }) {
  return <iframe title={title} sandbox="" srcDoc={html} className="h-[65vh] w-full rounded-xl border border-line bg-white" data-testid="mockup-frame" />;
}

function Text({ text }: { text: string }) {
  const sections = useMemo(() => sectionsOf(parseMarkdown(text)), [text]);
  return (
    <>
      {sections.length > 2 && (
        <nav aria-label="Sections" className="mb-4 flex flex-wrap gap-1.5">
          {sections.map((s) => (
            <ScrollLink key={s.id} targetId={`doc-${s.id}`} className="rounded-full border border-line-2 bg-surface px-2.5 py-0.5 text-[12px] font-semibold text-ink-2 hover:border-accent hover:text-ink">{s.text}</ScrollLink>
          ))}
        </nav>
      )}
      <Markdown text={text} className="max-w-[90ch]" />
    </>
  );
}

/** One version of a document, to read and to keep. */
export function DocReader({ id, doc, onClose }: { id: string; doc: LiveDoc | null; onClose: () => void }) {
  const { body, again } = useBody(id, doc);
  const { busy, save } = useDownload(id);
  const formats: { format: FileFormat; label: string }[] = doc?.format === 'html' ? [{ format: 'html', label: 'Web page' }] : [{ format: 'docx', label: 'Word' }, { format: 'md', label: 'Markdown' }];
  return (
    <Modal
      open={doc !== null}
      onClose={onClose}
      size="xl"
      title={doc?.title ?? ''}
      subtitle={doc ? [...new Set([`Version ${doc.version}`, docPill(doc).word])].join(' · ') : undefined}
      icon={<FileText size={18} />}
      footer={doc && (
        <>
          <span className="mr-auto text-[12.5px] text-muted">Download</span>
          {formats.map((f) => (
            <Button key={f.format} size="sm" icon={busy === f.format ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} disabled={busy !== null} onClick={() => save(doc, f.format)} data-testid={`doc-download-${f.format}`}>
              {f.label}
            </Button>
          ))}
        </>
      )}
    >
      <div data-testid="doc-body">
        {body.status === 'loading' && <p className="flex items-center gap-2 text-[14px] text-muted" role="status"><Loader2 size={16} className="animate-spin" /> Opening the document…</p>}
        {body.status === 'failed' && <div className="space-y-3"><Problem>{body.reason}</Problem><Button size="sm" icon={<RefreshCw size={14} />} onClick={again}>Try again</Button></div>}
        {body.status === 'ready' && doc && (doc.format === 'html' ? <Mockup html={body.body} title={doc.title} /> : <Text text={body.body} />)}
      </div>
    </Modal>
  );
}

/** How the architecture stands against TLE's standards, with what could not be checked said out loud. */
function Standards({ doc }: { doc: LiveDoc }) {
  const c = doc.meta.compliance;
  if (!c) return null;
  const unchecked = c.agreed - c.checked;
  return (
    <p className="mt-1 text-[12.5px] text-ink-2" data-testid="doc-standards">
      {c.met} of {c.checked} standards met{c.exceptions > 0 ? `, ${c.exceptions} ${c.exceptions === 1 ? 'exception' : 'exceptions'}` : ''}.
      {unchecked > 0 && ` ${unchecked} more were not checked: FlightDeck does not have their wording.`}
    </p>
  );
}

function DocRow({ kind, versions, onRead }: { kind: DocKind; versions: LiveDoc[]; onRead: (d: LiveDoc) => void }) {
  const expert = useExpert();
  const newest = versions[0];
  const [version, setVersion] = useState<number | null>(null);
  const doc = versions.find((d) => d.version === version) ?? newest;
  if (!doc) return null;
  const plan = planLine(doc);
  return (
    <li className="flex flex-wrap items-start gap-3 py-3.5" data-testid="live-doc" data-kind={kind}>
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-3 text-ink-2" aria-hidden="true"><FileText size={16} /></span>
      <div className="min-w-0 flex-1 basis-[220px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[14.5px] font-semibold text-ink">{DOC_INFO[kind].label}</span>
          <PillBadge pill={docPill(doc)} />
        </div>
        <p className="text-[12.5px] text-muted">
          {DOC_INFO[kind].plain}. Written <Stamp at={doc.createdAt} />.
        </p>
        {doc.decidedBy && (
          <p className="mt-0.5 text-[12.5px] text-ink-2">
            {doc.status === 'approved' ? (kind === 'release_plan' ? 'Accepted' : 'Approved') : 'Changes asked'} by {doc.decidedBy}{doc.decidedVia === 'jira' ? ' in Jira' : ''}{doc.note ? `: “${doc.note}”` : '.'}
          </p>
        )}
        {plan && <p className="mt-0.5 text-[12.5px] text-ink-2" data-testid="doc-plan">{plan}</p>}
        <Standards doc={doc} />
        {expert && doc.meta.memoryChecked === false && <p className="mt-1 text-[12.5px] text-warn-ink">Project memory did not answer, so what already exists was not checked.</p>}
      </div>
      <div className="flex items-center gap-2">
        {versions.length > 1 && (
          <select className={cn(inputClass, 'w-auto! py-1.5 text-[13px]')} aria-label={`Version of the ${DOC_INFO[kind].label}`} value={doc.version} onChange={(e) => setVersion(Number(e.target.value))}>
            {versions.map((d) => <option key={d.version} value={d.version}>Version {d.version}{d === newest ? ' (newest)' : ''}</option>)}
          </select>
        )}
        <Button size="sm" aria-label={`Read the ${DOC_INFO[kind].label}, version ${doc.version}`} onClick={() => onRead(doc)} data-testid={`doc-read-${kind}`}>Read</Button>
      </div>
    </li>
  );
}

/** Every document the agents wrote for this request, every version kept, with who decided on it. */
export function Documents({ docs, onRead }: { docs: readonly LiveDoc[]; onRead: (d: LiveDoc) => void }) {
  const kinds = docsByKind(docs);
  if (kinds.length === 0) return <p className="text-[13.5px] text-muted">None yet. POA writes the BRD first, with a mockup when a screen changes.</p>;
  return <ul className="divide-y divide-line">{kinds.map((k) => <DocRow key={k.kind} {...k} onRead={onRead} />)}</ul>;
}
