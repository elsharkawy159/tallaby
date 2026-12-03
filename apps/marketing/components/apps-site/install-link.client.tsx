"use client";

import * as React from "react";
import { CtaButton } from "@/components/marketing/site/cta-button";

const WINDOW_NAME = "tallaby-install";
const WIDTH = 520;
const HEIGHT = 760;

/**
 * "Install": opens the dashboard's small page that asks which store (and signs
 * the seller in first when needed) in a pop-up over this page. Phones, a
 * blocked pop-up, a new-tab click and no JavaScript all follow the plain link.
 */
export function InstallLink({ href, children, ...props }: { href: string } & Omit<React.ComponentProps<typeof CtaButton>, "asChild" | "onClick">) {
  const open = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!window.matchMedia("(min-width: 768px) and (pointer: fine)").matches) return;
    const left = Math.round(window.screenX + (window.outerWidth - WIDTH) / 2);
    const top = Math.round(window.screenY + Math.max(0, (window.outerHeight - HEIGHT) / 2));
    const popup = window.open(href, WINDOW_NAME, `popup,width=${WIDTH},height=${HEIGHT},left=${left},top=${top}`);
    if (!popup) return;
    event.preventDefault();
    popup.focus();
  };
  return (
    <CtaButton asChild {...props}>
      <a href={href} onClick={open}>
        {children}
      </a>
    </CtaButton>
  );
}
