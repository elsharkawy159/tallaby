"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { AdminChatMessage } from "@workspace/lib/admin/server";
import { Button } from "@workspace/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { FormAction, dateTime } from "@/components/admin-ui";
import { readChatAction, resolveChatAction } from "./freelancers.server";

type Opened = { messages: AdminChatMessage[]; more: boolean };

/** Reads a reported conversation on request, then closes the report or stops the conversation (F-189e). */
export function ReportedChat({ reportId, name, stopped }: { reportId: string; name: string; stopped: boolean }) {
  const router = useRouter();
  const [chat, setChat] = useState<Opened | null>(null);
  const [pending, startTransition] = useTransition();
  const read = () =>
    startTransition(async () => {
      const result = await readChatAction({ reportId });
      if (result.success) setChat(result);
      else toast.error(result.error);
    });
  const resolve = () =>
    startTransition(async () => {
      const result = await resolveChatAction({ reportId, stop: false });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
      router.refresh();
    });
  return (
    <>
      <Button size="sm" variant="outline" disabled={pending} onClick={read}>
        Read the conversation
      </Button>
      <Button size="sm" disabled={pending} onClick={resolve}>
        Resolve
      </Button>
      {!stopped && (
        <FormAction
          label="Stop the conversation"
          title="Stop this conversation?"
          description="Both people can still read it, and neither can write in it again. The report is resolved. No email is sent."
          confirmLabel="Stop it"
          destructive
          run={() => resolveChatAction({ reportId, stop: true })}
        />
      )}
      <Dialog open={chat !== null} onOpenChange={(open) => !open && setChat(null)}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Conversation with <bdi>{name}</bdi>
            </DialogTitle>
            <DialogDescription>{chat?.more ? "The last 200 messages." : "All the messages."} This opening is in the audit log. Links to files work for 5 minutes.</DialogDescription>
          </DialogHeader>
          <ol className="space-y-3">
            {chat?.messages.map((message) => (
              <li key={message.id} className="rounded-lg border p-3">
                <p className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    <bdi className="font-medium text-foreground">{message.from}</bdi>
                    {message.reporter && " (sent the report)"}
                  </span>
                  <span>{dateTime(message.at)}</span>
                </p>
                {message.body && (
                  <p dir="auto" className="mt-1 text-sm whitespace-pre-line [overflow-wrap:anywhere]">
                    {message.body}
                  </p>
                )}
                {message.files.map((file, index) => (
                  <p key={index} className="mt-1 text-sm">
                    {file.url ? (
                      <a href={file.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                        <bdi>{file.name}</bdi>
                      </a>
                    ) : (
                      <span className="text-muted-foreground">
                        <bdi>{file.name}</bdi> (could not be opened)
                      </span>
                    )}
                  </p>
                ))}
              </li>
            ))}
          </ol>
        </DialogContent>
      </Dialog>
    </>
  );
}
