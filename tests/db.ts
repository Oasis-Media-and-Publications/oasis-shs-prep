import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

/** A real Postgres in memory with the parts of Supabase the migration relies on, then the migration itself. */
export async function testDb() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; grant usage on schema auth to anon, authenticated;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;`);
  for (const f of fs.readdirSync('supabase/migrations').sort()) await db.exec(fs.readFileSync(`supabase/migrations/${f}`, 'utf8'));
  /** Runs one query the way the API does: as a signed-in user, or as a visitor when uid is null. */
  const as = (uid: string | null, sql: string, args: unknown[] = []) => db.transaction(async (tx) => {
    await tx.query(`select set_config('request.uid', $1, true)`, [uid ?? '']);
    await tx.exec(`set local role ${uid ? 'authenticated' : 'anon'}`);
    return (await tx.query<Record<string, any>>(sql, args)).rows; // eslint-disable-line @typescript-eslint/no-explicit-any
  });
  /** Calls a function with named arguments, like supabase.rpc(). */
  const rpc = async (uid: string | null, fn: string, args: Record<string, unknown> = {}) => {
    const names = Object.keys(args);
    const vals = names.map((n) => (args[n] !== null && typeof args[n] === 'object' ? JSON.stringify(args[n]) : args[n]));
    return (await as(uid, `select public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(', ')}) as r`, vals))[0].r;
  };
  return { db, as, rpc };
}
