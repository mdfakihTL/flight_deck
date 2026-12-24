import { LEVELS } from './levels';
import type { Level } from './types';

/**
 * Simple view: the same sentences without the codes only insiders know.
 * "H5 · Accept in UAT" → "Accept in UAT"; "H0: Requester" → "Waiting for Requester";
 * "… rollbacks (L3, H6)." → "… rollbacks.". Expert view keeps the codes.
 */
export function plainText(s: string): string {
  return s
    .replace(/^Gate H[0-6] is open: waiting for /, 'Waiting for ')
    .replace(/\bH[0-6] passed\b/g, 'Passed')
    .replace(/^H[0-6] is passed\. /, 'Passed. ')
    .replace(/\bH[0-6] still needs\b/g, 'It still needs')
    .replace(/\bEscalated to L([0-4])\b/g, (_m, n: string) => `Moved up: ${LEVELS[Number(n) as Level].name.toLowerCase()}`)
    .replace(/^H[0-6]: /, 'Waiting for ')
    .replace(/\bH[0-6] · /g, '')
    .replace(/\s*\((?:H[0-6]|L[0-4])(?:[,/ ]+(?:H[0-6]|L[0-4]))*\)/g, '')
    .replace(/ · H[0-6]\b/g, '')
    .replace(/\bL[0-4] · /g, '')
    .replace(/^L[0-4]$/, '');
}
