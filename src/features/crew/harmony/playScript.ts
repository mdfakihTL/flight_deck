import { GATE_INFO, STEPS } from '../../../domain/pipeline';
import type { Lane, StepId, StepKind } from '../../../domain/types';

/** One frame of "Play a request": a step of the pipeline, told in plain words (and protocol detail for Expert view). */
export interface PlayFrame {
  stepId: StepId;
  kind: StepKind;
  lane: Lane;
  /** Agents that light up (only those on the floor right now). */
  agents: string[];
  gate?: string;
  title: string;
  caption: string;
  tech: string;
}

export const PLAY_CASE = { key: 'TDRF-1042', title: 'Fee reminder 7 days before the due date' } as const;

const OUTPUTS: Partial<Record<StepId, string>> = {
  intake: 'candidates@v1',
  research: 'tdrf_item@v3',
  spec: 'brd@v3, mockup@v2, spec@v1, acceptance@v1, hidden_tests@v1 (test lane only), test_plan@v1',
  branch: 'feature/lms-311-fee-reminders, .pipeline/LMS-311/context.md',
  build: 'commits on the story branch, unit tests 14/14',
  test: 'test evidence, “how to check it” guide',
  release: 'rollback image retagged, release notes, smoke ✓',
};

const EXTRA: Partial<Record<StepId, string>> = {
  spec: ' At the same time, QA’s Testing agent writes hidden tests from the BRD, on its own side of the wall.',
  build: ' The Coding agent works only after the developer types /agent build and /confirm.',
  test: ' Bugs go back to Build; every loop is counted.',
};

export function buildFrames(liveAgentIds: Set<string>): PlayFrame[] {
  return STEPS.map((s) => {
    const agents = (s.agentIds ?? []).filter((id) => liveAgentIds.has(id));
    if (s.kind === 'gate' && s.gate) {
      const who = GATE_INFO[s.gate].who;
      return {
        stepId: s.id,
        kind: s.kind,
        lane: s.lane,
        agents: [],
        gate: s.gate,
        title: `${s.gate} · ${s.label}`,
        caption: `${who} decide${who.includes('+') ? '' : 's'}. ${s.plain} Agents wait: nothing moves on until a person says yes.`,
        tech: `gate: ${s.gate}\nsignatures: [${(s.signatures ?? []).map((g) => `${g.key} (${g.label})`).join(', ')}]\nrule: nobody approves their own work · L-level set by the system, never by the agent asking`,
      };
    }
    if (s.kind === 'auto') {
      return {
        stepId: s.id,
        kind: s.kind,
        lane: s.lane,
        agents: [],
        title: s.label,
        caption: `${s.plain}`,
        tech: 'ACK fc → requester (same channel they used) · case file closed · feature added to the graph catalogue · lessons wait for a tech lead',
      };
    }
    const names = agents.join(', ') || 'agent';
    return {
      stepId: s.id,
      kind: s.kind,
      lane: s.lane,
      agents,
      title: s.label,
      caption: `${s.plain}${EXTRA[s.id] ?? ''}`,
      tech: [
        `HANDOFF fc → ${names} · case: ${PLAY_CASE.key} · task: ${s.id} · inputs by exact version (never “latest”)`,
        `READBACK ${names} → fc · same fields in its own words · plan · will_not_do · questions`,
        'CONFIRM fc → agent · fields match (two bad readbacks go to a person)',
        `DONE ${names} → fc · outputs: [${OUTPUTS[s.id] ?? 'evidence'}] · ACK, next step opened`,
      ].join('\n'),
    };
  });
}

/** How long a frame stays on screen while playing (ms). */
export function frameDuration(f: PlayFrame): number {
  if (f.kind === 'agent') return 3800 + Math.max(0, f.agents.length - 1) * 400;
  if (f.kind === 'gate') return 3000;
  return 2600;
}
