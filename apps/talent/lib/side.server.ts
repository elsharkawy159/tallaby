import { cookies } from "next/headers";
import { SIDE_COOKIE, type Side } from "./side.lib";

/** For server actions. */
export async function rememberSide(side: Side): Promise<void> {
  (await cookies()).set(SIDE_COOKIE, side, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
}
