import { Skeleton } from "@workspace/ui/components/skeleton";
import { PageContainer } from "@/components/seller-ui";

// The product form's shape. The add page's skeleton draws the AI/file/manual
// choice, which the edit page never shows.
export function EditProductSkeleton() {
  return (
    <PageContainer>
      <Skeleton className="h-(--s-h-md) w-64 rounded-full" />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-4">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex flex-col gap-4 rounded-(--s-r-card) border border-(--s-line) bg-(--s-glass) p-[22px]">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-(--s-h-field) w-full rounded-(--s-r-field)" />
              <Skeleton className="h-24 w-full rounded-(--s-r-field)" />
            </div>
          ))}
        </div>
        <Skeleton className="hidden h-72 rounded-(--s-r-card) lg:block" />
      </div>
    </PageContainer>
  );
}
