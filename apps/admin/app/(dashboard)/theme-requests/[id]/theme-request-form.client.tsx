"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { Label } from "@workspace/ui/components/label";
import { Textarea } from "@workspace/ui/components/textarea";
import { THEME_REQUEST_REPLY_MAX, THEME_REQUEST_STATUSES, type ThemeRequestStatus } from "@workspace/lib/theme-requests";
import { FormAction, statusMeta } from "@/components/admin-ui";
import { updateThemeRequestAction } from "../theme-requests.server";

const STATUS_HELP: Record<ThemeRequestStatus, string> = {
  new: "Not started. The seller isn't notified.",
  in_progress: "The seller gets a bell + push notification.",
  ready: "Bell + push and an email. Ship the theme to the gallery first.",
  declined: "Bell + push and an email. Say why in the reply.",
};

export function ThemeRequestForm({
  requestId,
  sellerName,
  status,
  reply,
}: {
  requestId: string;
  sellerName: string;
  status: ThemeRequestStatus;
  reply: string | null;
}) {
  const router = useRouter();
  const [next, setNext] = useState<ThemeRequestStatus>(status);
  const [text, setText] = useState(reply ?? "");
  const [pending, startTransition] = useTransition();
  const changed = next !== status || text.trim() !== (reply ?? "");
  const save = () => updateThemeRequestAction({ requestId, status: next, reply: text.trim() || null });

  const saveNow = () =>
    startTransition(async () => {
      const result = await save();
      if (result.success) {
        toast.success(result.message);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });

  return (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">Status</legend>
        {THEME_REQUEST_STATUSES.map((value) => (
          <label
            key={value}
            className="flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-sm has-checked:border-primary has-checked:bg-primary-soft"
          >
            <input
              type="radio"
              name="status"
              value={value}
              checked={next === value}
              onChange={() => setNext(value)}
              className="mt-0.5 accent-primary"
            />
            <span>
              <span className="font-medium">{statusMeta("request", value).label}</span>
              <span className="block text-xs text-muted-foreground">{STATUS_HELP[value]}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="space-y-1.5">
        <Label htmlFor="theme-request-reply">Reply to the seller</Label>
        <Textarea
          id="theme-request-reply"
          rows={5}
          dir="auto"
          maxLength={THEME_REQUEST_REPLY_MAX}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Shown on the seller's request list and in the ready/declined email."
        />
        <p className="text-xs text-muted-foreground">
          {text.length}/{THEME_REQUEST_REPLY_MAX}. Saving the same status again notifies nobody.
        </p>
      </div>
      {next === "declined" && status !== "declined" ? (
        <FormAction
          label="Save"
          variant="default"
          size="default"
          className="w-full"
          title={
            <>
              Decline the request from <bdi>{sellerName}</bdi>?
            </>
          }
          description={
            text.trim()
              ? "They get a notification and an email with your reply."
              : "They get a notification and an email. You haven't written a reply saying why."
          }
          confirmLabel="Decline"
          destructive
          run={save}
        />
      ) : (
        <Button className="w-full" disabled={pending || !changed} onClick={saveNow}>
          {pending ? "Saving…" : "Save"}
        </Button>
      )}
    </div>
  );
}
