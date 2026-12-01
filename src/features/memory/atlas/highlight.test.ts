import { describe, expect, it } from 'vitest';
import { KG_IDS, SEED_GRAPH } from '../../../domain/graph/seed';
import { askCallers, askEndpointImpl, askSimilar, askTable, askTestsFor, askWhoWrites, edgeKey, neighbours, packHighlight } from './highlight';
import { computeLayout } from './layout';

const g = SEED_GRAPH;

describe('Atlas questions', () => {
  it('who_writes lights the blast radius as a warning', () => {
    const a = askWhoWrites(g, KG_IDS.dueAt, KG_IDS.schedule);
    expect(a.writers.map((w) => w.name).sort()).toEqual(['ActivityImportJob.run', 'LeadReminderService.schedule']);
    expect(a.highlight.nodes.has(KG_IDS.importJob)).toBe(true);
    expect(Array.from(a.highlight.risk).some((k) => k.startsWith(KG_IDS.importJob))).toBe(true);
    expect(Array.from(a.highlight.risk).some((k) => k.startsWith(KG_IDS.schedule))).toBe(false);
  });

  it('tests_for respects the wall for the build lane', () => {
    expect(askTestsFor(g, KG_IDS.schedule, 'build')).toMatchObject({ hiddenCount: 1 });
    expect(askTestsFor(g, KG_IDS.schedule, 'build').visible).toHaveLength(1);
    expect(askTestsFor(g, KG_IDS.schedule, 'test').visible).toHaveLength(2);
  });

  it('endpoint_impl walks the call chain to the tables', () => {
    const a = askEndpointImpl(g, KG_IDS.remindersEndpoint);
    expect(a.chain).toEqual(['POST /leads/{id}/reminders', 'LeadReminderController.create', 'LeadReminderService.schedule', 'ActivityService.log']);
    expect(a.tables.sort()).toEqual(['lead_activities', 'leads']);
  });

  it('get_table, callers_of and similar_feature', () => {
    expect(askTable(g, KG_IDS.activitiesTable).columns.map((c) => c.name)).toContain('lead_activities.due_at');
    expect(askCallers(g, 'crm:dev:symbol:ActivityService.log').callers.map((c) => c.name).sort()).toEqual(['LeadNoteService.add', 'LeadReminderService.schedule']);
    const s = askSimilar(g, KG_IDS.schedule);
    expect(s.similar.map((x) => x.name)).toEqual(['LeadNoteService.add']);
    expect(s.feature?.status).toBe('proposed');
    expect(askSimilar(g, KG_IDS.importJob).similar).toEqual([]);
  });

  it('the context pack highlight includes the other writer as risk', () => {
    const h = packHighlight(g, KG_IDS.remindersEndpoint);
    expect(h.nodes.has(KG_IDS.importJob)).toBe(true);
    expect(h.risk.size).toBeGreaterThan(0);
  });

  it('neighbours and edge keys', () => {
    const n = neighbours(g, KG_IDS.dueAt);
    expect(n.nodes.has(KG_IDS.activitiesTable)).toBe(true);
    expect(edgeKey({ src: 'a', type: 'CALLS', dst: 'b' })).toBe('a|CALLS|b');
  });
});

describe('Atlas layout', () => {
  it('places every node once, deterministically, and caches', () => {
    const a = computeLayout(g);
    expect(Object.keys(a.pos)).toHaveLength(g.nodes.length);
    expect(computeLayout(g)).toBe(a);
    const copy = { nodes: [...g.nodes], edges: [...g.edges] };
    const b = computeLayout(copy);
    expect(b.pos[KG_IDS.dueAt].x).toBeCloseTo(a.pos[KG_IDS.dueAt].x, 6);
    expect(a.width).toBeGreaterThan(200);
    for (const p of Object.values(a.pos)) {
      expect(Number.isFinite(p.x)).toBe(true);
      expect(Number.isFinite(p.y)).toBe(true);
    }
  });
});
