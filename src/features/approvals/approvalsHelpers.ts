import { CircleHelp, Coins, GraduationCap, Inbox, KeyRound, ListChecks, Table2, Terminal, type LucideIcon } from 'lucide-react';
import type { InboxItem, InboxKind } from '../../store/selectors';

export interface GroupInfo {
  kind: InboxKind;
  label: string;
  plain: string;
  icon: LucideIcon;
}

/** The morning list, grouped. Within a group the engine's order (due date first) is kept. */
export const GROUPS: GroupInfo[] = [
  { kind: 'pick', label: 'Pick what to take up', plain: 'H0: Intake split your message. Tick what you want.', icon: ListChecks },
  { kind: 'question', label: 'Questions from agents', plain: 'An agent asked instead of guessing. The request waits for your answer.', icon: CircleHelp },
  { kind: 'confirm', label: 'Waiting for your /confirm', plain: 'The Coding agent read back its plan. Nothing starts until you confirm.', icon: Terminal },
  { kind: 'gate', label: 'Gates', plain: 'H1–H6: a person decides before work moves on.', icon: Inbox },
  { kind: 'command', label: 'Approval keys', plain: 'L2–L4: an agent wants to do something risky. The riskier, the more senior the yes.', icon: KeyRound },
  { kind: 'topup', label: 'Budget top-ups', plain: 'A department is near its AI budget and asked for more.', icon: Coins },
  { kind: 'lesson', label: 'Lessons for every agent', plain: 'A lesson becomes a rule for all agents only after a tech lead says yes.', icon: GraduationCap },
  { kind: 'card', label: 'Table cards', plain: 'What a database table means, in words agents can follow.', icon: Table2 },
];

export function groupItems(items: InboxItem[]): { info: GroupInfo; items: InboxItem[] }[] {
  return GROUPS.map((info) => ({ info, items: items.filter((i) => i.kind === info.kind) })).filter((g) => g.items.length > 0);
}

/** Inbox ids carry the target: t-<dept>, l-<lessonId>, tc-<table>. */
export function targetOf(item: InboxItem): string {
  if (item.kind === 'topup') return item.id.slice(2);
  if (item.kind === 'lesson') return item.id.slice(2);
  if (item.kind === 'card') return item.id.slice(3);
  return item.requestId ?? item.commandId ?? item.id;
}
