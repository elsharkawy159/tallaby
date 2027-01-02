"use client";

import { useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import type { IdType } from "@workspace/lib/identity";
import type { AdminIdentityCheck } from "@workspace/lib/identity/server";
import { Button } from "@workspace/ui/components/button";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@workspace/ui/components/dialog";
import { Label } from "@workspace/ui/components/label";
import { FormAction, number } from "@/components/admin-ui";
import { openPhotosAction, rejectIdentityAction, verifyIdentityAction } from "./identity-checks.server";

type Check = Pick<AdminIdentityCheck, "id" | "submittedAt" | "legalName" | "idType" | "hasPhotos" | "status">;
type Photos = { front: string; back: string | null };

const NUMBER_LABELS: Record<IdType, string> = {
  national_id: "National ID number, from the photo",
  passport: "Passport number, from the photo",
  commercial_register: "Commercial register number, from the photo",
};

/** The photos of one check. The links last a minute, so they are asked for each time the dialog opens. */
function usePhotos(checkId: string) {
  const [photos, setPhotos] = useState<Photos | { error: string } | null>(null);
  const asked = useRef(0);
  const load = async () => {
    const turn = ++asked.current;
    setPhotos(null);
    const result = await openPhotosAction({ checkId }).catch(() => ({ success: false as const, error: "The photos could not be loaded. Try again." }));
    // Only the last opening counts.
    if (turn === asked.current) setPhotos(result.success ? result.photos : { error: result.error });
  };
  return { photos, load };
}

function PhotoList({ photos, load }: ReturnType<typeof usePhotos>) {
  if (!photos) {
    return (
      <p role="status" className="flex items-center gap-2 text-[13px] text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" aria-hidden />
        Opening the photos...
      </p>
    );
  }
  if ("error" in photos) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-2">
        <p className="text-[13px] text-destructive-foreground">{photos.error}</p>
        <Button size="sm" variant="outline" onClick={() => void load()}>
          Try again
        </Button>
      </div>
    );
  }
  return (
    <div className="grid gap-2">
      {[photos.front, photos.back].map(
        (src, index) =>
          src && (
            // eslint-disable-next-line @next/next/no-img-element -- a private link that ends in a minute: the image optimizer would keep a copy
            <img key={src} src={src} alt={index === 0 ? "Front of the ID" : "Back of the ID"} referrerPolicy="no-referrer" className="w-full rounded-md border" />
          ),
      )}
    </div>
  );
}

/** Verify: the admin reads the photos and types the number. An old check has no photos, only the number the person typed. */
export function VerifyIdentityAction({ check }: { check: Check }) {
  const view = usePhotos(check.id);
  const [others, setOthers] = useState(0);
  const [sameIdOk, setSameIdOk] = useState(false);
  const { hasPhotos } = check;
  return (
    <FormAction
      label="Check"
      variant="default"
      className="flex-1"
      wide={hasPhotos}
      title={
        <>
          Is this the ID of <bdi>{check.legalName}</bdi>?
        </>
      }
      description={hasPhotos ? "The name must be the same, and the photos clear. Every opening is logged." : "They sent the number before photos were asked for. They can then withdraw to an account in this name."}
      fields={hasPhotos ? [{ name: "idNumber", label: NUMBER_LABELS[check.idType], min: 1, max: 80 }] : []}
      onOpen={() => {
        setOthers(0);
        setSameIdOk(false);
        if (hasPhotos) void view.load();
      }}
      blocked={(hasPhotos && !(view.photos && "front" in view.photos)) || (others > 0 && !sameIdOk)}
      confirmLabel="Verify"
      above={hasPhotos && <PhotoList {...view} />}
      run={async ({ idNumber }) => {
        const result = await verifyIdentityAction({ checkId: check.id, submittedAt: check.submittedAt, idNumber, sameIdOk });
        if (!result.success && result.others) setOthers(result.others);
        return result;
      }}
    >
      {others > 0 && (
        <div className="flex items-start gap-2 rounded-md border p-3">
          <Checkbox id={`same-${check.id}`} checked={sameIdOk} onCheckedChange={(value) => setSameIdOk(value === true)} />
          <Label htmlFor={`same-${check.id}`} className="leading-snug font-normal">
            {others === 1 ? "Another account uses" : `${number(others)} other accounts use`} this ID number. Verify it anyway.
          </Label>
        </div>
      )}
    </FormAction>
  );
}

/** Turns down a waiting ID, or takes back an approved one. The person reads the reason. */
export function RejectIdentityAction({ check }: { check: Check & { status: "submitted" | "verified" } }) {
  const verb = check.status === "verified" ? "Revoke" : "Reject";
  return (
    <FormAction
      label={verb}
      className={check.status === "verified" ? undefined : "flex-1"}
      title={
        <>
          {verb} the ID of <bdi>{check.legalName}</bdi>?
        </>
      }
      description="They see the reason and can send the ID again. Withdrawals that already wait are not touched."
      fields={[{ name: "reason", label: "Reason", multiline: true, placeholder: "For example: the photo isn't clear" }]}
      confirmLabel={verb}
      destructive
      run={({ reason }) => rejectIdentityAction({ checkId: check.id, submittedAt: check.submittedAt, status: check.status, reason: reason ?? "" })}
    />
  );
}

/** The photos of a check that was already decided. */
export function PhotosButton({ checkId, legalName }: { checkId: string; legalName: string }) {
  const view = usePhotos(checkId);
  return (
    <Dialog onOpenChange={(open) => open && void view.load()}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          Photos
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="leading-snug">
            ID of <bdi>{legalName}</bdi>
          </DialogTitle>
          <DialogDescription>Every opening is logged.</DialogDescription>
        </DialogHeader>
        <PhotoList {...view} />
      </DialogContent>
    </Dialog>
  );
}
