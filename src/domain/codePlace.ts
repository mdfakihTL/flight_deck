import type { CodePlace } from '../integrations/deliveryApi';

/** Where the code of a new project lives, in the words the page uses. The server decides; this only says it. */

/** The short name of a home, for buttons and sentences. */
const SHORT: Readonly<Record<CodePlace['home'], string>> = { github: 'GitHub', aws: 'CodeCommit' };
export const homeWord = (place: Pick<CodePlace, 'home'> | null): string => SHORT[place?.home ?? 'github'];

/** The button that sends approved code out: to a branch of its own, as a pull request. */
export const pushWord = (place: Pick<CodePlace, 'home'> | null): string => `Push to ${homeWord(place)} for review`;

/** One sentence about where it stands. */
export function placeLine(p: CodePlace): string {
  if (p.made) return `The code of “${p.name}” lives in a private repository on ${p.homeName}${p.madeBy ? `, made by ${p.madeBy}` : ''}.`;
  if (!p.connected) return `The code of “${p.name}” should live on ${p.homeName}, but FlightDeck is not connected to it yet.`;
  return `The code of “${p.name}” will live on ${p.homeName}. The private repository is made when a developer asks for the first code.`;
}

/** Small letters, digits and dashes, the way the server wants it (flight_deck_backend src/delivery/projects.ts). */
export const isRepositoryName = (name: string): boolean => /^[a-z][a-z0-9-]{1,59}$/.test(name) && !name.endsWith('-');

/** What the Coding agent has to go on when there is no repository to read. Null when there is one. */
export function withoutRepository(repository: string | null, place: CodePlace | null): string | null {
  if (repository !== null || place?.made) return null;
  if (!place) return 'No code repository is connected on the server. The Coding agent then writes new files without having seen TLE’s own code, and no pull request can be opened: a developer copies what is useful.';
  if (place.connected) return `The private repository “${place.name}” is made on ${place.homeName} first. Then the Coding agent starts.`;
  return `${place.homeName} is not connected yet, so there is no repository. The Coding agent writes from the documents alone, and nothing can be pushed until it is connected.`;
}
