import { Copy, Download, Eraser, FileUp, Sparkles } from 'lucide-react';
import { useId, useRef } from 'react';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Segmented } from '../../ui/Controls';
import { cn } from '../../ui/cn';
import { acceptedExtensions, IMPORT_FORMATS, type ImportFormat } from './importFormats';

export interface ImportEditorProps {
  text: string;
  onText: (text: string, fileName?: string) => void;
  format: ImportFormat;
  /** 'auto' or a format id the person picked. */
  pinned: string;
  onPin: (id: string) => void;
  onFile: (file: File) => void;
  onExample: () => void;
  onDownloadTemplate: () => void;
  onCopy: () => void;
  fileError: string | null;
  status: { tone: 'idle' | 'ok' | 'bad'; text: string };
}

export function ImportEditor(p: ImportEditorProps) {
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const multi = IMPORT_FORMATS.length > 1;
  return (
    <div className="rounded-2xl border border-line bg-surface shadow-card">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
        <input
          ref={fileRef}
          type="file"
          className="sr-only"
          accept={acceptedExtensions().join(',')}
          aria-label="Upload an agent card file"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) p.onFile(f);
            e.target.value = '';
          }}
        />
        <Button variant="primary" size="sm" icon={<FileUp size={14} />} onClick={() => fileRef.current?.click()}>
          Upload a file
        </Button>
        <Button size="sm" icon={<Sparkles size={14} />} onClick={p.onExample}>
          Use the example card
        </Button>
        <Button size="sm" variant="ghost" icon={<Download size={14} />} onClick={p.onDownloadTemplate}>
          Download the template
        </Button>
        <Button size="sm" variant="ghost" icon={<Copy size={14} />} onClick={p.onCopy} disabled={!p.text}>
          Copy
        </Button>
        <Button size="sm" variant="ghost" icon={<Eraser size={14} />} onClick={() => p.onText('')} disabled={!p.text}>
          Clear
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-4 pt-3 text-[12.5px] text-muted">
        {multi ? (
          <Segmented<string>
            size="sm"
            label="Format"
            value={p.pinned}
            onChange={p.onPin}
            options={[{ value: 'auto', label: 'Detect' }, ...IMPORT_FORMATS.map((f) => ({ value: f.id, label: f.label }))]}
          />
        ) : (
          <Badge tone="accent">Format: {p.format.label}</Badge>
        )}
        <span>Agent cards (.json) and POA executor manifests (.toml) are both read.</span>
      </div>
      <label htmlFor={id} className="sr-only">
        Paste the agent card
      </label>
      <textarea
        id={id}
        value={p.text}
        onChange={(e) => p.onText(e.target.value)}
        spellCheck={false}
        placeholder={'Paste an agent card (JSON) or a POA manifest (TOML), or upload the file.\n\n{\n  "agent": { "id": "ux-reviewer", "name": "UX Reviewer", … },\n  …\n}'}
        className="mt-2 block h-85 w-full resize-y border-0 bg-transparent px-4 py-2 font-mono text-[12.5px] leading-relaxed text-ink placeholder:text-faint focus:outline-none"
      />
      <div className={cn('flex items-center gap-2 border-t border-line px-4 py-2.5 text-[12.5px] font-semibold', p.status.tone === 'ok' ? 'text-good-ink' : p.status.tone === 'bad' ? 'text-bad-ink' : 'text-muted')} role="status">
        <span className={cn('h-2 w-2 rounded-full', p.status.tone === 'ok' ? 'bg-good' : p.status.tone === 'bad' ? 'bg-bad' : 'bg-faint')} aria-hidden="true" />
        {p.fileError ?? p.status.text}
      </div>
    </div>
  );
}
