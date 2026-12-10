"use client";

import {
  createContext,
  Suspense,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { Button } from "@workspace/ui/components/button";

type MobileNavState = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

const MobileNavContext = createContext<MobileNavState | null>(null);

/** Shares the mobile sidebar drawer state between the header and sidebar. */
export function MobileNavProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <MobileNavContext.Provider value={{ open, setOpen }}>
      {/* The URL is request data on [id] routes: reading it under <Suspense> keeps the layout in the static shell. */}
      <Suspense fallback={null}>
        <CloseOnNavigate setOpen={setOpen} />
      </Suspense>
      {children}
    </MobileNavContext.Provider>
  );
}

/** Closes the drawer once a link navigates away. */
function CloseOnNavigate({ setOpen }: { setOpen: (open: boolean) => void }) {
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname, setOpen]);
  return null;
}

export function useMobileNav() {
  const context = useContext(MobileNavContext);
  if (!context) {
    throw new Error("useMobileNav must be used inside MobileNavProvider");
  }
  return context;
}

export function MobileNavTrigger() {
  const { setOpen } = useMobileNav();

  return (
    <Button
      variant="ghost"
      size="icon"
      className="shrink-0 lg:hidden"
      onClick={() => setOpen(true)}
    >
      <Menu className="size-5" />
      <span className="sr-only">Open menu</span>
    </Button>
  );
}
