import type { SupabaseClient } from "@supabase/supabase-js";

type Auth = Pick<SupabaseClient["auth"], "signOut" | "getUser">;

const SECONDS = 8;

/** The answer, or an error once Supabase took too long: somebody may hold a lock meanwhile. */
export async function inTime<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => void (timer = setTimeout(() => reject(new Error("Supabase didn't answer")), SECONDS * 1000)));
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/** Ends every other session of who is signed in here, and makes sure of it. Throws when it isn't sure. */
export async function endOtherSessions(auth: Auth, userId: string): Promise<void> {
  const { error } = await inTime(auth.signOut({ scope: "others" }));
  if (error) throw error;
  // The library hides a refusal (401, 403, 404), as when this session is gone itself. Then nothing was ended.
  const { data, error: gone } = await auth.getUser();
  if (data.user?.id !== userId) throw gone ?? new Error("The other sessions weren't ended");
}
