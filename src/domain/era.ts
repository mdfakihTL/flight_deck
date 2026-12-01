import { istTime } from './time';
import type { Agent, DeptId, Era, EraInfo, IntegrationMode } from './types';

export const ERAS: EraInfo[] = [
  {
    id: 'pilot', phase: 1, label: 'Phase 1 · Tech pilot', short: 'Pilot', when: 'Jan – Mar 2027',
    startsAt: istTime(2027, 1, 18, 8, 50), mode: 'connected', agentsTarget: 7,
    summary: 'TDRF and JIRA stay the records. FlightDeck mirrors them, agents add notes, and every human change wins.',
  },
  {
    id: 'scale', phase: 2, label: 'Phase 2 · All of TDRF', short: 'Scale', when: 'Apr – Jun 2027',
    startsAt: istTime(2027, 4, 19, 8, 50), mode: 'synced', agentsTarget: 13,
    summary: 'FlightDeck becomes the main screen. Two-way sync keeps TDRF and JIRA up to date for anyone still using them.',
  },
  {
    id: 'company', phase: 3, label: 'Phase 3 · Other departments', short: 'Company', when: 'From Jul 2027',
    startsAt: istTime(2027, 7, 19, 8, 50), mode: 'synced', agentsTarget: 40,
    summary: 'Operations, Finance, Admissions, Student support and HR run their own pipelines with the same recipe.',
  },
  {
    id: 'unified', phase: 4, label: 'Phase 4 · One app', short: 'One app', when: '2028',
    startsAt: istTime(2028, 1, 17, 8, 50), mode: 'native', agentsTarget: 40,
    summary: 'The whole lifecycle lives in FlightDeck. TDRF and JIRA are read-only archives; every old key still opens.',
  },
];

export function eraInfo(era: Era): EraInfo {
  const e = ERAS.find((x) => x.id === era);
  if (!e) throw new Error(`Unknown era ${era}`);
  return e;
}

export function eraPhase(era: Era): 1 | 2 | 3 | 4 {
  return eraInfo(era).phase;
}

export function integrationMode(era: Era): IntegrationMode {
  return eraInfo(era).mode;
}

export function usesTdrf(era: Era): boolean {
  return integrationMode(era) !== 'native';
}

/** Agents whose roadmap phase has arrived are live in this era (unless switched off). */
export function agentActiveIn(agent: Pick<Agent, 'phase'>, era: Era): boolean {
  return agent.phase <= Math.min(3, eraPhase(era));
}

/** Departments that run their own agent pipeline in an era (all departments can raise requests). */
export function deptRunsOwnPipeline(dept: DeptId, era: Era): boolean {
  if (dept === 'tech') return true;
  return eraPhase(era) >= 3;
}

export interface ModeInfo {
  id: IntegrationMode;
  label: string;
  plain: string;
  recordOwner: string;
}

export const MODES: Record<IntegrationMode, ModeInfo> = {
  connected: { id: 'connected', label: 'Connected', plain: 'TDRF and JIRA are the records; FlightDeck reads them and adds Agent notes.', recordOwner: 'TDRF + JIRA' },
  synced: { id: 'synced', label: 'Two-way sync', plain: 'FlightDeck is the main screen; changes flow both ways.', recordOwner: 'FlightDeck, mirrored' },
  native: { id: 'native', label: 'One app', plain: 'FlightDeck owns the record; TDRF and JIRA are read-only archives.', recordOwner: 'FlightDeck' },
};

/** Migration path for retiring TDRF and JIRA without a big-bang switch (strangler pattern). */
export interface MigrationStage {
  id: string;
  era: Era;
  title: string;
  what: string;
  exitWhen: string;
}

export const MIGRATION: MigrationStage[] = [
  { id: 'm1', era: 'pilot', title: 'Connect', what: 'Listen to TDRF, JIRA and CodeCommit. Every item gets a case file. Agents add, never overwrite.', exitWhen: 'Every pilot request has a case file, and no hand-off is done by hand for 4 weeks.' },
  { id: 'm2', era: 'scale', title: 'Co-pilot', what: 'FlightDeck becomes the main screen with two-way sync. Gates, comments and statuses can be done in either place.', exitWhen: '90% of gate decisions happen in FlightDeck, and the TDRF and JIRA feature checklist is matched.' },
  { id: 'm3', era: 'company', title: 'Own the record', what: 'New requests and stories are created in FlightDeck first; TDRF and JIRA receive copies.', exitWhen: 'Other departments run in FlightDeck only; reports read from FlightDeck.' },
  { id: 'm4', era: 'unified', title: 'Retire', what: 'TDRF and JIRA become read-only archives. History is imported; old keys (TDRF-1042, LMS-311) still open the right case file.', exitWhen: 'Archive signed off by the Head of Tech and the TDRF owner.' },
];
