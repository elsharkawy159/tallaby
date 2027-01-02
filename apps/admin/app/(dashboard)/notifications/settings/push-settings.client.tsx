"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { BellOff, BellRing, LoaderCircle, Send } from "lucide-react";
import { ADMIN_TOPICS, ADMIN_TOPIC_LABELS, DEFAULT_MUTED_TOPICS, type AdminTopic } from "@workspace/lib/notifications";
import { Button } from "@workspace/ui/components/button";
import { Switch } from "@workspace/ui/components/switch";
import { getMutedTopicsAction, sendAdminTestPushAction, setMutedTopicsAction } from "@/actions/push";
import { Note, Panel, PanelBody, PanelHeader, Pill } from "@/components/admin-ui";
import { turnOffAlerts, turnOnAlerts, usePushDevice, type PushDevice } from "@/lib/push/push-device.client";

const TOPIC_HINTS: Record<AdminTopic, string> = {
  orders: "Every new order, from any store or the marketplace.",
  sellers: "New sellers and stores, websites going live or offline, new products, connected apps and deletions.",
  partners: "New partners, sellers they referred and partner IDs to check.",
  sign_ins: "Sellers, partners and others signing in. Once a day for each person and product.",
  shoppers: "Shoppers signing in to stores and the marketplace. This can be a lot.",
  money: "Top-ups, withdrawals, refunds and Tallaby Pay identity checks.",
  requests: "Ideas, app and theme requests, domain problems, freelancers and reports.",
};

const FAILED = "Something went wrong. Try again.";

/** `publicKey` null: push is not set up on the server. */
export function PushSettings({ publicKey }: { publicKey: string | null }) {
  const device = usePushDevice();
  const endpoint = publicKey && device.kind === "ready" && device.on ? device.endpoint : null;
  return (
    <>
      <DevicePanel publicKey={publicKey} device={device} />
      <TopicsPanel key={endpoint ?? "off"} endpoint={endpoint} />
    </>
  );
}

function DevicePanel({ publicKey, device }: { publicKey: string | null; device: PushDevice }) {
  const [busy, startBusy] = useTransition();
  const [testing, startTesting] = useTransition();
  const ready = publicKey && device.kind === "ready" ? device : null;
  const on = ready?.on ?? false;
  const blocked = ready?.permission === "denied";

  const turnOn = (key: string) =>
    startBusy(async () => {
      const result = await turnOnAlerts(key);
      if (result.ok) toast.success("Alerts are on for this device.");
      else toast.error(result.error);
    });

  const turnOff = () =>
    startBusy(async () => {
      if (await turnOffAlerts()) toast.success("Alerts are off for this device.");
      else toast.error(FAILED);
    });

  const sendTest = (endpoint: string) =>
    startTesting(async () => {
      const result = await sendAdminTestPushAction(endpoint).catch(() => ({ success: false as const, error: FAILED }));
      if (result.success) toast.success("Test alert sent. It should arrive in a few seconds.");
      else toast.error(result.error);
    });

  const status = !publicKey
    ? "Alerts aren't set up on this server. Add VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT to the admin app, then deploy it."
    : device.kind === "unsupported"
      ? "This browser can't show alerts. On an iPhone, add the admin to your home screen and open it from there."
      : device.kind === "checking"
        ? "Checking this device…"
        : blocked
          ? "Notifications are blocked for this site. Allow them in your browser settings, then load this page again."
          : on
            ? "This device gets alerts, also when the admin is closed."
            : "Turn alerts on to get them here, also when the admin is closed.";

  return (
    <Panel>
      <PanelHeader title="This device" action={ready && <Pill tone={on ? "success" : blocked ? "danger" : "neutral"}>{on ? "On" : blocked ? "Blocked" : "Off"}</Pill>} />
      <PanelBody className="gap-4">
        <p className="text-sm text-muted-foreground" role="status">
          {status}
        </p>
        {ready && !blocked && (
          <div className="flex flex-wrap gap-2">
            {on && ready.endpoint ? (
              <>
                <Button disabled={testing} onClick={() => sendTest(ready.endpoint!)}>
                  {testing ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />}
                  Send a test alert
                </Button>
                <Button variant="outline" disabled={busy} onClick={turnOff}>
                  {busy ? <LoaderCircle className="size-4 animate-spin" /> : <BellOff className="size-4" />}
                  Turn off
                </Button>
              </>
            ) : (
              <Button disabled={busy} onClick={() => turnOn(publicKey!)}>
                {busy ? <LoaderCircle className="size-4 animate-spin" /> : <BellRing className="size-4" />}
                Turn on alerts
              </Button>
            )}
          </div>
        )}
        {on && <Note>No test alert? Allow notifications for your browser in the settings of your phone or computer, and turn off Do not disturb.</Note>}
      </PanelBody>
    </Panel>
  );
}

/** Mounted again for another device (`key`). `endpoint` null: alerts are off here, so the switches only show the start values. */
function TopicsPanel({ endpoint }: { endpoint: string | null }) {
  const [saved, setSaved] = useState<AdminTopic[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, startSaving] = useTransition();

  useEffect(() => {
    if (!endpoint) return;
    let cancelled = false;
    getMutedTopicsAction(endpoint).then(
      (topics) => {
        if (cancelled) return;
        if (topics) setSaved(topics);
        else setFailed(true);
      },
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [endpoint]);

  const muted: readonly AdminTopic[] = saved ?? DEFAULT_MUTED_TOPICS;
  const disabled = !saved || saving;

  const change = (topic: AdminTopic, on: boolean) => {
    if (!endpoint || !saved) return;
    const next = on ? saved.filter((entry) => entry !== topic) : [...saved, topic];
    setSaved(next);
    startSaving(async () => {
      const result = await setMutedTopicsAction(endpoint, next).catch(() => ({ success: false as const, error: FAILED }));
      if (result.success) return;
      setSaved(saved);
      toast.error(result.error);
    });
  };

  return (
    <Panel>
      <PanelHeader
        title="What to alert me about"
        description={
          failed
            ? "Your choices couldn't be loaded. Load this page again."
            : endpoint
              ? "Changes are saved at once."
              : "Turn alerts on for this device to change these."
        }
      />
      <PanelBody>
        <ul className="divide-y">
          {ADMIN_TOPICS.map((topic) => (
            <li key={topic}>
              <label className="flex items-center justify-between gap-4 py-3">
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{ADMIN_TOPIC_LABELS[topic]}</span>
                  <span className="block text-[12.5px] text-muted-foreground">{TOPIC_HINTS[topic]}</span>
                </span>
                <Switch checked={!muted.includes(topic)} disabled={disabled} onCheckedChange={(checked) => change(topic, checked)} />
              </label>
            </li>
          ))}
        </ul>
        <Note>Everything stays listed under Notifications, also what you turn off here.</Note>
      </PanelBody>
    </Panel>
  );
}
