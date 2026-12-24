import { useEffect, useState } from 'react';
import { DEMO_DATA } from '../../../config/demoData';
import type { Artifact } from '../../../domain/types';
import { loadDoc } from '../../../integrations/floorApi';

export type ArtifactText = { status: 'ready'; body: string } | { status: 'loading' } | { status: 'failed'; reason: string };

/** What is in one artifact. The demo carries it along; the real floor sends it when somebody opens it. */
export function useArtifactBody(requestId: string, artifact: Artifact | undefined, visible: boolean, seat: string): ArtifactText {
  const [got, setGot] = useState<ArtifactText>({ status: 'loading' });
  const id = artifact?.id;
  useEffect(() => {
    if (DEMO_DATA || !id || !visible) return undefined;
    const out = new AbortController();
    setGot({ status: 'loading' });
    void loadDoc(requestId, id, out.signal).then((r) => {
      if (!out.signal.aborted) setGot(r.ok ? { status: 'ready', body: r.data.body } : { status: 'failed', reason: r.message });
    });
    return () => out.abort();
  }, [requestId, id, visible, seat]);
  return DEMO_DATA ? { status: 'ready', body: artifact?.body ?? artifact?.preview ?? '' } : got;
}
