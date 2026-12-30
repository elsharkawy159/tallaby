"use client";

import { useState } from "react";
import { Button } from "@workspace/ui/components/button";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { buildWhatsAppUrl, toWhatsAppNumber } from "@workspace/ui/lib/contact";
import { cn } from "@workspace/ui/lib/utils";
import { toast } from "sonner";
import { markSellerContacted } from "../sellers.server";
import { dateTime } from "@/components/admin-ui";
import { buildSellerWelcomeMessage } from "../sellers.lib";
import type { Seller } from "../sellers.types";

/**
 * Opens WhatsApp with the welcome message and records the contact. Green
 * until the seller is contacted, gray afterwards, and always clickable.
 */
export function SellerWhatsAppButton({ seller }: { seller: Seller }) {
  // Set right after a click, so the button turns gray before the refresh.
  const [justContactedAt, setJustContactedAt] = useState<string | null>(null);
  const contactedAt = justContactedAt ?? seller.adminContactedAt ?? null;

  // Same order as the phone shown in the Seller column.
  const phone = [seller.ownerPhone, seller.supportPhone].find(
    (value) => toWhatsAppNumber(value) !== null
  );
  // Built on the server for the seller's setup step; the plain welcome if that failed.
  const url = buildWhatsAppUrl(
    phone,
    seller.whatsAppMessage || buildSellerWelcomeMessage(seller, seller.ownerName)
  );

  if (!url) {
    return (
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8 text-muted-foreground/40"
        disabled
        title="No valid WhatsApp number on file"
        aria-label="No WhatsApp number"
      >
        <WhatsAppIcon fill="currentColor" className="h-4 w-4" />
      </Button>
    );
  }

  const handleClick = async () => {
    // Open synchronously inside the click so the popup isn't blocked.
    window.open(url, "_blank", "noopener,noreferrer");
    setJustContactedAt(new Date().toISOString());
    const result = await markSellerContacted(seller.id);
    if (result.success) {
      if (result.adminContactedAt) setJustContactedAt(result.adminContactedAt);
    } else {
      toast.error(result.error || "Failed to record the contact");
    }
  };

  const label = contactedAt
    ? `Contacted ${dateTime(contactedAt)}. Click to message again`
    : "Message on WhatsApp";

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={handleClick}
      title={label}
      aria-label={label}
      className={cn(
        "h-8 w-8",
        contactedAt
          ? "text-muted-foreground hover:text-foreground"
          : "bg-success-soft text-success hover:bg-success-soft hover:text-success"
      )}
    >
      <WhatsAppIcon fill="currentColor" className="h-4 w-4" />
    </Button>
  );
}
