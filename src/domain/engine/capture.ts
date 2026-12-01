import type { Candidate, CandidateTag, RequestKind } from '../types';

/**
 * Intake helpers. Redaction is plain code (control E1), never a model, so it works
 * whether or not a model follows instructions.
 */

export type PiiKind = 'aadhaar' | 'pan' | 'phone' | 'email' | 'roll';

export interface RedactionHit {
  kind: PiiKind;
  original: string;
  replacement: string;
}

const PII_LABEL: Record<PiiKind, string> = {
  aadhaar: 'Aadhaar number',
  pan: 'PAN',
  phone: 'phone number',
  email: 'outside email address',
  roll: 'roll / enrolment number',
};

export function piiLabel(kind: PiiKind): string {
  return PII_LABEL[kind];
}

const RULES: { kind: PiiKind; re: RegExp; replacement: string }[] = [
  { kind: 'aadhaar', re: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, replacement: '[Aadhaar removed]' },
  { kind: 'pan', re: /\b[A-Z]{5}\d{4}[A-Z]\b/g, replacement: '[PAN removed]' },
  { kind: 'phone', re: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g, replacement: '[phone removed]' },
  { kind: 'email', re: /\b[\w.+-]+@(?!teamleaseedtech\.com\b)[\w-]+(?:\.[\w-]+)+\b/gi, replacement: '[email removed]' },
  { kind: 'roll', re: /\b(?:roll|enrol(?:l)?ment)\s*(?:no\.?|number)?\s*[:#-]?\s*[A-Z0-9]{6,}\b/gi, replacement: '[roll no. removed]' },
];

export function redactPII(text: string): { text: string; hits: RedactionHit[] } {
  const hits: RedactionHit[] = [];
  let out = text;
  for (const rule of RULES) {
    out = out.replace(rule.re, (match) => {
      hits.push({ kind: rule.kind, original: match, replacement: rule.replacement });
      return rule.replacement;
    });
  }
  return { text: out, hits };
}

export function classify(text: string): RequestKind {
  const t = text.trim().toLowerCase();
  if (/\b(error|broken|not working|doesn'?t work|crash(es|ed)?|fails?|failing|bug|wrong total)\b/.test(t)) return 'bug';
  if (/^(how|where|what|when|can i|is there|do we|does)\b/.test(t) && t.endsWith('?') && !/\b(add|build|change|make|new)\b/.test(t)) return 'question';
  return 'change';
}

/** Split one message into separate needs: numbered items, bullets, "also", or lines. */
export function splitNeeds(text: string): string[] {
  const cleaned = text.replace(/\r/g, '').trim();
  const numbered = cleaned.split(/(?:^|\s|\n)(?:\d+[.)]|[-•*])\s+/).map((s) => s.trim()).filter((s) => s.length > 6);
  if (numbered.length > 1) return numbered.map(stripGreeting).filter(Boolean).slice(0, 5);
  const byAlso = cleaned.split(/\b(?:also|and also|another thing|plus)\b[,:]?/i).map((s) => s.trim()).filter((s) => s.length > 10);
  if (byAlso.length > 1) return byAlso.map(stripGreeting).filter(Boolean).slice(0, 5);
  const lines = cleaned.split(/\n+/).map((s) => s.trim()).filter((s) => s.length > 10);
  if (lines.length > 1) return lines.map(stripGreeting).filter(Boolean).slice(0, 5);
  return [stripGreeting(cleaned)].filter(Boolean);
}

function stripGreeting(s: string): string {
  return s
    .replace(/^(hi|hello|hey|dear)[^,.!:]*[,.!:]\s*/i, '')
    .replace(/^(a few|few|two|three|some) things[:,.]?\s*/i, '')
    .replace(/[,;]\s*$/, '')
    .trim();
}

interface KnownItem {
  words: string[];
  tag: CandidateTag;
  evidence: string;
}

/** What the feature catalogue and open requests already hold (demo knowledge). */
const KNOWN: KnownItem[] = [
  { words: ['receipt'], tag: 'exists', evidence: 'Already live since Oct 2026: Payments → Receipts → Download. Link sent to you.' },
  { words: ['snooze'], tag: 'requested', evidence: 'Already asked for: TDRF-1036 / CRM-231 “Let the lead owner snooze a reminder” (Priya Sharma). You can join it.' },
  { words: ['call later'], tag: 'requested', evidence: 'Very close to TDRF-1036 / CRM-231 (snooze a reminder). You can join it.' },
  { words: ['certificate'], tag: 'partly', evidence: 'Single certificate PDF is in review (LMS-298). Bulk download for a batch is new.' },
  { words: ['upload', 'document'], tag: 'requested', evidence: 'Open as TDRF-1051 “Bulk upload of enrolment documents”, waiting for triage.' },
  { words: ['reminder', 'fee'], tag: 'requested', evidence: 'Open as TDRF-1042 “Fee reminder 7 days before the due date”, waiting for spec approval.' },
  { words: ['refund'], tag: 'partly', evidence: 'Refund status page is in UAT (TDRF-1029). Email alerts on refund are new.' },
  { words: ['export'], tag: 'partly', evidence: 'Lead export to Excel is being built (TDRF-1047). Other exports are new.' },
];

export function tagNeed(need: string): { tag: CandidateTag; evidence: string } {
  const t = need.toLowerCase();
  const hit = KNOWN.find((k) => k.words.every((w) => t.includes(w)));
  if (hit) return { tag: hit.tag, evidence: hit.evidence };
  return { tag: 'new', evidence: 'Nothing like this in the feature catalogue, open requests or JIRA bugs.' };
}

export function makeCandidates(text: string, idFor: (i: number) => string): Candidate[] {
  return splitNeeds(text).map((need, i) => {
    const { tag, evidence } = tagNeed(need);
    return { id: idFor(i), text: capitalise(need), tag, evidence, picked: tag === 'new' || tag === 'partly' };
  });
}

function capitalise(s: string): string {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** A short title from a need. */
export function titleFrom(need: string): string {
  const t = capitalise(need).replace(/[.?!]+$/, '');
  return t.length > 64 ? `${t.slice(0, 61).trim()}…` : t;
}

export const QUESTION_ANSWERS: { words: string[]; answer: string }[] = [
  { words: ['receipt'], answer: 'Learners can download receipts from Payments → Receipts → Download (live since Oct 2026).' },
  { words: ['report'], answer: 'The attendance report is under Reports → Attendance. Filters: batch, date range, centre.' },
];

export function answerQuestion(text: string): string {
  const t = text.toLowerCase();
  const hit = QUESTION_ANSWERS.find((q) => q.words.some((w) => t.includes(w)));
  return hit?.answer ?? 'Found in the knowledge base: the help article has been sent to you with the link. If it doesn’t answer it, reply and Intake will turn it into a request.';
}
