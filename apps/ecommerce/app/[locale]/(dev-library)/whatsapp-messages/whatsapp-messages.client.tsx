"use client";

import { BadgeCheck, CheckCheck, ExternalLink, Reply } from "lucide-react";
import { Fragment, useMemo, useState, type ReactNode } from "react";
import type {
  WhatsAppCatalogGroup,
  WhatsAppCatalogLocale,
  WhatsAppCatalogMessage,
  WhatsAppCatalogText,
} from "@workspace/lib/whatsapp/messages-catalog";
import { parseWhatsAppText, type WaNode } from "./whatsapp-format.lib";

type Lang = WhatsAppCatalogLocale;
type Filter = "all" | WhatsAppCatalogGroup;

/** The page's own few strings (internal page: kept here, not in messages/*.json). */
const UI = {
  ar: {
    title: "رسائل واتساب",
    intro: "كل رسالة واتساب يرسلها طلبي أو يجهّزها، كما تظهر في واتساب. بيانات تجريبية فقط.",
    filters: { all: "الكل", automated_template: "تلقائية", automated_reply: "ردود مجانية", manual: "يدوية" },
    business: "حساب تجاري",
    today: "اليوم",
    to: "إلى",
    from: "من",
    when: "متى",
    cost: "التكلفة",
    source: "المصدر",
    note: "ملاحظة",
    onlyIn: { ar: "بالعربية فقط", en: "بالإنجليزية فقط" },
    sourceOnly: "يظهر كنص برمجي: لا يمكن تشغيل هذه الرسالة هنا.",
    language: "لغة الرسائل",
  },
  en: {
    title: "WhatsApp messages",
    intro: "Every WhatsApp message Tallaby sends or pre-fills, as it looks in WhatsApp. Sample data only.",
    filters: { all: "All", automated_template: "Automated", automated_reply: "Free replies", manual: "Manual" },
    business: "Business account",
    today: "Today",
    to: "To",
    from: "From",
    when: "When",
    cost: "Cost",
    source: "Source",
    note: "Note",
    onlyIn: { ar: "Arabic only", en: "English only" },
    sourceOnly: "Shown as source code: this message can't be built here.",
    language: "Message language",
  },
} as const;

const FILTERS: readonly Filter[] = ["all", "automated_template", "automated_reply", "manual"];

/** Names of the people in a chat, in Arabic (the data names them in English). */
const PEOPLE_AR: Record<string, string> = {
  Shopper: "العميل",
  Seller: "البائع",
  Anyone: "أي شخص",
  "Tallaby support": "دعم طلبي",
  "Admin (Tallaby team)": "فريق طلبي",
  Tallaby: "طلبي",
};
const person = (name: string, lang: Lang) => (lang === "ar" ? (PEOPLE_AR[name] ?? name) : name);

const TALLABY_NAME: Record<Lang, string> = { ar: "طلبي", en: "Tallaby" };
const DIR: Record<Lang, "rtl" | "ltr"> = { ar: "rtl", en: "ltr" };

// ── WhatsApp text ─────────────────────────────────────────────────────────

function WaNodes({ nodes }: { nodes: WaNode[] }) {
  return nodes.map((node, i) => {
    switch (node.kind) {
      case "text":
        return <Fragment key={i}>{node.text}</Fragment>;
      case "break":
        return <br key={i} />;
      case "link":
        return (
          <a key={i} href={node.href} target="_blank" rel="noreferrer noopener" className="break-all text-[#027eb5] hover:underline">
            {node.text}
          </a>
        );
      case "bold":
        return (
          <strong key={i} className="font-semibold">
            <WaNodes nodes={node.children} />
          </strong>
        );
      case "italic":
        return (
          <em key={i}>
            <WaNodes nodes={node.children} />
          </em>
        );
      case "strike":
        return (
          <s key={i}>
            <WaNodes nodes={node.children} />
          </s>
        );
    }
  });
}

/** `code` spans in the English meta lines. */
function MetaText({ text }: { text: string }) {
  return text.split(/(`[^`]+`)/).map((part, i) =>
    part.startsWith("`") && part.endsWith("`") ? (
      <code key={i} className="rounded bg-black/5 px-1 font-mono text-[0.85em]">
        {part.slice(1, -1)}
      </code>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

// ── Chat ──────────────────────────────────────────────────────────────────

/** The bubble's corner tail; the incoming one sits at the start, the outgoing one at the end. */
function Tail({ outgoing, color }: { outgoing: boolean; color: string }) {
  return (
    <svg
      viewBox="0 0 8 13"
      width="8"
      height="13"
      aria-hidden
      className={
        outgoing
          ? "absolute -end-2 top-0 -scale-x-100 rtl:scale-x-100"
          : "absolute -start-2 top-0 rtl:-scale-x-100"
      }
    >
      <path d="M8 0H1.53C.33 0-.35 1.37.37 2.33L8 12.5Z" fill={color} />
    </svg>
  );
}

function Bubble({ copy, outgoing }: { copy: WhatsAppCatalogText; outgoing: boolean }) {
  const nodes = useMemo(() => parseWhatsAppText(copy.text), [copy.text]);
  const color = outgoing ? "#d9fdd3" : "#ffffff";
  return (
    <div className={`flex ${outgoing ? "justify-end" : "justify-start"}`}>
      <div
        className={`relative max-w-[88%] rounded-lg shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] ${outgoing ? "rounded-se-none" : "rounded-ss-none"}`}
        style={{ backgroundColor: color }}
      >
        <Tail outgoing={outgoing} color={color} />
        <div className="relative px-2.5 pb-2 pt-1.5 text-[14.2px] leading-[1.45] text-[#111b21] [overflow-wrap:anywhere]">
          <WaNodes nodes={nodes} />
          {/* Room for the time on the last line, as WhatsApp does. */}
          <span className={`inline-block ${outgoing ? "w-[4.25rem]" : "w-12"}`} aria-hidden />
          {/* No dir here: `end-2` must follow the bubble's direction. */}
          <span className="absolute bottom-1 end-2 flex items-center gap-1 text-[11px] text-[#667781]">
            <span dir="ltr">10:24</span>
            {outgoing ? <CheckCheck className="size-4 text-[#53bdeb]" strokeWidth={2.25} aria-label="Read" /> : null}
          </span>
        </div>
        {copy.buttons.map((button, i) => {
          const Icon = button.kind === "url" ? ExternalLink : Reply;
          const label = (
            <>
              <Icon className="size-4 shrink-0" aria-hidden />
              <span>{button.label}</span>
            </>
          );
          const className =
            "flex w-full items-center justify-center gap-1.5 border-t border-[#e9edef] px-3 py-2.5 text-[14px] font-medium text-[#027eb5]";
          return button.url ? (
            <a key={i} href={button.url} target="_blank" rel="noreferrer noopener" className={`${className} hover:bg-black/[0.03]`}>
              {label}
            </a>
          ) : (
            <div key={i} className={className}>
              {label}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ChatHeader({ name, business, lang }: { name: string; business: boolean; lang: Lang }) {
  const ui = UI[lang];
  return (
    <div className="flex items-center gap-3 bg-[#008069] px-3 py-2.5 text-white">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/90 text-[15px] font-semibold text-[#008069]">
        {name.slice(0, 1)}
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-1 truncate text-[15px] font-medium">
          <span className="truncate">{name}</span>
          {business ? <BadgeCheck className="size-4 shrink-0 fill-[#25d366] text-[#008069]" aria-hidden /> : null}
        </div>
        {business ? <div className="text-[12px] text-white/80">{ui.business}</div> : null}
      </div>
    </div>
  );
}

const WALLPAPER = {
  backgroundColor: "#efeae2",
  backgroundImage:
    "radial-gradient(circle at 1px 1px, rgba(84,101,111,0.09) 1px, transparent 0), radial-gradient(circle at 9px 9px, rgba(84,101,111,0.06) 1.2px, transparent 0)",
  backgroundSize: "16px 16px, 18px 18px",
} as const;

function MessageCard({ message, lang }: { message: WhatsAppCatalogMessage; lang: Lang }) {
  const ui = UI[lang];
  const [variantIndex, setVariantIndex] = useState(0);
  const variant = message.variants[variantIndex] ?? message.variants[0];
  const automated = message.group !== "manual";

  // The message in the chosen language, else the one it has.
  const copyLang: Lang | null = variant ? (variant[lang] ? lang : variant.ar ? "ar" : variant.en ? "en" : null) : null;
  const copy = copyLang && variant ? variant[copyLang] : undefined;

  const chatName = automated ? TALLABY_NAME[lang] : person(message.recipient, lang);

  return (
    <article className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-[1.4rem] border border-black/10 bg-white shadow-[0_10px_30px_-18px_rgba(11,20,26,0.45)]">
        <ChatHeader name={chatName} business={automated} lang={lang} />
        <div style={WALLPAPER} className="px-3 pb-4 pt-3" dir={DIR[copyLang ?? lang]}>
          <div className="mb-3 flex justify-center">
            <span className="rounded-md bg-white/90 px-2.5 py-1 text-[11.5px] text-[#54656f] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]">
              {copyLang ? UI[copyLang].today : ui.today}
            </span>
          </div>
          {message.excerpt ? (
            <div className="rounded-lg bg-white/95 p-3 shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]">
              <p className="mb-2 text-[12.5px] text-[#54656f]" dir={DIR[lang]}>
                {ui.sourceOnly}
              </p>
              <pre dir="ltr" className="max-h-80 overflow-auto whitespace-pre-wrap text-start font-mono text-[11.5px] leading-relaxed text-[#111b21]">
                {message.excerpt}
              </pre>
            </div>
          ) : copy ? (
            <Bubble copy={copy} outgoing={!automated} />
          ) : null}
          {copyLang && copyLang !== lang ? (
            <div className="mt-2 flex justify-center">
              <span className="rounded-full bg-[#fff3c4] px-2.5 py-0.5 text-[11px] text-[#54656f]" dir={DIR[lang]}>
                {ui.onlyIn[copyLang]}
              </span>
            </div>
          ) : null}
        </div>
      </div>

      <div className="px-1 text-[13px] leading-relaxed text-[#3b4a54]">
        <h2 className="mb-1.5 text-[14.5px] font-semibold text-[#111b21]" dir="auto">
          {message.title}
        </h2>
        {message.variants.length > 1 ? (
          <div className="mb-2 flex flex-wrap gap-1.5" dir="ltr">
            {message.variants.map((v, i) => (
              <button
                key={v.label ?? i}
                type="button"
                onClick={() => setVariantIndex(i)}
                aria-pressed={i === variantIndex}
                className={`rounded-full border px-2.5 py-0.5 text-[11.5px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] ${
                  i === variantIndex ? "border-[#008069] bg-[#008069] text-white" : "border-black/15 bg-white text-[#3b4a54] hover:border-[#008069]"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        ) : null}
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          {automated ? null : (
            <>
              <dt className="text-[#667781]">{ui.from}</dt>
              <dd>{person(message.from, lang)}</dd>
            </>
          )}
          <dt className="text-[#667781]">{ui.to}</dt>
          <dd>{person(message.recipient, lang)}</dd>
          <dt className="text-[#667781]">{ui.when}</dt>
          <dd dir="ltr" className="text-start">
            <MetaText text={message.trigger} />
          </dd>
          <dt className="text-[#667781]">{ui.cost}</dt>
          <dd dir="ltr" className="text-start">
            {message.cost}
          </dd>
          {message.note ? (
            <>
              <dt className="text-[#667781]">{ui.note}</dt>
              <dd dir="ltr" className="text-start">
                <MetaText text={message.note} />
              </dd>
            </>
          ) : null}
          <dt className="text-[#667781]">{ui.source}</dt>
          <dd dir="ltr" className="break-all text-start font-mono text-[11.5px] text-[#54656f]">
            {message.source}
          </dd>
        </dl>
      </div>
    </article>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13.5px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] ${
        active ? "bg-[#d9fdd3] font-medium text-[#0b5c47] ring-1 ring-[#25d366]/60" : "bg-white text-[#3b4a54] ring-1 ring-black/10 hover:bg-[#f5f6f6]"
      }`}
    >
      {children}
    </button>
  );
}

export function WhatsAppMessages({ messages }: { messages: WhatsAppCatalogMessage[] }) {
  const [lang, setLang] = useState<Lang>("ar");
  const [filter, setFilter] = useState<Filter>("all");
  const ui = UI[lang];

  const counts = useMemo(() => {
    const out: Record<Filter, number> = { all: messages.length, automated_template: 0, automated_reply: 0, manual: 0 };
    for (const message of messages) out[message.group] += 1;
    return out;
  }, [messages]);
  const shown = filter === "all" ? messages : messages.filter((message) => message.group === filter);

  return (
    <div dir={DIR[lang]} lang={lang} className="min-h-screen bg-[#f0f2f5] text-[#111b21]">
      <div className="mx-auto max-w-7xl px-4 pb-20 pt-10 sm:px-6">
        <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <h1 className="text-[26px] font-semibold tracking-tight sm:text-[30px]">{ui.title}</h1>
            <p className="mt-1.5 text-[14.5px] text-[#54656f]">{ui.intro}</p>
          </div>
          <div role="group" aria-label={ui.language} className="inline-flex self-start rounded-full bg-white p-1 ring-1 ring-black/10 sm:self-auto">
            {(["ar", "en"] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                aria-pressed={lang === code}
                className={`rounded-full px-3.5 py-1 text-[13.5px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] ${
                  lang === code ? "bg-[#008069] text-white" : "text-[#3b4a54] hover:bg-[#f5f6f6]"
                }`}
              >
                {code === "ar" ? "العربية" : "English"}
              </button>
            ))}
          </div>
        </header>

        <nav className="mb-8 flex flex-wrap gap-2">
          {FILTERS.map((key) => (
            <Chip key={key} active={filter === key} onClick={() => setFilter(key)}>
              {ui.filters[key]}
              <span className="text-[12px] tabular-nums opacity-70">{counts[key]}</span>
            </Chip>
          ))}
        </nav>

        <div className="grid items-start gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((message) => (
            <MessageCard key={message.id} message={message} lang={lang} />
          ))}
        </div>
      </div>
    </div>
  );
}
