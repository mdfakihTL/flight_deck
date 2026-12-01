import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildScenario } from '../data/scenario';
import { useActions, useAgent, useCan, useEra, useExpert, useNames, useNow, usePersona, useRequest } from './hooks';
import { useStore } from './useStore';

describe('store hooks', () => {
  beforeEach(() => {
    useStore.setState({ sim: buildScenario('pilot'), personaId: 'kabir' });
  });

  it('expose the persona, permissions and lookups', () => {
    const { result } = renderHook(() => ({
      persona: usePersona(),
      canBuild: useCan('cmd.build'),
      canBudget: useCan('budget.setDept'),
      now: useNow(),
      era: useEra(),
      expert: useExpert(),
      names: useNames(),
      req: useRequest('r-1042'),
      none: useRequest(undefined),
      agent: useAgent('coding'),
      actions: useActions(),
    }));
    expect(result.current.persona.id).toBe('kabir');
    expect(result.current.canBuild).toBe(true);
    expect(result.current.canBudget).toBe(false);
    expect(result.current.era).toBe('pilot');
    expect(result.current.names.coding).toBe('Coding agent');
    expect(result.current.req?.key).toBe('TDRF-1042');
    expect(result.current.none).toBeUndefined();
    expect(result.current.agent?.name).toBe('Coding');
    act(() => result.current.actions.setDepth('expert'));
    expect(result.current.expert).toBe(true);
    act(() => result.current.actions.setPersona('neha'));
    expect(result.current.canBudget).toBe(true);
  });
});
