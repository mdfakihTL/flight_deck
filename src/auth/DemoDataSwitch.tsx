import { useState } from 'react';
import { adoptDemoData, DEMO_DATA } from '../config/demoData';
import { Toggle } from '../ui/Controls';
import { saveDemoData } from './authApi';
import { useSuperAdmin } from './useAuth';

/** Super admin only: show or hide the made-up demo data for everyone. The server refuses anyone else. */
export function DemoDataSwitch() {
  const superAdmin = useSuperAdmin();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  if (!superAdmin) return null;

  const change = async (on: boolean): Promise<void> => {
    setBusy(true);
    setNote(null);
    const r = await saveDemoData(on);
    if (!r.ok) {
      setNote(r.message);
      setBusy(false);
      return;
    }
    // Stays busy while the page loads again in the new mode.
    if (adoptDemoData(r.data.settings.demoData)) return;
    setNote('Saved for everyone. This browser blocks saved settings, so it can’t switch its own view.');
    setBusy(false);
  };

  return (
    <div className="mx-2 mt-2 rounded-xl border border-line px-3 py-2.5" data-testid="demo-data-switch">
      <div className="flex items-center gap-3">
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-bold text-ink">Demo data</span>
          <span className="block text-[12px] text-muted">
            {DEMO_DATA ? 'On: every seat sees made-up requests, budgets and agents.' : 'Off: every seat sees real data only.'}
          </span>
        </span>
        <Toggle checked={DEMO_DATA} onChange={(on) => void change(on)} label="Demo data for everyone" disabled={busy} />
      </div>
      {busy && <p className="mt-1.5 text-[12px] text-muted" role="status">Switching for everyone…</p>}
      {note && <p className="mt-1.5 text-[12px] text-bad-ink" role="alert">{note}</p>}
    </div>
  );
}
