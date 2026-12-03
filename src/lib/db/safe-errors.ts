import 'server-only';
/**
 * Keeps bound values out of database errors (SPEC §10.7).
 *
 * Drizzle puts every parameter (phones, names, addresses, password hashes) in
 * the error message, and Next.js prints uncaught errors itself, so cleaning
 * them in our logger is not enough. We strip the values where the error is
 * created. The SQL text stays: it only contains $1, $2… placeholders.
 */
import { DrizzleQueryError } from 'drizzle-orm';
import { PgPreparedQuery } from 'drizzle-orm/pg-core';

function setMessage(err: Error, message: string): void {
  const old = err.message;
  const stack = err.stack;
  err.message = message;
  // The stack repeats the message in its first lines. Replacer fn: no `$` patterns.
  if (stack && old) err.stack = stack.replace(old, () => message);
}

/** Strips values in place and returns the same error, so `cause.code` checks keep working. */
export function stripDbErrorValues(err: unknown): unknown {
  if (!(err instanceof DrizzleQueryError)) return err;
  setMessage(err, `Failed query: ${err.query}`);
  err.params = [];

  const cause = err.cause as (Error & Record<string, unknown>) | undefined;
  if (cause instanceof Error) {
    // e.g. detail: 'Key (email)=(someone@example.com) already exists.'
    for (const k of ['detail', 'where', 'hint', 'internal_query', 'parameters', 'args']) delete cause[k];
    // Class 22 (data exception) messages quote the bad value itself.
    if (typeof cause.code === 'string' && cause.code.startsWith('22')) {
      setMessage(cause, `invalid value for query (SQLSTATE ${cause.code})`);
    }
  }
  return err;
}

type QueryWithCache = (sql: string, params: unknown[], run: () => Promise<unknown>) => Promise<unknown>;
const PATCHED = Symbol.for('rto-guard.safe-db-errors');

/**
 * Every Drizzle Postgres query, inside or outside a transaction, runs through
 * `PgPreparedQuery.queryWithCache`. It is internal API: tests/integration/
 * safe-errors.test.ts fails if a Drizzle upgrade changes it.
 */
export function installSafeDbErrors(): void {
  const proto = PgPreparedQuery.prototype as unknown as { queryWithCache: QueryWithCache; [PATCHED]?: true };
  if (proto[PATCHED]) return;
  const original = proto.queryWithCache;
  proto.queryWithCache = async function (this: unknown, ...args) {
    try {
      return await original.apply(this, args);
    } catch (err) {
      throw stripDbErrorValues(err);
    }
  };
  proto[PATCHED] = true;
}
