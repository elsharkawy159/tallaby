"use client";

import { useId, useMemo, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Check, LoaderCircle, Plus, TriangleAlert } from "lucide-react";

import { MAX_CATEGORY_DEPTH } from "@workspace/lib/store-sites/category-tree";
import { Field, Modal, Note, SellerButton, TextArea } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { TAXONOMY_MAX_ITEMS, TAXONOMY_NAME_MAX, type SellerTaxonomyItem } from "./categories-brands.dto";
import { parsePastedCategories, planPastedCategories, type PastePlan, type PastedLine } from "./category-paste.lib";
import { PASTE_MAX_LINES } from "./category-tree.dto";
import { addCategoriesBulk } from "./category-tree.server";
import { InsideField } from "./taxonomy-item-dialogs.client";
import { useTaxonomyError } from "./taxonomy-parts.client";
import { useProductStoreId } from "../_components/product-store.client";

/** Problem lines listed under the box; the preview marks them all. */
const MAX_PROBLEMS = 5;

type PasteProps = {
  items: SellerTaxonomyItem[];
  onClose: () => void;
  onAdded: (parentId: string | null) => Promise<void>;
};

/** "Add many": paste a list, one category per line, see where each lands, then add them together. */
export function CategoryPasteDialog({ open, ...props }: PasteProps & { open: boolean }) {
  const t = useTranslations("categoriesBrands.paste");
  return (
    <Modal open={open} onOpenChange={(next) => !next && props.onClose()} title={t("open")} description={t("hint")} width={560}>
      {/* Mounted with the window, so each opening starts empty. */}
      <PasteForm {...props} />
    </Modal>
  );
}

function PasteForm({ items, onClose, onAdded }: PasteProps) {
  const t = useTranslations("categoriesBrands.paste");
  const storeId = useProductStoreId();
  const showError = useTaxonomyError("category");
  const textId = useId();
  const [text, setText] = useState("");
  const [parentId, setParentId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const plan = useMemo(() => planPastedCategories(parsePastedCategories(text), items, parentId), [text, items, parentId]);

  const save = () => {
    if (!plan.ok) return;
    startTransition(async () => {
      const result = await addCategoriesBulk(storeId, { parentId, rows: plan.rows.map(({ name, level }) => ({ name, level })) });
      if (!result.success) return showError(result.error);
      toast.success(t("added", { count: result.data.added }));
      await onAdded(parentId);
      onClose();
    });
  };

  return (
    <>
      {items.length > 0 && <InsideField items={items} value={parentId} onChange={setParentId} hint={t("insideHint")} disabled={isPending} />}
      <Field label={t("listLabel")} htmlFor={textId}>
        <TextArea
          id={textId}
          dir="auto"
          rows={7}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("example")}
          disabled={isPending}
          className="whitespace-pre font-[inherit]"
        />
      </Field>
      <PasteProblems plan={plan} />
      {plan.rows.length > 0 && <PastePreview rows={plan.rows.slice(0, PASTE_MAX_LINES)} />}
      <SellerButton onClick={save} disabled={!plan.ok || isPending}>
        {isPending && <LoaderCircle className="animate-spin" />}
        {plan.newCount > 0 ? t("save", { count: plan.newCount }) : t("saveEmpty")}
      </SellerButton>
    </>
  );
}

/** What stops the list from being saved, with line numbers. */
function PasteProblems({ plan }: { plan: PastePlan<PastedLine> }) {
  const t = useTranslations("categoriesBrands.paste");
  const tErrors = useTranslations("categoriesBrands.errors");
  const bad = plan.rows.filter((r) => r.problem);
  const listProblem =
    plan.error === "tooManyLines"
      ? t("tooManyLines", { count: plan.rows.length, max: PASTE_MAX_LINES })
      : plan.error
        ? tErrors(plan.error, { max: TAXONOMY_MAX_ITEMS.category })
        : null;
  return (
    <div aria-live="polite" className="empty:hidden">
      {listProblem || bad.length > 0 ? (
        <Note tone="danger" icon={TriangleAlert}>
          {listProblem && <p>{listProblem}</p>}
          {bad.slice(0, MAX_PROBLEMS).map((r) => (
            <p key={r.line}>
              {r.problem === "nameTooLong"
                ? t("nameTooLong", { line: r.line, max: TAXONOMY_NAME_MAX })
                : t("tooDeep", { line: r.line, max: MAX_CATEGORY_DEPTH })}
            </p>
          ))}
          {bad.length > MAX_PROBLEMS && <p>{t("moreProblems", { count: bad.length - MAX_PROBLEMS })}</p>}
        </Note>
      ) : plan.rows.length > 0 && plan.newCount === 0 ? (
        <Note>{t("nothingNew")}</Note>
      ) : null}
    </div>
  );
}

function PastePreview({ rows }: { rows: PastePlan<PastedLine>["rows"] }) {
  const t = useTranslations("categoriesBrands.paste");
  return (
    <section aria-label={t("preview")} className="space-y-1.5">
      <h3 className="text-(length:--s-fs-md) font-bold text-(--s-text)">{t("preview")}</h3>
      <ul className="max-h-60 overflow-y-auto rounded-[16px] border border-(--s-line) bg-(--s-surface) py-1.5">
        {rows.map((row) => (
          <li
            key={row.line}
            aria-level={row.level + 1}
            style={{ paddingInlineStart: `${12 + row.level * 18}px` }}
            className={cn("flex items-center gap-2 py-1 pe-3 text-[13px]", row.problem ? "text-destructive" : "text-(--s-text)")}
          >
            {row.problem ? (
              <TriangleAlert aria-hidden className="size-3.5 shrink-0" />
            ) : row.isNew ? (
              <Plus aria-hidden className="size-3.5 shrink-0 text-(--s-primary)" />
            ) : (
              <Check aria-hidden className="size-3.5 shrink-0 text-(--s-subtle)" />
            )}
            <span dir="auto" className={cn("min-w-0 truncate", !row.isNew && !row.problem && "text-(--s-muted)")}>
              {row.name}
            </span>
            {!row.isNew && !row.problem && <small className="shrink-0 text-xs text-(--s-subtle)">{t("exists")}</small>}
          </li>
        ))}
      </ul>
    </section>
  );
}
