import { ArrowUp } from "lucide-react";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Num } from "@/components/marketing/site/layout-primitives";
import { ChatGptMark, ClaudeMark } from "./ai-brand-marks";
import { MockRow } from "./home-card";

const ASK = "max-w-[84%] self-start rounded-[18px] rounded-ss-[5px] bg-teal-700 px-[18px] py-3 text-[15px] text-white min-[901px]:text-base";
const ANSWER = "max-w-[88%] self-end rounded-[18px] rounded-ee-[5px] border border-line bg-surface px-[18px] py-3 text-[15px]";
const MARK = "grid size-8 place-items-center rounded-[9px] border border-line bg-white text-teal-900";

/** A still chat with an AI assistant connected to a store: it adds a product, then changes prices (both are real tools of the Tallaby connection). */
export async function McpChatDemo() {
  const t = await getTranslations("home.demo.mcp");
  return (
    <>
      <div className="flex items-center gap-2 border-b border-line pb-3.5 text-sm text-ink-500">
        <span className={MARK}>
          <ClaudeMark className="size-5" />
        </span>
        <span className={MARK}>
          <ChatGptMark className="size-5" />
        </span>
        {t("connected")}
      </div>
      <p className={ASK}>{t("user1")}</p>
      <div className={ANSWER}>
        {t("ai1")}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-stage p-2.5">
          <Image src="/marketing/home/home-hero-bag.webp" alt="" width={48} height={48} unoptimized className="size-12 object-contain" />
          <span className="font-bold">{t("product")}</span>
          <strong className="ms-auto font-bold whitespace-nowrap">
            <Num>950</Num> {t("currency")}
          </strong>
        </div>
      </div>
      <p className={ASK}>{t("user2")}</p>
      <p className={ANSWER}>{t("ai2")}</p>
      <MockRow className="mt-auto rounded-full py-2 ps-[18px] pe-2 text-[15px] font-medium text-ink-500">
        <span className="min-w-0 truncate">{t("ask")}</span>
        <span className="ms-auto grid size-10 flex-none place-items-center rounded-full bg-amber-600 text-teal-900">
          <ArrowUp className="size-5" />
        </span>
      </MockRow>
    </>
  );
}
