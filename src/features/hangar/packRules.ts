import type { Lane } from '../../domain/types';

export interface PackItem {
  id: string;
  plain: string;
  /** Lanes that may NOT have it, with the wall's reason. */
  lockedFor?: { lanes: Lane[]; reason: string };
}

/** Context-pack items an agent can be given (walls lock some per lane). */
export const PACK_DOCS: PackItem[] = [
  { id: 'Feature catalogue', plain: 'Every feature that already exists, with how to use it.' },
  { id: 'Code map (files it touches)', plain: 'Classes, calls, routes and tests for the files in the job.' },
  { id: 'Project graph: 2 steps out', plain: 'The neighbourhood of the endpoint and tables the spec names.' },
  { id: 'Table cards', plain: 'Human-approved meaning of each core table: units, timezones, rules.' },
  { id: 'Past specs and decisions', plain: 'How similar things were specified and why.' },
  { id: 'DevOps standards', plain: 'Branches, Dockerfiles, /health, scan gates, the 18-item checklist.' },
  { id: 'Acceptance criteria', plain: 'Given / When / Then for every need. Visible to every lane.' },
  {
    id: 'Hidden acceptance tests',
    plain: 'Tests QA’s agent writes from the BRD before code.',
    lockedFor: { lanes: ['business', 'build', 'uat', 'platform'], reason: 'Only the test lane holds the hidden tests, or code could be written just to pass them.' },
  },
  {
    id: 'Coding agent prompts',
    plain: 'How the Coding agent reasoned on a build.',
    lockedFor: { lanes: ['business', 'test', 'uat'], reason: 'Testers judge the result, not the builder’s reasoning.' },
  },
  { id: 'Approved mockups', plain: 'The clickable mockup the requester signed off.' },
  { id: 'Test suites', plain: 'Unit, regression and load suites in the repo.' },
  { id: 'Load baselines', plain: 'Response times to stay within at 2× normal traffic.' },
  { id: 'Release ledger', plain: 'One row per release: keys, commit, image, migration, flags.' },
  { id: 'University checklists', plain: 'What each university and course needs in an enrolment file.' },
];

export const LANE_HIDDEN: Record<Lane, string> = {
  business: 'Code diffs and the Coding agent’s prompts never reach this pack; business lanes see finished work.',
  build: 'Hidden acceptance tests are filtered out of this pack, even from the project graph.',
  test: 'The Coding agent’s prompts and reasoning are never in this pack.',
  uat: 'Only the UAT build and plain-language scenarios. No code, no test internals.',
  platform: 'Configuration, logs and summaries only. Never personal data or secrets.',
};

export function isPackLocked(id: string, lane: Lane): boolean {
  return PACK_DOCS.find((p) => p.id === id)?.lockedFor?.lanes.includes(lane) ?? false;
}

/** Drop pack items the lane may not hold. */
export function allowedPack(pack: readonly string[], lane: Lane): string[] {
  return pack.filter((id) => !isPackLocked(id, lane));
}
