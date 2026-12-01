import type { Channel, Priority } from '../../../domain/types';

export interface CaptureExample {
  id: string;
  label: string;
  text: string;
  channel: Channel;
  priority: Priority;
  projects: string[];
}

/** One click fills the form, so a presenter can show each path Intake takes. */
export const EXAMPLES: CaptureExample[] = [
  {
    id: 'three',
    label: '3 needs in one message',
    text: 'Hi! Three things: 1) show the batch code on the attendance report 2) can learners download the fee receipt again? 3) counsellors want to mark a lead as call later',
    channel: 'gchat',
    priority: 'normal',
    projects: ['lms_portal', 'crm_portal'],
  },
  {
    id: 'bug',
    label: 'A bug',
    text: 'The refund status page is broken on mobile: the stages overlap and the Track button does nothing.',
    channel: 'email',
    priority: 'high',
    projects: ['lms_portal'],
  },
  {
    id: 'question',
    label: 'A question',
    text: 'Where can learners download their fee receipt?',
    channel: 'gchat',
    priority: 'low',
    projects: [],
  },
  {
    id: 'pii',
    label: 'With a phone number',
    text: 'Please add a holiday calendar to the LMS so learners stop calling us. Example learner: Rahul, 98765 43210, roll no: EN2026A118.',
    channel: 'email',
    priority: 'normal',
    projects: ['lms_portal'],
  },
];
