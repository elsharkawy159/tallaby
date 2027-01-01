import { getLocale } from "next-intl/server";
import { countUnanswered, createReplyQuota, dailyCapFor, readChatSettings, readKnowledge, readSellerPlan, readUsageDays, tallabyScope, type ChatScope } from "@workspace/chat-agent";
import { STORE_CHAT_APP } from "@workspace/chat-agent/settings";
import { asc, db, sellerProductCategories } from "@workspace/db";
import { getPlanLimits, hasFeature } from "@workspace/lib/plans";
import { taxonomyInStore } from "@workspace/lib/stores/scope/server";
import { labelStoreCategories } from "@/lib/stores/category-labels.lib";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { readStoreBrandColor } from "../../../website/design/top-loader.query";
import type { AppSettingsContext } from "../settings-routes.data";
import { chatProductOptions } from "./chat-products.data";
import { TallabyChatApp } from "./tallaby-chat.client";
import type { ChatPlan } from "./tallaby-chat.dto";

const CATEGORIES_READ = 300;

/** Tallaby Chat's settings screen (F-206b). The store was checked by `AppScreen`; the chats load when their tab is opened. */
export async function TallabyChatScreen({ store, state, readOnly, staff = false, permissions = [] }: AppSettingsContext) {
  const scope = tallabyScope(store.sellerId, store.id);
  const contact = (store.contact ?? {}) as { whatsapp?: unknown; phone?: unknown };
  const seesCustomers = permissions.includes("customers.view");
  const [locale, { paused, settings }, answers, days, unanswered, catalogSplit, brandColor] = await Promise.all([
    getLocale(),
    readChatSettings(scope),
    readKnowledge(scope),
    readUsageDays(scope),
    seesCustomers ? countUnanswered(scope) : null,
    isSwitchOn("stores_catalog_split"),
    readStoreBrandColor(store),
  ]);
  const [plan, hiddenProducts, categories] = await Promise.all([
    staff ? null : readPlan(scope),
    chatProductOptions(scope, locale, { ids: settings.hiddenProductIds }),
    db
      .select({ id: sellerProductCategories.id, name: sellerProductCategories.name, nameAr: sellerProductCategories.nameAr, parentId: sellerProductCategories.parentId, position: sellerProductCategories.position })
      .from(sellerProductCategories)
      .where(taxonomyInStore(sellerProductCategories, { sellerId: store.sellerId, storeId: store.id, catalogSplit }))
      .orderBy(asc(sellerProductCategories.position), asc(sellerProductCategories.name))
      .limit(CATEGORIES_READ),
  ]);
  return (
    <TallabyChatApp
      storeId={store.id}
      readOnly={readOnly}
      on={state.installs.some((install) => install.appKey === STORE_CHAT_APP) && !paused}
      settings={settings}
      brandColor={brandColor}
      hasContact={[contact.whatsapp, contact.phone].some((value) => typeof value === "string" && value.trim() !== "")}
      hiddenProducts={hiddenProducts}
      categories={labelStoreCategories(categories, locale)}
      answers={answers}
      plan={plan}
      days={days}
      unanswered={unanswered}
    />
  );
}

async function readPlan(scope: ChatScope): Promise<ChatPlan> {
  const [status, plan] = await Promise.all([createReplyQuota({ ...scope, dailyCap: null }).status(), readSellerPlan(scope.accountId, new Date())]);
  const { used, limit, left, resetsAt } = status;
  return { used, limit, left, resetsAt: resetsAt?.toISOString() ?? null, defaultDailyCap: dailyCapFor(limit, null), answersMax: getPlanLimits(plan).chatKnowledgeMax, canHideCredit: hasFeature(plan, "removeTallabyBadge") };
}
