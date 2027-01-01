"use client";

import { useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ImageUp, LoaderCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { BUTTON_TEXT_MAX, CHAT_IMAGE_MAX_BYTES } from "@workspace/chat-agent/settings";
import { ChatPreview } from "@workspace/store-chat-ui/look";
import { getPublicUrl } from "@workspace/ui/lib/utils";
import { Field, FieldRow, SellerButton, TextInput } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import type { ChatDraft } from "./chat-draft.lib";
import { uploadChatImage } from "./tallaby-chat.server";

const HEX = /^#[0-9a-f]{6}$/i;

/** The chat button's own image, and the short text beside it. */
export function ChatButtonFields({ storeId, draft, disabled, onChange }: { storeId: string; draft: ChatDraft; disabled: boolean; onChange: (change: Partial<ChatDraft>) => void }) {
  const t = useTranslations("tallabyChatApp");
  const input = useRef<HTMLInputElement>(null);
  const [isUploading, startUploading] = useTransition();

  const upload = (file: File) => {
    if (file.size > CHAT_IMAGE_MAX_BYTES) {
      toast.error(t("errors.image"));
      return;
    }
    startUploading(async () => {
      const form = new FormData();
      form.set("image", file);
      const result = await uploadChatImage(storeId, form);
      if (result.success) onChange({ image: result.data });
      else toast.error(t(`errors.${result.error}`));
    });
  };

  return (
    <>
      <Field label={t("image.label")} note={t("image.note")}>
        <div className="flex flex-wrap items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element -- 200 KB at most, shown at 48 px */}
          {draft.image && <img src={getPublicUrl(draft.image, "sellers")} alt="" className="size-12 rounded-full border border-(--s-line) object-cover" />}
          <input
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            aria-label={t("image.label")}
            className="sr-only"
            tabIndex={-1}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) upload(file);
            }}
          />
          <SellerButton type="button" variant="outline" disabled={disabled || isUploading} onClick={() => input.current?.click()}>
            {isUploading ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <ImageUp className="size-4" aria-hidden />}
            {t(draft.image ? "image.change" : "image.add")}
          </SellerButton>
          {draft.image && (
            <SellerButton type="button" variant="outline" disabled={disabled || isUploading} onClick={() => onChange({ image: null })}>
              <Trash2 className="size-4" aria-hidden />
              {t("image.remove")}
            </SellerButton>
          )}
        </div>
      </Field>
      <FieldRow>
        {(["ar", "en"] as const).map((language) => (
          <Field key={language} label={t(`buttonText.${language}`)} htmlFor={`chat-button-${language}`} hint={`${draft.buttonText[language].length}/${BUTTON_TEXT_MAX}`}>
            <TextInput
              id={`chat-button-${language}`}
              dir={language === "ar" ? "rtl" : "ltr"}
              maxLength={BUTTON_TEXT_MAX}
              placeholder={t(`buttonText.${language}Placeholder`)}
              value={draft.buttonText[language]}
              disabled={disabled}
              onChange={(event) => onChange({ buttonText: { ...draft.buttonText, [language]: event.target.value } })}
            />
          </Field>
        ))}
      </FieldRow>
    </>
  );
}

/** What the choices look like, before they are saved. */
export function ChatLookPreview({ draft, brandColor }: { draft: ChatDraft; brandColor: string }) {
  const t = useTranslations("tallabyChatApp");
  const language = useLocale() === "ar" ? "ar" : "en";
  return (
    <div className="flex flex-col gap-2.5">
      <b className="text-(length:--s-fs-md) text-(--s-ink)">{t("preview.title")}</b>
      <ChatPreview
        look={{ icon: draft.icon, shape: draft.shape, imageUrl: draft.image && getPublicUrl(draft.image, "sellers"), text: draft.buttonText[language] }}
        color={draft.color && HEX.test(draft.color) ? draft.color : brandColor}
        theme={draft.theme}
        side={draft.side}
        dir={language === "ar" ? "rtl" : "ltr"}
        texts={{
          title: draft.name || t("name.placeholder"),
          welcome: draft.welcome[language] || t(`welcome.${language}Placeholder`),
          isAi: t("preview.isAi"),
          product: t("preview.product"),
          price: t("preview.price"),
          view: t("preview.view"),
          input: t("preview.input"),
        }}
      />
    </div>
  );
}
