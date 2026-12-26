"use client";

import { useState, useTransition } from "react";
import { Download, ImageIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { getOrderItemUploads, type OrderUploadLink } from "./order-uploads.server";

/** The customer's photos for one line. The links are asked for on click and stop working after 10 minutes. */
export function OrderUploads({ orderId, orderItemId, count }: { orderId: string; orderItemId: string; count: number }) {
  const [links, setLinks] = useState<OrderUploadLink[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  const show = () =>
    startTransition(async () => {
      const found = await getOrderItemUploads(orderId, orderItemId).catch(() => null);
      setFailed(!found?.length);
      setLinks(found);
    });

  if (links?.length) {
    return (
      <ul className="flex flex-wrap gap-2 pt-1">
        {links.map((link, index) => (
          <li key={link.path} className="flex flex-col gap-1">
            <a href={link.view} target="_blank" rel="noopener noreferrer" className="block size-20 overflow-hidden rounded-lg border bg-card">
              {/* eslint-disable-next-line @next/next/no-img-element -- a short-lived private link */}
              <img src={link.view} alt={`Customer photo ${index + 1}`} className="size-full object-cover" />
            </a>
            {link.download && (
              <a href={link.download} className="inline-flex items-center gap-1 text-xs text-primary-ink hover:underline">
                <Download className="size-3" aria-hidden />
                Download
              </a>
            )}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 pt-1">
      <Button variant="outline" size="sm" onClick={show} disabled={pending}>
        <ImageIcon aria-hidden />
        {pending ? "Loading…" : `Show ${count === 1 ? "photo" : `${count} photos`}`}
      </Button>
      {failed && <span className="text-xs text-destructive-foreground">The photos could not be loaded.</span>}
    </div>
  );
}
