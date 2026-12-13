"use client";

import { useTranslations } from "next-intl";
import { FileSpreadsheet, Link2, PencilLine, Sparkles, type LucideIcon } from "lucide-react";
import { Chip } from "@/components/seller-ui";
import { useRouter } from "@/i18n/navigation";
import { useProductsHref } from "../_components/product-store.client";
import { addChoices, type AddChoice, type AddView } from "./add-method.lib";

const ICONS: Record<AddChoice, LucideIcon> = {
  ai: Sparkles,
  url: Link2,
  file: FileSpreadsheet,
  manual: PencilLine,
};

/**
 * How to add a new product, in one place (ROADMAP.md F-145f): With AI · From a
 * link · From a file · Manual. AI and links open over the form as before
 * (`?method=ai`, `?method=url`); the file opens its own page.
 */
export function AddChooser({
  view,
  aiEnabled,
  onPick,
  onLeave,
}: {
  view: AddView;
  aiEnabled: boolean;
  onPick: (view: AddView) => void;
  /** Before opening the file page: keep the draft. */
  onLeave?: () => void;
}) {
  const t = useTranslations("productForm.chooser");
  const router = useRouter();
  const productsHref = useProductsHref();

  return (
    <div
      role="group"
      aria-label={t("label")}
      className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] max-[600px]:-mx-3 max-[600px]:px-3"
    >
      {addChoices(aiEnabled).map((choice) => {
        const Icon = ICONS[choice];
        return (
          <Chip
            key={choice}
            pressed={choice === view}
            className="shrink-0"
            onClick={() => {
              if (choice === "file") {
                onLeave?.();
                router.push(productsHref("/add/from-file"));
              } else if (choice !== view) onPick(choice);
            }}
          >
            <Icon aria-hidden />
            {t(choice)}
          </Chip>
        );
      })}
    </div>
  );
}
