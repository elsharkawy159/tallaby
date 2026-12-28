"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { Link } from "@/i18n/navigation";
import {
  useForm,
  useFormContext,
  useFormState,
  useWatch,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { announceStoreLive, queueStoreLive } from "@/app/[locale]/(main)/_components/store-live.lib";
import { useLocale, useTranslations } from "next-intl";
import { getPathname, useRouter } from "@/i18n/navigation";
import { ArrowRight, FileDown, LoaderCircle, Rocket, Save, Sparkles, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@workspace/ui/components/alert-dialog";
import { IconButton, PHONE_COMPACT_ACTIONS, SellerButton } from "@/components/seller-ui";
import { Form } from "@workspace/ui/components/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select";
import { setProductPublished } from "@/actions/products";
import { createProductFromForm, updateProductFromForm } from "./product-save.server";
import { productMissingWeight, WEIGHT_REQUIRED } from "@/lib/products/product-weight.lib";
import { cn } from "@/lib/utils";
import { useLocalizedResolver, useValidationMessage } from "@/lib/i18n/localized-resolver";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import type { SellerPricingSettings } from "@/lib/utils/product-pricing.lib";
import {
  addProductFormSchema,
  defaultValues,
  type AddProductFormData,
  type CategoryOption,
  type SupportedLocale,
} from "./add-product.schema";
import {
  PRODUCT_ALREADY_CREATED,
  PRODUCT_SECTIONS,
  getFirstInvalidSection,
  getSectionProgress,
  scrollToSection,
} from "./add-product.lib";
import { BasicSection } from "./sections/basic-section";
import { ContentSection } from "./sections/content-section";
import { PricingSection } from "./sections/pricing-section";
import { InventorySection } from "./sections/inventory-section";
import { ShippingSection } from "./sections/shipping-section";
import { VisibilitySection } from "./sections/visibility-section";
import { ADVANCED_SECTION_ID, AdvancedSection } from "./sections/advanced-section";
import { SocialProofSection } from "../social-proof/social-proof-section.client";
import { saveProductSocialProof } from "../social-proof/social-proof.server";
import { saveProductCost } from "../cost/product-cost.server";
import { CustomerFieldsSection } from "../customer-fields/customer-fields-section.client";
import { saveProductCustomerFields } from "../customer-fields/customer-fields.server";
import { DIGITAL_FILES_SECTION_ID, DigitalFilesSection, ProductTypeSwitch } from "../_digital/digital-product-section.client";
import { saveProductDigital } from "../_digital/digital-files.server";
import { MobilePublishBar, SectionChips } from "./publish-progress";
import { ImportDialog } from "./import-dialog";
import { BulkUrlImport } from "./bulk-url-import.client";
import { useProductDraft, type DraftStatus } from "./use-product-draft";
import { toProductPayload } from "./prepare-product-submit.lib";
import { useKindCategories } from "./category-kind.client";
import { CATEGORY_KIND_MISMATCH, filterCategoryTreeByKind } from "@workspace/lib/products/category-kind";
import {
  ensureTaxonomyItem,
  setProductSellerTaxonomy,
} from "../categories-brands/categories-brands.server";
import {
  SellerTaxonomyProvider,
  useSellerTaxonomy,
} from "../categories-brands/seller-taxonomy-fields.client";
import { ProductLinkHostProvider } from "./product-link-host.client";
import { AiAutofillCard } from "./ai/ai-autofill.client";
import { AiAddDialog } from "./ai/ai-add-dialog.client";
import { AiFillBanner } from "./ai/ai-fill-banner.client";
import { undoAutofill, type AutofillReview } from "./ai/use-ai-autofill";
import { markProductAiAssisted } from "./ai/ai-source.server";

import { UrlAddStage } from "./url-add-stage.client";
import { useAddMethod } from "./use-add-method";
import type { AddView } from "./add-method.lib";
import { AddChooser } from "./add-chooser.client";
import type { SellerTaxonomyOption } from "../categories-brands/categories-brands.dto";
import { useProductStoreId, useProductsHref } from "@/app/[locale]/(main)/stores/[storeId]/products/_components/product-store.client";
import { queueProductCreatedToast, showProductSavedToast } from "../_components/product-saved-toast.client";


interface AddProductProps {
  categories: CategoryOption[];
  sellerPricing: SellerPricingSettings;
  /** The store's own category list (offered first in the category box) and brand list. */
  sellerTaxonomy: { categories: SellerTaxonomyOption[]; brands: SellerTaxonomyOption[] };
  /** The seller's live custom domain, shown in the product link preview. */
  linkHost?: string | null;
  /**
   * Edit mode: the same form, prefilled from an existing product and saved
   * with updateProduct. No local draft, import or bulk mode.
   */
  edit?: { productId: string; defaultValues: AddProductFormData };
  /** Extra header buttons shown before Save (edit mode's Publish and Preview). */
  headerActions?: React.ReactNode;
  /** Shows the AI box: fill a new product, or change an existing one (PLAN.md AI-1). */
  aiEnabled?: boolean;
  /** Sections that save on their own, under the form in the same column (edit page). */
  afterForm?: React.ReactNode;
  /** The store has a shipping rule that reads weight (F-150f): a physical product needs a weight. */
  weightRequired?: boolean;
}

/** The page's padding and width, shared by the header and the form so they line up. */
const COLUMN = "mx-auto w-full max-w-[1320px] px-7 max-[1020px]:px-4 max-[600px]:px-3";

/**
 * "Import product" and "Import from link" are hidden for now (owner, 2026-12-04); the dialog still works.
 * Product links open from the chooser's "From a link" instead (`?method=url`, F-145f).
 */
const IMPORT_VISIBLE = false;

const LOCALE_LABELS: Record<SupportedLocale, string> = {
  ar: "العربية",
  en: "English",
};

/** The seller's category list lives in a provider, so the form itself sits inside it. */
export default function AddProduct(props: AddProductProps) {
  return (
    <SellerTaxonomyProvider value={props.sellerTaxonomy}>
      {props.edit ? <AddProductForm {...props} /> : <NewProduct {...props} />}
    </SellerTaxonomyProvider>
  );
}

/** A new product opens on the form, with its stored draft in it; the AI chat opens over it, and product links are a screen of their own. */
function NewProduct(props: AddProductProps) {
  const { view, pick } = useAddMethod(props.aiEnabled ?? false);
  return <AddProductForm {...props} addView={view} aiStageOpen={view === "ai"} urlStageOpen={view === "url"} onPickMethod={pick} />;
}

function AddProductForm({
  categories: allCategories,
  sellerPricing,
  linkHost = null,
  edit,
  headerActions,
  aiEnabled = false,
  afterForm,
  weightRequired = false,
  aiStageOpen = false,
  urlStageOpen = false,
  addView = "manual",
  onPickMethod,
}: AddProductProps & {
  /** The AI chat is open over the form. */
  aiStageOpen?: boolean;
  /** The product-link screen (?method=url) shows instead of the form. */
  urlStageOpen?: boolean;
  /** The view of a new product, for the chooser (F-145f). */
  addView?: AddView;
  /** To the AI chat, the link screen or back to the form, for a new product. */
  onPickMethod?: (method: AddView) => void;
}) {
  const isEdit = Boolean(edit);
  const router = useRouter();
  const locale = useLocale();
  const [isPending, startTransition] = useTransition();
  const [activeLocale, setActiveLocale] = useState<SupportedLocale>("ar");
  const [mode, setMode] = useState<"single" | "bulk">("single");
  const [bulkUrls, setBulkUrls] = useState<string[]>([]);
  const [importOpen, setImportOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>(
    PRODUCT_SECTIONS[0].id,
  );
  const tToast = useTranslations("toast");
  const t = useTranslations("productForm.page");
  const tForm = useTranslations("productForm");
  const validationMessage = useValidationMessage();

  const tAi = useTranslations("productForm.ai");
  const tBasic = useTranslations("productForm.sections.basic");
  const tTaxonomy = useTranslations("categoriesBrands.productForm");
  const productStoreId = useProductStoreId();
  const productsHref = useProductsHref();
  const tSocialProof = useTranslations("productForm.sections.socialProof");
  const tCustomerFields = useTranslations("productForm.sections.customerFields");
  const tDigital = useTranslations("productForm.sections.digital");
  const tCommon = useTranslations("common");
  const resolver = useLocalizedResolver(
    zodResolver(addProductFormSchema) as any,
  );
  const taxonomyContext = useSellerTaxonomy();
  // AI fills still in the form (applied minus undone): the saved product is marked for the admin.
  const aiFills = useRef(0);
  const [aiReview, setAiReview] = useState<AutofillReview | null>(null);
  // A digital file (F-108a) or a product video (0203) still uploading: saving waits for it.
  const digitalBusy = useRef(false);
  const videoBusy = useRef(false);
  const onDigitalBusy = useCallback((busy: boolean) => {
    digitalBusy.current = busy;
  }, []);
  const onVideoBusy = useCallback((busy: boolean) => {
    videoBusy.current = busy;
  }, []);

  const form = useForm<AddProductFormData>({
    resolver: resolver as any,
    defaultValues: (edit?.defaultValues ?? defaultValues) as any,
    mode: "onChange",
    shouldUnregister: false,
  });
  // A digital product (F-108a) has no shipping section.
  const isDigital = useWatch({ control: form.control, name: "productType" }) === "digital";
  // F-108e: the category pickers, search and AI matches show only the categories of the product's type; imports stay physical.
  const categories = useKindCategories(form, allCategories);
  const physicalCategories = useMemo(() => filterCategoryTreeByKind(allCategories, "physical"), [allCategories]);

  // New products autosave a draft; edits only save on "Save changes", so guard those.
  // `isDirty` alone isn't enough: the pricing section syncs `price.base` on mount with
  // shouldDirty, so an untouched form can be dirty. Also require a real input/change event.
  const { isDirty } = useFormState({ control: form.control });
  const [userEdited, setUserEdited] = useState(false);
  const markUserEdited = () => setUserEdited(true);
  useUnsavedChangesGuard(
    isEdit && userEdited && isDirty && !isPending,
    tCommon("unsavedChanges"),
  );

  const draft = useProductDraft(form, {
    enabled: mode === "single" && !isEdit,
    onRestore: () =>
      toast.message(t("draftRestored"), {
        action: {
          label: t("startOver"),
          onClick: () => {
            draft.clear();
            form.reset(defaultValues as any);
          },
        },
      }),
  });

  // Highlight the section in view in the checklist / chips.
  useEffect(() => {
    if (mode !== "single") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        }
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    for (const { id } of PRODUCT_SECTIONS) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [mode]);

  /**
   * The store category to link: a typed-in name or a Tallaby pick is found in
   * (or added to) the seller's list. null when there's none or it failed.
   */
  const resolveStoreCategory = async (
    data: AddProductFormData,
  ): Promise<string | null> => {
    const name = data.sellerCategoryName?.trim();
    if (!name && data.sellerCategoryId) return data.sellerCategoryId;
    if (!name && !data.categoryId) return null;
    const result = await ensureTaxonomyItem(
      productStoreId,
      "category",
      name ? { name } : { sourceId: data.categoryId },
    );
    if (!result.success) return null;
    taxonomyContext?.addCategory(result.data);
    form.setValue("sellerCategoryId", result.data.id);
    form.setValue("sellerCategoryName", "");
    return result.data.id;
  };

  /**
   * The store brand to link: a typed-in (or AI-suggested) new name is found in
   * (or added to) the store's list; else the picked one. null for none or on failure.
   */
  const resolveStoreBrand = async (
    data: AddProductFormData,
  ): Promise<string | null> => {
    const name = data.sellerBrandName?.trim();
    if (!name) return data.sellerBrandId || null;
    const result = await ensureTaxonomyItem(productStoreId, "brand", { name });
    if (!result.success) return null;
    taxonomyContext?.addBrand(result.data);
    form.setValue("sellerBrandId", result.data.id);
    form.setValue("sellerBrandName", "");
    return result.data.id;
  };

  /** Product fields for createProduct / updateProduct: the store category, reviews and live views are saved separately. */
  const toPayload = toProductPayload;

  const saveSocialProof = async (
    productId: string,
    data: AddProductFormData,
  ) => {
    const saved = await saveProductSocialProof(productStoreId, productId, {
      showLiveViews: data.showLiveViews ?? false,
      trackStock: data.trackStock ?? true,
      hideWhenOutOfStock: Boolean(data.trackStock && data.hideWhenOutOfStock),
      showLowStockBadge: data.showLowStockBadge ?? false,
      lowStockThreshold: data.lowStockThreshold ?? null,
      minOrderQuantity: data.minOrderQuantity ?? 1,
      preorderEnabled: data.preorderEnabled ?? false,
      preorderShipsAt: data.preorderEnabled ? (data.preorderShipsAt ?? null) : null,
      preorderShipsInDays: data.preorderEnabled ? (data.preorderShipsInDays ?? null) : null,
      videos: data.videos ?? [],
      pageOptions: data.pageOptions,
      directCheckout: data.directCheckout ?? false,
      hideFromListings: data.hideFromListings ?? false,
      reviews: data.sellerReviews ?? [],
    });
    if (!saved.success) toast.warning(tSocialProof("saveFailed"));
    // Customer requirements (F-91): saved on their own, like the reviews.
    const fields = await saveProductCustomerFields(productStoreId, productId, data.customerFields ?? []);
    if (!fields.success) toast.warning(tCustomerFields("saveFailed"));
  };

  /** The product cost (F-183b), saved on its own: it must never reach the public product row. */
  const saveCost = async (productId: string, data: AddProductFormData) => {
    // Always sent on edit; an unchanged cost writes nothing.
    if (!edit && data.cost == null) return;
    const saved = await saveProductCost(productStoreId, productId, data.cost ?? null);
    if (!saved.success) toast.warning(tForm("sections.pricing.costSaveFailed"));
  };

  /**
   * The product type and files (F-108a), saved before the stock settings so a
   * product switched back to physical counts its stock again. A new product that
   * should be digital but failed to save as one is hidden, never left live as physical.
   */
  const saveDigital = async (productId: string, data: AddProductFormData, isNew: boolean) => {
    // Physical before and after: nothing to save, so physical products behave exactly as before.
    if (data.productType !== "digital" && edit?.defaultValues.productType !== "digital") return;
    const saved = await saveProductDigital(productStoreId, productId, {
      productType: data.productType ?? "physical",
      files: (data.digitalFiles ?? []).map(({ path, name }) => ({ path, name })),
    });
    if (!saved.success) {
      toast.warning(saved.error === CATEGORY_KIND_MISMATCH ? tForm("categoryField.kindMismatch") : tDigital("saveFailed"));
      // F-108e: a product whose type change failed now has a category of the other kind, so it's hidden too, never left live.
      const switched = (data.productType ?? "physical") !== (edit?.defaultValues.productType ?? "physical");
      if ((isNew && data.productType === "digital") || (!isNew && switched)) await setProductPublished(productStoreId, productId, false);
      return;
    }
    if (saved.unpublished) toast.warning(tDigital("unpublished"));
  };

  const linkStoreCategory = async (
    productId: string,
    data: AddProductFormData,
    taxonomy: { sellerCategoryId: string | null; sellerBrandId: string | null },
  ) => {
    const [sellerCategoryId, sellerBrandId] = await Promise.all([
      resolveStoreCategory(data),
      resolveStoreBrand(data),
    ]);
    const linked = await setProductSellerTaxonomy(productStoreId, productId, {
      ...taxonomy,
      sellerCategoryId,
      sellerBrandId,
    });
    const wanted = Boolean(
      data.sellerCategoryName?.trim() || data.sellerCategoryId,
    );
    const wantedBrand = Boolean(data.sellerBrandName?.trim() || data.sellerBrandId);
    if (!linked.success || (wanted && !sellerCategoryId))
      toast.warning(tTaxonomy("linkFailed"));
    else if (wantedBrand && !sellerBrandId)
      toast.warning(tTaxonomy("brandLinkFailed"));
  };

  /** F-150f: the weight a store with a weight shipping rule needs, shown on the field. */
  const showWeightRequired = () => {
    form.setError("dimensions.weight", { type: "manual", message: validationMessage("product.weightRequired") }, { shouldFocus: false });
    toast.error(t("fixRequired"));
    scrollToSection("sec-shipping");
  };

  /** What updateProductFromForm takes: the same payload, with these two as text. */
  const toUpdatePayload = (payload: ReturnType<typeof toPayload>["payload"], data: AddProductFormData) =>
    ({
      ...payload,
      quantity: String(data.quantity),
      handlingTime: String(data.handlingTime),
    }) as unknown as Parameters<typeof updateProductFromForm>[2];

  /** The new product's id, made once: pressing Publish again after a lost answer never makes a second product. */
  const newProductId = useRef<string>(undefined);

  const handleSubmit = (data: AddProductFormData) => {
    if (weightRequired && productMissingWeight(data)) return showWeightRequired();
    if (edit) return handleUpdate(edit.productId, data);
    startTransition(async () => {
      try {
        const { payload, taxonomy } = toPayload(data);
        const productId = (newProductId.current ??= crypto.randomUUID());
        const created = await createProductFromForm(
          productStoreId,
          { ...payload, addedVia: data.addedVia } as Parameters<typeof createProductFromForm>[1],
          productId,
        );
        let result: typeof created | Awaited<ReturnType<typeof updateProductFromForm>> = created;
        if (!created.success && created.error === PRODUCT_ALREADY_CREATED) {
          const { sku, ...changes } = toUpdatePayload(payload, data);
          // Without a SKU in the form, the product keeps the one the first press gave it.
          result = await updateProductFromForm(productStoreId, productId, sku?.trim() ? { ...changes, sku } : changes);
        }
        if (!result.success && result.error === WEIGHT_REQUIRED) return showWeightRequired();

        if (result.success) {
          if (result.data?.id) {
            await saveDigital(result.data.id, data, true);
            await linkStoreCategory(result.data.id, data, taxonomy);
            await saveCost(result.data.id, data);
            await saveSocialProof(result.data.id, data);
            if (aiFills.current > 0)
              await markProductAiAssisted(productStoreId, result.data.id, "add");
          }
          draft.pause();
          draft.clear();
          // The store went live with this product: the next page shows "Your store is live!" (owner, 2026-11-18).
          if ("live" in result) queueStoreLive(result.live);
          // Full page loads clear stuck pending UI and reset the form cleanly
          if (result.data?.status === "draft") {
            toast.info(tToast("productSavedAsDraft"));
            window.location.reload();
          } else {
            // The toast (with "View" on the live store) shows on the products page after the full load.
            const queued = Boolean(result.data?.id) && queueProductCreatedToast(productStoreId, result.data!.id);
            if (!queued) toast.success(tToast("productCreatedSuccessfully"));
            window.location.assign(getPathname({ href: productsHref(), locale }));
          }
        } else {
          toast.error(result.error === CATEGORY_KIND_MISMATCH ? tForm("categoryField.kindMismatch") : result.error || tToast("failedToCreateProduct"));
        }
      } catch (error) {
        console.error("Form submission error:", error);
        toast.error(tToast("somethingWentWrong"));
      }
    });
  };

  const handleUpdate = (productId: string, data: AddProductFormData) => {
    startTransition(async () => {
      try {
        const { payload, taxonomy } = toPayload(data);
        const result = await updateProductFromForm(productStoreId, productId, toUpdatePayload(payload, data));
        if (!result.success && result.error === WEIGHT_REQUIRED) return showWeightRequired();

        if (result.success) {
          await saveDigital(productId, data, false);
          // Always sent on edit, so a changed category replaces the old link.
          await linkStoreCategory(productId, data, taxonomy);
          await saveCost(productId, data);
          await saveSocialProof(productId, data);
          if (aiFills.current > 0)
            await markProductAiAssisted(productStoreId, productId, "edit");
          if ("live" in result) announceStoreLive(result.live);
          await showProductSavedToast(tToast("productUpdatedSuccessfully"), {
            storeId: productStoreId,
            productId,
            viewLabel: tToast("viewOnStore"),
          });
          router.push(productsHref());
        } else {
          toast.error(result.error === CATEGORY_KIND_MISMATCH ? tForm("categoryField.kindMismatch") : result.error || tToast("failedToUpdateProduct"));
        }
      } catch (error) {
        console.error("Form submission error:", error);
        toast.error(tToast("somethingWentWrong"));
      }
    });
  };

  // Never disabled for validation: clicking runs it, shows the errors and
  // scrolls to the first invalid section. Only an in-flight save disables it.
  const validateAndSubmit = form.handleSubmit(handleSubmit, (errors) => {
    toast.error(t("fixRequired"));
    // The digital files card (F-108a) comes right after the basics.
    const invalid = getFirstInvalidSection(errors);
    const first = (errors.digitalFiles && invalid !== "sec-basic" ? DIGITAL_FILES_SECTION_ID : null) ?? invalid ?? (errors.customerFields ? "sec-customer-fields" : null) ?? (errors.pageOptions ? ADVANCED_SECTION_ID : null) ?? (errors.sellerReviews ? "sec-social-proof" : null);
    if (first) {
      // Errors in the other language are invisible until we switch to it.
      const en = errors.localized?.en;
      const ar = errors.localized?.ar;
      if (
        first === "sec-basic" &&
        !(activeLocale === "en" ? en : ar) &&
        (en || ar)
      ) {
        setActiveLocale(ar ? "ar" : "en");
      }
      scrollToSection(first);
    }
  });
  // Validation is async, so a quick double click could submit twice before
  // isPending turns on.
  const validating = useRef(false);
  const publish = async () => {
    if (validating.current || isPending) return;
    if (digitalBusy.current || videoBusy.current) {
      toast.message(tDigital("waitForUploads"));
      return;
    }
    validating.current = true;
    try {
      await validateAndSubmit();
    } finally {
      validating.current = false;
    }
  };


  /** "Clear": forget the stored draft and empty the form. */
  const clearDraft = () => {
    draft.clear();
    newProductId.current = undefined;
    form.reset(defaultValues as any);
    aiFills.current = 0;
    setAiReview(null);
    toast.success(t("draftCleared"));
  };

  if (mode === "bulk") {
    // Inside the store's category list: each row and "apply to all" offer the
    // store's own categories first, and saving links them (bulk-url-save.client.ts).
    return (
      <BulkUrlImport
        urls={bulkUrls}
        categories={physicalCategories}
        sellerPricing={sellerPricing}
        // Back to where the links came from; the link screen shows them again.
        onExit={() => setMode("single")}
        // From the Product URL method: once every row is saved, back to an empty link box for the next batch.
        // From the import dialog it stays on the list with "View products".
        onAllSaved={
          urlStageOpen
            ? () => {
                setBulkUrls([]);
                setMode("single");
              }
            : undefined
        }
      />
    );
  }

  /** Banner's undo: puts back what the AI filled. */
  const undoAiFill = () => {
    if (!aiReview) return;
    undoAutofill(form, aiReview);
    if (aiReview.undo.length) aiFills.current = Math.max(0, aiFills.current - 1);
    setAiReview(null);
    toast.message(tAi("undone"));
  };

  /** From the AI screen to the form, with a short glow on the two cards the seller checks first. */
  const reviewAiFill = () => {
    onPickMethod?.("manual");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    requestAnimationFrame(() => {
      for (const id of ["sec-basic", "sec-price"]) {
        document.getElementById(id)?.animate(
          [
            { boxShadow: "0 0 0 0 rgba(253,173,40,0)" },
            { boxShadow: "0 0 0 4px rgba(253,173,40,.35)", offset: 0.2 },
            { boxShadow: "0 0 0 0 rgba(253,173,40,0)" },
          ],
          { duration: 1800, easing: "ease-out" },
        );
      }
    });
  };

  const publishButton = (compact = false) => (
    <SellerButton
      type="button"
      onClick={publish}
      disabled={isPending}
      aria-busy={isPending}
      className={cn(compact && "px-4")}
    >
      {isPending ? (
        <LoaderCircle className="animate-spin" aria-hidden />
      ) : (
        !compact && (isEdit ? <Save aria-hidden /> : <Rocket aria-hidden />)
      )}
      {isEdit
        ? isPending
          ? tForm("saving")
          : compact
            ? t("saveShort")
            : tForm("saveChanges")
        : isPending
          ? t("publishing")
          : compact
            ? t("publishShort")
            : t("publish")}
    </SellerButton>
  );

  return (
    <ProductLinkHostProvider value={linkHost}>
      <Form {...form}>
        {!isEdit && aiEnabled && (
          <AiAddDialog
            open={aiStageOpen}
            categories={categories}
            sellerPricing={sellerPricing}
            onAppliedChange={(delta) => {
              aiFills.current = Math.max(0, aiFills.current + delta);
            }}
            onClose={() => onPickMethod?.("manual")}
            onFilled={setAiReview}
            onReview={reviewAiFill}
          />
        )}
        {!isEdit && urlStageOpen && (
          <UrlAddStage
            categories={physicalCategories}
            sellerPricing={sellerPricing}
            initialText={bulkUrls.join("\n")}
            onBack={() => onPickMethod?.("manual")}
            onSingleImported={() => onPickMethod?.("manual")}
            onBulk={(urls) => {
              setBulkUrls(urls);
              setMode("bulk");
            }}
          />
        )}
        <div className={cn("pb-32 lg:pb-24", urlStageOpen && "hidden")}>
          {/* Stays at the top, with Publish; the dashboard's own header scrolls away (owner, 2026-12-04). */}
          <div data-sticky-head className="sticky top-1 z-20 border-b border-(--s-line) bg-(--s-glass) backdrop-blur-md max-[1020px]:top-0">
            <div className={cn(COLUMN, "flex flex-wrap items-center gap-x-4 gap-y-2.5 py-3.5 max-[600px]:gap-x-3 max-[600px]:gap-y-2 max-[600px]:py-2")}>
              {!isEdit && (
                <IconButton asChild className="-me-1.5 max-[600px]:size-9">
                  <Link href={productsHref()} aria-label={t("backToProducts")} title={t("backToProducts")} onClick={draft.saveNow}>
                    <ArrowRight className="ltr:rotate-180" aria-hidden />
                  </Link>
                </IconButton>
              )}
              <h1
                id="add-product-title"
                tabIndex={-1}
                className="text-[18px] font-bold leading-[1.4] text-(--s-ink) outline-none max-[600px]:text-[15.5px]"
              >
                {isEdit ? t("editTitle") : t("newTitle")}
              </h1>
              {!isEdit && <SaveStatus status={draft.status} />}
              <div className="ms-auto flex flex-wrap items-center gap-2 max-[600px]:contents">
                <LocaleSelect value={activeLocale} onChange={setActiveLocale} />
                {!isEdit && IMPORT_VISIBLE && (
                  <IconButton
                    type="button"
                    className="max-[600px]:order-1 max-[600px]:size-9"
                    aria-label={t("importProduct")}
                    title={t("importProduct")}
                    onClick={() => setImportOpen(true)}
                  >
                    <FileDown aria-hidden />
                  </IconButton>
                )}
                {!isEdit && draft.hasDraft && (
                  <ClearDraftButton className="inline-flex max-[600px]:h-9 max-[600px]:px-2 max-[600px]:[&>span]:sr-only sm:max-lg:hidden" disabled={isPending} onConfirm={clearDraft} />
                )}
                {!isEdit && aiEnabled && (
                  <SellerButton type="button" variant="outline" className="max-[600px]:h-10 max-[600px]:px-3" aria-label={t("fillWithAi")} onClick={() => onPickMethod?.("ai")}>
                    <Sparkles className="text-accent-ink" aria-hidden />
                    <span className="max-[600px]:hidden">{t("fillWithAi")}</span>
                    <span className="min-[601px]:hidden">AI</span>
                  </SellerButton>
                )}
                {/* One scrolling line on phones: two rows of buttons cost a quarter of the screen. */}
                {headerActions && (
                  <div
                    className={cn(
                      "contents max-[600px]:flex max-[600px]:w-full max-[600px]:gap-1.5 max-[600px]:overflow-x-auto max-[600px]:[scrollbar-width:none] max-[600px]:[&>*]:shrink-0",
                      PHONE_COMPACT_ACTIONS,
                    )}
                  >
                    {headerActions}
                  </div>
                )}
                <div className="hidden lg:block">{publishButton()}</div>
              </div>
            </div>
            <ProgressChips activeSection={activeSection} />
          </div>

          {/* How to add it (F-145f): AI, a link, a file or by hand, in one place. */}
          {!isEdit && onPickMethod && (
            <div className={cn(COLUMN, "pt-5 max-[600px]:pt-3")}>
              <AddChooser view={addView} aiEnabled={aiEnabled} onPick={onPickMethod} onLeave={draft.saveNow} />
            </div>
          )}

          {/* Desktop: what every product needs, and the wide editors, beside the short optional sections.
              Below xl it is one column, with the edit page's own sections (afterForm) last. */}
          <div className={cn(COLUMN, "flex flex-col gap-4 pt-6 max-[600px]:gap-3 max-[600px]:pt-3 xl:grid xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start xl:gap-5")}>
            <div className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-4">
              <form
                id={isEdit ? "edit-product-form" : "add-product-form"}
                // Bubble, not capture: a state update in the capture phase makes React put the
                // controlled input's old value back before its onChange runs, losing the first character.
                onInput={markUserEdited}
                onChange={markUserEdited}
                // Publish is its own button: the phone keyboard's Go / Enter in a field must not publish.
                onSubmit={(e) => e.preventDefault()}
                className="flex min-w-0 flex-col gap-4 max-[600px]:gap-3"
              >
                {aiEnabled && isEdit && (
                  <AiAutofillCard
                    categories={categories}
                    sellerPricing={sellerPricing}
                    mode="edit"
                    onAppliedChange={(delta) => {
                      aiFills.current = Math.max(0, aiFills.current + delta);
                    }}
                  />
                )}
                {aiReview && (
                  <AiFillBanner review={aiReview} onUndo={undoAiFill} onDismiss={() => setAiReview(null)} />
                )}
                <BasicSection
                  categories={categories}
                  activeLocale={activeLocale}
                  onVideoBusyChange={onVideoBusy}
                  action={
                    <div className="flex flex-wrap items-center gap-2">
                      {!isEdit && IMPORT_VISIBLE && (
                        <SellerButton type="button" variant="mini" size="xs" onClick={() => setImportOpen(true)}>
                          <FileDown aria-hidden />
                          {tBasic("importFromLink")}
                        </SellerButton>
                      )}
                      <ProductTypeSwitch />
                    </div>
                  }
                />
                <DigitalFilesSection onBusyChange={onDigitalBusy} />
                <PricingSection sellerPricing={sellerPricing} />
                <ContentSection activeLocale={activeLocale} />
                <InventorySection sellerPricing={sellerPricing} activeLocale={activeLocale} />
                <CustomerFieldsSection />
              </form>
              {afterForm && <div className="order-1 flex min-w-0 flex-col gap-4 max-[600px]:gap-3 xl:order-none">{afterForm}</div>}
            </div>
            {/* The same form state (FormProvider), outside <form> only for the layout. @container: the sections fit the column, not the screen. */}
            <div onInput={markUserEdited} onChange={markUserEdited} className="@container flex min-w-0 flex-col gap-4 max-[600px]:gap-3">
              {!isDigital && <ShippingSection sellerPricing={sellerPricing} weightRequired={weightRequired} />}
              <SocialProofSection />
              <VisibilitySection activeLocale={activeLocale} />
              <AdvancedSection activeLocale={activeLocale} />
            </div>
          </div>


          <ProgressMobileBar
            actions={
              <>
                {!isEdit && draft.hasDraft && (
                  <ClearDraftButton
                    className="hidden sm:inline-flex"
                    disabled={isPending}
                    onConfirm={clearDraft}
                  />
                )}
                {publishButton(true)}
              </>
            }
          />

          {!isEdit && (
            <ImportDialog
              open={importOpen}
              onOpenChange={setImportOpen}
              categories={physicalCategories}
              sellerPricing={sellerPricing}
              onBulkUrls={(urls) => {
                setBulkUrls(urls);
                setMode("bulk");
              }}
            />
          )}

        </div>
      </Form>
    </ProductLinkHostProvider>
  );
}


/*
 * The readiness widgets watch the whole form. Keeping them in their own
 * components means a keystroke re-renders them, not every section.
 */
function useSectionProgress() {
  const form = useFormContext<AddProductFormData>();
  const values = useWatch({ control: form.control });
  const { errors, submitCount } = useFormState({ control: form.control });
  return getSectionProgress(
    values as Partial<AddProductFormData>,
    errors,
    submitCount > 0,
  );
}


function ProgressChips({ activeSection }: { activeSection: string }) {
  return (
    <SectionChips sections={useSectionProgress()} activeId={activeSection} />
  );
}

function ProgressMobileBar({ actions }: { actions: React.ReactNode }) {
  return <MobilePublishBar sections={useSectionProgress()} actions={actions} />;
}

/** "Clear" beside "Save draft", shown while a draft is stored; asks first, since it empties the form. */
function ClearDraftButton({
  className,
  disabled,
  onConfirm,
}: {
  className?: string;
  disabled?: boolean;
  onConfirm: () => void;
}) {
  const t = useTranslations("productForm.page");
  const tCommon = useTranslations("common");
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button
          type="button"
          className={cn(
            "h-(--s-h-control) cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold text-destructive transition-colors duration-150 hover:bg-destructive-soft disabled:opacity-50 [&_svg]:size-4",
            className,
          )}
          disabled={disabled}
        >
          <Trash2 aria-hidden />
          <span>{t("clearDraft")}</span>
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("clearDraftTitle")}</AlertDialogTitle>
          <AlertDialogDescription>{t("clearDraftBody")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{tCommon("cancel")}</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} className="bg-destructive text-white hover:bg-destructive/90">
            {t("clearDraftConfirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function SaveStatus({ status }: { status: DraftStatus }) {
  const t = useTranslations("productForm.page");
  return (
    <span className="hidden items-center gap-1.5 text-xs whitespace-nowrap text-(--s-muted) min-[601px]:flex">
      <i
        className={cn(
          "size-[7px] rounded-full",
          status === "saved"
            ? "bg-success"
            : status === "pending"
              ? "bg-accent"
              : "bg-(--s-faint)",
        )}
      />
      {status === "saved"
        ? t("autosaved")
        : status === "pending"
          ? t("unsaved")
          : t("notSaved")}
    </span>
  );
}

/** The language being written, Arabic first; the dot is green once that language has a name. */
function LocaleSelect({ value, onChange }: { value: SupportedLocale; onChange: (locale: SupportedLocale) => void }) {
  const t = useTranslations("productForm");
  const form = useFormContext<AddProductFormData>();
  const [enTitle, arTitle] = useWatch({
    control: form.control,
    name: ["localized.en.title", "localized.ar.title"],
  });
  const filled: Record<SupportedLocale, boolean> = {
    en: Boolean(enTitle?.trim()),
    ar: Boolean(arTitle?.trim()),
  };

  return (
    <Select value={value} onValueChange={(next) => onChange(next as SupportedLocale)}>
      <SelectTrigger
        aria-label={t("contentLanguage")}
        title={t("page.contentLanguageHint")}
        className="rounded-full border-(--s-field) bg-(--s-surface) px-3.5 text-[13px] font-semibold text-(--s-ink) shadow-none max-[600px]:ms-auto"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {(["ar", "en"] as const).map((locale) => (
          <SelectItem key={locale} value={locale}>
            <i className={cn("size-1.5 shrink-0 rounded-full", filled[locale] ? "bg-success" : "bg-(--s-field-strong)")} aria-hidden />
            {LOCALE_LABELS[locale]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
