import { beforeAll, describe, expect, it } from 'vitest';
import { testDb } from './db';

const [ama, kofi, boss] = ['a', 'b', 'c'].map((c) => `${c.repeat(8)}-0000-4000-8000-000000000000`);
let t: Awaited<ReturnType<typeof testDb>>;
const push = (uid: string, tries: unknown[], o: { cursor?: number; rev?: number; saves?: object; clear?: number } = {}) =>
  t.rpc(uid, 'sync', { p_cursor: o.cursor ?? 0, p_save_rev: o.rev ?? 0, p_tries: tries, p_saves: o.saves ?? {}, p_clear: o.clear ?? 0 });
const profile = (uid: string, name: string) => t.rpc(uid, 'save_profile', { p_name: name, p_year: 3, p_school: '', p_agreed: true });
const now = Date.now();

beforeAll(async () => {
  t = await testDb();
  await t.db.query('insert into auth.users values ($1, $2), ($3, $4), ($5, $6)', [ama, 'ama@example.com', kofi, 'kofi@example.com', boss, 'boss@example.com']);
  await t.db.query('insert into public.admins values ($1)', [boss]);
});

describe('who can see what', () => {
  it('saves nothing before the student has a profile and has agreed', async () => {
    await expect(push(ama, [['BO-P1-001', now, 'q', 1, 1, null]])).rejects.toThrow('no profile');
    await expect(t.rpc(ama, 'save_profile', { p_name: 'Ama', p_year: 3, p_school: '', p_agreed: false })).rejects.toThrow('agreement');
    await profile(ama, 'Ama'); await profile(kofi, 'Kofi');
    expect((await t.rpc(ama, 'me')).profile).toEqual({ name: 'Ama', year: 3, school: null });
  });
  it('blocks direct access to every table, for visitors and students', async () => {
    for (const table of ['profiles', 'tries', 'saves', 'parent_links', 'admins'])
      for (const who of [null, ama]) {
        await expect(t.as(who, `select * from public.${table}`), table).rejects.toThrow('permission denied');
        await expect(t.as(who, `delete from public.${table}`), table).rejects.toThrow('permission denied');
      }
    await expect(t.as(ama, `insert into public.admins values ('${ama}')`)).rejects.toThrow('permission denied');
    await expect(t.as(ama, `select private.report('${kofi}')`)).rejects.toThrow('permission denied');
  });
  it('lets visitors call only the parent report', async () => {
    const open = await t.db.query<{ proname: string }>(`select proname from pg_proc where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute')`);
    expect(open.rows.map((r) => r.proname)).toEqual(['parent_report']);
  });
  it('refuses admin functions to students', async () => {
    await expect(t.rpc(ama, 'admin_stats')).rejects.toThrow('admins only');
    await expect(t.rpc(ama, 'admin_students', { p_search: '', p_offset: 0 })).rejects.toThrow('admins only');
    await expect(t.rpc(ama, 'admin_report', { p_user: kofi })).rejects.toThrow('admins only');
    await expect(t.rpc(ama, 'admin_set_admin', { p_user: ama, p_on: true })).rejects.toThrow('admins only');
    await expect(t.rpc(ama, 'admin_delete_student', { p_user: kofi })).rejects.toThrow('admins only');
  });
});

describe('sync', () => {
  it('stores each try once and gives each device what it is missing', async () => {
    const a = await push(ama, [['BO-P1-001', now - 5000, 'q', 0, 1, { e: 0 }], ['BO-P1-001', now - 1000, 'daily', 1, 1, { e: 1 }]]);
    expect(a.tries).toHaveLength(2);
    const again = await push(ama, [['BO-P1-001', now - 1000, 'daily', 1, 1, { e: 1 }]], { cursor: a.cursor });
    expect(again.tries).toEqual([]);
    expect(again.cursor).toBe(a.cursor);
    expect((await push(ama, [])).tries.map((x: unknown[]) => x[1])).toEqual([now - 5000, now - 1000]);
    expect((await push(kofi, [])).tries).toEqual([]);
  });
  it('returns a saved item only when it is newer than the device has', async () => {
    const a = await push(ama, [], { saves: { 'qb-years-v1': 2 } });
    expect(a.saves[0].slice(0, 2)).toEqual(['qb-years-v1', 2]);
    expect((await push(ama, [], { rev: a.saves[0][2] })).saves).toEqual([]);
    expect((await push(ama, [], { saves: { 'qb-years-v1': 3 }, rev: a.saves[0][2] })).saves[0][1]).toBe(3);
    await expect(push(ama, [], { saves: { other: 1 } })).rejects.toThrow('check constraint');
  });
  it('clears old work on every device but keeps later work', async () => {
    await push(kofi, [['BO-P1-001', now - 9000, 'q', 1, 1, null]], { saves: { 'qb-years-v1': 1 } });
    const c = await push(kofi, [['BO-P1-002', now - 9000, 'q', 1, 1, null], ['BO-P1-002', now, 'q', 1, 1, null]], { clear: now - 1 });
    expect(c.cleared_at).toBe(now - 1);
    expect(c.tries.map((x: unknown[]) => [x[0], x[1]])).toEqual([['BO-P1-002', now]]);
    expect(c.saves).toEqual([]);
  });
  it('keeps the newest 4000 tries', async () => {
    for (let b = 0; b < 9; b++) await push(kofi, Array.from({ length: 500 }, (_, i) => [`X-${i}`, now + 1 + b * 500 + i, 'q', 1, 1, null]));
    const n = await t.db.query<{ n: number; lo: number }>('select count(*)::int as n, min(at)::float8 as lo from public.tries where user_id = $1', [kofi]);
    expect(n.rows[0]).toEqual({ n: 4000, lo: now + 501 });
  });
});

describe('parent links', () => {
  it('shows the report until the student removes the link', async () => {
    const token = await t.rpc(ama, 'add_parent_link', { p_label: 'Mum' });
    const r = await t.rpc(null, 'parent_report', { p_token: token });
    expect(r).toMatchObject({ name: 'Ama', latest: [['BO-P1-001', 1, 1]], mocks: [] });
    expect(r.days.reduce((s: number, d: number[]) => s + d[1], 0)).toBe(2);
    expect(JSON.stringify(r)).not.toContain('example.com');
    await t.rpc(kofi, 'remove_parent_link', { p_token: token });
    expect(await t.rpc(null, 'parent_report', { p_token: token })).not.toBeNull();
    await t.rpc(ama, 'remove_parent_link', { p_token: token });
    expect(await t.rpc(null, 'parent_report', { p_token: token })).toBeNull();
  });
  it('allows two links', async () => {
    await t.rpc(ama, 'add_parent_link', { p_label: 'Mum' }); await t.rpc(ama, 'add_parent_link', { p_label: 'Dad' });
    await expect(t.rpc(ama, 'add_parent_link', { p_label: 'Aunt' })).rejects.toThrow('two links');
  });
});

describe('admins', () => {
  it('list, search and open students', async () => {
    expect(await t.rpc(boss, 'admin_stats')).toMatchObject({ students: 2, new_week: 2, active_week: 2 });
    const found = await t.rpc(boss, 'admin_students', { p_search: 'KOFI@', p_offset: 0 });
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ name: 'Kofi', answers: 4000, admin: false });
    expect((await t.rpc(boss, 'admin_report', { p_user: ama })).name).toBe('Ama');
  });
  it('cannot lock themselves out or delete another admin', async () => {
    await expect(t.rpc(boss, 'admin_set_admin', { p_user: boss, p_on: false })).rejects.toThrow('another admin');
    await expect(t.rpc(boss, 'delete_my_account')).rejects.toThrow('admins');
    await t.rpc(boss, 'admin_set_admin', { p_user: ama, p_on: true });
    await expect(t.rpc(boss, 'admin_delete_student', { p_user: ama })).rejects.toThrow('admin access first');
    await t.rpc(boss, 'admin_set_admin', { p_user: ama, p_on: false });
  });
  it('deleting an account removes everything saved in it', async () => {
    await t.rpc(boss, 'admin_delete_student', { p_user: kofi });
    await t.rpc(ama, 'delete_my_account');
    for (const table of ['public.profiles', 'public.tries', 'public.saves', 'public.parent_links'])
      expect((await t.db.query(`select 1 from ${table}`)).rows, table).toEqual([]);
  });
});
