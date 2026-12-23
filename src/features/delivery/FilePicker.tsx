import { FileText, Loader2, Paperclip, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { readFiles } from '../../integrations/deliveryApi';
import { Button } from '../../ui/Button';
import { Problem } from './bits';

export interface ReadFile {
  name: string;
  text: string;
  cut: boolean;
  masked: number;
}

/** What the server's reader takes (flight_deck_backend src/radar/fileText.ts). */
const ACCEPT = '.pdf,.docx,.pptx,.xlsx,.csv,.txt,.md,.markdown,.json,.html,.htm';
export const MAX_FILES = 5;
const MAX_MB = 10;

const about = (f: ReadFile): string => [
  `${f.text.length.toLocaleString('en-IN')} characters`,
  ...(f.cut ? ['only the first part fits'] : []),
  ...(f.masked ? [`${f.masked} personal ${f.masked === 1 ? 'detail' : 'details'} hidden`] : []),
].join(' · ');

interface FilePickerProps {
  files: readonly ReadFile[];
  /** Given what is there at that moment, as a file can be removed while others are being read. */
  onChange: (next: (now: ReadFile[]) => ReadFile[]) => void;
  onReading: (reading: boolean) => void;
  disabled: boolean;
}

/** Files that say what is needed. The server reads their words at once, so a file it can't read shows before anything is sent. */
export function FilePicker({ files, onChange, onReading, disabled }: FilePickerProps) {
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);

  const take = async (list: FileList | null) => {
    const chosen = [...(list ?? [])].filter((f) => !files.some((x) => x.name === f.name));
    if (input.current) input.current.value = '';
    if (chosen.length === 0) return;
    const room = MAX_FILES - files.length;
    const big = chosen.filter((f) => f.size > MAX_MB * 1024 * 1024);
    const ok = chosen.filter((f) => !big.includes(f));
    const said = [...big.map((f) => `${f.name}: over ${MAX_MB} MB.`), ...(ok.length > room ? [`At most ${MAX_FILES} files. The rest were left out.`] : [])];
    setProblems(said);
    if (ok.length === 0 || room <= 0) return;
    setReading(true);
    onReading(true);
    const r = await readFiles(ok.slice(0, room));
    setReading(false);
    onReading(false);
    if (!r.ok) return setProblems([...said, r.message]);
    onChange((now) => [...now, ...r.data.files].slice(0, MAX_FILES));
    setProblems([...said, ...r.data.failed.map((f) => `${f.name}: ${f.reason}`)]);
  };

  return (
    <div data-testid="live-files">
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" icon={reading ? <Loader2 size={14} className="animate-spin" /> : <Paperclip size={14} />} disabled={disabled || reading || files.length >= MAX_FILES} onClick={() => input.current?.click()}>
          {reading ? 'Reading…' : 'Add files'}
        </Button>
        <span className="text-[12.5px] text-muted">PDF, Word, PowerPoint, Excel or text. Up to {MAX_FILES}, {MAX_MB} MB each.</span>
        <input ref={input} type="file" multiple accept={ACCEPT} className="hidden" aria-label="Add files" data-testid="live-file-input" onChange={(e) => void take(e.target.files)} />
      </div>
      {files.length > 0 && (
        <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
          {files.map((f) => (
            <li key={f.name} className="flex items-center gap-2.5 px-3 py-2 text-[13px]">
              <FileText size={14} className="shrink-0 text-muted" aria-hidden="true" />
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-ink">{f.name}</span><span className="block text-[12px] text-muted">{about(f)}</span></span>
              <button type="button" className="rounded p-1 text-muted hover:text-ink" aria-label={`Remove ${f.name}`} disabled={disabled} onClick={() => onChange((now) => now.filter((x) => x !== f))}><X size={14} /></button>
            </li>
          ))}
        </ul>
      )}
      {problems.length > 0 && <div className="mt-2 space-y-1">{problems.map((p) => <Problem key={p}>{p}</Problem>)}</div>}
    </div>
  );
}
