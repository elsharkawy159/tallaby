"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { ChoiceCard, ChoiceGroup } from "@workspace/ui/components/choice-card";
import { Label } from "@workspace/ui/components/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select";
import type { SalesPermission } from "@workspace/lib/sales/server";
import { Panel, PanelBody, PanelHeader, isolate } from "@/components/admin-ui";
import type { AccessPerson } from "../_lib/sales-pages.server";
import { refusalOf } from "../_lib/sales-form.lib";
import { ACCESS_LABELS, COPY } from "../_lib/sales.copy";
import { giveAccessAction, removeAccessAction } from "../sales.server";
import { AskDialog } from "./ask-dialog.client";

const text = COPY.access;
const PERMISSIONS = Object.keys(ACCESS_LABELS) as SalesPermission[];
export const personName = (person: AccessPerson) => person.name || person.email || COPY.person.someone;
const failed = () => ({ ok: false as const, error: "failed" as const });

/** `does`: what removing it changes for this person. */
export function RemoveAccess({ userId, name, permission, does }: { userId: string; name: string; permission: SalesPermission; does: string }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button type="button" size="sm" variant="outline" onClick={() => setAsking(true)}>
        {text.remove}
        <span className="sr-only">
          : {name}, {ACCESS_LABELS[permission]}
        </span>
      </Button>
      <AskDialog
        open={asking}
        onClose={() => setAsking(false)}
        title={text.removeTitle(isolate(name))}
        text={does}
        confirmLabel={text.remove}
        destructive
        run={async () => {
          const answer = await removeAccessAction({ userId, permission }).catch(failed);
          if (!answer.ok) return refusalOf(answer).error;
          toast.success(text.removed);
          return null;
        }}
      />
    </>
  );
}

export function GiveAccess({ admins }: { admins: AccessPerson[] }) {
  const [userId, setUserId] = useState("");
  const [permission, setPermission] = useState<SalesPermission>("sales.manage");
  const [asking, setAsking] = useState(false);
  const [missing, setMissing] = useState(false);
  const chosen = admins.find((admin) => admin.userId === userId);
  return (
    <Panel>
      <PanelHeader title={text.give} />
      <PanelBody className="gap-5">
        {admins.length === 0 ? (
          <p className="text-sm text-muted-foreground">{text.noAdmins}</p>
        ) : (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="access-who">{text.who}</Label>
              <Select
                value={userId}
                onValueChange={(value) => {
                  setUserId(value);
                  setMissing(false);
                }}
              >
                <SelectTrigger id="access-who" className="w-full" aria-invalid={missing || undefined} aria-describedby={missing ? "access-who-error" : undefined}>
                  <SelectValue placeholder={text.whoNone} />
                </SelectTrigger>
                <SelectContent>
                  {admins.map((admin) => (
                    <SelectItem key={admin.userId} value={admin.userId}>
                      <bdi>{personName(admin)}</bdi>
                      {admin.name && admin.email && <bdi className="text-muted-foreground">{admin.email}</bdi>}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {missing && (
                <p id="access-who-error" role="alert" className="text-sm text-destructive-foreground">
                  {text.whoNone}
                </p>
              )}
            </div>
            <ChoiceGroup aria-label={text.what} stack columns={2} value={permission} onValueChange={(value) => setPermission(value as SalesPermission)}>
              {PERMISSIONS.map((one) => (
                <ChoiceCard className="justify-start" key={one} value={one} title={ACCESS_LABELS[one]} description={text.texts[one]} indicator />
              ))}
            </ChoiceGroup>
            <div>
              <Button
                type="button"
                onClick={() => {
                  if (chosen) return setAsking(true);
                  setMissing(true);
                  document.getElementById("access-who")?.focus();
                }}
              >
                {text.give}
              </Button>
            </div>
          </>
        )}
      </PanelBody>
      <AskDialog
        open={asking && chosen !== undefined}
        onClose={() => setAsking(false)}
        title={chosen ? text.giveTitle(isolate(personName(chosen))) : ""}
        text={`${ACCESS_LABELS[permission]}. ${text.texts[permission]}`}
        confirmLabel={text.give}
        run={async () => {
          const answer = await giveAccessAction({ userId, permission }).catch(failed);
          if (!answer.ok) return refusalOf(answer).error;
          toast.success(text.given);
          setUserId("");
          return null;
        }}
      />
    </Panel>
  );
}
