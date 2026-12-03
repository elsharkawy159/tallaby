"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { KeyRound } from "lucide-react";
import { Modal, Note, SellerButton } from "@/components/seller-ui";
import { CopyBox } from "../copy-box.client";

/**
 * A new key or signing secret, shown once. Closing it without copying warns
 * first, because it can't be shown again. Never put the value in a toast, URL
 * or storage: it lives in the caller's state until this closes.
 */
export function OneTimeSecret({ kind, value, onClose }: { kind: "key" | "secret"; value: string; onClose: () => void }) {
  const t = useTranslations("developerApi.oneTime");
  const [copied, setCopied] = useState(false);
  const [warned, setWarned] = useState(false);

  const close = () => {
    if (copied || warned) onClose();
    else setWarned(true);
  };

  return (
    <Modal
      open
      onOpenChange={(open) => !open && close()}
      title={t(`${kind}.title`)}
      description={t(`${kind}.description`)}
      footer={
        <SellerButton variant={copied ? "solid" : "outline"} onClick={close}>
          {warned && !copied ? t("closeAnyway") : t("done")}
        </SellerButton>
      }
    >
      <div data-clarity-mask="true" className="flex flex-col gap-3">
        <CopyBox value={value} multiline onCopied={() => setCopied(true)} />
        <Note tone="amber" icon={KeyRound}>
          {t(`${kind}.warning`)}
        </Note>
        <div role="alert" className="empty:hidden">
          {warned && !copied && <Note tone="danger">{t("notCopied")}</Note>}
        </div>
      </div>
    </Modal>
  );
}
