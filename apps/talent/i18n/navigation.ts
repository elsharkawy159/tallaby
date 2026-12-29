import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

const navigation = createNavigation(routing);

/** Use these for every link and redirect inside the site, so people on /en stay on /en. */
export const { Link, usePathname, useRouter, getPathname } = navigation;

// Typed on its own so TypeScript knows the code after a call never runs.
export const redirect: typeof navigation.redirect = navigation.redirect;
