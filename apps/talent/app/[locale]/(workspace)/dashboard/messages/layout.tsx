import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { listTalentChats } from "@workspace/lib/freelancers/server";
import { ChatFrame } from "@/components/chat/chat-frame.client";
import { ChatList } from "@/components/chat/chat-list.client";
import { requireMember } from "@/lib/auth/session.server";

export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("chat");
  return (
    <ChatFrame
      list={
        <>
          <h1 className="flex h-[64px] shrink-0 items-center border-b border-(--s-line) px-4 text-(length:--s-fs-page) font-bold text-(--s-ink)">{t("title")}</h1>
          <Suspense fallback={<ListSkeleton />}>
            <List />
          </Suspense>
        </>
      }
    >
      {children}
    </ChatFrame>
  );
}

async function List() {
  const { userId } = await requireMember();
  return <ChatList first={await listTalentChats(userId)} />;
}

const ListSkeleton = () => (
  <ul aria-hidden className="divide-y divide-(--s-line-soft)">
    {[0, 1, 2, 3].map((row) => (
      <li key={row} className="flex h-[72px] items-center gap-3 px-4">
        <span className="size-11 animate-pulse rounded-full bg-(--s-fill)" />
        <span className="h-4 flex-1 animate-pulse rounded-full bg-(--s-fill)" />
      </li>
    ))}
  </ul>
);
