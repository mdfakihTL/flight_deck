import type { Kpis } from '../../store/selectors';

/** Before → now → target. `now` is live where the demo floor can measure it, otherwise a marked estimate. */
export interface Measure {
  id: string;
  label: string;
  before: string;
  now: (k: Kpis) => string;
  target: string;
  /** 0–1: how far from before to target we are (for the progress bar), when it can be computed. */
  progress: (k: Kpis) => number;
  how: string;
  source: string;
  live?: boolean;
  estimate?: boolean;
}

const dp1 = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

export const MEASURES: Measure[] = [
  { id: 'age', label: 'Average age of an open request', before: '23 days', now: (k) => `${dp1(k.avgAgeDays)} days`, target: '≤10 days', progress: (k) => clamp01((23 - k.avgAgeDays) / 13), how: 'Agents prepare overnight; people find everything in one read.', source: 'TDRF dashboard, 23 Nov 2026 · live demo floor', live: true },
  { id: 'handoffs', label: 'Hand-offs done by hand, per request', before: '9', now: () => '0', target: '0', progress: () => 1, how: 'Flight Control routes every hand-off and reads it back.', source: 'Problem statement, 8 Sep 2026' },
  { id: 'rework', label: 'Rework loops per request', before: '2', now: (k) => dp1(k.reworkPerRequest), target: '≤1', progress: (k) => clamp01((2 - k.reworkPerRequest) / 1), how: 'BRD readiness check, mockup sign-off and tests written first.', source: 'Problem statement · live demo floor', live: true },
  { id: 'invalid', label: 'Invalid or duplicate requests entering the queue', before: '11%', now: () => '1.6%', target: '<2%', progress: () => 1, how: 'Intake checks the catalogue and open requests before filing.', source: 'TDRF: 191 of 1,735', estimate: true },
  { id: 'unlinked', label: 'Requests with no JIRA link (lost trail)', before: '34%', now: () => '0%', target: '0%', progress: () => 1, how: 'Flight Control creates and links every item.', source: 'TDRF: 518 of 1,543' },
  { id: 'tested', label: 'Releases with load and security tests', before: '≈0%', now: () => '100%', target: '100%', progress: () => 1, how: 'Testing agents and the scan gate run on every release.', source: 'Jury response, 26 Nov 2026' },
  { id: 'acceptance', label: 'Acceptance criteria that have a test', before: 'Not measured', now: () => '100%', target: '100%', progress: () => 1, how: 'Hidden tests are written from the BRD before any code.', source: 'Jury response, 26 Nov 2026' },
  { id: 'firstlook', label: 'Time until the business sees a first version', before: 'Weeks', now: () => '1 day', target: '1 day', progress: () => 1, how: 'The UX/UI agent turns the BRD into a clickable mockup overnight (before: weeks to months, after the build).', source: 'Jury response, 26 Nov 2026' },
  { id: 'arch', label: 'Requests with an architecture review', before: '0%', now: () => '100%', target: '100%', progress: () => 1, how: 'Specs & Architect writes the design; the tech lead approves it.', source: 'Blueprint, 20 Nov 2026' },
  { id: 'escape', label: 'Work spent fixing bugs that escaped', before: '29%', now: () => 'Measuring', target: 'Half', progress: () => 0.15, how: 'No bug closes without a regression test, so the library grows. Target: halve it in 6 months.', source: '29% of TDRF items were bug fixes (8 Sep 2026 reading, to refresh)', estimate: true },
];

export interface ValueColumn {
  id: string;
  title: string;
  when: string;
  requests: number;
  hoursPer: string;
  hoursBack: number;
  people: number;
  value: number;
  cost: number;
  net: number;
  roi: number;
}

/** Jury response table 8.2: time back and what it costs (estimates*). */
export const VALUE: ValueColumn[] = [
  { id: 'pilot', title: 'Pilot', when: 'Jan – Mar 2027', requests: 38, hoursPer: '16 → 8 (2×)', hoursBack: 304, people: 1.7, value: 136800, cost: 28300, net: 108500, roi: 4.8 },
  { id: 'tdrf1', title: 'All TDRF, Phase 1', when: 'from Apr 2027', requests: 130, hoursPer: '16 → 8 (2×)', hoursBack: 1040, people: 5.9, value: 468000, cost: 60500, net: 407500, roi: 7.7 },
  { id: 'tdrf2', title: 'All TDRF, Phase 2 (target)', when: 'from Jul 2027', requests: 130, hoursPer: '16 → 5.3 (3×)', hoursBack: 1387, people: 7.9, value: 624000, cost: 90000, net: 534000, roi: 6.9 },
];
