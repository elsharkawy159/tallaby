import { MANUAL_CAME_FROM } from "@workspace/lib/orders/manual";
import { SOUQ_UTM_SOURCE } from "@workspace/lib/souq";
import { trafficPlatform, type TrafficPlatform } from "@/lib/analytics/home-traffic.lib";
import { rate, toInt } from "./reports.lib";

/**
 * Reports › Sales channels (ROADMAP.md F-197): where an order's shopper first came from. Read from
 * what the order already carries: `order_source` and the first-touch campaign tag in
 * `metadata.utm` (F-26a). Pure. The tag comes from the shopper's browser, so it only labels a
 * report and never drives money or access.
 */

export const REPORT_CHANNELS = ["direct", "social", "ads", "search", "email", "otherSites", "souq", "manual"] as const;
export type ReportChannel = (typeof REPORT_CHANNELS)[number];

/** Orders that came the same way, as grouped by the query. */
export type ChannelRawRow = {
  manual: boolean;
  /** Where the seller took a manual order (F-170). */
  cameFrom: string | null;
  source: string | null;
  medium: string | null;
  referrerHost: string | null;
  clickIds: string[];
  orders: number;
  revenuePiastres: number;
};

const PAID_MEDIUM = /^(cpc|ppc|cpm|cpv|cpa|ads?|display|banner)$|paid/;
const EMAIL_MEDIUM = /^(e-?mail|newsletter)$/;
const SEARCH_SITE = /(^|\.)(bing|yahoo|duckduckgo|yandex|ecosia)(\.|$)/;
const OTHER_SOCIAL: readonly (readonly [RegExp, string])[] = [
  [/snapchat|^sc$/, "Snapchat"],
  [/(^|\.)t\.co$|twitter|(^|\.)x\.com$|^x$/, "X"],
  [/telegram|^t\.me$/, "Telegram"],
  [/pinterest/, "Pinterest"],
  [/linkedin|^lnkd\.in$/, "LinkedIn"],
  [/threads/, "Threads"],
];

export type ChannelDetail = {
  /** A name to translate (`platforms.*` or an order's `cameFrom.*`), else shown as it is. */
  kind: "platform" | "cameFrom" | "text";
  label: string;
};
export type ChannelOf = { channel: ReportChannel; detail: ChannelDetail | null };

const platformDetail = (platform: TrafficPlatform): ChannelDetail => ({ kind: "platform", label: platform });

export function channelOf(row: Omit<ChannelRawRow, "orders" | "revenuePiastres">): ChannelOf {
  if (row.manual) {
    const from = MANUAL_CAME_FROM.find((known) => known === row.cameFrom);
    return { channel: "manual", detail: from ? { kind: "cameFrom", label: from } : null };
  }
  const source = row.source?.trim().toLowerCase() ?? "";
  if (source === SOUQ_UTM_SOURCE) return { channel: "souq", detail: null };

  const medium = row.medium?.trim().toLowerCase() ?? "";
  const host = row.referrerHost?.trim().toLowerCase() ?? "";
  // gclid and ttclid are only ever added to ads; fbclid is on every Facebook and Instagram link.
  const clicked = row.clickIds.includes("gclid") ? "google" : row.clickIds.includes("ttclid") ? "tiktok" : row.clickIds.includes("fbclid") ? "facebook" : null;
  const site = source || host;
  const platform = (site ? trafficPlatform(site) : null) ?? (source && host ? trafficPlatform(host) : null) ?? clicked;
  const social = OTHER_SOCIAL.find(([pattern]) => pattern.test(site))?.[1];
  const named: ChannelDetail | null = platform && platform !== "direct" ? platformDetail(platform) : social ? { kind: "text", label: social } : site ? { kind: "text", label: site } : null;

  if (PAID_MEDIUM.test(medium) || row.clickIds.includes("gclid") || row.clickIds.includes("ttclid")) return { channel: "ads", detail: named };
  if (EMAIL_MEDIUM.test(medium) || EMAIL_MEDIUM.test(source)) return { channel: "email", detail: null };
  if (platform === "google" || SEARCH_SITE.test(site)) return { channel: "search", detail: named };
  if ((platform && platform !== "direct") || social) return { channel: "social", detail: named };
  if (!site || platform === "direct") return { channel: "direct", detail: null };
  return { channel: "otherSites", detail: named };
}

type Sales = { orders: number; revenuePiastres: number; share: number | null };
export type ChannelRow = Sales & { channel: ReportChannel; details: (Sales & ChannelDetail)[] };

/** Names shown under one channel; the rest stay only in the channel's own numbers. */
export const CHANNEL_DETAILS_MAX = 6;

/** The channels that sold, biggest first. Shares are of the period's sales. */
export function channelRows(raw: readonly ChannelRawRow[]): ChannelRow[] {
  type Acc = { orders: number; revenuePiastres: number };
  const channels = new Map<ReportChannel, Acc & { details: Map<string, Acc & ChannelDetail> }>();
  for (const row of raw) {
    const { channel, detail } = channelOf(row);
    const orders = toInt(row.orders);
    const revenuePiastres = toInt(row.revenuePiastres);
    const acc = channels.get(channel) ?? { orders: 0, revenuePiastres: 0, details: new Map() };
    acc.orders += orders;
    acc.revenuePiastres += revenuePiastres;
    if (detail) {
      const key = `${detail.kind}:${detail.label}`;
      const sub = acc.details.get(key) ?? { ...detail, orders: 0, revenuePiastres: 0 };
      sub.orders += orders;
      sub.revenuePiastres += revenuePiastres;
      acc.details.set(key, sub);
    }
    channels.set(channel, acc);
  }
  const total = [...channels.values()].reduce((sum, c) => sum + c.revenuePiastres, 0);
  const bySales = (a: Acc, b: Acc) => b.revenuePiastres - a.revenuePiastres || b.orders - a.orders;
  return [...channels.entries()]
    .map(([channel, { details, ...acc }]) => ({
      channel,
      ...acc,
      share: rate(acc.revenuePiastres, total),
      details: [...details.values()]
        .sort(bySales)
        .slice(0, CHANNEL_DETAILS_MAX)
        .map((d) => ({ ...d, share: rate(d.revenuePiastres, total) })),
    }))
    .sort((a, b) => bySales(a, b) || REPORT_CHANNELS.indexOf(a.channel) - REPORT_CHANNELS.indexOf(b.channel));
}
