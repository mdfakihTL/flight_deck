import type { Persona } from '../domain/types';

/** Made-up people for the demo. Any likeness to real colleagues is unintended. */
export const PERSONAS: Persona[] = [
  { id: 'asha', name: 'Asha Menon', role: 'requester', title: 'Operations executive', dept: 'ops', lane: 'business', color: '#0EA5E9', blurb: 'Asks for changes in plain words and checks them in UAT.', playable: true },
  { id: 'rohan', name: 'Rohan Mehta', role: 'product_owner', title: 'Product owner, Learner apps', dept: 'tech', lane: 'business', color: '#0284C7', blurb: 'Decides what gets built and approves the BRD and mockup.', playable: true },
  { id: 'kabir', name: 'Kabir Rao', role: 'developer', title: 'Full-stack developer', dept: 'tech', lane: 'build', color: '#6366F1', blurb: 'Builds with the Coding agent or his own AI assistant.', playable: true },
  { id: 'farah', name: 'Farah Siddiqui', role: 'tech_lead', title: 'Tech lead, CRM and LMS', dept: 'tech', lane: 'build', color: '#4F46E5', blurb: 'Approves tech specs, reviews code and teaches agents lessons.', playable: true },
  { id: 'ishita', name: 'Ishita Bose', role: 'qa', title: 'QA lead', dept: 'tech', lane: 'test', color: '#10B981', blurb: 'Owns the hidden tests and signs off evidence.', playable: true },
  { id: 'vikram', name: 'Vikram Nair', role: 'manager', title: 'Engineering manager', dept: 'tech', lane: 'build', color: '#F59E0B', blurb: 'Says yes to production releases and rollbacks.', playable: true },
  { id: 'rajiv', name: 'Rajiv Bansal', role: 'head_of_tech', title: 'Head of Technology', dept: 'tech', lane: 'leadership', color: '#E11D48', blurb: 'Holds the owner key for L4 and the company AI cap.', playable: true },
  { id: 'neha', name: 'Neha Joshi', role: 'finance', title: 'Finance controller', dept: 'finance', lane: 'leadership', color: '#059669', blurb: 'Sets each department’s AI budget and answers top-ups.', playable: true },
  { id: 'sam', name: 'Sam D’Souza', role: 'admin', title: 'Pipeline owner (Flight Control)', dept: 'tech', lane: 'platform', color: '#8B5CF6', blurb: 'Builds agents, shares subagents, sets who can do what.', playable: true },
  { id: 'imran', name: 'Imran Sheikh', role: 'security', title: 'Security lead & DPO contact', dept: 'tech', lane: 'platform', color: '#DC2626', blurb: 'Second key when personal data is involved.', playable: true },
  { id: 'meera', name: 'Meera Pillai', role: 'cloud', title: 'Cloud & Infra lead', dept: 'tech', lane: 'platform', color: '#0891B2', blurb: 'Second key for IAM, secrets and network changes.', playable: true },
  // Colleagues who appear in the data only
  { id: 'aditya', name: 'Aditya Kulkarni', role: 'developer', title: 'Backend developer', dept: 'tech', lane: 'build', color: '#7C3AED', blurb: '', playable: false },
  { id: 'priya', name: 'Priya Sharma', role: 'requester', title: 'Admissions counsellor lead', dept: 'admissions', lane: 'business', color: '#DB2777', blurb: '', playable: false },
  { id: 'gaurav', name: 'Gaurav Das', role: 'requester', title: 'Accounts executive', dept: 'finance', lane: 'business', color: '#16A34A', blurb: '', playable: false },
  { id: 'lata', name: 'Lata Iyer', role: 'requester', title: 'Student support lead', dept: 'support', lane: 'business', color: '#EA580C', blurb: '', playable: false },
  { id: 'omar', name: 'Omar Qureshi', role: 'requester', title: 'HR business partner', dept: 'hr', lane: 'business', color: '#9333EA', blurb: '', playable: false },
  { id: 'sneha', name: 'Sneha Pillai', role: 'qa', title: 'QA engineer', dept: 'tech', lane: 'test', color: '#14B8A6', blurb: '', playable: false },
  { id: 'kiran', name: 'Kiran Reddy', role: 'product_owner', title: 'Product owner, CRM', dept: 'tech', lane: 'business', color: '#2563EB', blurb: '', playable: false },
  { id: 'nisha', name: 'Nisha Verma', role: 'tech_lead', title: 'Tech lead, Admissions', dept: 'tech', lane: 'build', color: '#EA580C', blurb: '', playable: false },
  { id: 'deepak', name: 'Deepak Malhotra', role: 'manager', title: 'Engineering manager, Platforms', dept: 'tech', lane: 'build', color: '#CA8A04', blurb: '', playable: false },
];

/** Colleague who signs a background gate for a role (focus requests always wait for a real click). */
export const NPC_FOR_ROLE: Record<string, string> = {
  product_owner: 'kiran',
  tech_lead: 'nisha',
  developer: 'aditya',
  qa: 'sneha',
  manager: 'deepak',
};

export function personaById(id: string): Persona | undefined {
  return PERSONAS.find((p) => p.id === id);
}

/** People on the real floor who have no seat of their own (eg somebody in JIRA). Filled from what the server says. */
let others: Readonly<Record<string, string>> = {};
export function rememberNames(names: Readonly<Record<string, string>>): void {
  others = names;
}

/** A person's name, wherever they come from. */
export function displayName(id: string): string {
  return personaById(id)?.name ?? others[id] ?? id;
}

export const PLAYABLE = PERSONAS.filter((p) => p.playable);

export const DEFAULT_PERSONA_ID = 'rohan';
