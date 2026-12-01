import type { AgentDraft } from '../draft';
import type { FloorIds } from '../useFloor';

export interface StepProps {
  draft: AgentDraft;
  /** Immutable update of the draft. */
  update: (fn: (d: AgentDraft) => AgentDraft) => void;
  floor: FloorIds;
}

/** The team’s bot whisperers and owners, as named on the seed agents. */
export const TEAM_OWNERS = ['Mohammed', 'Sachin', 'Nikhil', 'Raj', 'Swen', 'Hrithik', 'Yash', 'Dhruv', 'Rani', 'Dharmesh'];
