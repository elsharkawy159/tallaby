"use client";

import { createContext, useContext, useOptimistic, useRef, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { format } from "date-fns";
import { ar as arLocale } from "date-fns/locale";
import { Calendar as CalendarIcon, Store } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { Calendar } from "@workspace/ui/components/calendar";
import { Popover, PopoverAnchor, PopoverContent } from "@workspace/ui/components/popover";
import { selectStore } from "@/components/dashboard/store-switcher.server";
import { cairoToday } from "@/lib/analytics/cairo-days.lib";
import { formatDate } from "@/lib/i18n/format";
import {
  DEFAULT_HOME_RANGE,
  HOME_RANGES,
  MAX_HOME_RANGE_DAYS,
  customHomeRange,
  homeRangeBounds,
  type HomeChannel,
  type HomeRange,
} from "./home.shared";

type RangeContext = {
  range: HomeRange;
  channel: HomeChannel;
  pending: boolean;
  setRange: (range: HomeRange) => void;
  setChannel: (channel: HomeChannel) => void;
};

/** The design's `.sel` pill. It shares the row with its neighbours up to 720px. */
const CONTROL_TRIGGER =
  "w-auto min-w-0 gap-2 rounded-full border border-(--s-field) bg-(--s-surface) px-3.5 text-[13px] font-semibold text-(--s-body) shadow-none transition-colors duration-150 hover:border-(--s-outline) !h-(--s-h-control) data-[state=open]:border-(--s-primary) max-[720px]:flex-[1_1_auto] [&>svg:last-child]:ms-auto";

const Ctx = createContext<RangeContext | null>(null);

/**
 * The period lives in the URL (`?range=30`) so the server renders the right
 * numbers and the view is shareable. Switching runs inside a transition: the
 * old figures stay on screen, dimmed, until the new ones stream in.
 */
export function HomeRangeProvider({
  range,
  channel = "all",
  children,
}: {
  range: HomeRange;
  channel?: HomeChannel;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [optimisticRange, setOptimisticRange] = useOptimistic(range);
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(channel);

  const replaceParam = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams);
    if (value === null) params.delete(key);
    else params.set(key, value);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const setRange = (next: HomeRange) => {
    if (next === optimisticRange) return;
    startTransition(() => {
      setOptimisticRange(next);
      replaceParam("range", next === DEFAULT_HOME_RANGE ? null : next);
    });
  };

  // One store is also the sidebar's active store (owner, 2026-11-29): picking it here switches the
  // sidebar too, and the URL drops the channel so the page follows the active store from then on.
  const setChannel = (next: HomeChannel) => {
    if (next === optimisticChannel) return;
    startTransition(async () => {
      setOptimisticChannel(next);
      if (next === "all") return replaceParam("channel", "all");
      const result = await selectStore(next);
      replaceParam("channel", result.success ? null : next);
    });
  };

  return (
    <Ctx.Provider
      value={{ range: optimisticRange, channel: optimisticChannel, pending, setRange, setChannel }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useRange() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useRange must be used inside <HomeRangeProvider>");
  return ctx;
}

/** A Cairo day ("2026-12-23") as a local date at midnight, for the calendar. */
const dayToDate = (day: string) => new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));

/** What the calendar hands back while a range is being picked (react-day-picker's `DateRange`). */
type DraftRange = { from: Date | undefined; to?: Date | undefined };

/** The dropdown's last item: it opens the date picker instead of setting a period. */
const CUSTOM_ITEM = "custom";

/**
 * Period dropdown: the last 7 / 30 / 90 days, and "Custom" as the last item, which opens a date
 * picker (the shadcn range calendar) for any first and last day, up to a year. The choice is the
 * `?range=` token (home.shared.ts).
 */
export function RangeSelect() {
  const t = useTranslations("home.range");
  const locale = useLocale();
  const { range, setRange } = useRange();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DraftRange | undefined>(undefined);
  // Set when "Custom" was picked, so the closing select doesn't take the focus back from the picker.
  const pickingCustom = useRef(false);

  const today = cairoToday();
  const bounds = homeRangeBounds(range);
  const dayText = (day: string) => formatDate(new Date(`${day}T12:00:00Z`), locale, { dateStyle: "medium", timeZone: "UTC" });
  const spanText = (start: string, end: string) => (start === end ? dayText(start) : t("between", { from: dayText(start), to: dayText(end) }));

  const draftStart = draft?.from ? format(draft.from, "yyyy-MM-dd") : null;
  const draftEnd = draftStart ? (draft?.to ? format(draft.to, "yyyy-MM-dd") : draftStart) : null;
  const draftDays = draftStart && draftEnd ? Math.round((dayToDate(draftEnd).getTime() - dayToDate(draftStart).getTime()) / 86_400_000) + 1 : 0;
  const tooLong = draftDays > MAX_HOME_RANGE_DAYS;

  const openPicker = () => {
    // Start from the period on screen: a custom one is drawn on the calendar, a quick one is not.
    setDraft(bounds.custom ? { from: dayToDate(bounds.start), to: dayToDate(bounds.end) } : undefined);
    pickingCustom.current = true;
    // After the dropdown has closed and let go of focus; opening in the same tick makes the picker close again.
    window.setTimeout(() => setOpen(true), 0);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div className="flex max-[720px]:flex-[1_1_auto]">
          {/* Empty value while a custom period is shown: "Custom" can then be picked again to change it. */}
          <Select value={bounds.custom ? "" : range} onValueChange={(value) => (value === CUSTOM_ITEM ? openPicker() : setRange(value))}>
            {/* A custom period is shown as the placeholder (empty value): give it the same colour as a picked value. */}
            <SelectTrigger className={cn(CONTROL_TRIGGER, "data-[placeholder]:text-(--s-body)")} aria-label={t("label")}>
              <CalendarIcon aria-hidden className="size-[15px] text-(--s-subtle)" />
              <SelectValue placeholder={spanText(bounds.start, bounds.end)}>{t("days", { count: bounds.days })}</SelectValue>
            </SelectTrigger>
            <SelectContent
              onCloseAutoFocus={(event) => {
                if (!pickingCustom.current) return;
                pickingCustom.current = false;
                event.preventDefault();
              }}
            >
              {HOME_RANGES.map((days) => (
                <SelectItem key={days} value={String(days)}>
                  {t("days", { count: days })}
                </SelectItem>
              ))}
              <SelectItem value={CUSTOM_ITEM}>{t("customItem")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </PopoverAnchor>
      <PopoverContent align="start" className="w-auto max-w-[calc(100vw-24px)] p-3">
        <Calendar
          mode="range"
          selected={draft}
          onSelect={setDraft}
          defaultMonth={draft?.from ?? dayToDate(today)}
          disabled={{ after: dayToDate(today) }}
          locale={locale === "ar" ? arLocale : undefined}
          dir={locale === "ar" ? "rtl" : "ltr"}
          // Full Arabic weekday names don't fit a day cell: one letter each (ح ن ث ر خ ج س), as Arabic calendars do.
          formatters={locale === "ar" ? { formatWeekdayName: (weekday) => format(weekday, "EEEEE", { locale: arLocale }) } : undefined}
          className="p-0 pb-2"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <span className={cn("min-w-0 text-xs", tooLong ? "text-destructive" : "text-muted-foreground")} aria-live="polite">
            {tooLong ? t("tooLong", { max: MAX_HOME_RANGE_DAYS }) : draftStart && draftEnd ? spanText(draftStart, draftEnd) : t("pick")}
          </span>
          <button
            type="button"
            disabled={!draftStart || !draftEnd || tooLong}
            onClick={() => {
              if (!draftStart || !draftEnd) return;
              setRange(customHomeRange(draftStart, draftEnd));
              setOpen(false);
            }}
            className="h-(--s-h-sm) cursor-pointer rounded-full bg-primary px-4 text-[13px] font-bold text-primary-foreground transition-opacity outline-none hover:opacity-90 focus-visible:ring-[3px] focus-visible:ring-primary/30 disabled:pointer-events-none disabled:opacity-45"
          >
            {t("apply")}
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Dims range-dependent content while a new period loads. */
export function RangePending({ children, className }: { children: React.ReactNode; className?: string }) {
  const { pending } = useRange();
  return (
    <div
      aria-busy={pending}
      className={cn("transition-opacity duration-200", pending && "pointer-events-none opacity-60", className)}
    >
      {children}
    </div>
  );
}

/** Every store or one store (tallaby.com is hidden while there is no marketplace). Options come from the server (the seller's own stores). */
export function ChannelSelect({ stores }: { stores: { id: string; name: string }[] }) {
  const t = useTranslations("home.channel");
  const { channel, setChannel } = useRange();

  return (
    <Select value={channel} onValueChange={(value) => setChannel(value as HomeChannel)}>
      <SelectTrigger className={CONTROL_TRIGGER} aria-label={t("label")}>
        <Store aria-hidden className="size-[15px] text-(--s-subtle)" />
        <SelectValue>
          {channel === "all" ? t("all") : (stores.find((store) => store.id === channel)?.name ?? t("all"))}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{t("all")}</SelectItem>
        {stores.map((store) => (
          <SelectItem key={store.id} value={store.id}>
            {store.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
