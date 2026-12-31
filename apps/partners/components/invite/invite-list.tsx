import { MailX } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { INVITE_DAYS, inviteLastDay, INVITES_PAGE_SIZE, type InviteGroup, type InviteRow } from "@workspace/lib/sales/invites";
import type { listInvites } from "@workspace/lib/sales/server";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { ListRegion } from "@/components/list-link.client";
import { Pager } from "@/components/pager";
import { TabLink } from "@/components/tab-link";
import { TabRow } from "@/components/tab-row.client";
import { DataTable, EmptyState, StatusBadge, type Column } from "@/components/ui";
import { formatDate, formatNumber } from "@/lib/i18n/format.lib";
import { listHref, pageOf } from "@/lib/list-query.lib";
import { againValues, canCancel, canInviteAgain, detailsRemoved, STATE_TONES, stateWord, type InviteValues } from "./invite.lib";

type Details = NonNullable<InviteRow["team"]>;
type Actions = {
  cancel: (props: { inviteId: string; label: string; isNote: boolean }) => React.ReactNode;
  /** Null for a partner who works here: they only cancel what they sent before. */
  again: ((props: { again: InviteValues; label: string }) => React.ReactNode) | null;
};

/**
 * Somebody's own invites in two halves: waiting, and ended. A partner's emails all look the same,
 * with the same button, whatever became of them: only a sign-up, a cancel and the end date show.
 */
export async function InviteList({
  invites: { rows, total, counts },
  query: { show, page },
  path,
  keep,
  actions,
  forTeam = false,
}: {
  invites: Awaited<ReturnType<typeof listInvites>>;
  query: { show: InviteGroup; page: number };
  path: string;
  /** Filters set elsewhere on the page. */
  keep?: Record<string, string>;
  /** Null while this person can do nothing here: the list stays, to read. */
  actions: Actions | null;
  /** The team has words of its own: it sees what became of each email. */
  forTeam?: boolean;
}) {
  const [t, tStates, tTeam, tTeamStates, locale] = await Promise.all([getTranslations("invite"), getTranslations("invite.states"), getTranslations("team.invites"), getTranslations("team.invites.states"), getLocale()]);
  const empty = (part: "title" | "body") => (forTeam ? tTeam(`empty.${show}.${part}`) : t(`list.empty.${show}.${part}`, { days: INVITE_DAYS.partner }));
  const nameOf = ({ merchantName, email, team }: InviteRow) => team?.businessName ?? merchantName ?? email;

  const columns: (Column<InviteRow> | false)[] = [
    {
      key: "merchant",
      header: t("list.merchant"),
      phone: "title",
      cell: (row) => {
        const name = nameOf(row);
        const others = [row.merchantName, row.email].filter((text) => text && text !== name);
        return (
          <>
            {name ? <bdi className="font-semibold text-(--s-ink) [overflow-wrap:anywhere]">{name}</bdi> : <span className="font-semibold text-(--s-muted)">{t(detailsRemoved(row) ? "list.removed" : "list.unnamed")}</span>}
            {others.map((text) => (
              <span key={text} className="block text-xs text-(--s-subtle) [overflow-wrap:anywhere]">
                <bdi>{text}</bdi>
              </span>
            ))}
            {row.channel === "whatsapp" && (
              <span className="mt-0.5 flex items-center gap-1 text-xs text-(--s-subtle) [&_svg]:size-3.5">
                <WhatsAppIcon aria-hidden />
                {t("whatsapp.tab")}
              </span>
            )}
          </>
        );
      },
    },
    {
      key: "state",
      header: t("list.state"),
      phone: "end",
      cell: (row) => {
        const word = stateWord(row);
        return <StatusBadge tone={STATE_TONES[row.state]}>{forTeam ? tTeamStates(word as Parameters<typeof tTeamStates>[0]) : tStates(word as Parameters<typeof tStates>[0])}</StatusBadge>;
      },
    },
    { key: "created", header: t("list.created"), phone: "half", className: "whitespace-nowrap", cell: (row) => formatDate(row.createdAt, locale) },
    show === "waiting" && { key: "expires", header: t("list.expires"), phone: "half", className: "whitespace-nowrap", cell: (row) => row.expiresAt && formatDate(inviteLastDay(row.expiresAt).toISOString(), locale) },
    rows.some(({ team }) => team) && { key: "details", header: tTeam("details"), phone: "wide", cell: ({ team }) => (team && hasDetails(team) ? <TeamDetails team={team} /> : null) },
    actions !== null && (show === "waiting" || actions.again !== null) && {
      key: "actions",
      header: t("list.actions"),
      phone: "wide",
      className: "max-[720px]:[&>button]:mt-1",
      cell: (row) => {
        const merchant = nameOf(row) ?? t("list.unnamed");
        if (canCancel(row)) return actions.cancel({ inviteId: row.id, label: t(row.channel === "whatsapp" ? "cancel.note.openFor" : "cancel.openFor", { merchant }), isNote: row.channel === "whatsapp" });
        return actions.again && canInviteAgain(row) ? actions.again({ again: againValues(row), label: t("againFor", { merchant }) }) : null;
      },
    },
  ];

  return (
    <>
      <div className="px-(--s-pad-card) pb-3 max-[600px]:px-3">
        <TabRow current={show} aria-label={t("list.show")} className="-mx-1 flex gap-1.5 overflow-x-auto p-1 [scrollbar-width:none]">
          {(["waiting", "ended"] as const).map((half) => (
            <TabLink key={half} href={listHref(path, { ...keep, show: half === "ended" ? half : undefined })} current={half === show} count={formatNumber(counts[half], locale)}>
              {t(`list.${half}`)}
            </TabLink>
          ))}
        </TabRow>
      </div>
      <ListRegion label={t("list.title")}>
        {total === 0 ? (
          <EmptyState icon={MailX} title={empty("title")} description={empty("body")} />
        ) : (
          <DataTable label={t("list.title")} columns={columns.filter((column) => column !== false)} rows={rows} rowKey={(row) => row.id} />
        )}
      </ListRegion>
      <Pager path={path} filters={{ ...keep, show: show === "ended" ? show : undefined }} {...pageOf(page, total, INVITES_PAGE_SIZE)} />
    </>
  );
}

const hasDetails = ({ phone, industry, website, socialLinks, note }: Details) => Boolean(phone || industry || website || socialLinks.length || note);

/** What the employee noted. Addresses open without telling that site where the reader came from. */
async function TeamDetails({ team: { phone, industry, website, socialLinks, note } }: { team: Details }) {
  const t = await getTranslations("team.invites");
  const links = [...new Set([website, ...socialLinks])].filter((link) => link !== null);
  return (
    <div className="flex max-w-[340px] min-w-0 flex-col gap-0.5 text-xs leading-[1.7] max-[720px]:max-w-none">
      {industry && <span>{t(`industries.${industry}`)}</span>}
      {phone && <bdi dir="ltr" className="w-fit">{phone}</bdi>}
      {links.map((link) => (
        <a key={link} href={link} target="_blank" rel="noopener noreferrer nofollow" dir="ltr" className="w-fit max-w-full truncate text-(--s-link)">
          {link.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
        </a>
      ))}
      {note && <p className="line-clamp-3 whitespace-pre-line text-(--s-muted) [overflow-wrap:anywhere]" title={note}>{note}</p>}
    </div>
  );
}
