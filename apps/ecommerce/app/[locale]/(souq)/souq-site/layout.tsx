import "@workspace/ui/globals.css";
import "../../(shop)/globals.css";
import { BaseMessagesProvider } from "@/components/layout/base-messages-provider";

/**
 * Tallaby Souq (souq.<root>, F-118c), reached only through lib/souq-routing.ts.
 * A bare layout: no marketing or shop chrome and no session, so its pages stay
 * cacheable.
 */
export default function SouqLayout({ children }: { children: React.ReactNode }) {
  return <BaseMessagesProvider>{children}</BaseMessagesProvider>;
}
