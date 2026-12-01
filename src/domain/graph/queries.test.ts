import { describe, expect, it } from 'vitest';
import { contextPack, contextPackMarkdown, fenceCheck, liveGraph, neighborhood, testsFor, whoReads, whoWrites, whoWritesSql } from './queries';
import { KG_IDS, SEED_GRAPH } from './seed';

describe('project graph queries', () => {
  it('every edge points at nodes that exist', () => {
    const ids = new Set(SEED_GRAPH.nodes.map((n) => n.id));
    for (const e of SEED_GRAPH.edges) {
      expect(ids.has(e.src), e.src).toBe(true);
      expect(ids.has(e.dst), e.dst).toBe(true);
    }
  });

  it('answers “what else writes this column?” like the architecture page', () => {
    const names = whoWrites(SEED_GRAPH, KG_IDS.dueAt).map((n) => n.name).sort();
    expect(names).toEqual(['ActivityImportJob.run', 'LeadReminderService.schedule']);
    expect(whoReads(SEED_GRAPH, 'crm:dev:column:leads.owner_id').map((n) => n.name)).toEqual(['LeadReminderService.schedule']);
    expect(whoWritesSql(KG_IDS.dueAt)).toContain("w.type = 'WRITES'");
  });

  it('hides acceptance tests from the build lane (walls apply to the graph)', () => {
    const build = testsFor(SEED_GRAPH, KG_IDS.schedule, 'build');
    const test = testsFor(SEED_GRAPH, KG_IDS.schedule, 'test');
    expect(build.visible.map((n) => n.name)).toEqual(['LeadReminderServiceTest']);
    expect(build.hiddenCount).toBe(1);
    expect(test.visible).toHaveLength(2);
    expect(test.hiddenCount).toBe(0);
  });

  it('builds the CRM-231 context pack with the blast radius', () => {
    const pack = contextPack(SEED_GRAPH, KG_IDS.remindersEndpoint, 'build');
    expect(pack.edit.map((e) => e.symbol)).toEqual(expect.arrayContaining(['LeadReminderController.create', 'LeadReminderService.schedule']));
    expect(pack.tables.find((t) => t.table === 'lead_activities')?.access).toBe('WRITE');
    expect(pack.tables.find((t) => t.table === 'leads')?.access).toBe('READ');
    expect(pack.alsoWrites.map((a) => a.symbol)).toContain('ActivityImportJob.run');
    expect(pack.keepGreen).toContain('LeadReminderServiceTest');
    expect(pack.hiddenTests).toBe(1);
    expect(pack.fence.every((f) => f.exists)).toBe(true);
    const md = contextPackMarkdown(pack, '# graph');
    expect(md).toContain('Careful: also writes');
    expect(md).toContain('exist in the catalog ✓');
  });

  it('fence check flags names that are not in the catalog', () => {
    const r = fenceCheck(SEED_GRAPH, ['lead_activities.due_at', 'lead_activities.snoozed_until']);
    expect(r).toEqual([
      { name: 'lead_activities.due_at', exists: true },
      { name: 'lead_activities.snoozed_until', exists: false },
    ]);
  });

  it('walks two steps out and ignores retired rows', () => {
    const n = neighborhood(SEED_GRAPH, [KG_IDS.dueAt], 2);
    expect(n.nodes.some((x) => x.name === 'ActivityImportJob.run#3')).toBe(true);
    const retired = { ...SEED_GRAPH, nodes: SEED_GRAPH.nodes.map((x) => (x.id === KG_IDS.importJob ? { ...x, retired: true } : x)) };
    expect(whoWrites(retired, KG_IDS.dueAt).map((x) => x.name)).toEqual(['LeadReminderService.schedule']);
    expect(liveGraph(retired).nodes.length).toBe(SEED_GRAPH.nodes.length - 1);
  });
});
