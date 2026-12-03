import type { ArtifactKind, Lane, Permission, Persona, Role } from './types';

export interface RoleInfo {
  id: Role;
  label: string;
  short: string;
  lane: Lane | 'leadership';
  icon: string;
  /** Plain line: what this role does in the pipeline. */
  does: string;
}

export const ROLES: Record<Role, RoleInfo> = {
  requester: { id: 'requester', label: 'Requester', short: 'Requester', lane: 'business', icon: 'user-round', does: 'Asks for a change in plain words, picks what to take up (H0) and accepts it in UAT (H5).' },
  product_owner: { id: 'product_owner', label: 'Product owner', short: 'PO', lane: 'business', icon: 'target', does: 'Triages requests (H1) and approves the BRD and mockup (H2).' },
  tech_lead: { id: 'tech_lead', label: 'Tech lead', short: 'Tech lead', lane: 'build', icon: 'compass', does: 'Approves the technical spec (H2), reviews code (H4), approves lessons and table cards.' },
  developer: { id: 'developer', label: 'Developer', short: 'Dev', lane: 'build', icon: 'code-xml', does: 'Chooses how to build (H3), reviews colleagues’ code (H4) and agrees releases with the manager (H6).' },
  qa: { id: 'qa', label: 'QA', short: 'QA', lane: 'test', icon: 'flask-conical', does: 'Owns the hidden tests, signs off test evidence and accepts in UAT (H5).' },
  manager: { id: 'manager', label: 'Engineering manager', short: 'Manager', lane: 'build', icon: 'briefcase', does: 'Says yes to production releases and rollbacks (L3, H6).' },
  head_of_tech: { id: 'head_of_tech', label: 'Head of Technology', short: 'Head of Tech', lane: 'leadership', icon: 'crown', does: 'The owner key for L4 actions, and the org-wide AI budget.' },
  finance: { id: 'finance', label: 'Finance controller', short: 'Finance', lane: 'leadership', icon: 'wallet', does: 'Sets each department’s AI budget and approves top-ups.' },
  admin: { id: 'admin', label: 'Pipeline owner', short: 'Pipeline owner', lane: 'platform', icon: 'settings-2', does: 'Runs Flight Control: agents, subagents, switches and who can do what.' },
  security: { id: 'security', label: 'Security & DPO', short: 'Security', lane: 'platform', icon: 'shield-check', does: 'Second key for L4 when personal data is involved; reviews security findings.' },
  cloud: { id: 'cloud', label: 'Cloud & Infra', short: 'Cloud', lane: 'platform', icon: 'cloud-cog', does: 'Second key for L4 infrastructure changes (IAM, secrets, network) via the IT portal.' },
};

export const ROLE_ORDER: Role[] = [
  'requester',
  'product_owner',
  'developer',
  'tech_lead',
  'qa',
  'manager',
  'head_of_tech',
  'finance',
  'admin',
  'security',
  'cloud',
];

export interface LaneInfo {
  id: Lane;
  label: string;
  plain: string;
  people: string;
  sees: string;
  never: string;
}

export const LANES: Record<Lane, LaneInfo> = {
  business: {
    id: 'business',
    label: 'Business',
    plain: 'Says what is needed and why.',
    people: 'Requester, product owner',
    sees: 'The request, BRD, mockup and live status',
    never: 'Changes code or tests',
  },
  build: {
    id: 'build',
    label: 'Build',
    plain: 'Designs and builds it.',
    people: 'Developer, tech lead, manager',
    sees: 'The approved BRD, mockup, spec and acceptance criteria',
    never: 'Sees the hidden test cases or approves their own work',
  },
  test: {
    id: 'test',
    label: 'Test',
    plain: 'Proves it works, independently.',
    people: 'QA',
    sees: 'The BRD, acceptance criteria, the built app and the code diff',
    never: 'Sees the Coding agent’s prompts or writes product code',
  },
  uat: {
    id: 'uat',
    label: 'UAT',
    plain: 'Checks it is what the business asked for.',
    people: 'The business users who will use it',
    sees: 'The UAT build and plain-language scenarios',
    never: 'Signs off work they built or tested',
  },
  platform: {
    id: 'platform',
    label: 'Platform',
    plain: 'Runs the floor: routing, rules, memory, money.',
    people: 'Pipeline owner, Security, Cloud & Infra',
    sees: 'Configuration, logs and summaries',
    never: 'Builds or certifies product work',
  },
};

export const LANE_ORDER: Lane[] = ['business', 'build', 'test', 'uat', 'platform'];

// ---------------------------------------------------------------- permissions

export interface PermissionInfo {
  id: Permission;
  group: 'Requests' | 'Gates' | 'Approval levels' | 'Commands' | 'Agents' | 'Money' | 'Controls' | 'Memory' | 'Walls';
  label: string;
}

export const PERMISSIONS: PermissionInfo[] = [
  { id: 'request.create', group: 'Requests', label: 'Raise a request' },
  { id: 'request.viewAll', group: 'Requests', label: 'See every request' },
  { id: 'request.hold', group: 'Requests', label: 'Hold or resume a request' },
  { id: 'request.pipelineSwitch', group: 'Requests', label: 'Switch agents off for one item' },
  { id: 'gate.H0', group: 'Gates', label: 'H0 · pick items' },
  { id: 'gate.H1', group: 'Gates', label: 'H1 · triage' },
  { id: 'gate.H2.business', group: 'Gates', label: 'H2 · approve BRD + mockup' },
  { id: 'gate.H2.tech', group: 'Gates', label: 'H2 · approve tech spec' },
  { id: 'gate.H3', group: 'Gates', label: 'H3 · choose how to build' },
  { id: 'gate.H4', group: 'Gates', label: 'H4 · review code' },
  { id: 'gate.H5.qa', group: 'Gates', label: 'H5 · QA acceptance' },
  { id: 'gate.H5.business', group: 'Gates', label: 'H5 · business acceptance' },
  { id: 'gate.H6.dev', group: 'Gates', label: 'H6 · release (developer)' },
  { id: 'gate.H6.manager', group: 'Gates', label: 'H6 · release (manager)' },
  { id: 'level.L2', group: 'Approval levels', label: 'L2 · ask the lead' },
  { id: 'level.L3', group: 'Approval levels', label: 'L3 · ask the manager' },
  { id: 'level.L4.tech', group: 'Approval levels', label: 'L4 · owner key (Tech)' },
  { id: 'level.L4.cloud', group: 'Approval levels', label: 'L4 · owner key (Cloud)' },
  { id: 'level.L4.privacy', group: 'Approval levels', label: 'L4 · owner key (Privacy)' },
  { id: 'cmd.build', group: 'Commands', label: '/agent build and /confirm' },
  { id: 'cmd.push', group: 'Commands', label: '/agent push' },
  { id: 'cmd.promote', group: 'Commands', label: '/agent promote uat|master' },
  { id: 'cmd.test', group: 'Commands', label: '/agent test' },
  { id: 'agents.manage', group: 'Agents', label: 'Build and change agents' },
  { id: 'agents.pause', group: 'Agents', label: 'Pause an agent' },
  { id: 'subagents.manage', group: 'Agents', label: 'Share and build subagents' },
  { id: 'budget.view', group: 'Money', label: 'See AI spend' },
  { id: 'budget.setDept', group: 'Money', label: 'Set a department budget' },
  { id: 'budget.setOrg', group: 'Money', label: 'Set the company cap' },
  { id: 'budget.setAgent', group: 'Money', label: 'Set agent ceilings' },
  { id: 'switches.nonProd', group: 'Controls', label: 'Auto-fix switches (dev, uat)' },
  { id: 'switches.prod', group: 'Controls', label: 'Auto-fix switches (production)' },
  { id: 'automations.manage', group: 'Controls', label: 'Create automations' },
  { id: 'roles.manage', group: 'Controls', label: 'Change who can do what' },
  { id: 'memory.lessons', group: 'Memory', label: 'Approve lessons' },
  { id: 'memory.cards', group: 'Memory', label: 'Approve table cards' },
  { id: 'audit.view', group: 'Memory', label: 'Read the black box' },
  { id: 'see.hiddenTests', group: 'Walls', label: 'See hidden test cases' },
  { id: 'see.buildPrompts', group: 'Walls', label: 'See the Coding agent’s prompts' },
  { id: 'see.codeDiff', group: 'Walls', label: 'See the code diff' },
];

const ALL_GATES_NONE: Permission[] = [];

export const DEFAULT_PERMISSIONS: Record<Role, Permission[]> = {
  requester: ['request.create', 'gate.H0', 'gate.H5.business', ...ALL_GATES_NONE],
  product_owner: ['request.create', 'request.viewAll', 'request.hold', 'request.pipelineSwitch', 'gate.H1', 'gate.H2.business', 'budget.view'],
  developer: ['request.create', 'request.viewAll', 'request.pipelineSwitch', 'gate.H3', 'gate.H4', 'gate.H6.dev', 'level.L2', 'cmd.build', 'cmd.push', 'cmd.promote', 'cmd.test', 'see.buildPrompts', 'see.codeDiff', 'automations.manage'],
  tech_lead: ['request.create', 'request.viewAll', 'request.hold', 'request.pipelineSwitch', 'gate.H2.tech', 'gate.H3', 'gate.H4', 'level.L2', 'cmd.build', 'cmd.test', 'memory.lessons', 'memory.cards', 'switches.nonProd', 'budget.view', 'see.buildPrompts', 'see.codeDiff', 'audit.view', 'automations.manage'],
  qa: ['request.create', 'request.viewAll', 'gate.H5.qa', 'level.L2', 'cmd.test', 'see.hiddenTests', 'see.codeDiff', 'automations.manage'],
  manager: ['request.create', 'request.viewAll', 'request.hold', 'gate.H6.manager', 'level.L3', 'switches.nonProd', 'switches.prod', 'budget.view', 'see.codeDiff', 'audit.view', 'automations.manage'],
  head_of_tech: ['request.create', 'request.viewAll', 'request.hold', 'level.L3', 'level.L4.tech', 'agents.pause', 'budget.view', 'budget.setOrg', 'budget.setDept', 'switches.nonProd', 'switches.prod', 'audit.view', 'see.hiddenTests', 'see.codeDiff', 'automations.manage'],
  finance: ['request.create', 'budget.view', 'budget.setDept', 'budget.setOrg', 'audit.view'],
  admin: ['request.create', 'request.viewAll', 'request.hold', 'request.pipelineSwitch', 'agents.manage', 'agents.pause', 'subagents.manage', 'budget.view', 'budget.setAgent', 'switches.nonProd', 'roles.manage', 'audit.view', 'see.buildPrompts', 'automations.manage'],
  security: ['request.viewAll', 'request.hold', 'level.L4.privacy', 'agents.pause', 'audit.view', 'see.hiddenTests', 'see.buildPrompts', 'see.codeDiff', 'automations.manage'],
  cloud: ['request.viewAll', 'level.L4.cloud', 'switches.nonProd', 'audit.view', 'budget.view', 'automations.manage'],
};

export interface WallLock {
  role: Role;
  permission: Permission;
  reason: string;
}

/**
 * Cells nobody can switch on: they would break a wall.
 * The pipeline owner can change every other cell in the matrix.
 */
export const WALL_LOCKS: WallLock[] = [
  { role: 'developer', permission: 'see.hiddenTests', reason: 'Builders never see the hidden tests, or code could be written just to pass them.' },
  { role: 'tech_lead', permission: 'see.hiddenTests', reason: 'Builders never see the hidden tests, or code could be written just to pass them.' },
  { role: 'manager', permission: 'see.hiddenTests', reason: 'The build lane never sees the hidden tests.' },
  { role: 'qa', permission: 'see.buildPrompts', reason: 'Testers judge the result, not the builder’s reasoning, so they stay unbiased.' },
  { role: 'requester', permission: 'see.buildPrompts', reason: 'Business users see finished work only.' },
  { role: 'qa', permission: 'cmd.build', reason: 'The test lane never writes product code.' },
  { role: 'requester', permission: 'gate.H4', reason: 'Code review needs a developer who did not write it.' },
  { role: 'developer', permission: 'gate.H5.qa', reason: 'Nobody certifies work their own lane built.' },
  { role: 'tech_lead', permission: 'gate.H5.qa', reason: 'Nobody certifies work their own lane built.' },
  { role: 'developer', permission: 'level.L4.tech', reason: 'Owner-level actions need the owner keys, never the builder.' },
];

export function wallLockFor(role: Role, permission: Permission): WallLock | undefined {
  return WALL_LOCKS.find((w) => w.role === role && w.permission === permission);
}

/**
 * Cells nobody can switch off: without them nobody could change the matrix or fix an agent again
 * (and their screens would close for everyone).
 */
export const KEEP_LOCKS: WallLock[] = [
  { role: 'admin', permission: 'roles.manage', reason: 'Someone must always be able to change who can do what. The pipeline owner keeps this.' },
  { role: 'admin', permission: 'agents.manage', reason: 'Someone must always be able to fix or roll back an agent. The pipeline owner keeps this.' },
];

export function keepLockFor(role: Role, permission: Permission): WallLock | undefined {
  return KEEP_LOCKS.find((k) => k.role === role && k.permission === permission);
}

export function can(perms: Record<Role, Permission[]>, role: Role, permission: Permission): boolean {
  if (wallLockFor(role, permission)) return false;
  return perms[role]?.includes(permission) ?? false;
}

/** Returns a new matrix with one cell changed. Wall-locked cells refuse to turn on; keep-locked cells refuse to turn off. */
export function setPermission(
  perms: Record<Role, Permission[]>,
  role: Role,
  permission: Permission,
  on: boolean,
): { perms: Record<Role, Permission[]>; blocked?: WallLock } {
  const lock = wallLockFor(role, permission);
  if (on && lock) return { perms, blocked: lock };
  const keep = keepLockFor(role, permission);
  if (!on && keep) return { perms, blocked: keep };
  const current = perms[role] ?? [];
  const next = on ? Array.from(new Set([...current, permission])) : current.filter((p) => p !== permission);
  return { perms: { ...perms, [role]: next } };
}

// ---------------------------------------------------------------- what each role may see (walls)

export interface ArtifactVisibility {
  visible: boolean;
  reason?: string;
}

export function canSeeArtifact(
  perms: Record<Role, Permission[]>,
  role: Role,
  kind: ArtifactKind,
): ArtifactVisibility {
  if (kind === 'hidden_tests' && !can(perms, role, 'see.hiddenTests')) {
    return { visible: false, reason: 'Hidden by the wall: QA owns these tests so code can’t be written to pass them.' };
  }
  if (kind === 'agent_prompts' && !can(perms, role, 'see.buildPrompts')) {
    return { visible: false, reason: 'Hidden by the wall: only the build lane sees how the Coding agent reasoned.' };
  }
  if (kind === 'code_diff' && !can(perms, role, 'see.codeDiff')) {
    return { visible: false, reason: 'Business users see the working result, not the code.' };
  }
  return { visible: true };
}

export function personaCan(perms: Record<Role, Permission[]>, persona: Persona, permission: Permission): boolean {
  return can(perms, persona.role, permission);
}

/** Roles that hold a permission (for "Switch to …" hints). */
export function rolesWith(perms: Record<Role, Permission[]>, permission: Permission): Role[] {
  return ROLE_ORDER.filter((r) => can(perms, r, permission));
}
