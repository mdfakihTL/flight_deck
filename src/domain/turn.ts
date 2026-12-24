import type { RequestItem } from './types';

/** On the real floor a request can wait for another one about the same project. It goes on by itself. */
export const waitsItsTurn = (r: Pick<RequestItem, 'stepState' | 'holdReason'>): boolean => r.stepState === 'hold' && /^Waits for (the answer on )?REQ-\d+[,:]/.test(r.holdReason ?? '');
