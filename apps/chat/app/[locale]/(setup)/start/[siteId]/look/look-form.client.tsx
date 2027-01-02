"use client";

import { useEffect, useRef, useState } from "react";
import { Check, MessageCircle, Palette } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { BUTTON_TEXT_MAX, NAME_MAX, WELCOME_MAX } from "@workspace/chat-agent/settings";
import { ButtonFace, CHAT_ICONS, chatColors, type ChatLook } from "@workspace/store-chat-ui/look";
import { cn } from "@workspace/ui/lib/utils";
import { saveLook, type LookInput } from "@/actions/setup";
import { SetupErrorNote } from "@/components/setup/setup-error.client";
import { Button, Field, Note, SectionCard, TextInput } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";
import { FRAME_MESSAGES } from "@/widget/widget.types";

const COLORS = ["#145163", "#111827", "#1d4ed8", "#7c3aed", "#be185d", "#b91c1c", "#c2410c", "#15803d"];

type Look = LookInput & { color: string; theme: "light" | "dark" };
/** What the dashboard adds to the setup's few choices. */
type More = { imageUrl: string | null };

/** Each option is a real radio button, so the keyboard and a screen reader know them as one choice. */
function Options<T extends string>({ name, label, value, options, draw, onPick }: { name: string; label: string; value: T; options: readonly T[]; draw: (option: T) => React.ReactNode; onPick: (option: T) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-(length:--s-fs-md) font-bold text-(--s-text)">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-(--s-r-field) border-[1.5px] border-(--s-field) bg-(--s-surface) px-3.5 text-[13px] font-semibold has-checked:border-(--s-primary) has-checked:bg-(--s-hover) has-checked:text-(--s-ink) has-focus-visible:outline-[3px] has-focus-visible:outline-(--s-focus)">
            <input type="radio" name={name} value={option} checked={value === option} onChange={() => onPick(option)} className="sr-only" />
            {draw(option)}
            {value === option && <Check aria-hidden className="size-4 text-(--s-primary)" />}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** The real chat in our own frame, so what they try is what their shoppers get. */
function LiveChat({ src, title }: { src: string; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    // Here the chat has no button to open it again, so closing it only starts it over.
    const listen = ({ source, data }: MessageEvent) => {
      if (source === frame.current?.contentWindow && data === FRAME_MESSAGES.close) frame.current?.contentWindow?.postMessage(FRAME_MESSAGES.open, window.location.origin);
    };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, []);
  return <iframe ref={frame} src={src} title={title} className="h-[560px] w-full rounded-2xl border border-(--s-line) bg-white" />;
}

export function LookForm({ siteId, publicKey, look: saved, more }: { siteId: string; publicKey: string; look: Look; more?: More }) {
  const t = useTranslations("setup.look");
  const locale = useLocale();
  const router = useRouter();
  const [look, setLook] = useState(saved);
  const [version, setVersion] = useState(0);
  const set = (change: Partial<Look>) => {
    setLook({ ...look, ...change });
    reset();
  };
  const { pending, result, run, reset } = useServerAction(
    async (next: boolean) => ({ ...(await saveLook(siteId, look)), next }),
    { ok: false as const, error: "generic" as const, next: false },
    ({ ok, next }) => {
      if (!ok) return;
      if (next) router.push(`/start/${siteId}/install`);
      else setVersion((count) => count + 1);
    },
  );
  const { background, ink } = chatColors(look.color);
  const buttonText = look.buttonText ?? "";
  const face: Omit<ChatLook, "shape"> = { icon: look.icon, imageUrl: more?.imageUrl ?? null, text: buttonText };

  return (
    <div className="grid items-start gap-5 min-[900px]:grid-cols-[minmax(0,1fr)_400px]">
      <SectionCard icon={Palette} title={t(more ? "manageTitle" : "style")} description={more ? t("body") : undefined}>
        <form onSubmit={onSubmitFields((_field, _form, button) => run(button === "next"))} className="flex flex-col gap-5">
          <Field label={t("name")} htmlFor="name">
            <TextInput id="name" value={look.name} onChange={(event) => set({ name: event.target.value })} maxLength={NAME_MAX} placeholder={t("namePlaceholder")} />
          </Field>
          <Field label={t("welcome")} htmlFor="welcome">
            <TextInput id="welcome" value={look.welcome} onChange={(event) => set({ welcome: event.target.value })} maxLength={WELCOME_MAX} />
          </Field>
          <Field label={t("color")} htmlFor="color">
            <div className="flex flex-wrap items-center gap-2">
              <input id="color" type="color" value={look.color} onChange={(event) => set({ color: event.target.value })} className="h-11 w-16 cursor-pointer rounded-xl border border-(--s-field) bg-(--s-surface) p-1" />
              {COLORS.map((color) => (
                <button key={color} type="button" aria-label={color} aria-pressed={look.color === color} onClick={() => set({ color })} style={{ background: color }} className={cn("grid size-10 cursor-pointer place-items-center rounded-full border-2 border-white text-white shadow-sm", look.color === color && "outline-2 outline-offset-2 outline-(--s-primary)")}>
                  {look.color === color && <Check aria-hidden className="size-4" />}
                </button>
              ))}
            </div>
          </Field>
          <hr className="border-(--s-line)" />
          <Options
            name="icon"
            label={t("icon")}
            value={look.icon}
            options={Object.keys(CHAT_ICONS) as Look["icon"][]}
            onPick={(icon) => set({ icon })}
            draw={(icon) => (
              <span className="flex items-center gap-2 [&_svg]:size-5">
                <ButtonFace icon={icon} imageUrl={null} text="" />
                {t(`icons.${icon}`)}
              </span>
            )}
          />
          {more && (
            <>
              <Options name="shape" label={t("shape")} value={look.shape ?? "round"} options={["round", "square"]} onPick={(shape) => set({ shape })} draw={(shape) => t(`shapes.${shape}`)} />
              <Field label={t("buttonText")} htmlFor="buttonText" note={t("buttonTextNote")}>
                <TextInput id="buttonText" value={buttonText} onChange={(event) => set({ buttonText: event.target.value })} maxLength={BUTTON_TEXT_MAX} />
              </Field>
            </>
          )}
          <Options name="side" label={t("side")} value={look.side} options={["right", "left"]} onPick={(side) => set({ side })} draw={(side) => t(`sides.${side}`)} />
          <Options name="theme" label={t("theme")} value={look.theme} options={["light", "dark"]} onPick={(theme) => set({ theme })} draw={(theme) => t(`themes.${theme}`)} />
          {result && !result.ok && <SetupErrorNote error={result.error} />}
          <div className="flex flex-wrap items-center gap-2.5 border-t border-(--s-line) pt-5 max-[600px]:[&>button]:w-full">
            {!more && (
              <Button type="submit" name="next" disabled={pending} aria-busy={pending}>
                {t("next")}
              </Button>
            )}
            <Button type="submit" name="save" variant={more ? "amber" : "outline"} disabled={pending}>
              {t("save")}
            </Button>
            <span role="status" className="text-[13px] font-semibold text-success">
              {result?.ok && !pending && t("saved")}
            </span>
          </div>
        </form>
      </SectionCard>
      <SectionCard icon={MessageCircle} title={t("preview")} className="min-[900px]:sticky min-[900px]:top-4">
        <LiveChat key={version} src={`/frame/${publicKey}/${locale}`} title={t("preview")} />
        <Note>{t("counted")}</Note>
        <div className="flex items-center gap-3 text-[13px] text-(--s-muted)">
          <span aria-hidden style={{ background, color: ink }} className={cn("flex h-14 min-w-14 shrink-0 items-center justify-center gap-2 font-bold shadow-lg [&_img]:size-8 [&_img]:object-contain [&_svg]:size-[26px]", look.shape === "square" ? "rounded-2xl" : "rounded-full", buttonText && "px-4")}>
            <ButtonFace {...face} />
          </span>
          {t("button")}
        </div>
      </SectionCard>
    </div>
  );
}
