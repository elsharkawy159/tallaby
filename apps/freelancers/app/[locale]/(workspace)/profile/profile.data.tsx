import { getLocale } from "next-intl/server";
import { requireFreelancer } from "@/lib/auth/session.server";
import { countryOptions } from "@/lib/countries.server";
import { ProfileForm } from "./profile-form.client";

export async function ProfileData() {
  const [{ freelancer }, locale] = await Promise.all([requireFreelancer(), getLocale()]);
  return <ProfileForm freelancer={freelancer} countries={countryOptions(locale)} />;
}
