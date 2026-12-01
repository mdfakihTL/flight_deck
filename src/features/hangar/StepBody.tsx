import type { DraftCheck } from './draft';
import { BrainStep } from './steps/BrainStep';
import { BudgetStep } from './steps/BudgetStep';
import { CrewStep } from './steps/CrewStep';
import { IdentityStep } from './steps/IdentityStep';
import { KnowledgeStep } from './steps/KnowledgeStep';
import { LaneStep } from './steps/LaneStep';
import { PermissionsStep } from './steps/PermissionsStep';
import { ReviewStep } from './steps/ReviewStep';
import { StartStep } from './steps/StartStep';
import type { StepProps } from './steps/types';
import type { StepId } from './Stepper';

interface StepBodyProps extends StepProps {
  step: StepId;
  check: DraftCheck;
  onPicked: () => void;
  onAdd: () => void;
}

/** Picks the step component for the wizard. */
export function StepBody({ step, check, onPicked, onAdd, ...props }: StepBodyProps) {
  switch (step) {
    case 'start':
      return <StartStep {...props} onPicked={onPicked} />;
    case 'identity':
      return <IdentityStep {...props} />;
    case 'lane':
      return <LaneStep {...props} />;
    case 'brain':
      return <BrainStep {...props} />;
    case 'crew':
      return <CrewStep {...props} />;
    case 'knowledge':
      return <KnowledgeStep {...props} />;
    case 'permissions':
      return <PermissionsStep {...props} />;
    case 'budget':
      return <BudgetStep {...props} />;
    case 'review':
      return <ReviewStep {...props} check={check} onAdd={onAdd} />;
    default:
      return null;
  }
}
