import { getLocale } from "next-intl/server";
import { talentOrigin } from "@workspace/lib/storefront/platform-hosts";
import { listOwnServices } from "@workspace/lib/freelancers/server";
import { localePath, resolveLocale } from "@/i18n/routing";
import { requireFreelancer } from "@/lib/auth/session.server";
import { countryOptions } from "@/lib/countries.server";
import { isShown } from "@/lib/public/public.lib";
import { ProfileForm } from "./profile-form.client";
import { PublicLink } from "./public-link.client";

export async function ProfileData() {
  const [{ userId, freelancer }, locale] = await Promise.all([requireFreelancer(), getLocale()]);
  const services = await listOwnServices(userId);
  return (
    <>
      <PublicLink url={`${talentOrigin()}${localePath(`/freelancers/${freelancer.username}`, resolveLocale(locale))}`} open={freelancer.status === "active" && services.some(isShown)} />
      <ProfileForm freelancer={freelancer} countries={countryOptions(locale)} />
    </>
  );
}
