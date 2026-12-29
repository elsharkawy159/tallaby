import { getLocale } from "next-intl/server";
import { resolveLocale } from "@/i18n/routing";
import { Landing } from "../landing";
import { landingMetadata } from "../landing.lib";

export const generateMetadata = async () => landingMetadata(resolveLocale(await getLocale()));

/** The page to share with freelancers. Its address never changes. */
export default function JoinPage() {
  return <Landing />;
}
