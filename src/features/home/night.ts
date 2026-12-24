import { DAY, HOUR, isNight, istDayStart } from '../../domain/time';
import type { RequestItem } from '../../domain/types';

/** Real floor: what agents did from 6 PM to 9 AM, counted from the case files this seat may see. */
export interface Night {
  from: number;
  to: number;
  /** The night is still going on. */
  live: boolean;
  steps: number;
  messages: number;
}

const START_HOUR = 18;
const END_HOUR = 9;
const BY_AGENT = new Set(['DONE', 'READBACK', 'WORKING', 'UNABLE']);

/** The night that is going on, or the last one that ended. */
export function lastNight(requests: readonly RequestItem[], now: number): Night {
  const today = istDayStart(now);
  const evening = today + START_HOUR * HOUR;
  const live = isNight(now);
  const from = now >= evening ? evening : evening - DAY;
  const to = live ? now : from + DAY - START_HOUR * HOUR + END_HOUR * HOUR;
  const messages = requests.flatMap((r) => r.messages).filter((m) => m.at >= from && m.at < to);
  return { from, to, live, steps: messages.filter((m) => m.type === 'DONE').length, messages: messages.filter((m) => BY_AGENT.has(m.type) || m.from === 'fc').length };
}
