import { afterEach, describe, expect, it } from 'vitest';
import { restoreDemoData, setDemoDataForImports } from '../test/demoData';

const plainOf = async (demo: boolean): Promise<Record<string, string>> => {
  setDemoDataForImports(demo);
  const { STEPS } = await import('./pipeline');
  return Object.fromEntries(STEPS.map((s) => [s.id, s.plain]));
};

describe('what each step says it does', () => {
  afterEach(restoreDemoData);

  it('claims no scan, test run or deploy on the real floor, where none is connected', async () => {
    const real = await plainOf(false);
    expect(Object.keys(real)).toHaveLength(15);
    expect(Object.values(real).join(' ')).not.toMatch(/Gitleaks|Semgrep|Trivy|smoke-test|retags|deploys/);
    expect(real.test).toContain('does not run anything');
    expect(real.release).toContain('Your team carries them out');
  });

  it('keeps the design’s own words with the demo data', async () => {
    const demo = await plainOf(true);
    expect(demo.h4).toContain('Gitleaks, Semgrep and Trivy');
    expect(demo.release).toContain('smoke-tests');
  });
});
