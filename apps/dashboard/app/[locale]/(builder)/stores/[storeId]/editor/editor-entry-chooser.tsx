import Image from "next/image";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { getPathname, Link } from "@/i18n/navigation";
import { storeBuilderEnabled } from "@/components/dashboard/sidebar.config";
import { loadStorePageAccessFor } from "@/lib/stores/store-page.server";
import { aiChatEditorHref, aiEditorHref, blocksEditorHref, codeEditorHref, EDIT_WITH_AI_AVAILABLE, manualEditorHref, showAiChatCard, UI_BLOCKS_AVAILABLE } from "./editor-entry.lib";

/** Each card rises a little after the one before it (literal classes, so Tailwind keeps them). */
const DELAYS = ["", "[animation-delay:60ms]", "[animation-delay:120ms]", "[animation-delay:180ms]"] as const;

/* The add-product chooser's cards (products/add/add-method-chooser.client.tsx), as links. */
const CARD =
  "group relative flex h-full w-full flex-col items-start gap-2.5 rounded-[20px] border-[1.5px] border-(--s-line) bg-(--s-surface) p-6 text-start shadow-(--s-shadow-card) motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500 motion-safe:fill-mode-backwards max-[900px]:p-5 cursor-pointer transition-[border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-(--s-primary) hover:shadow-[0_12px_32px_rgba(20,81,99,.10)] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-(--s-focus)";
const BACK =
  "inline-flex h-[34px] items-center gap-1.5 rounded-full border border-(--s-line) bg-(--s-surface) ps-3 pe-3.5 text-[13px] text-(--s-muted) transition-colors hover:border-(--s-field-strong) hover:text-(--s-ink) max-[600px]:h-10 [&_svg]:size-[15px] [&_svg]:ltr:rotate-180";

/**
 * A choice card. `fullLoad`: a plain link to the whole address.
 * The router would show an editor opened earlier as it was left, with the
 * draft from before the changes made in another one.
 */
function Card({
  href,
  image,
  title,
  body,
  meta,
  fullLoad = false,
  className,
}: {
  href: string;
  image: string;
  title: string;
  body: string;
  meta: string;
  fullLoad?: boolean;
  className?: string;
}) {
  const content = (
    <>
      {/* Decorative (docs/dashboard-photos.md §4): the title carries the meaning. */}
      <Image src={image} alt="" aria-hidden width={72} height={72} className="mb-1.5 size-[72px] select-none" />
      <b className="text-base font-bold text-(--s-ink)">{title}</b>
      <small className="flex-1 text-[13px] leading-[1.75] text-pretty text-(--s-muted)">{body}</small>
      <span className="mt-1 flex w-full items-center justify-between gap-2 border-t border-(--s-line) pt-3.5 text-xs text-(--s-faint)">
        <span>{meta}</span>
        <ArrowLeft
          className="size-4 shrink-0 text-primary-ink transition-transform duration-200 group-hover:-translate-x-[3px] ltr:rotate-180 ltr:group-hover:translate-x-[3px]"
          aria-hidden
        />
      </span>
    </>
  );
  const cardClass = className ? `${CARD} ${className}` : CARD;
  return fullLoad ? (
    <a href={href} className={cardClass}>
      {content}
    </a>
  ) : (
    <Link href={href} className={cardClass}>
      {content}
    </Link>
  );
}

/**
 * The first step of /stores/[storeId]/editor: which way to edit (owner,
 * 2026-11-26). One central editor (owner, 2026-12-15; F-146g): "Edit website
 * with AI" comes first and opens Drag & Drop with its AI chat open, then Drag
 * & Drop, then the Code Editor while `codeBlocks` is on (F-119f). UI Blocks
 * has no card while it is hidden (`UI_BLOCKS_AVAILABLE`). The separate AI
 * editor gets the AI card only while it is on in code and the chat is off. It
 * reads only the checked store (its id), never the editor's data, so it
 * renders fast.
 */
export async function EditorEntryChooser({ storeId, aiEnabled, codeBlocks }: { storeId: string; aiEnabled: boolean; codeBlocks: boolean }) {
  const [store, t, locale] = await Promise.all([loadStorePageAccessFor(storeId, "website.manage").then((page) => page.store), getTranslations("editorEntry"), getLocale()]);
  if (!storeBuilderEnabled(store.sellerId)) notFound();

  const aiChat = showAiChatCard({ aiEnabled });
  const aiEditor = !aiChat && aiEnabled && EDIT_WITH_AI_AVAILABLE;
  type Way = { key: string; href: string; image: string; title: string; body: string; meta: string; highlight?: boolean };
  const way = (key: "ai" | "dragDrop" | "blocks" | "code", href: string, image: string): Way => ({
    key,
    href,
    image,
    title: t(`ways.${key}.title`),
    body: t(`ways.${key}.body`),
    meta: t(`ways.${key}.meta`),
  });
  const ways: Way[] = [
    ...(aiChat ? [{ ...way("ai", aiChatEditorHref(store.id), "/illustrations/features/add-ai.png"), highlight: true }] : []),
    ...(aiEditor
      ? [{ key: "aiEditor", href: aiEditorHref(store.id), image: "/illustrations/features/add-ai.png", title: t("aiTitle"), body: t("aiBody"), meta: t("aiMeta"), highlight: true }]
      : []),
    way("dragDrop", manualEditorHref(store.id), "/illustrations/onboarding/setup-design.png"),
    ...(codeBlocks && UI_BLOCKS_AVAILABLE ? [way("blocks", blocksEditorHref(store.id), "/illustrations/features/add-file.png")] : []),
    ...(codeBlocks ? [way("code", codeEditorHref(store.id), "/illustrations/features/add-manual.png")] : []),
  ];
  // Three cards are one row; two or four are rows of two.
  const columns = ways.length === 3 ? "grid-cols-3" : "grid-cols-2";

  return (
    // "!": on desktop `.seller-shell` is the dashboard's dark frame (app/globals.css), which this page has no panel on.
    <div className="seller-shell flex min-h-dvh flex-col bg-background!">
      <div className="mx-auto flex w-full max-w-[860px] flex-1 flex-col gap-8 px-6 pt-7 pb-12 max-[900px]:gap-[22px] max-[900px]:px-4 max-[900px]:pt-4 max-[900px]:pb-7">
        <div>
          <Link href={`/stores/${encodeURIComponent(store.id)}/website`} className={BACK}>
            <ArrowRight aria-hidden />
            {t("back")}
          </Link>
        </div>
        <div className="m-auto flex w-full flex-col gap-8 max-[900px]:gap-[22px]">
          <div className="flex flex-col items-center gap-2 text-center motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500">
            <h1 className="text-[26px] leading-normal font-bold text-balance text-(--s-ink) max-[640px]:text-[21px]">{t("title")}</h1>
          </div>
          <ul aria-label={t("label")} className={`grid gap-4 max-[640px]:grid-cols-1 ${columns}`}>
            {ways.map(({ key, href, image, title, body, meta, highlight }, index) => (
              <li key={key}>
                <Card
                  href={getPathname({ href, locale })}
                  fullLoad
                  image={image}
                  title={title}
                  body={body}
                  meta={meta}
                  className={[
                    highlight && "border-(--s-primary) bg-(--s-primary)/5 shadow-[0_12px_32px_rgba(20,81,99,.10)]",
                    DELAYS[Math.min(index, DELAYS.length - 1)],
                  ]
                    .filter(Boolean)
                    .join(" ")}
                />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
