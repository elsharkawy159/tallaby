"use client";

import { useId, useRef, useState } from "react";
import { SendHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { CHAT_MESSAGE_MAX, TALENT_MAX_FILES, type ChatAbout } from "@workspace/lib/freelancers";
import { cn } from "@workspace/ui/lib/utils";
import { sendMessage } from "@/actions/chat";
import { ActionErrorNote } from "@/components/action-error.client";
import { FileButton, PickedFiles, useFileProblem } from "@/components/file-picker.client";
import { Button } from "@/components/ui";
import { fieldClass } from "@/components/ui/fields";
import { useFiles } from "@/lib/use-files.client";
import { useServerAction } from "@/lib/use-server-action.client";

/**
 * Writes one message. It is checked before it is delivered, so the text stays
 * in the box until the server took it: a refused one is there to fix.
 */
export function Composer({ to, deal, autoFocus, onSent }: { to: { conversationId: string } | { about: ChatAbout }; /** The two agreed on work, so contact details may be sent. */ deal: boolean; autoFocus?: boolean; onSent: (conversationId: string) => void }) {
  const t = useTranslations("chat");
  const id = useId();
  const [body, setBody] = useState("");
  const files = useFiles([], TALENT_MAX_FILES);
  const fileProblem = useFileProblem(files);
  const box = useRef<HTMLTextAreaElement>(null);
  // The same message keeps its id, so sending again after a lost answer delivers it once.
  const attempt = useRef({ id: "", what: "" });
  const { pending, result, run, reset } = useServerAction(sendMessage, { error: "generic" }, (answer) => {
    if (answer.error !== null) return box.current?.focus();
    attempt.current = { id: "", what: "" };
    setBody("");
    files.clear();
    box.current?.focus();
    onSent(answer.conversationId);
  });
  const empty = !body.trim() && files.ids.length === 0;

  const send = () => {
    if (empty || pending || files.uploading) return;
    const what = JSON.stringify([body, files.ids]);
    if (attempt.current.what !== what) attempt.current = { id: crypto.randomUUID(), what };
    run({ id: attempt.current.id, conversationId: null, about: null, ...to, body, fileIds: files.ids });
  };

  return (
    <form
      method="post"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
      className="flex flex-col gap-2.5 border-t border-(--s-line) bg-(--s-surface) px-3 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]"
    >
      <ActionErrorNote client result={result} title={t("notSent")} />
      <PickedFiles files={files} />
      {fileProblem && (
        <p role="alert" className="text-xs font-semibold text-destructive">
          {fileProblem}
        </p>
      )}
      <div className="flex items-end gap-1.5">
        <FileButton icon files={files} disabled={pending} />
        <label htmlFor={id} className="sr-only">
          {t("write")}
        </label>
        <textarea
          ref={box}
          id={id}
          name="message"
          rows={1}
          dir="auto"
          autoFocus={autoFocus}
          value={body}
          readOnly={pending}
          maxLength={CHAT_MESSAGE_MAX}
          placeholder={t("write")}
          aria-describedby={`${id}-note`}
          onChange={(event) => {
            setBody(event.target.value);
            if (result) reset();
          }}
          onKeyDown={(event) => {
            // A phone's Enter makes a new line; the button sends.
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || !matchMedia("(pointer: fine)").matches) return;
            event.preventDefault();
            send();
          }}
          className={cn(fieldClass, "field-sizing-content h-auto max-h-40 min-h-11 flex-1 resize-none py-2.5 text-base leading-[1.6] min-[1021px]:text-sm")}
        />
        <Button type="submit" variant="solid" aria-label={t("send")} disabled={empty || pending || files.uploading} aria-busy={pending} className="size-11 px-0">
          <SendHorizontal aria-hidden className="rtl:-scale-x-100" />
        </Button>
      </div>
      <p id={`${id}-note`} className="text-[11.5px] leading-[1.6] text-pretty text-(--s-subtle)">
        {t(deal ? "dealNote" : "checkNote")}
      </p>
    </form>
  );
}
