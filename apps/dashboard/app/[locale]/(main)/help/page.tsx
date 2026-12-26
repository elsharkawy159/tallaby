import { Suspense } from "react";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { PageContainer } from "@/components/seller-ui";
import { HelpData } from "./help.data";

export const instant = true;

export default function HelpPage() {
  return (
    <Suspense fallback={<HelpSkeleton />}>
      <HelpData />
    </Suspense>
  );
}

function HelpSkeleton() {
  return (
    <PageContainer>
      <Skeleton className="h-8 w-48 max-w-full" />
      <div className="grid grid-cols-2 gap-3.5 max-[860px]:grid-cols-1">
        <Skeleton className="h-44 rounded-(--s-r-card)" />
        <Skeleton className="h-44 rounded-(--s-r-card)" />
      </div>
      <Skeleton className="h-80 rounded-(--s-r-card)" />
    </PageContainer>
  );
}
