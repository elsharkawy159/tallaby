"use client";

import { Fragment } from "react";
import { useRouter } from "@/i18n/navigation";

/**
 * Next keeps visited pages alive, with what was typed and the last message.
 * This starts a page over on each new visit; Back and a refresh still bring
 * everything back.
 */
export function FreshPage({ children }: { children: React.ReactNode }) {
  return <Fragment key={useRouter().bfcacheId}>{children}</Fragment>;
}
