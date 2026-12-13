import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { cookies } from "next/headers";
import { ArrowLeft, Check, FileText, Fingerprint, Globe, Package, Palette, Search, Smartphone, Truck, Wallet } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { SellerButton } from "@/components/seller-ui";
import { cn } from "@workspace/ui/lib/utils";
import { currentOrderLock } from "@/lib/auth/require-seller.server";
import { getHomeSnapshot } from "./home.queries";
import { SETUP_DISMISS_COOKIE } from "./home.shared";
import { SetupDismissible } from "./setup-dismiss.client";
import { SetupStepsToggle } from "./setup-steps-toggle.client";
import { SetupMarkDoneButton } from "./setup-mark-done.client";
import { SetupSkipAppButton } from "./setup-skip-app.client";
import { showAppStepFor } from "./setup-app-step.server";

import {
  buildHomeSteps,
  countedHomeSteps,
  isSetupDone,
  nextHomeStep,
  walletStepDaysLeft,
  type HomeStep,
  type HomeStepKey,
} from "./setup-checklist.lib";

export const HOME_STEP_ICONS: Record<HomeStepKey, LucideIcon> = {
  app: Smartphone,
  product: Package,
  delivery: Truck,
  theme: Palette,
  identity: Fingerprint,
  domain: Globe,
  seo: Search,
  wallet: Wallet,
};

/** Decorative step pictures (docs/dashboard-photos.md §3.1); a key without one keeps its icon. */
export const HOME_STEP_IMAGES: Partial<Record<HomeStepKey, string>> = {
  product: "/illustrations/onboarding/setup-product.png",
  theme: "/illustrations/onboarding/setup-design.png",
};

/**
 * The "Get the app" card is hidden inside the app itself (display-mode standalone) with CSS, so it never
 * flashes there before recordAppOpened removes it (F-141).
 */
export const HIDE_IN_APP = "[@media(display-mode:standalone)]:hidden";

/** A card's title and text keys under `home.setup`: the signup preset theme says a theme is already set (F-145a). */
export function homeStepCopyKeys(step: Pick<HomeStep, "key" | "preset">): { title: string; description: string } {
  if (step.key === "theme" && step.preset) return { title: "tasks.theme.presetTitle", description: "tasks.theme.presetDescription" };
  return { title: `tasks.${step.key}.title`, description: `tasks.${step.key}.description` };
}

/**
 * The wallet card's deadline line while the trial runs (F-145a, D3): "N days left to top up", or
 * "Top up today" on the last day. Null for any other card, a done wallet step, or no countdown.
 */
export function walletDeadlineKey(step: Pick<HomeStep, "key" | "done">, daysLeft: number | null): { key: string; days: number } | null {
  if (step.key !== "wallet" || step.done || daysLeft === null) return null;
  return daysLeft <= 1 ? { key: "tasks.wallet.topUpToday", days: daysLeft } : { key: "tasks.wallet.daysLeft", days: daysLeft };
}

/** Length of the progress ring's circle (r = 36). */
const RING = 226.2;

/**
 * "Get your store ready" guide (`.setup`) on the normal home (a seller with
 * orders but a step still open): a dark card with a progress ring (required
 * steps only) and the step cards (setup-checklist.lib.ts); none is locked
 * (owner, 2026-11-27). Hidden when every required step is done or the
 * seller dismissed it. A seller with no real order and setup open gets the
 * setup-only home instead (setup-home.data.tsx), which can't be dismissed.
 * On a phone only the next step (and the app card) shows until the seller asks for the rest.
 */
export async function SetupChecklistData() {
  const [snapshot, cookieStore, t, lock] = await Promise.all([
    getHomeSnapshot(),
    cookies(),
    getTranslations("home.setup"),
    currentOrderLock(),
  ]);

  if (!snapshot || isSetupDone(snapshot.setup, snapshot.setupStoreId)) return null;
  if (cookieStore.get(SETUP_DISMISS_COOKIE)?.value === "1") return null;

  const showApp = await showAppStepFor(snapshot.appStepClosed);
  const TASKS = buildHomeSteps(snapshot.setup, snapshot.setupStoreId, { showApp }).map((task) => ({
    ...task,
    icon: HOME_STEP_ICONS[task.key],
    image: HOME_STEP_IMAGES[task.key],
  }));
  // The ring counts the required steps only; domain and SEO are optional (owner, 2026-11-27), and the app card never counts (F-141).
  const required = countedHomeSteps(TASKS);
  const doneCount = required.filter((task) => task.done).length;
  // The first open required step in the recommended order is the one to do next (never the app card).
  const nextKey = nextHomeStep(TASKS)?.key;
  const walletDays = walletStepDaysLeft(lock);

  return (
    <SetupDismissible>
      <section
        aria-labelledby="setup-title"
        className="sui-rise relative grid grid-cols-[260px_minmax(0,1fr)] items-center gap-7 overflow-hidden rounded-[28px] bg-(--s-setup) px-7 py-[26px] text-white [animation-delay:.05s] before:pointer-events-none before:absolute before:inset-x-[40%_-10%] before:-top-[60%] before:h-[160%] before:bg-[radial-gradient(50%_50%_at_50%_30%,rgb(253_173_40/0.2),transparent_70%)] max-[1280px]:grid-cols-1 max-[720px]:rounded-[24px] max-[720px]:px-[18px] max-[720px]:py-[22px]"
      >
        <SetupStepsToggle stepsId="setup-steps" total={TASKS.length} collapsible={Boolean(nextKey)}>
          <div className="relative flex flex-col gap-3 max-[1280px]:flex-row max-[1280px]:flex-wrap max-[1280px]:items-center max-[1280px]:gap-x-[18px] max-[480px]:flex-col max-[480px]:items-start">
            <div
              className="relative size-[84px] shrink-0"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={required.length}
              aria-valuenow={doneCount}
              aria-label={t("progress")}
            >
              <svg viewBox="0 0 84 84" className="size-full -rotate-90" aria-hidden>
                <circle cx="42" cy="42" r="36" fill="none" strokeWidth="8" className="stroke-white/12" />
                <circle
                  cx="42"
                  cy="42"
                  r="36"
                  fill="none"
                  strokeWidth="8"
                  strokeLinecap="round"
                  className="sui-ring-fill stroke-accent [--sui-ring-empty:226.2]"
                  strokeDasharray={RING}
                  strokeDashoffset={RING * (1 - doneCount / required.length)}
                />
              </svg>
              <b dir="ltr" className="absolute inset-0 grid place-items-center font-montserrat text-lg font-extrabold">
                {doneCount}/{required.length}
              </b>
            </div>
            <div className="min-w-[220px] max-[1280px]:flex-1">
              <h2 id="setup-title" className="text-xl font-bold leading-[1.45] text-white">
                {t("title")}
              </h2>
              <p className="text-pretty text-[13.5px] text-[#c6d8dc]">{t("description")}</p>
            </div>
            <p
              className={cn(
                "flex items-start gap-1.5 text-[12.5px] leading-[1.7] text-[#a9c3c9] max-[1280px]:basis-full",
                nextKey && "max-[600px]:hidden max-[600px]:group-data-open/setup:flex",
              )}
            >
              <FileText aria-hidden className="mt-[3px] size-[15px] shrink-0" />
              <span>
                {t("policies.note")}{" "}
                <Link
                  href={snapshot.setupStoreId ? `/stores/${encodeURIComponent(snapshot.setupStoreId)}/settings/policies` : "/settings/policies"}
                  className="font-bold text-accent no-underline hover:underline"
                >
                  {t("policies.link")}
                </Link>
              </span>
            </p>
          </div>

          <ol id="setup-steps" className="relative grid grid-cols-3 gap-2.5 max-[1180px]:grid-cols-2 max-[600px]:grid-cols-1">
            {TASKS.map((task, i) => {
              const done = task.done;
              const next = task.key === nextKey;
              const copy = homeStepCopyKeys(task);
              const deadline = walletDeadlineKey(task, walletDays);
              // The whole card opens the step (owner, 2026-11-26); no step is locked and a done one keeps its link (owner, 2026-11-27).
              const cardClass = cn(
                "relative flex min-h-[178px] w-full flex-col gap-2 rounded-[20px] border border-white/10 bg-white/6 p-4 text-inherit no-underline max-[720px]:min-h-0",
                !next && "transition-colors duration-150 hover:border-white/25 hover:bg-white/10",
                done && "border-dashed bg-transparent",
                next &&
                  "-translate-y-1 border-(--s-surface) bg-(--s-surface) text-(--s-ink) shadow-[0_18px_40px_rgb(0_0_0/0.18)] max-[1180px]:translate-y-0",
              );
              const body = (
                <>
                  {next && (
                    // On the card's edge: a three-column row is too narrow to share a line with the icon.
                    <span className="pointer-events-none absolute -top-2.5 start-3.5 whitespace-nowrap rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-bold text-(--tallaby-teal-900)">
                      {t("nextStep")}
                    </span>
                  )}
                  <div className="flex items-center justify-between">
                    {task.image ? (
                      <Image src={task.image} alt="" aria-hidden width={88} height={88} className="size-[88px] select-none" />
                    ) : (
                      <span
                        className={cn(
                          "grid size-[38px] place-items-center rounded-xl bg-white/10 text-white [&_svg]:size-[18px]",
                          done && "bg-[#16a34a]/20 text-[#86efac]",
                          next && "bg-accent-soft text-accent-ink",
                        )}
                      >
                        <task.icon aria-hidden />
                      </span>
                    )}
                    {next ? null : (
                      <span
                        className={cn(
                          "grid size-6 place-items-center rounded-full border-[1.5px] border-white/25 font-montserrat text-[11px] font-bold text-[#c6d8dc]",
                          done && "border-[#16a34a] bg-[#16a34a] text-white",
                        )}
                      >
                        {done ? <Check className="size-[13px] stroke-3" aria-hidden /> : i + 1}
                      </span>
                    )}
                  </div>
                  <b className={cn("text-sm font-bold leading-normal", done && "text-[#d9e7ea]")}>
                    {t(copy.title)}
                    {task.optional && (
                      <span className="ms-1.5 inline-block rounded-full bg-white/10 px-2 py-px align-middle text-[10.5px] font-bold text-[#c6d8dc]">
                        {t("optional")}
                      </span>
                    )}
                    {done && <span className="sr-only"> — {t("done")}</span>}
                  </b>
                  <small className={cn("text-pretty text-xs leading-[1.6] text-[#a9c3c9]", next && "text-(--s-muted)")}>
                    {t(copy.description)}
                  </small>
                  {deadline && (
                    <small className={cn("text-xs font-bold leading-[1.6] text-accent", next && "text-accent-ink")}>
                      {t(deadline.key, { days: deadline.days })}
                    </small>
                  )}
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-1.5 pt-1">
                    {done ? (
                      <span className="inline-flex items-center gap-[5px] text-xs font-bold text-[#86efac]">
                        <Check className="size-3.5" aria-hidden />
                        {t("stepDone")}
                      </span>
                    ) : next ? (
                      <SellerButton asChild size="sm">
                        <span>
                          {t(`tasks.${task.key}.cta`)}
                          <ArrowLeft className="ltr:rotate-180" aria-hidden />
                        </span>
                      </SellerButton>
                    ) : (
                      <span className="inline-flex h-[34px] items-center gap-1.5 rounded-full border border-white/20 px-3 text-[12.5px] font-bold text-white max-[600px]:h-10">
                        {t(`tasks.${task.key}.cta`)}
                        <ArrowLeft className="size-[15px] ltr:rotate-180" aria-hidden />
                      </span>
                    )}
                    {(task.canMark || task.markedByHand) && task.key !== "app" && (
                      // Above the card's link (z-index), so it is its own button, not part of the link.
                      <SetupMarkDoneButton
                        step={task.key}
                        storeId={snapshot.setupStoreId}
                        undo={task.markedByHand}
                        tone={next ? "light" : "dark"}
                        className="relative z-[1]"
                      />
                    )}
                    {task.key === "app" && (
                      // "Skip" (owner, 2026-12-12): above the card's link, so it is its own button.
                      <SetupSkipAppButton tone={next ? "light" : "dark"} className="relative z-[1]" />
                    )}
                  </div>
                </>
              );
              return (
                <li
                  key={task.key}
                  className={cn(
                    "flex",
                    // The app card stays on a phone (Android only, F-145a); CSS hides it inside the app itself.
                    nextKey && !next && task.key !== "app" && "max-[600px]:hidden max-[600px]:group-data-open/setup:flex",
                    task.key === "app" && HIDE_IN_APP,
                  )}
                >
                  <div className={cardClass}>
                    {/* The whole card opens the step: a link stretched over it (a button can't sit inside an <a>). */}
                    {task.external ? (
                      // The app's Google Play page: outside the dashboard, so a plain link in a new tab.
                      <a
                        href={task.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${t(`tasks.${task.key}.title`)}: ${t(`tasks.${task.key}.cta`)}`}
                        className="absolute inset-0 z-0 rounded-[20px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      />
                    ) : (
                      <Link
                        href={task.href}
                        aria-label={`${t(`tasks.${task.key}.title`)}: ${t(`tasks.${task.key}.cta`)}`}
                        className="absolute inset-0 z-0 rounded-[20px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      />
                    )}
                    {body}
                  </div>
                </li>
              );
            })}
          </ol>
        </SetupStepsToggle>
      </section>
    </SetupDismissible>
  );
}
