import { ArrowLeft, FileUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { eraPhase } from '../../domain/era';
import type { Agent } from '../../domain/types';
import { useActions, useEra } from '../../store/hooks';
import { useStore } from '../../store/useStore';
import { LinkButton } from '../../ui/Button';
import { PageHeader } from '../../ui/Layout';
import { FieldReference } from './FieldReference';
import { copyText, downloadText, readCardFile } from './files';
import { ImportEditor } from './ImportEditor';
import { acceptedExtensions, detectFormat, formatById, parseImport } from './importFormats';
import { ImportResultPanel } from './ImportResultPanel';
import { SuccessPanel } from './SuccessPanel';
import { useFloorIds } from './useFloor';

export function ImportCardPage() {
  const floor = useFloorIds();
  const actions = useActions();
  const era = useEra();
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState<string | undefined>();
  const [pinned, setPinned] = useState('auto');
  const [fileError, setFileError] = useState<string | null>(null);
  const [added, setAdded] = useState<Agent | null>(null);

  const format = pinned === 'auto' ? detectFormat(text, fileName) : formatById(pinned);
  const result = useMemo(() => parseImport(format, text, floor.ctx), [format, text, floor.ctx]);
  const status = !text.trim()
    ? { tone: 'idle' as const, text: 'Nothing pasted yet.' }
    : result.ok
      ? { tone: 'ok' as const, text: `Valid ${format.label} · ${result.agent.name}` }
      : { tone: 'bad' as const, text: `${result.errors.length} thing${result.errors.length === 1 ? '' : 's'} to fix` };

  const onText = (t: string, name?: string) => {
    setText(t);
    setFileName(name);
    setFileError(null);
  };
  const onFile = async (file: File) => {
    try {
      onText(await readCardFile(file, acceptedExtensions()), file.name);
    } catch (err: unknown) {
      setFileError(err instanceof Error ? err.message : 'That file could not be read.');
    }
  };
  const onImport = () => {
    if (!result.ok) return;
    const phase = Math.min(3, eraPhase(era)) as 1 | 2 | 3;
    const agent: Agent = { ...result.agent, phase, createdAt: useStore.getState().sim.now };
    if (actions.addAgent(agent, result.newSubagents.map((s) => ({ ...s, phase })))) setAdded(agent);
  };

  return (
    <>
      <PageHeader
        eyebrow="Hangar · Import"
        icon={<FileUp size={14} />}
        title="Import an agent card"
        lede="Every bot whisperer describes their agent in one card. Paste it here or upload the .json; FlightDeck checks it and adds the agent as a draft."
        actions={
          <LinkButton to="/hangar" variant="ghost" icon={<ArrowLeft size={15} />}>
            Back to the builder
          </LinkButton>
        }
      />
      {added ? (
        <SuccessPanel
          agent={added}
          imported
          onAnother={() => {
            setAdded(null);
            onText('');
          }}
        />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 space-y-6">
            <ImportEditor
              text={text}
              onText={onText}
              format={format}
              pinned={pinned}
              onPin={setPinned}
              onFile={(f) => void onFile(f)}
              onExample={() => onText((pinned === 'auto' ? formatById('card') : format).template.text)}
              onDownloadTemplate={() => downloadText(format.template.filename, format.template.text, format.language === 'json' ? 'application/json' : 'text/plain')}
              onCopy={() =>
                void copyText(text).then((ok) => actions.toast(ok ? { tone: 'good', title: 'Copied' } : { tone: 'warn', title: 'The browser blocked copying' }))
              }
              fileError={fileError}
              status={status}
            />
            <div className="hidden xl:block">
              <FieldReference />
            </div>
          </div>
          <aside className="min-w-0 self-start xl:sticky xl:top-24">
            <ImportResultPanel result={result} floorSubs={floor.subagents} onImport={onImport} />
          </aside>
          <div className="xl:hidden">
            <FieldReference />
          </div>
        </div>
      )}
    </>
  );
}
