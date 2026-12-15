"use client";

import { useTranslations } from "next-intl";
import { CircleAlert, Lightbulb, Wrench } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { capIssues, type PrePublishIssue } from "../lib/pre-publish.lib";

type ListProps = {
  issues: readonly PrePublishIssue[];
  /** A page's name in the UI language. */
  pageName: (pageId: string) => string;
  onFix: (issue: PrePublishIssue) => void;
};

/**
 * The check before Publish (F-147g): what the drafts still need, problems
 * first, each with its page and section, a one-line problem and a Fix button.
 * "Publish anyway" publishes as it is; "Go back" closes.
 */
export function PrePublishDialog({
  issues,
  open,
  onOpenChange,
  onPublishAnyway,
  ...list
}: ListProps & { open: boolean; onOpenChange: (open: boolean) => void; onPublishAnyway: () => void }) {
  const t = useTranslations("storeEditor.prePublish");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85dvh] flex-col gap-3 sm:max-w-lg" closeLabel={t("goBack")}>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <PrePublishList issues={issues} {...list} />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("goBack")}
          </Button>
          <Button onClick={onPublishAnyway}>{t("publishAnyway")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** The dialog's list (also rendered on its own in tests). */
export function PrePublishList({ issues, pageName, onFix }: ListProps) {
  const t = useTranslations("storeEditor.prePublish");
  const { shown, more } = capIssues(issues);
  const problems = shown.filter((issue) => issue.severity === "problem");
  const tips = shown.filter((issue) => issue.severity === "tip");
  const line = (issue: PrePublishIssue) =>
    t(`kinds.${issue.kind}`, {
      count: issue.count ?? 1,
      language: issue.locale ? t(`languages.${issue.locale}`) : "",
    });
  const group = (title: string, items: PrePublishIssue[], tip: boolean) =>
    items.length > 0 && (
      <section aria-label={title}>
        <h3 className="mb-1 flex items-center gap-1.5 text-xs font-bold text-(--s-muted)">
          {tip ? <Lightbulb className="size-3.5" aria-hidden /> : <CircleAlert className="size-3.5 text-destructive" aria-hidden />}
          {title}
        </h3>
        <ul className="-mx-2">
          {items.map((issue, i) => (
            <li key={`${issue.kind}-${i}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-(--s-hover)">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs text-muted-foreground">
                  {`${issue.pageId ? pageName(issue.pageId) : t("everyPage")} › ${issue.sectionName}`}
                </span>
                <span className="block text-sm">{line(issue)}</span>
              </span>
              <Button size="sm" variant="outline" className="shrink-0" aria-label={t("fixLabel", { section: issue.sectionName })} onClick={() => onFix(issue)}>
                <Wrench aria-hidden />
                {t("fix")}
              </Button>
            </li>
          ))}
        </ul>
      </section>
    );
  return (
    <div className="-mx-1 min-h-0 flex-1 space-y-3 overflow-y-auto px-1">
      {group(t("problems"), problems, false)}
      {group(t("tips"), tips, true)}
      {more > 0 && <p className="text-xs text-muted-foreground">{t("more", { count: more })}</p>}
    </div>
  );
}
