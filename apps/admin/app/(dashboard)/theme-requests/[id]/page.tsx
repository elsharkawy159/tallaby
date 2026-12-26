import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, Palette } from "lucide-react";
import { logServerError } from "@workspace/db/log";
import { isUuid } from "@workspace/lib/admin";
import { AdminPage, LoadError, NoAccess, PageSkeleton, Panel, PanelBody, PanelHeader, StatusBadge, dateTime } from "@/components/admin-ui";
import { checkAdminPermission } from "@/lib/auth/admin-auth";
import { Fact, FactList } from "../../_components/entity/facts";
import { IdentityHeader } from "../../_components/entity/identity-header";
import { getThemeRequestWithImages, type ThemeRequestWithImages } from "../theme-requests.data";
import { ThemeRequestForm } from "./theme-request-form.client";

export const metadata = { title: "Theme request" };
export const instant = true;

interface PageProps {
  params: Promise<{ id: string }>;
}

/** One theme request (ROADMAP.md F-77): what the seller sent, and the status and reply form. */
export default function ThemeRequestPage({ params }: PageProps) {
  return (
    <Suspense fallback={<PageSkeleton kind="detail" />}>
      <ThemeRequestContent params={params} />
    </Suspense>
  );
}

async function ThemeRequestContent({ params }: PageProps) {
  if (!(await checkAdminPermission("canManageUsers"))) return <NoAccess />;
  const { id } = await params;
  if (!isUuid(id)) notFound();
  let request: ThemeRequestWithImages | null;
  try {
    request = await getThemeRequestWithImages(id);
  } catch (error) {
    logServerError("admin", "theme request load failed", { requestId: id }, error);
    return <LoadError message="This request could not be loaded." />;
  }
  if (!request) notFound();
  const seller = request.sellerName ?? "Seller";

  return (
    <AdminPage
      header={
        <IdentityHeader
          back={{ href: "/theme-requests", label: "Theme requests" }}
          icon={Palette}
          title="Theme request"
          subtitle={
            <>
              From <bdi>{seller}</bdi>, sent {dateTime(request.createdAt)}
            </>
          }
          badges={<StatusBadge kind="request" status={request.status} />}
        />
      }
    >
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Panel>
          <PanelHeader title="What the seller sent" />
          <PanelBody className="gap-5 text-sm">
            <FactList>
              <Fact label="Seller">
                <Link className="hover:underline" href={`/sellers/${request.sellerId}`}>
                  {seller}
                </Link>
                {request.sellerEmail && <span className="block text-xs font-normal text-muted-foreground">{request.sellerEmail}</span>}
              </Fact>
              <Fact label="Store">
                {request.storeId ? (
                  <Link className="hover:underline" href={`/stores/${request.storeId}`}>
                    {request.storeName ?? request.subdomain ?? "Store"}
                  </Link>
                ) : (
                  "Store deleted"
                )}
              </Fact>
              <Fact label="Reference link">
                {request.referenceUrl && (
                  <a href={request.referenceUrl} target="_blank" rel="noopener noreferrer nofollow" dir="ltr" className="text-primary-ink hover:underline">
                    {request.referenceUrl} <ExternalLink className="inline size-3.5" aria-hidden />
                  </a>
                )}
              </Fact>
              {request.handledAt && (
                <Fact label="Last update">
                  {dateTime(request.handledAt)}
                  {request.handledByEmail && <span className="block text-xs font-normal text-muted-foreground">{request.handledByEmail}</span>}
                </Fact>
              )}
            </FactList>
            <Block title="Description">{request.description}</Block>
            <Block title="Note">{request.note}</Block>
            <Images request={request} />
          </PanelBody>
        </Panel>
        <Panel>
          <PanelHeader title="Status and reply" />
          <PanelBody>
            <ThemeRequestForm
              key={`${request.status}-${request.adminReply ?? ""}`}
              requestId={request.id}
              sellerName={seller}
              status={request.status}
              reply={request.adminReply}
            />
          </PanelBody>
        </Panel>
      </div>
    </AdminPage>
  );
}

function Block({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section className="space-y-1">
      <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
      <p className="text-left whitespace-pre-line [overflow-wrap:anywhere]" dir="auto">
        {children || <span className="text-muted-foreground">None</span>}
      </p>
    </section>
  );
}

function Images({ request }: { request: ThemeRequestWithImages }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-medium text-muted-foreground">Images ({request.imagePaths.length})</h3>
      {request.imageUrls.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {request.imageUrls.map((url, index) => (
            <li key={url}>
              {/* Short-lived signed link to the private bucket (30 minutes). */}
              <a href={url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-lg border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={`Seller image ${index + 1}`} className="aspect-square w-full object-cover" />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">{request.imagePaths.length ? "Images couldn't be loaded." : "None"}</p>
      )}
    </section>
  );
}
