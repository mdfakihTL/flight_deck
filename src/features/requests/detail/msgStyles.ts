import {
  Activity, ArrowRightLeft, Check, CheckCheck, CircleCheckBig, CircleHelp, Gavel, PauseCircle, PencilLine, PlayCircle, Repeat2, Siren, StickyNote, Terminal,
  type LucideIcon,
} from 'lucide-react';
import type { MsgType } from '../../../domain/types';

export interface MsgStyle {
  label: string;
  icon: LucideIcon;
  color: string;
  /** Plain explanation shown on hover. */
  plain: string;
}

/** The readback protocol's message types, in plain words (Blueprint: 10 message types + people's decisions). */
export const MSG: Record<MsgType, MsgStyle> = {
  HANDOFF: { label: 'Hand-off', icon: ArrowRightLeft, color: 'var(--fc)', plain: 'Flight Control gives a task to an agent: inputs with exact versions, acceptance criteria and the fence.' },
  READBACK: { label: 'Read back', icon: Repeat2, color: 'var(--agent)', plain: 'The agent repeats the task in its own words before acting, like a pilot reading back a clearance.' },
  CONFIRM: { label: 'Confirmed', icon: CheckCheck, color: 'var(--good)', plain: 'Flight Control compared the readback field by field. It matches: go.' },
  CORRECT: { label: 'Corrected', icon: PencilLine, color: 'var(--warn)', plain: 'A field didn’t match. The agent must read back again.' },
  UNABLE: { label: 'Question', icon: CircleHelp, color: 'var(--serious)', plain: 'The agent asks a named person instead of guessing. The request waits.' },
  WORKING: { label: 'Heartbeat', icon: Activity, color: 'var(--faint)', plain: 'A sign of life with progress. Silence for 15 minutes is treated as a problem.' },
  DONE: { label: 'Done', icon: CircleCheckBig, color: 'var(--good)', plain: 'Outputs, versions and evidence handed back.' },
  ACK: { label: 'Acknowledged', icon: Check, color: 'var(--fc)', plain: 'Flight Control moved the status and opened the next step.' },
  HOLD: { label: 'On hold', icon: PauseCircle, color: 'var(--warn)', plain: 'Paused by a person, a budget rule or an approval it waits for.' },
  RESUME: { label: 'Resumed', icon: PlayCircle, color: 'var(--good)', plain: 'Carried on from where it stopped.' },
  ESCALATE: { label: 'Escalated', icon: Siren, color: 'var(--bad)', plain: 'A timer ran out or a readback failed twice: a person is called in.' },
  DECISION: { label: 'Decision', icon: Gavel, color: 'var(--person)', plain: 'A person decided at a gate or answered a question.' },
  COMMAND: { label: 'Command', icon: Terminal, color: 'var(--person)', plain: 'A person typed a command, like /agent build or /confirm.' },
  NOTE: { label: 'Note', icon: StickyNote, color: 'var(--faint)', plain: 'Context for the record.' },
};

export type MsgGroup = 'all' | 'handoffs' | 'people' | 'work' | 'questions';

export const GROUPS: { id: MsgGroup; label: string; types: MsgType[] }[] = [
  { id: 'all', label: 'Everything', types: [] },
  { id: 'handoffs', label: 'Hand-offs & readbacks', types: ['HANDOFF', 'READBACK', 'CONFIRM', 'CORRECT', 'ACK'] },
  { id: 'people', label: 'People', types: ['DECISION', 'COMMAND', 'HOLD', 'RESUME'] },
  { id: 'work', label: 'Work done', types: ['DONE', 'WORKING'] },
  { id: 'questions', label: 'Questions', types: ['UNABLE', 'ESCALATE'] },
];
