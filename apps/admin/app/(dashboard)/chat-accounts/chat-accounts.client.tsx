"use client";

import { FormAction } from "@/components/admin-ui";
import { closeChatAccountAction, endChatPlanAction, setOutsideChatAction } from "./chat-accounts.server";

const REASON = [{ name: "reason", label: "Reason (for the log)", max: 500 }];

export function OutsideChatSwitch({ on }: { on: boolean }) {
  return (
    <FormAction
      label={on ? "Close" : "Open"}
      variant={on ? "outline" : "default"}
      title={on ? "Close chat.tallaby.com?" : "Open chat.tallaby.com?"}
      description={on ? "The chat disappears from every outside website and nobody can sign in or pay. Emails and deletions stop too. Tallaby stores are not affected." : "Anyone can sign up, and the chat shows on every website that has the code. Tallaby stores are not affected."}
      confirmLabel={on ? "Close" : "Open"}
      destructive={on}
      run={() => setOutsideChatAction(!on)}
    />
  );
}

export function AccountActions({ accountId, email, paying }: { accountId: string; email: string; paying: boolean }) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      {paying && (
        <FormAction
          label="End plan"
          title={`End the plan of ${email}?`}
          description="Their chat stops now. Their data is kept for 30 days. This sends no money back: refund in Paymob if you agreed to."
          fields={REASON}
          confirmLabel="End plan"
          destructive
          run={({ reason }) => endChatPlanAction({ accountId, reason })}
        />
      )}
      <FormAction
        label="Close account"
        title={`Delete the chat account of ${email}?`}
        description="Their websites, chats and documents are deleted for good. Their payments stay on record and their Tallaby sign-in still works."
        fields={REASON}
        confirmLabel="Delete account"
        destructive
        run={({ reason }) => closeChatAccountAction({ accountId, reason })}
      />
    </div>
  );
}
