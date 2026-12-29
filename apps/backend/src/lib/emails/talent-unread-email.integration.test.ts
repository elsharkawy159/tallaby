import { randomUUID } from "node:crypto";
import { and, db, eq, freelancers, sql, talentClients, talentConversationMembers as members, users } from "@workspace/db";
import { readTalentChat, sendTalentMessage } from "@workspace/lib/freelancers/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Only the last step leaves our database: it records what would be sent.
type Mail = { emailType: string; referenceId: string; recipient: string; content: { props: Record<string, unknown> } };
const box = vi.hoisted(() => ({ mails: [] as unknown[], fail: false }));
vi.mock("./send-once", () => ({
  sendOnce: async (mail: Mail) => {
    if (box.fail) throw new Error("mail service down");
    box.mails.push(mail);
    return { status: "sent", emailId: null };
  },
}));

import { sendUnreadChatEmails } from "./talent-unread-email";

describe.skipIf(!process.env.TEST_DATABASE_URL)("unread message emails (database)", { timeout: 60_000 }, () => {
  const [client, person] = [randomUUID(), randomUUID()];
  let conversation = "";
  const mine = () => (box.mails as Mail[]).filter(({ recipient }) => recipient === `qa-${person}@example.test`);
  /** The last message is 11 minutes old, and the last email two hours. */
  const wait = async () => {
    await db.execute(sql`UPDATE talent_messages SET created_at = now() - interval '11 minutes' WHERE conversation_id = ${conversation}::uuid`);
    await db.update(members).set({ emailedAt: sql`now() - interval '2 hours'` }).where(and(eq(members.conversationId, conversation), sql`${members.emailedAt} IS NOT NULL`));
  };
  const write = async (to: { conversationId: string } | { about: { kind: "freelancer"; id: string } }, body: string) => {
    const sent = await sendTalentMessage(client, { id: randomUUID(), body, fileIds: [], conversationId: null, about: null, ...to } as Parameters<typeof sendTalentMessage>[1]);
    if (!sent.success) throw new Error(sent.error);
    return sent;
  };

  beforeAll(async () => {
    for (const id of [client, person]) {
      await db.execute(sql`INSERT INTO auth.users (id, email) VALUES (${id}, ${`qa-${id}@example.test`})`);
      await db.insert(users).values({ id, isGuest: false }).onConflictDoNothing();
    }
    await db.insert(talentClients).values({ userId: client, displayName: "Nour" });
    await db.insert(freelancers).values({ userId: person, displayName: "Mona", contactEmail: "shown@example.test", whatsapp: "+201012345678", photoPath: `${person}/a.png` });
    const sent = await write({ about: { kind: "freelancer", id: person } }, "Can you shoot 20 products next week?");
    conversation = (sent as unknown as { conversationId: string }).conversationId;
  });
  beforeEach(() => {
    box.mails.length = 0;
    box.fail = false;
  });
  afterAll(async () => {
    await db.execute(sql`DELETE FROM auth.users WHERE id IN (${client}, ${person})`);
  });

  it("mails the reader once, with the sender's name and never the message", async () => {
    await sendUnreadChatEmails();
    expect(mine()).toEqual([]);
    await wait();
    await sendUnreadChatEmails();
    await sendUnreadChatEmails();
    expect(mine()).toMatchObject([{ emailType: "talent_message_unread", content: { props: { kind: "message_unread", name: "Nour" } } }]);
    expect(String(mine()[0]!.content.props.url)).toContain(`/dashboard/messages/${conversation}`);
    expect(JSON.stringify(mine()[0]!.content.props)).not.toContain("shoot 20");
  });

  it("tries a failed one again, and stays silent once it is read", async () => {
    await write({ conversationId: conversation }, "Are you free on Monday?");
    await wait();
    box.fail = true;
    await sendUnreadChatEmails();
    box.fail = false;
    await wait();
    await sendUnreadChatEmails();
    expect(mine()).toHaveLength(1);
    await write({ conversationId: conversation }, "Or on Tuesday?");
    await wait();
    await readTalentChat(person, conversation, 3);
    await sendUnreadChatEmails();
    expect(mine()).toHaveLength(1);
  });
});
