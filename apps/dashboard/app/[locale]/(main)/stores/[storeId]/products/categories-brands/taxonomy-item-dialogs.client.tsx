"use client";

import { useEffect, useMemo, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowLeft, Check, LoaderCircle, Plus, Search } from "lucide-react";

import { cleanCategoryPageText, type CategoryPageText } from "@workspace/lib/store-sites/category-page-text";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { BUTTON_CLASS, FIELD_CLASS } from "@/app/[locale]/(main)/stores/[storeId]/products/add/form-kit";
import { useDebounce } from "@/hooks/use-debounce";
import { cn } from "@/lib/utils";
import { addTaxonomyItem, searchTaxonomyPack, updateTaxonomyItem } from "./categories-brands.server";
import { TAXONOMY_NAME_MAX, type PackSuggestion, type SellerTaxonomyItem, type TaxonomyKind } from "./categories-brands.dto";
import { taxonomyLabel, taxonomyNameKey } from "./categories-brands.lib";
import { CategoryPicker } from "./category-picker.client";
import { CategoryTextFields } from "./category-text-fields.client";
import { categoryChoices, legalParents } from "./category-tree-view.lib";
import { ImageField, ItemImage, TAXONOMY_KEY, useTaxonomyError } from "./taxonomy-parts.client";
import { useProductStoreId } from "../_components/product-store.client";

/**
 * "Inside" (categories only): none, or a category that may hold this one, with
 * its full path. The server checks the choice again.
 */
export function InsideField({
  items,
  value,
  onChange,
  selfId = null,
  hint,
  disabled,
}: {
  items: SellerTaxonomyItem[];
  value: string | null;
  onChange: (value: string | null) => void;
  selfId?: string | null;
  hint?: string;
  disabled?: boolean;
}) {
  const t = useTranslations("categoriesBrands");
  const locale = useLocale();
  const choices = useMemo(() => categoryChoices(items, locale, legalParents(items, selfId)), [items, locale, selfId]);
  return (
    <CategoryPicker
      label={t("insideLabel")}
      hint={hint ?? t("insideHint")}
      noneLabel={t("insideNone")}
      choices={choices}
      value={value}
      onChange={onChange}
      disabled={disabled}
    />
  );
}

type CustomItem = { name: string; nameAr: string; image: string | null };

type AddItemProps = {
  kind: TaxonomyKind;
  onOpenChange: (open: boolean) => void;
  items: SellerTaxonomyItem[];
  /** The category "Add inside" was pressed on. */
  initialParentId?: string | null;
  onAdded: (item: SellerTaxonomyItem) => void;
};

/** Search the Tallaby pack as you type; pick a match or create your own. */
export function AddItemDialog({ open, ...props }: AddItemProps & { open: boolean }) {
  return (
    <Dialog open={open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        {/* Mounted with the window, so each opening starts fresh. */}
        <AddItemForm {...props} />
      </DialogContent>
    </Dialog>
  );
}

function AddItemForm({ kind, onOpenChange, items, initialParentId = null, onAdded }: AddItemProps) {
  const t = useTranslations("categoriesBrands");
  const locale = useLocale();
  const showError = useTaxonomyError(kind);
  const k = TAXONOMY_KEY[kind];
  const [query, setQuery] = useState("");
  const debounced = useDebounce(query, 250);
  const searched = debounced.trim();
  const [found, setFound] = useState<{ term: string; list: PackSuggestion[] }>({ term: "", list: [] });
  // Until the new answer is here, the last one stays on screen.
  const searching = searched !== "" && found.term !== searched;
  const suggestions = searched ? found.list : [];
  const [custom, setCustom] = useState<CustomItem | null>(null);
  // The category to add it in (categories only); null adds a main category.
  const [parentId, setParentId] = useState<string | null>(initialParentId);
  const [uploading, setUploading] = useState(false);
  const [isPending, startTransition] = useTransition();
  const storeId = useProductStoreId();

  useEffect(() => {
    if (!searched) return;
    let cancelled = false;
    searchTaxonomyPack(kind, searched, storeId).then((result) => {
      if (!cancelled) setFound({ term: searched, list: result.success ? result.data : [] });
    });
    return () => {
      cancelled = true;
    };
  }, [searched, kind, storeId]);

  const taken = useMemo(() => {
    // Names are unique in one place (0171): the main categories, or those inside the chosen one.
    const siblings = kind === "category" ? items.filter((i) => i.parentId === parentId) : items;
    return {
      sources: new Set(items.map((i) => i.sourceId).filter(Boolean)),
      names: new Set(siblings.flatMap((i) => [taxonomyNameKey(i.name), ...(i.nameAr ? [taxonomyNameKey(i.nameAr)] : [])])),
    };
  }, [items, kind, parentId]);
  const term = query.trim();
  const canCreate = term.length > 0 && !taken.names.has(taxonomyNameKey(term));

  const add = (input: { sourceId: string } | CustomItem) =>
    startTransition(async () => {
      // Brands never send parentId (the server refuses it).
      const result = await addTaxonomyItem(storeId, kind, kind === "category" && parentId ? { ...input, parentId } : input);
      if (!result.success) return showError(result.error);
      onAdded(result.data);
      toast.success(t("added", { name: taxonomyLabel(result.data, locale) }));
      onOpenChange(false);
    });

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t(`${k}.add`)}</DialogTitle>
        <DialogDescription>{t(`${k}.addHint`)}</DialogDescription>
      </DialogHeader>

      {kind === "category" && items.length > 0 && <InsideField items={items} value={parentId} onChange={setParentId} disabled={isPending} />}

      {custom ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            add(custom);
          }}
        >
          <label className="block space-y-1.5 text-sm font-medium">
            <span>{t("nameEn")}</span>
            <Input
              autoFocus
              value={custom.name}
              maxLength={TAXONOMY_NAME_MAX}
              onChange={(e) => setCustom({ ...custom, name: e.target.value })}
              className={FIELD_CLASS}
            />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            <span>{t("nameAr")}</span>
            <Input
              dir="rtl"
              value={custom.nameAr}
              maxLength={TAXONOMY_NAME_MAX}
              onChange={(e) => setCustom({ ...custom, nameAr: e.target.value })}
              className={FIELD_CLASS}
            />
          </label>
          <ImageField
            kind={kind}
            name={custom.name}
            value={custom.image}
            onChange={(image) => setCustom((current) => (current ? { ...current, image } : current))}
            onBusyChange={setUploading}
            disabled={isPending}
          />
          <DialogFooter className="gap-2 sm:justify-between">
            <Button type="button" variant="ghost" className={BUTTON_CLASS} onClick={() => setCustom(null)} disabled={isPending}>
              <ArrowLeft className="size-4 rtl:rotate-180" />
              {t("back")}
            </Button>
            <Button type="submit" className={BUTTON_CLASS} disabled={isPending || uploading || !custom.name.trim()}>
              {isPending && <LoaderCircle className="size-4 animate-spin" />}
              {t("save")}
            </Button>
          </DialogFooter>
        </form>
      ) : (
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              value={query}
              maxLength={TAXONOMY_NAME_MAX}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(`${k}.searchPlaceholder`)}
              className={cn(FIELD_CLASS, "ps-9")}
            />
            {searching && <LoaderCircle className="absolute end-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
          </div>

          <div className="max-h-[320px] overflow-y-auto">
            {!term ? (
              <p className="px-1 py-6 text-center text-sm text-muted-foreground">{t("typeToSearch")}</p>
            ) : (
              <ul className="space-y-1">
                {suggestions.map((s) => {
                  const added = taken.sources.has(s.id) || taken.names.has(taxonomyNameKey(s.name));
                  const parent = locale === "ar" && s.parentNameAr ? s.parentNameAr : s.parentName;
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        disabled={added || isPending}
                        onClick={() => add({ sourceId: s.id })}
                        className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-start transition-colors hover:bg-muted disabled:cursor-default disabled:opacity-60 disabled:hover:bg-transparent"
                      >
                        <ItemImage kind={kind} item={s} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{taxonomyLabel(s, locale)}</span>
                          {parent && <span className="block truncate text-xs text-muted-foreground">{parent}</span>}
                        </span>
                        {added ? (
                          <Badge variant="success">
                            <Check className="size-3" />
                            {t("inYourList")}
                          </Badge>
                        ) : (
                          <Plus className="size-4 text-muted-foreground" />
                        )}
                      </button>
                    </li>
                  );
                })}
                {!searching && suggestions.length === 0 && (
                  <li className="px-1 py-3 text-center text-sm text-muted-foreground">{t("noPackMatches")}</li>
                )}
                {canCreate && (
                  <li className="border-t pt-1">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => setCustom({ name: term, nameAr: "", image: null })}
                      className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-start text-sm font-medium text-primary-ink transition-colors hover:bg-primary-soft"
                    >
                      <Plus className="size-4" />
                      <span className="min-w-0 flex-1 truncate">{t("createOwn", { name: term })}</span>
                    </button>
                  </li>
                )}
              </ul>
            )}
          </div>
        </div>
      )}
    </>
  );
}

type EditItemProps = {
  kind: TaxonomyKind;
  item: SellerTaxonomyItem;
  items: SellerTaxonomyItem[];
  onClose: () => void;
  /** `parentId` and `pageText` only when they changed. */
  onSaved: (patch: { id: string; name: string; nameAr: string | null; image: string | null; parentId?: string | null; pageText?: CategoryPageText }) => void;
};

/** Rename an item, set or remove its image and (categories) put it inside another and write its page's texts. */
export function EditItemDialog({ item, ...props }: Omit<EditItemProps, "item"> & { item: SellerTaxonomyItem | null }) {
  return (
    <Dialog open={!!item} onOpenChange={(open) => !open && props.onClose()}>
      <DialogContent className="sm:max-w-[440px]">{item && <EditItemForm key={item.id} item={item} {...props} />}</DialogContent>
    </Dialog>
  );
}

function EditItemForm({ kind, item, items, onClose, onSaved }: EditItemProps) {
  const t = useTranslations("categoriesBrands");
  const showError = useTaxonomyError(kind);
  const [values, setValues] = useState({ name: item.name, nameAr: item.nameAr ?? "", image: item.image, parentId: item.parentId });
  const [pageText, setPageText] = useState<CategoryPageText>(item.pageText ?? {});
  const [uploading, setUploading] = useState(false);
  const [isPending, startTransition] = useTransition();
  const storeId = useProductStoreId();

  const save = () => {
    // Send the image only when it changed, so a pack image path is kept as is.
    const imageChanged = values.image !== item.image;
    // Likewise its place: sent only when it changed (a move puts it last there).
    const parentChanged = kind === "category" && values.parentId !== item.parentId;
    const texts = cleanCategoryPageText(pageText);
    const textChanged = kind === "category" && JSON.stringify(texts) !== JSON.stringify(cleanCategoryPageText(item.pageText));
    startTransition(async () => {
      const result = await updateTaxonomyItem(storeId, kind, item.id, {
        name: values.name,
        nameAr: values.nameAr,
        ...(imageChanged ? { image: values.image } : {}),
        ...(parentChanged ? { parentId: values.parentId } : {}),
        ...(textChanged ? { pageText: texts } : {}),
      });
      if (!result.success) return showError(result.error);
      onSaved({
        id: item.id,
        name: values.name.trim().replace(/\s+/g, " "),
        nameAr: values.nameAr.trim() || null,
        image: values.image,
        ...(parentChanged ? { parentId: values.parentId } : {}),
        ...(textChanged ? { pageText: texts } : {}),
      });
      toast.success(t("saved"));
      onClose();
    });
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("edit")}</DialogTitle>
        <DialogDescription>{t("editHint")}</DialogDescription>
      </DialogHeader>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <label className="block space-y-1.5 text-sm font-medium">
          <span>{t("nameEn")}</span>
          <Input
            value={values.name}
            maxLength={TAXONOMY_NAME_MAX}
            onChange={(e) => setValues({ ...values, name: e.target.value })}
            className={FIELD_CLASS}
          />
        </label>
        <label className="block space-y-1.5 text-sm font-medium">
          <span>{t("nameAr")}</span>
          <Input
            dir="rtl"
            value={values.nameAr}
            maxLength={TAXONOMY_NAME_MAX}
            onChange={(e) => setValues({ ...values, nameAr: e.target.value })}
            className={FIELD_CLASS}
          />
        </label>
        {kind === "category" && items.length > 1 && (
          <InsideField
            items={items}
            value={values.parentId}
            onChange={(parentId) => setValues((current) => ({ ...current, parentId }))}
            selfId={item.id}
            disabled={isPending}
          />
        )}
        <ImageField
          kind={kind}
          name={values.name}
          value={values.image}
          onChange={(image) => setValues((current) => ({ ...current, image }))}
          onBusyChange={setUploading}
          disabled={isPending}
        />
        {kind === "category" && (
          <CategoryTextFields value={pageText} onChange={setPageText} names={{ ar: values.nameAr || values.name, en: values.name }} disabled={isPending} />
        )}
        <DialogFooter>
          <Button type="submit" className={BUTTON_CLASS} disabled={isPending || uploading || !values.name.trim()}>
            {isPending && <LoaderCircle className="size-4 animate-spin" />}
            {t("save")}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
