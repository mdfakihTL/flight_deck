import { Plus, ShoppingBasket, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { LevelBadge } from '../../components/badges';
import { COMMANDS, commandById } from '../../data/commands';
import { batchFactors, scoreCatalogCommand, scoreCommand } from '../../domain/levels';
import { rupees } from '../../domain/format';
import { Button } from '../../ui/Button';
import { inputClass } from '../../ui/Controls';
import { FactorBars } from './FactorPicker';

interface Item {
  key: number;
  commandId: string;
  cost: number;
}

const START: Item[] = [
  { key: 1, commandId: 'redeploy_dev', cost: 4000 },
  { key: 2, commandId: 'restart_dev_service', cost: 4000 },
  { key: 3, commandId: 'load_test_uat', cost: 4000 },
];

/** "Can an agent split a big action into small ones?" No: the batch is scored as a whole. */
export function BatchBasket() {
  const [items, setItems] = useState<Item[]>(START);
  const [pick, setPick] = useState(COMMANDS[0].id);
  const { merged, whole, separate, total } = useMemo(() => {
    const cmds = items.map((i) => commandById(i.commandId)).filter((c): c is NonNullable<typeof c> => Boolean(c));
    const m = batchFactors(cmds.map((c) => c.factors), items.map((i) => i.cost));
    return {
      merged: m,
      whole: scoreCommand(m, { ownerList: cmds.some((c) => c.ownerList) }),
      separate: cmds.map((c) => scoreCatalogCommand(c).level),
      total: items.reduce((s, i) => s + i.cost, 0),
    };
  }, [items]);
  const highestAlone = separate.length ? Math.max(...separate) : 0;
  return (
    <div className="rounded-3xl border border-line bg-surface p-5 shadow-card">
      <div className="mb-1 flex items-center gap-2 font-display text-[18px] font-bold text-ink">
        <ShoppingBasket size={19} className="text-accent" /> Try to split a big action
      </div>
      <p className="mb-4 text-[13px] text-muted">Three small jobs at ₹4,000 each look harmless one by one. Flight Control scores them together: the highest of each factor, and the costs added up.</p>
      <ul className="space-y-2">
        {items.map((i) => {
          const cmd = commandById(i.commandId);
          if (!cmd) return null;
          return (
            <li key={i.key} className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2">
              <LevelBadge level={scoreCatalogCommand(cmd).level} />
              <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-ink">{cmd.label}</span>
              <label className="flex items-center gap-1.5 text-[12.5px] text-muted">
                Cost ₹
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={i.cost}
                  aria-label={`Cost of ${cmd.label} in rupees`}
                  onChange={(e) => setItems((list) => list.map((x) => (x.key === i.key ? { ...x, cost: Math.max(0, Number(e.target.value) || 0) } : x)))}
                  className={`${inputClass} w-24 py-1`}
                />
              </label>
              <button type="button" aria-label={`Remove ${cmd.label}`} onClick={() => setItems((list) => list.filter((x) => x.key !== i.key))} className="rounded-lg p-1.5 text-muted hover:bg-surface-3 hover:text-bad-ink">
                <Trash2 size={14} />
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <select className={`${inputClass} w-auto min-w-55 flex-1`} value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Command to add">
          {COMMANDS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <Button icon={<Plus size={15} />} onClick={() => setItems((list) => [...list, { key: Date.now(), commandId: pick, cost: 1000 }])}>
          Add to the batch
        </Button>
      </div>
      <div className="mt-4 grid gap-3 rounded-2xl border border-line bg-surface-2 p-4 sm:grid-cols-3">
        <div>
          <div className="text-[11.5px] font-bold uppercase tracking-widest text-faint">One by one</div>
          <div className="mt-1 flex items-center gap-2">
            <LevelBadge level={highestAlone as 0 | 1 | 2 | 3 | 4} /> <span className="text-[13px] text-ink-2">at most</span>
          </div>
        </div>
        <div>
          <div className="text-[11.5px] font-bold uppercase tracking-widest text-faint">As a batch · {rupees(total)}</div>
          <div className="mt-1 flex items-center gap-2">
            <LevelBadge level={whole.level} showName />
          </div>
        </div>
        <div>
          <div className="text-[11.5px] font-bold uppercase tracking-widest text-faint">Merged factors</div>
          <div className="mt-1">
            <FactorBars factors={merged} />
          </div>
        </div>
      </div>
      {whole.level > highestAlone && <p className="mt-2 text-[13px] font-semibold text-ink">Splitting doesn’t work: together they need L{whole.level}.</p>}
    </div>
  );
}
