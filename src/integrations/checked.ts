import { z } from 'zod';
import type { ApiResult } from './api';

/** Checking what FlightDeck's server sends before a page trusts it. */

/** Keeps the rows that are right and drops one that is not, so a single odd row never blanks a page. */
export const listOf = <S extends z.ZodTypeAny>(schema: S) =>
  z.array(z.unknown()).default([]).transform((rows): z.output<S>[] =>
    rows.flatMap((x) => {
      const r = schema.safeParse(x);
      return r.success ? [r.data as z.output<S>] : [];
    }),
  );

const ODD = 'FlightDeck’s server sent something this page does not understand. Reload the page; if it stays, tell the FlightDeck super admin.';

/** The call's data in the shape the page expects, or a plain failure. */
export async function checked<S extends z.ZodTypeAny>(call: Promise<ApiResult<unknown>>, schema: S): Promise<ApiResult<z.output<S>>> {
  const r = await call;
  if (!r.ok) return r;
  const parsed = schema.safeParse(r.data);
  return parsed.success ? { ok: true, data: parsed.data as z.output<S> } : { ok: false, status: 200, code: 'unexpected_answer', message: ODD };
}
