/** Test-only: Supabase Auth as the invite page uses it, over the `auth.users` of the test database. Never imported by app code. */
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { vi } from "vitest";

type Row = { id: string; email: string; password: string | null; confirmed: string | null; meta: Record<string, unknown> | null };
type Session = { id: string; userId: string };
/** One visitor: what their browser keeps, and where they come from. */
export type Browser = { ip: string; cookies: Map<string, string>; session: Session | null };

const inside = new AsyncLocalStorage<Browser>();
let visitors = 0;
export const newBrowser = (): Browser => ({ ip: `198.51.${Math.floor(++visitors / 250)}.${visitors % 250}`, cookies: new Map(), session: null });
export const inBrowser = <T>(browser: Browser, work: () => Promise<T>): Promise<T> => inside.run(browser, work);
const browser = () => inside.getStore()!;

/** What `next/headers` answers for the browser that asks. */
export const headers = async () => new Headers({ host: "www.tallaby.com", origin: "https://www.tallaby.com", "cf-connecting-ip": browser().ip, "x-forwarded-for": browser().ip });
export const cookies = async () => {
  const jar = browser().cookies;
  return {
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: (name: string) => void jar.delete(name),
  };
};

const refusal = (code: string, status = 400) => ({ __isAuthError: true, code, status, message: code, name: "AuthApiError" });

type Db = typeof import("@workspace/db");
type Sql = ReturnType<Db["sql"]>;

export function fakeAuth(getDb: () => Db) {
  const sql = (...query: Parameters<Db["sql"]>) => getDb().sql(...query);
  const live = new Set<string>();
  /** `auth.users` rows made by the page, for the clean-up. */
  /** The confirmation emails that wait: link → login. */
  const emailed = new Map<string, string>();
  const made: string[] = [];
  const run = async (query: Sql) => [...(await getDb().db.execute<Row>(query))];
  const columns = () => sql`id, email, encrypted_password AS password, email_confirmed_at AS confirmed, raw_user_meta_data AS meta`;
  const find = async (where: Sql) => (await run(sql`SELECT ${columns()} FROM auth.users WHERE ${where}`))[0];
  const asUser = (row: Row) => ({ id: row.id, email: row.email, email_confirmed_at: row.confirmed ?? undefined, app_metadata: { provider: "email" }, user_metadata: row.meta ?? {} });
  const merge = async (id: string, data: Record<string, unknown>) => {
    const { meta } = (await find(sql`id = ${id}`))!;
    const next = Object.fromEntries(Object.entries({ ...meta, ...data }).filter(([, value]) => value !== null));
    await run(sql`UPDATE auth.users SET raw_user_meta_data = ${JSON.stringify(next)}::jsonb WHERE id = ${id}`);
  };
  const endSessions = (userId: string, except?: string) => {
    for (const id of live) if (id.startsWith(userId) && id !== except) live.delete(id);
  };
  const open = (userId: string): Session => {
    const session = { id: `${userId}/${randomUUID()}`, userId };
    live.add(session.id);
    return session;
  };

  const emailConfirmation = (userId: string) => {
    const link = randomUUID();
    emailed.set(link, userId);
    return link;
  };
  /** Supabase's own page behind that email: it confirms the address and signs in. */
  const openConfirmation = async (link: string) => {
    const userId = emailed.get(link);
    if (!userId) return refusal("otp_expired", 403);
    emailed.delete(link);
    await run(sql`UPDATE auth.users SET email_confirmed_at = now() WHERE id = ${userId}`);
    browser().session = open(userId);
    return null;
  };

  const auth = {
    getUser: vi.fn(async () => {
      const { session } = browser();
      if (!session) return { data: { user: null }, error: { ...refusal("", 400), name: "AuthSessionMissingError" } };
      const row = live.has(session.id) ? await find(sql`id = ${session.userId}`) : undefined;
      return row ? { data: { user: asUser(row) }, error: null } : { data: { user: null }, error: refusal("session_not_found", 403) };
    }),
    signInWithPassword: vi.fn(async ({ email, password }: { email: string; password: string }) => {
      const row = await find(sql`lower(email) = lower(${email}) AND encrypted_password = ${password}`);
      const no = (code: string) => ({ data: { user: null, session: null }, error: refusal(code) });
      if (!row) return no("invalid_credentials");
      if (!row.confirmed) return no("email_not_confirmed");
      browser().session = open(row.id);
      return { data: { user: asUser(row), session: {} }, error: null };
    }),
    signOut: vi.fn(async ({ scope }: { scope: "local" | "others" | "global" }) => {
      const { session } = browser();
      if (session && scope === "others") endSessions(session.userId, session.id);
      if (session && scope === "local") live.delete(session.id);
      if (scope !== "others") browser().session = null;
      return { error: null };
    }),
    updateUser: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
      await merge(browser().session!.userId, data);
      return { error: null };
    }),
    resetPasswordForEmail: vi.fn(async (_email: string, _options: { redirectTo: string }) => ({ error: null as null | ReturnType<typeof refusal> })),
    signInWithOAuth: vi.fn(async ({ options }: { provider: string; options: { redirectTo: string } }) => ({ data: { url: `https://auth.test/authorize?redirect_to=${encodeURIComponent(options.redirectTo)}` }, error: null })),
  };

  const admin = {
    createUser: vi.fn(async ({ email, password, email_confirm }: { email: string; password: string; email_confirm: boolean }) => {
      if (await find(sql`lower(email) = lower(${email})`)) return { data: { user: null }, error: refusal("email_exists", 422) };
      const id = randomUUID();
      made.push(id);
      await run(sql`INSERT INTO auth.users (id, email, aud, role, encrypted_password, email_confirmed_at, raw_user_meta_data)
        VALUES (${id}, ${email.toLowerCase()}, 'authenticated', 'authenticated', ${password}, ${email_confirm ? new Date().toISOString() : null}, '{}')`);
      return { data: { user: { id } }, error: null as null | ReturnType<typeof refusal> };
    }),
    updateUserById: vi.fn(async (id: string, { password, email_confirm, user_metadata }: { password: string; email_confirm: boolean; user_metadata: Record<string, unknown> }) => {
      await run(sql`UPDATE auth.users SET encrypted_password = ${password}, email_confirmed_at = coalesce(email_confirmed_at, ${email_confirm ? new Date().toISOString() : null}) WHERE id = ${id}`);
      await merge(id, user_metadata);
      endSessions(id);
      // Supabase drops the email's link once the address is confirmed another way.
      if (email_confirm) for (const [link, userId] of emailed) if (userId === id) emailed.delete(link);
      return { data: { user: { id } }, error: null as null | ReturnType<typeof refusal> };
    }),
  };
  return { auth, admin, open, emailConfirmation, openConfirmation, made, refusal, isLive: (session: Session) => live.has(session.id) };
}
