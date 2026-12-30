"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { openBell } from "@/actions/bell";
import { BellList } from "@/components/bell/bell-list";
import type { BellItem } from "@/components/bell/bell.lib";
import { Card, Note } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";

/** The same list as the bell. Showing it marks everything read; the new ones stay marked until the next visit. */
export function Notifications({ initial }: { initial: BellItem[] }) {
  const t = useTranslations("bell");
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let left = false;
    openBell()
      .catch(() => ({ error: "generic" as const }))
      .then((answer) => {
        if (left) return;
        setFailed(answer.error !== null);
        if (answer.error !== null || !answer.items.some(({ read }) => !read)) return;
        setItems(answer.items);
        // The number on the bell comes from the page.
        router.refresh();
      });
    return () => {
      left = true;
    };
  }, [router]);

  return (
    <Card>
      {failed && (
        <Note tone="danger" role="alert" className="m-3 mb-0">
          {t("pageFailed")}
        </Note>
      )}
      <BellList items={items} />
    </Card>
  );
}
