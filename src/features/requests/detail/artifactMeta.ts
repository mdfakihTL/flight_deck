import type { ArtifactKind } from '../../../domain/types';

/** Icon names (from the shared Icon map) per artifact kind. */
export const ARTIFACT_ICON: Record<ArtifactKind, string> = {
  candidates: 'inbox',
  tdrf_item: 'file-text',
  brd: 'file-search',
  mockup: 'layout-template',
  spec: 'drafting-compass',
  acceptance: 'list-checks',
  hidden_tests: 'eye-off',
  test_plan: 'clipboard-check',
  context_pack: 'waypoints',
  branch: 'git-branch',
  code_diff: 'git-compare',
  agent_prompts: 'terminal-square',
  scan_summary: 'scan-search',
  test_report: 'flask-conical',
  uat_guide: 'book-open-check',
  release_notes: 'scroll-text',
  rollback_point: 'history',
};
