import type { Metadata } from "next";
import { FileText, Globe, HelpCircle, ListChecks, Sparkles, Trash2 } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { listDocuments, listUnanswered, readKnowledge, readSiteProgress, readSuggestions } from "@workspace/chat-agent";
import { decideSuggestion, removeAnswer, removeDocument, skipQuestion } from "@/actions/site";
import { readAgain } from "@/actions/setup";
import { RowButton } from "@/components/manage/row-button.client";
import { Refresh } from "@/components/setup/refresh.client";
import { Button, EmptyState, Note, SectionCard, StatusBadge } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireSite } from "@/lib/auth/session.server";
import { AnswerForm } from "./answer-form.client";
import { DocumentForm } from "./document-form.client";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("manage.nav"))("knowledge") };
}

const ROW = "flex flex-col gap-2.5 py-4 first:pt-0 last:pb-0";

function Words({ question, answer }: { question: string; answer?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 text-[13.5px] leading-[1.8] [overflow-wrap:anywhere]">
      <span dir="auto" className="font-semibold text-(--s-ink)">
        {question}
      </span>
      {answer && (
        <span dir="auto" className="whitespace-pre-line text-(--s-muted)">
          {answer}
        </span>
      )}
    </div>
  );
}

/** Everything the chat answers from, beside the products. */
export default async function KnowledgePage({ params }: PageProps<"/[locale]/sites/[siteId]/knowledge">) {
  const { scope } = await requireSite((await params).siteId);
  const { siteId } = scope;
  const [t, tReason, format, unanswered, suggestions, answers, documents, progress] = await Promise.all([
    getTranslations("manage.knowledge"),
    getTranslations("setup.reasons"),
    getFormatter(),
    listUnanswered(scope),
    readSuggestions(scope),
    readKnowledge(scope),
    listDocuments(scope),
    readSiteProgress(scope),
  ]);
  const reading = progress.state === "reading";
  return (
    <>
      {reading && <Refresh seconds={5} />}
      {unanswered.items.length > 0 && (
        <SectionCard icon={HelpCircle} tone="accent" title={t("unanswered")} description={t("unansweredBody")}>
          <ul className="divide-y divide-(--s-line)">
            {unanswered.items.map(({ turnId, question, conversationId }) => (
              <li key={turnId} className={ROW}>
                <Words question={question} />
                <div className="flex flex-wrap items-start gap-2">
                  <AnswerForm siteId={siteId} question={question} turnId={turnId} label={t("answer")} />
                  <Button asChild variant="mini" size="sm">
                    <Link href={`/sites/${siteId}/chats/${conversationId}`}>{t("openChat")}</Link>
                  </Button>
                  <RowButton action={skipQuestion.bind(null, siteId, turnId)}>{t("skip")}</RowButton>
                </div>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
      {suggestions.length > 0 && (
        <SectionCard icon={Sparkles} title={t("suggested")} description={t("suggestedBody")}>
          <ul className="divide-y divide-(--s-line)">
            {suggestions.map(({ id, question, answer }) => (
              <li key={id} className={ROW}>
                <Words question={question} answer={answer} />
                <div className="flex flex-wrap items-start gap-2">
                  <RowButton action={decideSuggestion.bind(null, siteId, id, true)}>{t("take")}</RowButton>
                  <RowButton action={decideSuggestion.bind(null, siteId, id, false)}>{t("leave")}</RowButton>
                </div>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
      <SectionCard icon={ListChecks} title={t("answers")} description={t("answersBody")}>
        <AnswerForm siteId={siteId} label={t("add")} />
        {answers.length > 0 && (
          <ul className="divide-y divide-(--s-line)">
            {answers.map((entry) => (
              <li key={entry.id} className={ROW}>
                <Words question={entry.question} answer={entry.answer} />
                <div className="flex flex-wrap items-start gap-2">
                  {entry.isButton && <StatusBadge tone="info">{t("isButton")}</StatusBadge>}
                  <AnswerForm siteId={siteId} id={entry.id} question={entry.question} answer={entry.answer} isButton={entry.isButton} label={t("edit")} />
                  <RowButton action={removeAnswer.bind(null, siteId, entry.id)} ask={t("sure")}>
                    <Trash2 aria-hidden />
                    {t("delete")}
                  </RowButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
      <SectionCard icon={FileText} title={t("documents")} description={t("documentsBody")}>
        <DocumentForm siteId={siteId} />
        {documents.length === 0 ? (
          <EmptyState icon={FileText} title={t("noDocuments")} />
        ) : (
          <ul className="divide-y divide-(--s-line)">
            {documents.map(({ id, name, createdAt }) => (
              <li key={id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="flex min-w-0 flex-1 flex-col text-[13.5px]">
                  <span className="truncate font-semibold text-(--s-ink)">
                    <bdi>{name}</bdi>
                  </span>
                  <span className="text-[12.5px] text-(--s-muted)">{format.dateTime(new Date(createdAt), { dateStyle: "medium", timeZone: "Africa/Cairo" })}</span>
                </span>
                <RowButton action={removeDocument.bind(null, siteId, id)} ask={t("sure")}>
                  <Trash2 aria-hidden />
                  {t("delete")}
                </RowButton>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
      <SectionCard icon={Globe} title={t("website")} description={progress.liveAt && !progress.fromFile ? t("readAt", { when: format.dateTime(new Date(progress.liveAt), { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" }) }) : t("websiteBody")}>
        {reading ? <p role="status" className="text-[13px] text-(--s-muted)">{t("reading")}</p> : progress.reason && <Note tone="amber">{tReason(progress.reason)}</Note>}
        <div className="flex flex-wrap items-start gap-2">
          {!reading && <RowButton action={readAgain.bind(null, siteId)}>{t("update")}</RowButton>}
          <Button asChild variant="mini" size="sm">
            <Link href={`/start/${siteId}`}>{t("found")}</Link>
          </Button>
        </div>
      </SectionCard>
    </>
  );
}
