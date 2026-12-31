import type { ChatReply } from "@workspace/chat-agent/types";
import { getPublicUrl } from "@workspace/ui/lib/utils";

/** The same answer with its photos as addresses the page can load. */
export function toPageReply(reply: ChatReply): ChatReply {
  if (reply.kind !== "ai") return reply;
  return { ...reply, products: reply.products.map((product) => ({ ...product, image: product.image && (getPublicUrl(product.image, "products") || null) })) };
}
