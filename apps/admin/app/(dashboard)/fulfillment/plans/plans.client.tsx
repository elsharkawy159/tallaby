"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { Switch } from "@workspace/ui/components/switch";
import type { FulfillmentPlanView } from "@workspace/lib/fulfillment";
import { togglePlanActive } from "../fulfillment.server";
import { PlanFormDialog } from "./plan-form-dialog";

/** The plan form, mounted only while it is open so it always starts from the saved plan. */
function PlanForm({ plan, onClose }: { plan: FulfillmentPlanView | null; onClose: () => void }) {
  const router = useRouter();
  return (
    <PlanFormDialog
      plan={plan}
      open
      onOpenChange={(open) => !open && onClose()}
      onSaved={() => {
        onClose();
        router.refresh();
      }}
    />
  );
}

export function NewPlanButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus aria-hidden />
        New plan
      </Button>
      {open && <PlanForm plan={null} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Show or hide one plan to sellers, and edit it. */
export function PlanControls({ plan }: { plan: FulfillmentPlanView }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();

  const toggle = (isActive: boolean) =>
    startTransition(async () => {
      const result = await togglePlanActive(plan.id, isActive);
      if (result.success) {
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });

  return (
    <div className="flex items-center gap-3">
      <Switch
        checked={plan.isActive}
        disabled={pending}
        onCheckedChange={toggle}
        aria-label={`${plan.isActive ? "Deactivate" : "Activate"} ${plan.nameEn}`}
      />
      <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
        <Pencil aria-hidden />
        Edit
      </Button>
      {editing && <PlanForm plan={plan} onClose={() => setEditing(false)} />}
    </div>
  );
}
