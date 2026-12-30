"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Flag, LoaderCircle, Mail, Phone, Send } from "lucide-react";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { FREELANCER_REASON_MAX, FREELANCER_REASON_MIN, freelancerImageUrl, type FreelancerChannel } from "@workspace/lib/freelancers";
import type { FreelancerPublicProfile } from "@workspace/lib/freelancers/server";
import { RemoteImage } from "@/components/media/remote-image";
import { Field, Modal, SellerButton, TextArea } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import { useRouter } from "@/i18n/navigation";
import { SearchPill } from "../orders/orders-ui";
import { contactText, freelancersHref, type FreelancerFilters } from "./freelancers.lib";
import { reportFreelancerAction, revealContactAction } from "./freelancers.server";

/* The parts of the Freelancers pages a seller types in or presses (ROADMAP.md F-182). */

const SEARCH_DELAY_MS = 350;

/** Searches while the seller types. `filters` are the current ones, on page 1. */
export function FreelancerSearch({ filters }: { filters: FreelancerFilters }) {
  const t = useTranslations("freelancers");
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** What the box last asked for. Any other value in the address came from a link, so the box follows it. */
  const asked = useRef(filters.q);
  useEffect(() => {
    if (filters.q === asked.current || !input.current) return;
    asked.current = filters.q;
    input.current.value = filters.q;
  }, [filters.q]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const search = (typed: string) => {
    asked.current = typed.trim();
    router.replace(freelancersHref({ ...filters, q: asked.current }), { scroll: false });
  };
  return (
    <SearchPill
      ref={input}
      defaultValue={filters.q}
      placeholder={t("search")}
      aria-label={t("search")}
      maxLength={100}
      onChange={(e) => {
        clearTimeout(timer.current);
        const { value } = e.target;
        timer.current = setTimeout(() => search(value), SEARCH_DELAY_MS);
      }}
    />
  );
}

const CHANNEL_ICONS = { phone: Phone, telegram: Send, email: Mail } as const;

/**
 * WhatsApp first, then the other ways. The page never holds a number: WhatsApp
 * and Telegram post a form into a new tab, and a call or an email asks the
 * server for the address, then shows it.
 */
export function ContactButtons({
  freelancerId,
  serviceId,
  channels,
  message,
}: {
  freelancerId: string;
  serviceId: string | null;
  channels: FreelancerChannel[];
  message: string;
}) {
  const t = useTranslations("freelancers");
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useState<string[]>([]);

  const reveal = (channel: "phone" | "email") =>
    startTransition(async () => {
      const result = await revealContactAction({ freelancerId, serviceId, channel, message });
      if (!result.success) {
        toast.error(t(`messages.${result.messageKey}`));
        return;
      }
      setShown((urls) => (urls.includes(result.url) ? urls : [...urls, result.url]));
      window.location.assign(result.url);
    });

  const form = (channel: "whatsapp" | "telegram", button: React.ReactNode) => (
    <form key={channel} action="/api/freelancers/contact" method="post" target="_blank" className="contents">
      <input type="hidden" name="channel" value={channel} />
      <input type="hidden" name="freelancerId" value={freelancerId} />
      {serviceId && <input type="hidden" name="serviceId" value={serviceId} />}
      <input type="hidden" name="message" value={message} />
      {button}
    </form>
  );

  const others = channels.filter((channel) => channel !== "whatsapp");
  return (
    <div className="flex flex-col gap-2.5">
      {channels.includes("whatsapp") &&
        form(
          "whatsapp",
          <SellerButton type="submit" variant="whatsapp" className="w-full">
            <WhatsAppIcon fill="currentColor" aria-hidden />
            {t("contact.whatsapp")}
          </SellerButton>,
        )}
      {others.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {others.map((channel) => {
            const Icon = CHANNEL_ICONS[channel];
            const content = (
              <>
                <Icon aria-hidden />
                {t(`contact.${channel}`)}
              </>
            );
            return channel === "telegram" ? (
              form(
                channel,
                <SellerButton type="submit" variant="mini" size="sm" className="flex-1">
                  {content}
                </SellerButton>,
              )
            ) : (
              <SellerButton key={channel} variant="mini" size="sm" className="flex-1" disabled={pending} onClick={() => reveal(channel)}>
                {content}
              </SellerButton>
            );
          })}
        </div>
      )}
      <div aria-live="polite" className="flex flex-col gap-1 empty:hidden">
        {shown.map((url) => (
          <a key={url} href={url} className="text-center text-[13px] font-bold text-(--s-link) [overflow-wrap:anywhere]">
            <bdi dir="ltr">{contactText(url)}</bdi>
          </a>
        ))}
      </div>
    </div>
  );
}

/** One big picture and a row of small ones to pick from. */
export function Gallery({ paths, title }: { paths: string[]; title: string }) {
  const t = useTranslations("freelancers");
  const [picked, setPicked] = useState(0);
  const urls = paths.flatMap((path) => freelancerImageUrl(path) ?? []);
  const current = urls[picked] ?? urls[0];
  if (!current) return null;
  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      <div className="relative aspect-[16/10] overflow-hidden rounded-(--s-r-card) border border-(--s-line) bg-(--s-tint)">
        <RemoteImage src={current} alt={title} fill priority sizes="(max-width: 1020px) 100vw, 900px" className="object-contain" />
      </div>
      {urls.length > 1 && (
        <div className="flex gap-2 overflow-x-auto p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {urls.map((url, index) => (
            <button
              key={url}
              type="button"
              onClick={() => setPicked(index)}
              aria-pressed={index === picked}
              aria-label={t("picture", { number: index + 1 })}
              className="relative h-14 w-20 shrink-0 cursor-pointer overflow-hidden rounded-(--s-r-field) border-2 border-(--s-line) bg-(--s-tint) transition-colors duration-150 aria-pressed:border-(--s-primary)"
            >
              <RemoteImage src={url} alt="" fill sizes="80px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Earlier work: small cards that open with every picture, the text and the link. */
export function Works({ works }: { works: FreelancerPublicProfile["works"] }) {
  const t = useTranslations("freelancers.profile");
  const [openId, setOpenId] = useState<string | null>(null);
  const open = works.find((work) => work.id === openId);
  return (
    <>
      <ul className="grid grid-cols-3 gap-3.5 p-(--s-pad-card) max-[1100px]:grid-cols-2 max-[600px]:gap-2.5 max-[600px]:px-4">
        {works.map((work) => {
          const cover = freelancerImageUrl(work.coverPath);
          return (
            <li key={work.id} className="min-w-0">
              <button type="button" onClick={() => setOpenId(work.id)} className="flex w-full cursor-pointer flex-col gap-2 text-start">
                <span className="relative block aspect-[4/3] w-full overflow-hidden rounded-(--s-r-field) border border-(--s-line) bg-(--s-tint)">
                  {cover && <RemoteImage src={cover} alt="" fill sizes="(max-width: 1100px) 50vw, 340px" className="object-cover" />}
                </span>
                <b className="line-clamp-2 text-[13px] font-bold leading-[1.6] text-(--s-ink) [overflow-wrap:anywhere]">
                  <bdi>{work.title}</bdi>
                </b>
              </button>
            </li>
          );
        })}
      </ul>
      <Modal open={Boolean(open)} onOpenChange={() => setOpenId(null)} title={open?.title ?? ""} width={720}>
        {open && (
          <div className="flex min-w-0 flex-col gap-3.5">
            <Gallery key={open.id} paths={[open.coverPath, ...open.imagePaths]} title={open.title} />
            {open.description && (
              <p dir="auto" className="whitespace-pre-line text-[13.5px] leading-[1.9] text-(--s-text) [overflow-wrap:anywhere]">
                {open.description}
              </p>
            )}
            {open.link && (
              <SellerButton variant="outline" size="sm" asChild className="self-start">
                <a href={open.link} target="_blank" rel="noopener noreferrer nofollow">
                  {t("openWork")}
                </a>
              </SellerButton>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}

/** "Report": a short reason, sent to the Tallaby team. */
export function ReportFreelancer({ freelancerId, serviceId, name }: { freelancerId: string; serviceId: string | null; name: string }) {
  const t = useTranslations("freelancers.report");
  const tMessages = useTranslations("freelancers.messages");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();
  const id = useId();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await reportFreelancerAction({ freelancerId, serviceId, reason });
      if (!result.success) {
        toast.error(tMessages(result.messageKey));
        return;
      }
      toast.success(tMessages(result.messageKey));
      setOpen(false);
      setReason("");
    });
  };

  return (
    <>
      <SellerButton variant="mini" size="xs" className="self-start" onClick={() => setOpen(true)}>
        <Flag aria-hidden />
        {t("button")}
      </SellerButton>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={t("title", { name })}
        description={t("description")}
        footer={
          <>
            <SellerButton variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              {t("cancel")}
            </SellerButton>
            <SellerButton type="submit" form={id} variant="solid" disabled={pending || reason.trim().length < FREELANCER_REASON_MIN}>
              {pending && <LoaderCircle className="animate-spin" aria-hidden />}
              {t("submit")}
            </SellerButton>
          </>
        }
      >
        <form id={id} onSubmit={submit}>
          <Field label={t("reason")} htmlFor={`${id}-reason`}>
            <TextArea id={`${id}-reason`} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={FREELANCER_REASON_MAX} rows={4} required />
          </Field>
        </form>
      </Modal>
    </>
  );
}
