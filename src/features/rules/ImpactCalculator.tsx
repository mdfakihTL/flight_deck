import { Calculator, Info, Lightbulb } from 'lucide-react';
import { useMemo, useState } from 'react';
import { COMMANDS, commandById } from '../../data/commands';
import { FACTOR_ORDER, scoreCommand } from '../../domain/levels';
import type { Factors } from '../../domain/types';
import { Toggle, inputClass } from '../../ui/Controls';
import { cn } from '../../ui/cn';
import { BatchBasket } from './BatchBasket';
import { FactorPicker } from './FactorPicker';
import { LevelVerdict } from './LevelVerdict';

interface Preset {
  id: string;
  label: string;
  factors: Factors;
}

const f = (where: number, undo: number, data: number, reach: number, cost: number): Factors => ({ where, undo, data, reach, cost }) as Factors;

/** The jury response's three worked examples. */
const PRESETS: Preset[] = [
  { id: 'index', label: 'Add an index to the fees table in UAT', factors: f(2, 1, 1, 1, 0) },
  { id: 'rollback', label: 'Roll production back to yesterday’s image', factors: f(3, 1, 1, 2, 0) },
  { id: 'drop', label: 'Drop the column student_phone in production', factors: f(3, 3, 2, 2, 0) },
];

export function ImpactCalculator() {
  const [factors, setFactors] = useState<Factors>(PRESETS[0].factors);
  const [source, setSource] = useState<string>('preset:index');
  const [ownerList, setOwnerList] = useState(false);
  const [switchable, setSwitchable] = useState(false);
  const [switchedOn, setSwitchedOn] = useState(false);
  const [floor, setFloor] = useState<0 | 1 | 2 | 3 | 4 | undefined>(undefined);

  const result = useMemo(() => scoreCommand(factors, { ownerList, switchable, switchedOn, floor }), [factors, ownerList, switchable, switchedOn, floor]);

  const loadPreset = (p: Preset) => {
    setFactors(p.factors);
    setSource(`preset:${p.id}`);
    setOwnerList(false);
    setSwitchable(p.id === 'rollback');
    setSwitchedOn(false);
    setFloor(undefined);
  };
  const loadCommand = (id: string) => {
    const cmd = commandById(id);
    if (!cmd) return;
    setFactors(cmd.factors);
    setSource(`cmd:${id}`);
    setOwnerList(Boolean(cmd.ownerList));
    setSwitchable(Boolean(cmd.switchable));
    setSwitchedOn(false);
    setFloor(cmd.floor);
  };

  return (
    <div className="space-y-8">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-5 rounded-3xl border border-line bg-surface p-5 shadow-card">
          <div>
            <div className="mb-1 flex items-center gap-2 font-display text-[18px] font-bold text-ink">
              <Calculator size={19} className="text-accent" /> Score a command
            </div>
            <p className="text-[13px] text-muted">Pick a worked example or a catalogue command, then change any factor. The highest single factor sets the level; two factors at 3 make it L4.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => loadPreset(p)}
                aria-pressed={source === `preset:${p.id}`}
                className={cn('rounded-xl border px-3 py-2 text-left text-[13px] font-semibold transition-colors', source === `preset:${p.id}` ? 'border-accent bg-accent-soft text-ink' : 'border-line bg-surface-2 text-ink-2 hover:border-line-2')}
              >
                {p.label}
              </button>
            ))}
          </div>
          <label className="block">
            <span className="mb-1 block text-[13px] font-semibold text-ink-2">Or load a command from the catalogue</span>
            <select className={inputClass} value={source.startsWith('cmd:') ? source.slice(4) : ''} onChange={(e) => e.target.value && loadCommand(e.target.value)}>
              <option value="">Choose a command…</option>
              {COMMANDS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <div className="space-y-4">
            {FACTOR_ORDER.map((k) => (
              <FactorPicker key={k} factor={k} value={factors[k]} onChange={(v) => setFactors((cur) => ({ ...cur, [k]: v }))} />
            ))}
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-3 rounded-2xl border border-line bg-surface-2 p-4">
            <Toggle checked={ownerList} onChange={setOwnerList} label="On the owner list" showLabel />
            <Toggle checked={switchable} onChange={(v) => { setSwitchable(v); if (!v) setSwitchedOn(false); }} label="Can be switched on in advance" showLabel />
            <Toggle checked={switchedOn} onChange={setSwitchedOn} disabled={!switchable} label="Switched on now" showLabel tone="good" />
          </div>
        </div>
        <div className="space-y-3 xl:sticky xl:top-24 xl:self-start">
          <LevelVerdict result={result} />
          <div className="flex items-start gap-2.5 rounded-2xl border border-[color-mix(in_srgb,var(--memory)_40%,transparent)] bg-[color-mix(in_srgb,var(--memory)_7%,var(--surface))] p-4 text-[13px] text-ink-2">
            <Lightbulb size={16} className="mt-0.5 shrink-0 text-memory" />
            <span>
              <b className="text-ink">Gap filled.</b> The jury examples list “anything touching personal data” and “spend over ₹10,000” under L3, but their factor scores are 2. FlightDeck adds a floor: both always need at least L3.
            </span>
          </div>
          <p className="flex items-start gap-2 text-[12.5px] text-muted">
            <Info size={13} className="mt-0.5 shrink-0" /> An agent’s trust score never changes these answers.
          </p>
        </div>
      </div>
      <BatchBasket />
    </div>
  );
}
