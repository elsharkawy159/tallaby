"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { getTranslations } from "next-intl/server";
import { noteSignIn } from "@workspace/lib/notifications/server";

import { createClient } from "@/supabase/server";

/**
 * Signs a user in and routes them to the surface their role belongs to.
 * The role check itself lives in the proxy and in lib/auth.ts guards — this
 * only decides where to land, and deliberately gives no hint about which roles
 * exist when the credentials are wrong.
 */
export async function login(email: string, password: string) {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  const { data: profile } = await supabase
    .from("users")
    .select("role, isVerified:is_verified, isSuspended:is_suspended")
    .eq("id", data.user.id)
    .single();

  const t = await getTranslations("login");

  if (!profile || profile.isSuspended) {
    await supabase.auth.signOut();
    return { success: false, error: t("forbidden") };
  }

  if (profile.role === "driver") {
    noteSignIn(after, "shipping", data.user.id);
    return { success: true, redirectTo: "/" };
  }

  if (profile.role === "admin" && profile.isVerified) {
    noteSignIn(after, "shipping", data.user.id);
    return { success: true, redirectTo: "/" };
  }

  await supabase.auth.signOut();
  return { success: false, error: t("forbidden") };
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
