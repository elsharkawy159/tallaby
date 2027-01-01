"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { TabsContent } from "@workspace/ui/components/tabs";
import { CountPill, Note, SellerCard, StatusBadge, Tag, Toggle } from "@/components/seller-ui";
import { SectionTabs } from "@/components/seller-ui/section-tabs.client";
import { useTransition } from "@/hooks/use-transition";
import { Link, useRouter } from "@/i18n/navigation";
import { ChatConversations } from "./chat-conversations.client";
import { ChatQuestions } from "./chat-questions.client";
import { ChatSettingsForm } from "./chat-settings.client";
import { ChatUsage } from "./chat-usage.client";
import type { TallabyChatProps } from "./tallaby-chat.dto";
import { setTallabyChatOn } from "./tallaby-chat.server";

type Tab = "settings" | "questions" | "conversations" | "usage";

/** Store › Apps › Tallaby Chat (ROADMAP.md F-206b): one switch, then settings, own answers, shoppers' chats and usage. */
export function TallabyChatApp(props: TallabyChatProps) {
  const { storeId, readOnly, on, plan, unanswered } = props;
  const t = useTranslations("tallabyChatApp");
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("settings");
  const [isSwitching, startSwitching] = useTransition();

  const turn = (next: boolean) =>
    startSwitching(async () => {
      const result = await setTallabyChatOn(storeId, next);
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      toast.success(t(next ? "status.turnedOn" : "status.turnedOff"));
      router.refresh();
    });

  const tabs = [
    { value: "settings" as const, label: t("tabs.settings") },
    { value: "questions" as const, label: t("tabs.questions") },
    ...(unanswered === null ? [] : [{ value: "conversations" as const, label: t("tabs.conversations"), badge: unanswered > 0 && <CountPill value={unanswered > 99 ? "99+" : unanswered} /> }]),
    { value: "usage" as const, label: t("tabs.usage") },
  ];

  return (
    <div className="flex flex-col gap-5">
      <SellerCard className="flex flex-wrap items-center gap-4 px-6 py-5 max-[720px]:px-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <b className="text-(length:--s-fs-sub) text-(--s-ink)">{t("status.title")}</b>
            {on ? <StatusBadge tone="success">{t("status.on")}</StatusBadge> : <Tag>{t("status.off")}</Tag>}
          </div>
          <p className="mt-1 text-pretty text-[13px] text-(--s-subtle)">{t(on ? "status.onBody" : "status.offBody")}</p>
        </div>
        {isSwitching && <LoaderCircle className="size-4 animate-spin text-(--s-subtle)" aria-hidden />}
        <Toggle checked={on} disabled={isSwitching || readOnly} onCheckedChange={turn} label={<span className="sr-only">{t("status.title")}</span>} />
      </SellerCard>

      {readOnly && <Note tone="amber">{t("readOnly")}</Note>}
      {plan?.limit === 0 && (
        <Note tone="amber">
          {t("needsPlan")} <Link href="/settings/plan">{t("needsPlanLink")}</Link>
        </Note>
      )}
      {plan && plan.limit > 0 && plan.left === 0 && <Note tone="amber">{t("noReplies")}</Note>}

      <SectionTabs label={t("tabs.label")} value={tab} onValueChange={setTab} tabs={tabs}>
        {/* Stays mounted, so changes not saved yet survive a look at another tab. */}
        <TabsContent forceMount value="settings" className="min-w-0 data-[state=inactive]:hidden">
          <ChatSettingsForm {...props} />
        </TabsContent>
        <TabsContent value="questions" className="min-w-0">
          <ChatQuestions storeId={storeId} answers={props.answers} max={plan?.answersMax ?? null} readOnly={readOnly} />
        </TabsContent>
        {unanswered !== null && (
          <TabsContent value="conversations" className="min-w-0">
            <ChatConversations storeId={storeId} readOnly={readOnly} startsUnanswered={unanswered > 0} />
          </TabsContent>
        )}
        <TabsContent value="usage" className="min-w-0">
          <ChatUsage plan={plan} days={props.days} />
        </TabsContent>
      </SectionTabs>
    </div>
  );
}
