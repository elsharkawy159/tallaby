import { bottomNav, NAV_LAYOUTS } from "../../sections/bottom-nav";
import type { LibraryEntry } from "../types";

export const BOTTOM_NAV_ENTRIES: readonly LibraryEntry[] = NAV_LAYOUTS.map(({ value, label }) => ({
  id: `bottom-nav-${value}`,
  category: "bottom-nav",
  kit: "bottom-nav",
  name: label,
  make: bottomNav,
  settings: { layout: value },
  keywords: ["mobile", "bottom navigation bar", "tabs", "dock", "شريط التنقل", "موبايل", "القائمة السفلية", label.ar, label.en],
}));
