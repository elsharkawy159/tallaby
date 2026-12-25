import { ExternalLink } from "lucide-react";
import { CopyButton } from "@/components/admin-ui/copy-button.client";
import { storeHostname, storeUrl } from "@workspace/lib/storefront";
import { cn } from "@workspace/ui/lib/utils";

/** Where shoppers open a store: the custom domain when it is active, else the subdomain, with open and copy. */
export function StoreAddress({ subdomain, domain, className }: { subdomain: string; domain?: string | null; className?: string }) {
  const host = storeHostname(subdomain, domain);
  const url = storeUrl(subdomain, domain);
  return (
    <span className={cn("inline-flex max-w-full min-w-0 items-center gap-0.5", className)}>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        title="Open the storefront in a new tab"
        className="inline-flex min-w-0 items-center gap-1 text-primary-ink hover:underline"
      >
        <span className="truncate">{host}</span>
        <ExternalLink className="size-3 shrink-0" aria-hidden />
      </a>
      <CopyButton value={url} />
    </span>
  );
}
