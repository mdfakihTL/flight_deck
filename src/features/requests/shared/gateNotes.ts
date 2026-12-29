import { stepById } from '../../../domain/pipeline';
import type { StepId } from '../../../domain/types';

/** What each choice at a gate means, and which ones need a few words. Pure. */

export const OPTION_PLAIN: Readonly<Record<string, string>> = {
  'Open it': 'The specs, the mockup and the tests are written next.',
  'Merge with existing': 'It joins a request that asks for the same thing.',
  'Close with a reason': 'It stops here, and the person who asked is told why.',
  Approve: 'Your signature is in. With both, the stories go to JIRA.',
  'Ask for changes': 'The agents write the next version with your words.',
  'Way B: /agent build': 'The Coding agent reads back what it will change and waits for your /confirm.',
  'Way A: I’ll build it': 'You build with your own AI assistant. The spec pack is in the branch.',
  'Approve and merge': 'The change goes in, and the Testing agent checks it.',
  'Request changes': 'It goes back to Build with your words.',
  Accept: 'It does what was asked.',
  'Found a problem': 'It goes back to Build with what you saw.',
  Release: 'Your yes to putting it live. The way back is written down first.',
  'Not yet': 'It stays accepted and ready.',
};

export interface NoteAsk {
  label: string;
  placeholder: string;
  needed: boolean;
  ok: (note: string) => boolean;
  /** Said while it is needed and not there. */
  missing: string;
}

const FREE: NoteAsk = { label: 'Note for the case file (optional)', placeholder: 'Add a note (optional)', needed: false, ok: () => true, missing: '' };
const why = (label: string, placeholder: string): NoteAsk => ({ label, placeholder, needed: true, ok: (n) => n.length >= 3, missing: 'Say it in a few words first.' });

/** The server asks for as much: "Good" is no reason. */
const REASON_LENGTH = 10;
const DESPITE_WARNINGS: NoteAsk = {
  label: 'Why can it be merged as it is?',
  placeholder: 'eg A trial with made-up data, nobody outside can open it',
  needed: true,
  ok: (n) => n.length >= REASON_LENGTH,
  missing: 'Say why in a sentence. It is kept with your approval.',
};

/** `strict`: on the real floor somebody works with these words next, so a no needs them. `warnings`: what the review is warned about. Null: nobody would read a note. */
export function noteFor(stepId: StepId, choice: string, strict: boolean, warnings = 0): NoteAsk | null {
  if (!strict) return FREE;
  if (stepId === 'h3') return null;
  if (stepId === 'h4' && warnings > 0 && choice === stepById('h4').options?.[0]) return DESPITE_WARNINGS;
  if (choice.startsWith('Merge')) return { label: 'Which request is it the same as?', placeholder: 'eg REQ-1001', needed: true, ok: (n) => /\bREQ-\d{1,9}\b/i.test(n), missing: 'Give the number of that request, eg REQ-1001.' };
  switch (choice) {
    case 'Close with a reason':
      return why('Why is it closed?', 'The person who asked reads this');
    case 'Ask for changes':
      return why('What should be different?', 'The agents work from your words');
    case 'Request changes':
      return why('What should change?', stepId === 'h4' ? 'Whoever builds it reads this' : 'Say what should change');
    case 'Found a problem':
      return why('What did you see?', 'What you did, what you expected, what happened');
    default:
      return FREE;
  }
}
