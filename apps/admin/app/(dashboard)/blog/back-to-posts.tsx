import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@workspace/ui/components/button";

export function BackToPosts() {
  return (
    <Button asChild variant="outline" size="sm">
      <Link href="/blog">
        <ArrowLeft aria-hidden /> All posts
      </Link>
    </Button>
  );
}
