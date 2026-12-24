import { Download, Loader2 } from 'lucide-react';
import { useState } from 'react';
import type { Artifact } from '../../../domain/types';
import { downloadDoc, type FileFormat } from '../../../integrations/floorApi';
import { useActions } from '../../../store/hooks';
import { Button } from '../../../ui/Button';

const WORD: Record<FileFormat, string> = { docx: 'Word', md: 'Markdown', html: 'HTML' };

/** The document as a file, to send on or keep. The sign-in goes along, which a plain link could not do. */
export function DownloadButtons({ requestId, artifact }: { requestId: string; artifact: Artifact }) {
  const { toast } = useActions();
  const [busy, setBusy] = useState<FileFormat | null>(null);
  const formats: FileFormat[] = artifact.format === 'html' ? ['html'] : ['docx', 'md'];
  const get = async (format: FileFormat): Promise<void> => {
    setBusy(format);
    const r = await downloadDoc(requestId, artifact.id, format);
    setBusy(null);
    if (!r.ok) return toast({ tone: 'warn', title: 'It could not be downloaded', body: r.message });
    const url = URL.createObjectURL(r.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${requestId}-${artifact.kind.replace(/_/g, '-')}-${artifact.version}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <>
      {formats.map((f) => (
        <Button key={f} size="sm" variant="ghost" disabled={busy !== null} icon={busy === f ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} onClick={() => void get(f)}>
          {WORD[f]}
        </Button>
      ))}
    </>
  );
}
