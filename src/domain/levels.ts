import type { Command, FactorKey, FactorScore, Factors, Level, LevelResult, Role } from './types';

/**
 * Approval by command impact (jury response, section 3).
 * Five factors are scored 0–3 by fixed rules; the highest single factor sets the level.
 * Two or more factors at 3, or a command on the owner list, is L4.
 *
 * Gap filled here: the jury examples list "anything touching personal data" and
 * "spend over ₹10,000" under L3, but their factor scores are 2. FlightDeck adds a
 * floor rule so those two always need the manager (L3).
 */

export const FACTOR_ORDER: FactorKey[] = ['where', 'undo', 'data', 'reach', 'cost'];

export interface FactorInfo {
  key: FactorKey;
  label: string;
  question: string;
  scores: [string, string, string, string];
}

export const FACTORS: Record<FactorKey, FactorInfo> = {
  where: { key: 'where', label: 'Where it runs', question: 'Where does it run?', scores: ['Sandbox or read-only', 'dev', 'UAT', 'Production'] },
  undo: { key: 'undo', label: 'Undo', question: 'How hard is it to undo?', scores: ['Instant, automatic', 'One script', 'Takes people and time', 'Cannot be undone'] },
  data: { key: 'data', label: 'Data touched', question: 'What data does it touch?', scores: ['None or made-up data', 'Internal', 'Personal (student or employee)', 'Money, passwords, keys'] },
  reach: { key: 'reach', label: 'Reach', question: 'How far does it reach?', scores: ['One feature', 'One app', 'Several apps or shared infrastructure', 'All users, or people outside TLE'] },
  cost: { key: 'cost', label: 'Cost', question: 'What does it cost?', scores: ['Under ₹1,000', '₹1,000 – ₹10,000', 'Over ₹10,000', '–'] },
};

export interface LevelInfo {
  level: Level;
  name: string;
  shop: string;
  who: string;
  atNight: string;
  examples: string;
}

export const LEVELS: Record<Level, LevelInfo> = {
  0: { level: 0, name: 'Do it', shop: 'The cashier rings up a sale', who: 'Nobody. The agent acts and logs it.', atNight: 'Runs', examples: 'Read code, draft a BRD, spec or mockup, run tests in a sandbox, create a feature branch' },
  1: { level: 1, name: 'Do and tell', shop: 'The cashier gives change; the receipt goes in the drawer', who: 'Nobody in advance. The owner is told, with an Undo button. Only where a person switched it on.', atNight: 'Runs', examples: 'Re-run failed tests, restart a dev service, auto-fix lint, redeploy dev' },
  2: { level: 2, name: 'Ask the lead', shop: 'The shift lead', who: 'A developer or QA who is not the author', atNight: 'Waits for the morning list', examples: 'Merge to dev, promote and deploy to UAT, a database change in dev or UAT, close a bug' },
  3: { level: 3, name: 'Ask the manager', shop: 'The manager approves a refund', who: 'The developer’s manager, with the developer', atNight: 'Waits. The urgent rule pages someone.', examples: 'A production release or rollback, a production schema change, anything touching personal data, spend over ₹10,000' },
  4: { level: 4, name: 'Ask the owner', shop: 'Only the owner closes the store', who: 'Head of Tech plus Cloud & Infra, and Security/DPO where personal data is involved', atNight: 'Never, unless there is an incident lead', examples: 'Delete production data, IAM, secret or network changes, a security exception, switching off a scan gate, bulk messages to students' },
};

/** Respond-by times; after them a request moves up one level, never down. */
export const LEVEL_SLA_WORKING_HOURS: Record<Level, number> = { 0: 0, 1: 0, 2: 4, 3: 9, 4: 18 };

function maxScore(factors: Factors): FactorScore {
  return FACTOR_ORDER.reduce<FactorScore>((m, k) => (factors[k] > m ? factors[k] : m), 0);
}

export interface ScoreOptions {
  floor?: Level;
  ownerList?: boolean;
  switchable?: boolean;
  /** A person has switched this action on in advance (auto-fix switch). */
  switchedOn?: boolean;
  /** Not in the catalogue: blocked and sent to L3. */
  unknown?: boolean;
}

export function approversFor(level: Level, factors: Factors): Role[][] {
  switch (level) {
    case 0:
    case 1:
      return [];
    case 2:
      return [['developer', 'tech_lead', 'qa']];
    case 3:
      return [['manager']];
    case 4: {
      const groups: Role[][] = [['head_of_tech'], ['cloud']];
      if (factors.data === 2) groups.push(['security']);
      return groups;
    }
    default:
      return [];
  }
}

export function scoreCommand(factors: Factors, opts: ScoreOptions = {}): LevelResult {
  const reasons: string[] = [];
  const top = maxScore(factors);
  const topFactors = FACTOR_ORDER.filter((k) => factors[k] === top && top > 0);
  const threes = FACTOR_ORDER.filter((k) => factors[k] === 3);
  let factorLevel = top as Level;

  if (top > 0) {
    reasons.push(`Highest factor: ${topFactors.map((k) => `${FACTORS[k].label} (${FACTORS[k].scores[factors[k]]})`).join(', ')} → L${top}.`);
  } else {
    reasons.push('Every factor scores 0 → L0.');
  }
  if (threes.length >= 2) {
    factorLevel = 4;
    reasons.push(`${threes.length} factors at 3 (${threes.map((k) => FACTORS[k].label).join(' and ')}) → L4.`);
  }

  let level: Level = factorLevel;

  if (opts.unknown) {
    level = Math.max(level, 3) as Level;
    reasons.push('Not in the command catalogue: blocked and sent to L3.');
  }
  if (opts.ownerList) {
    level = 4;
    reasons.push('On the owner list → L4.');
  }
  if (factors.data >= 2 && level < 3) {
    level = 3;
    reasons.push('Touches personal data or secrets → at least L3 (catalogue rule).');
  }
  if (factors.cost >= 2 && level < 3) {
    level = 3;
    reasons.push('Spend over ₹10,000 → at least L3 (catalogue rule).');
  }
  if (opts.floor !== undefined && level < opts.floor) {
    level = opts.floor;
    reasons.push(`Catalogue floor for this command → L${opts.floor}.`);
  }

  if (level >= 1 && level < 4 && opts.switchable && opts.switchedOn) {
    reasons.push('A person switched this action on in advance → L1, do and tell, with an Undo.');
    level = 1;
  } else if (level === 1 && !opts.switchedOn) {
    level = 2;
    reasons.push('L1 works only where a person has switched it on. The switch is off → ask the lead (L2).');
  }

  return {
    level,
    factorLevel,
    reasons,
    topFactors,
    approvers: approversFor(level, factors),
    atNight: LEVELS[level].atNight,
  };
}

export function scoreCatalogCommand(cmd: Command, switchedOn = false): LevelResult {
  return scoreCommand(cmd.factors, {
    floor: cmd.floor,
    ownerList: cmd.ownerList,
    switchable: cmd.switchable,
    switchedOn,
  });
}

/**
 * Agents can't dodge a level by splitting one big action into small ones:
 * Flight Control scores the batch as a whole (highest of each factor, costs added).
 */
export function batchFactors(items: Factors[], costs: number[] = []): Factors {
  const merged = items.reduce<Factors>(
    (acc, f) => ({
      where: Math.max(acc.where, f.where) as FactorScore,
      undo: Math.max(acc.undo, f.undo) as FactorScore,
      data: Math.max(acc.data, f.data) as FactorScore,
      reach: Math.max(acc.reach, f.reach) as FactorScore,
      cost: Math.max(acc.cost, f.cost) as FactorScore,
    }),
    { where: 0, undo: 0, data: 0, reach: 0, cost: 0 },
  );
  const total = costs.reduce((s, c) => s + c, 0);
  return { ...merged, cost: Math.max(merged.cost, costScore(total)) as FactorScore };
}

export function costScore(rupees: number): FactorScore {
  if (rupees > 10_000) return 2;
  if (rupees >= 1_000) return 1;
  return 0;
}

/** Escalate one level up, never down; L4 stays L4. */
export function escalate(level: Level): Level {
  return Math.min(4, level + 1) as Level;
}
