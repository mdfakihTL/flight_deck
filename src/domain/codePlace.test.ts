import { describe, expect, it } from 'vitest';
import type { CodePlace } from '../integrations/deliveryApi';
import { homeWord, isRepositoryName, placeLine, pushWord, withoutRepository } from './codePlace';

const place = (over: Partial<CodePlace> = {}): CodePlace => ({
  name: 'visitor-log', home: 'github', homeName: 'GitHub', connected: true, made: false, chosenBy: 'Asha', madeBy: null, madeAt: null, inTeamMemory: false, repository: null, url: null, branch: null, remembered: [], ...over,
});

describe('where the code of a new project lives', () => {
  it('says how far it is', () => {
    expect(placeLine(place())).toBe('The code of “visitor-log” will live on GitHub. The private repository is made when a developer asks for the first code.');
    expect(placeLine(place({ connected: false }))).toMatch(/not connected to it yet/);
    expect(placeLine(place({ made: true, madeBy: 'Kabir' }))).toBe('The code of “visitor-log” lives in a private repository on GitHub, made by Kabir.');
  });
  it('names the place on the button; work on what TLE already has goes to GitHub', () => {
    expect([pushWord(null), pushWord(place({ home: 'aws' })), homeWord({ home: 'aws' })]).toEqual(['Push to GitHub for review', 'Push to CodeCommit for review', 'CodeCommit']);
  });
  it('says what the Coding agent has to go on without a repository', () => {
    expect(withoutRepository('tle/alumni', null)).toBeNull();
    expect(withoutRepository(null, place({ made: true }))).toBeNull();
    expect(withoutRepository(null, null)).toMatch(/No code repository is connected/);
    expect(withoutRepository(null, place())).toMatch(/is made on GitHub first/);
    expect(withoutRepository(null, place({ connected: false }))).toMatch(/GitHub is not connected yet/);
  });
  it('knows a name the server takes', () => {
    expect(['visitor-log', 'a2'].map(isRepositoryName)).toEqual([true, true]);
    for (const bad of ['Visitor', '1a', 'a', 'a b', 'a-', '../x']) expect(isRepositoryName(bad), bad).toBe(false);
  });
});
