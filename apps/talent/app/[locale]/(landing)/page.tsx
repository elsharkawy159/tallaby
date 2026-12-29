import { getLocale } from "next-intl/server";
import { resolveLocale } from "@/i18n/routing";
import { Landing } from "./landing";
import { landingMetadata } from "./landing.lib";

export const generateMetadata = async () => landingMetadata(resolveLocale(await getLocale()));

/** The freelancer page, until the marketplace opens here (ROADMAP.md F-189, step 3). */
export default function HomePage() {
  return <Landing />;
}
