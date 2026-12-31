import { code128Bars } from "@/lib/barcode/code128.lib";

/** Product labels (ROADMAP.md F-208): sizes, the print link and what fits. Pure. */

type LabelSize = {
  /** One label, in mm. */
  width: number;
  height: number;
  /** A sheet of labels on A4; without it every label is a page of its own (a label printer). */
  sheet?: { columns: number; rows: number; marginX: number; marginY: number; gapX: number };
};

/** The common ready-made A4 label sheets, then label printer rolls. */
export const LABEL_SIZES = {
  a4_65: { width: 38.1, height: 21.2, sheet: { columns: 5, rows: 13, marginX: 4.75, marginY: 10.7, gapX: 2.5 } },
  a4_24: { width: 70, height: 37, sheet: { columns: 3, rows: 8, marginX: 0, marginY: 0.5, gapX: 0 } },
  a4_21: { width: 63.5, height: 38.1, sheet: { columns: 3, rows: 7, marginX: 7.25, marginY: 15.15, gapX: 2.5 } },
  roll_40x25: { width: 40, height: 25 },
  roll_50x30: { width: 50, height: 30 },
  roll_100x50: { width: 100, height: 50 },
} as const satisfies Record<string, LabelSize>;
export type LabelSizeId = keyof typeof LABEL_SIZES;
export const LABEL_SIZE_IDS = Object.keys(LABEL_SIZES) as LabelSizeId[];

export const labelSize = (id: LabelSizeId): LabelSize => LABEL_SIZES[id];

export const LABEL_PARTS = ["name", "price", "barcode"] as const;
export type LabelPart = (typeof LABEL_PARTS)[number];

/** Different products or options in one print; also keeps the link short. */
export const LABEL_MAX_ITEMS = 40;
/** Labels in one print, all items together. */
export const LABEL_MAX_TOTAL = 500;

/** A product without options, or one option of a product. */
export type LabelRef = { kind: "product" | "variant"; id: string };
export type LabelLine = LabelRef & { quantity: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

export const labelKey = ({ kind, id }: LabelRef) => `${kind === "variant" ? "v" : "p"}${id}`;

/** `p<uuid>:3,v<uuid>:1` to lines: valid ones only, each item once, within both limits. */
export function parseLabelLines(value: unknown): LabelLine[] {
  if (typeof value !== "string") return [];
  const lines = new Map<string, LabelLine>();
  let total = 0;
  for (const part of value.split(",")) {
    const [key = "", count = ""] = part.trim().toLowerCase().split(":");
    const id = key.slice(1);
    if (!/^[pv]/.test(key) || !UUID.test(id) || !/^\d{1,3}$/.test(count) || lines.has(key)) continue;
    const quantity = Math.min(Number(count), LABEL_MAX_TOTAL - total);
    if (quantity < 1) continue;
    if (lines.size === LABEL_MAX_ITEMS) break;
    lines.set(key, { kind: key[0] === "v" ? "variant" : "product", id, quantity });
    total += quantity;
  }
  return [...lines.values()];
}

export function parseLabelSize(value: unknown): LabelSizeId {
  return LABEL_SIZE_IDS.find((id) => id === value) ?? "a4_65";
}

/** The parts to show; all of them when the link names none. */
export function parseLabelParts(value: unknown): LabelPart[] {
  const asked = typeof value === "string" ? value.split(",") : [];
  const parts = LABEL_PARTS.filter((part) => asked.includes(part));
  return parts.length ? parts : [...LABEL_PARTS];
}

export function printLabelsHref(options: {
  storeId: string;
  lines: readonly LabelLine[];
  size: LabelSizeId;
  parts: readonly LabelPart[];
  autoPrint?: boolean;
  language?: "ar" | "en";
}): string {
  const params = new URLSearchParams({
    store: options.storeId,
    items: options.lines.map((line) => `${labelKey(line)}:${line.quantity}`).join(","),
    size: options.size,
    show: options.parts.join(","),
  });
  if (options.language) params.set("lang", options.language);
  if (options.autoPrint) params.set("print", "1");
  return `/print/labels?${params.toString()}`;
}

/** Space kept clear inside a label, each side, in mm. */
export const LABEL_PADDING = 1.5;
/** Narrowest and widest bar, in mm: thinner doesn't scan reliably, wider wastes the label. */
const MIN_MODULE = 0.19;
const MAX_MODULE = 0.33;

/** How wide to draw this code on this label, in mm; null when it can't be a barcode that scans. */
export function barcodeWidth(code: string | null, size: LabelSizeId): number | null {
  const bars = code ? code128Bars(code) : null;
  if (!bars) return null;
  const itemWidth = LABEL_SIZES[size].width - LABEL_PADDING * 2;
  const barWidth = Math.min(itemWidth / bars.width, MAX_MODULE);
  return barWidth < MIN_MODULE ? null : barWidth * bars.width;
}

/** The labels in print order, split into pages: a full A4 sheet each, or one label each on a roll. */
export function labelPages<T>(items: readonly { value: T; quantity: number }[], size: LabelSizeId): T[][] {
  const { sheet } = labelSize(size);
  const perPage = sheet ? sheet.columns * sheet.rows : 1;
  const all = items.flatMap(({ value, quantity }) => Array.from({ length: quantity }, () => value));
  return Array.from({ length: Math.ceil(all.length / perPage) }, (_, page) => all.slice(page * perPage, (page + 1) * perPage));
}
