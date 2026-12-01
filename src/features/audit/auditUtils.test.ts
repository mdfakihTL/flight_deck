import { describe, expect, it } from 'vitest';
import { buildScenario } from '../../data/scenario';
import type { AuditEntry } from '../../domain/types';
import { auditCounts, auditToCsv, csvCell, EMPTY_FILTER, filterAudit, isDecision, requestKeyIndex } from './auditUtils';

const e = (p: Partial<AuditEntry>): AuditEntry => ({ id: 'x', at: 0, actor: 'rohan', actorKind: 'person', action: 'H1 · Open it', result: 'ok', ...p });

describe('CSV export', () => {
  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('a, b')).toBe('"a, b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('two\nlines')).toBe('"two\nlines"');
    expect(csvCell(undefined)).toBe('');
    expect(csvCell(3)).toBe('3');
  });

  it('defuses spreadsheet formulas', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell('+1')).toBe("'+1");
    expect(csvCell('-2')).toBe("'-2");
    expect(csvCell('@cmd')).toBe("'@cmd");
  });

  it('writes a header and one row per entry', () => {
    const csv = auditToCsv([e({ target: 'TDRF-1042', level: 3, control: 'E1', detail: 'a, b' })], { rohan: 'Rohan Mehta' });
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe('time_iso,time_ist,actor_id,actor,actor_kind,role,action,target,level,result,control,detail');
    expect(lines[1]).toContain('Rohan Mehta');
    expect(lines[1]).toContain('L3');
    expect(lines[1].endsWith('"a, b"')).toBe(true);
  });
});

describe('filters and counts', () => {
  const rows = [
    e({ id: '1' }),
    e({ id: '2', actor: 'pii-shield', actorKind: 'system', action: 'Removed a phone number at intake', control: 'E1' }),
    e({ id: '3', actor: 'coding', actorKind: 'agent', action: 'Asked for drop_table', result: 'blocked', level: 3 }),
    e({ id: '4', action: 'Tried to sign H4', result: 'blocked' }),
  ];

  it('filters by actor, result, level, safeguards and text', () => {
    expect(filterAudit(rows, { ...EMPTY_FILTER, actor: 'agent' }, {}).map((x) => x.id)).toEqual(['3']);
    expect(filterAudit(rows, { ...EMPTY_FILTER, result: 'blocked' }, {}).map((x) => x.id)).toEqual(['3', '4']);
    expect(filterAudit(rows, { ...EMPTY_FILTER, level: '3' }, {}).map((x) => x.id)).toEqual(['3']);
    expect(filterAudit(rows, { ...EMPTY_FILTER, controlOnly: true }, {}).map((x) => x.id)).toEqual(['2']);
    expect(filterAudit(rows, { ...EMPTY_FILTER, query: 'PHONE' }, {}).map((x) => x.id)).toEqual(['2']);
    expect(filterAudit(rows, { ...EMPTY_FILTER, query: 'rohan mehta' }, { rohan: 'Rohan Mehta' }).map((x) => x.id)).toEqual(['1', '4']);
  });

  it('counts blocks, safeguards and people’s decisions', () => {
    const c = auditCounts(rows);
    expect(c).toMatchObject({ total: 4, blocked: 2, safeguards: 1, decisions: 1 });
    expect(c.byControl).toEqual([{ control: 'E1', count: 1 }]);
    expect(isDecision(e({ action: 'Turned the L4 key: IAM' }))).toBe(true);
    expect(isDecision(e({ actorKind: 'agent', action: 'Approved' }))).toBe(false);
  });

  it('indexes request keys, old keys and JIRA keys', () => {
    const sim = buildScenario('unified');
    const idx = requestKeyIndex(sim.requests);
    const r = sim.requests.find((x) => x.id === 'r-1036')!;
    expect(idx.get(r.key)).toBe('r-1036');
    expect(idx.get(r.legacyKey!)).toBe('r-1036');
    expect(idx.get('CRM-231')).toBe('r-1036');
  });
});
