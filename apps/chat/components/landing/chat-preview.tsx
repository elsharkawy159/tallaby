import { MessageCircle, ShoppingBag, Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";

const SHOPPER = "ms-auto w-fit max-w-[85%] rounded-2xl rounded-ee-md bg-(--s-solid) px-3.5 py-2.5 text-(--s-solid-fg)";
const ASSISTANT = "w-fit max-w-[85%] rounded-2xl rounded-es-md bg-(--s-fill) px-3.5 py-2.5 text-(--s-ink)";

/** What the chat looks like on a store, drawn in HTML. The store and product are made up, and it says so. */
export async function ChatPreview() {
  const t = await getTranslations("landing.preview");
  return (
    <figure className="mx-auto w-full max-w-[380px]">
      <div className="overflow-hidden rounded-[26px] border border-(--s-line) bg-(--s-surface) text-[13.5px] leading-[1.7] shadow-(--s-shadow-pop)">
        <div className="flex items-center gap-3 border-b border-(--s-line) px-4 py-3">
          <span className="grid size-9 place-items-center rounded-full bg-accent text-accent-foreground">
            <Sparkles aria-hidden className="size-[18px]" />
          </span>
          <div className="min-w-0">
            <p className="font-bold text-(--s-ink)">{t("name")}</p>
            <p className="text-xs text-(--s-muted)">{t("ai")}</p>
          </div>
        </div>
        <div className="flex flex-col gap-2.5 p-4">
          <p className={SHOPPER}>{t("ask")}</p>
          <p className={ASSISTANT}>{t("answer")}</p>
          <div className="flex w-[85%] items-center gap-3 rounded-2xl border border-(--s-line) p-2.5">
            <span className="grid size-16 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink">
              <ShoppingBag aria-hidden className="size-7" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold text-(--s-ink)">{t("product")}</p>
              <p className="text-xs text-(--s-muted)">
                <b className="text-sm text-(--s-ink)">{t("price")}</b> · {t("stock")}
              </p>
              <p className="text-xs font-semibold text-(--s-link)">{t("view")}</p>
            </div>
          </div>
          <p className={SHOPPER}>{t("ask2")}</p>
          <p className={ASSISTANT}>{t("answer2")}</p>
          <p className="flex items-center justify-center gap-2 rounded-full border border-(--s-whatsapp-line) bg-(--s-whatsapp-soft) py-2 font-semibold text-(--s-whatsapp-ink)">
            <MessageCircle aria-hidden className="size-4" />
            {t("handoff")}
          </p>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-xs text-(--s-faint)">{t("label")}</figcaption>
    </figure>
  );
}
