'use client'

import { useEffect, useState, useTransition } from 'react'
import { toast } from 'sonner'
import { BellOff, BellRing, LoaderCircle, Send } from 'lucide-react'
import { Button } from '@workspace/ui/components/button'
import { Checkbox } from '@workspace/ui/components/checkbox'
import { ADMIN_TOPICS, ADMIN_TOPIC_LABELS, type AdminTopic } from '@workspace/lib/notifications'
import {
  getAdminPushPublicKey,
  getMutedTopicsAction,
  removeAdminPushSubscriptionAction,
  saveAdminPushSubscriptionAction,
  sendAdminTestPushAction,
  setMutedTopicsAction,
} from '@/actions/push'

type State =
  | { kind: 'checking' }
  | { kind: 'hidden' } // push not configured on the server
  | { kind: 'unsupported' }
  | { kind: 'ready'; publicKey: string }

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = window.atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i)
  return out
}

function registerWorker(): Promise<ServiceWorkerRegistration> {
  return navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
}

/**
 * Alerts on this device (ROADMAP.md F-06e, F-215), on the notifications page:
 * turn push on or off for this browser or installed app, send a test, and choose
 * what it is alerted about.
 */
export function AdminPushToggle() {
  const [state, setState] = useState<State>({ kind: 'checking' })
  const [permission, setPermission] = useState<NotificationPermission>('default')
  const [subscription, setSubscription] = useState<PushSubscription | null>(null)
  const [busy, startBusy] = useTransition()
  const [testing, startTesting] = useTransition()

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const capable = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
      if (!capable) {
        if (!cancelled) setState({ kind: 'unsupported' })
        return
      }
      try {
        const publicKey = await getAdminPushPublicKey()
        if (cancelled) return
        if (!publicKey) {
          setState({ kind: 'hidden' })
          return
        }
        setPermission(Notification.permission)
        const registration = await registerWorker()
        const existing = await registration.pushManager.getSubscription()
        if (cancelled) return
        setSubscription(existing)
        setState({ kind: 'ready', publicKey })
        // Keep the saved device current (owner after an account switch).
        if (existing && Notification.permission === 'granted') {
          void saveAdminPushSubscriptionAction(existing.toJSON())
        }
      } catch {
        if (!cancelled) setState({ kind: 'unsupported' })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  if (state.kind === 'checking' || state.kind === 'hidden') {
    return (
      <p className="text-[13px] text-muted-foreground">
        {state.kind === 'checking' ? 'Checking this device…' : "Alerts aren't set up on this server yet."}
      </p>
    )
  }
  if (state.kind === 'unsupported') {
    return (
      <p className="text-[13px] text-muted-foreground">
        This browser can&apos;t show alerts. On an iPhone, add this page to your home screen and open it from there.
      </p>
    )
  }

  const on = Boolean(subscription) && permission === 'granted'

  const turnOn = () =>
    startBusy(async () => {
      try {
        const result = await Notification.requestPermission()
        setPermission(result)
        if (result !== 'granted') {
          toast.error('Alerts weren’t allowed. Allow notifications for this site in your browser settings.')
          return
        }
        const registration = await registerWorker()
        await navigator.serviceWorker.ready
        const sub =
          (await registration.pushManager.getSubscription()) ??
          (await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(state.publicKey),
          }))
        const saved = await saveAdminPushSubscriptionAction(sub.toJSON())
        if (!saved.success) {
          await sub.unsubscribe().catch(() => undefined)
          toast.error(saved.error)
          return
        }
        setSubscription(sub)
        toast.success('Browser alerts are on for this device.')
      } catch {
        toast.error('Something went wrong. Try again.')
      }
    })

  const turnOff = () =>
    startBusy(async () => {
      const sub = subscription
      if (!sub) return
      try {
        await removeAdminPushSubscriptionAction(sub.endpoint)
        await sub.unsubscribe()
        setSubscription(null)
        toast.success('Browser alerts are off for this device.')
      } catch {
        toast.error('Something went wrong. Try again.')
      }
    })

  const sendTest = () =>
    startTesting(async () => {
      const result = await sendAdminTestPushAction()
      if (result.success) toast.success('Test alert sent. It should arrive in a few seconds.')
      else toast.error(result.error)
    })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-muted-foreground">
          {permission === 'denied'
            ? 'Notifications are blocked for this site in your browser settings.'
            : on
              ? 'Browser alerts are on for this device.'
              : 'Get an alert on this device, also when the admin is closed.'}
        </p>
        <div className="flex gap-1">
          {on ? (
            <>
              <Button variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-xs" disabled={testing} onClick={sendTest}>
                {testing ? <LoaderCircle className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                Test
              </Button>
              <Button variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-xs" disabled={busy} onClick={turnOff}>
                {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : <BellOff className="size-3.5" />}
                Turn off
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="h-7 gap-1.5 px-2 text-xs"
              disabled={busy || permission === 'denied'}
              onClick={turnOn}
            >
              {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : <BellRing className="size-3.5" />}
              Turn on alerts
            </Button>
          )}
        </div>
      </div>
      {on && subscription && <DeviceTopics endpoint={subscription.endpoint} />}
    </div>
  )
}

/** What this device is alerted about. Everything is still listed on the page. */
function DeviceTopics({ endpoint }: { endpoint: string }) {
  const [muted, setMuted] = useState<AdminTopic[] | null>(null)
  const [saving, startSaving] = useTransition()

  useEffect(() => {
    let cancelled = false
    getMutedTopicsAction(endpoint).then(
      (topics) => !cancelled && setMuted(topics),
      () => {},
    )
    return () => {
      cancelled = true
    }
  }, [endpoint])

  if (!muted) return null

  const change = (topic: AdminTopic, on: boolean) => {
    const before = muted
    const next = on ? muted.filter((entry) => entry !== topic) : [...muted, topic]
    setMuted(next)
    startSaving(async () => {
      const result = await setMutedTopicsAction(endpoint, next).catch(() => ({ success: false as const, error: 'Something went wrong. Try again.' }))
      if (result.success) return
      setMuted(before)
      toast.error(result.error)
    })
  }

  return (
    <fieldset disabled={saving}>
      <legend className="text-[13px] font-medium">Alert this device about</legend>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2.5">
        {ADMIN_TOPICS.map((topic) => (
          <label key={topic} className="flex items-center gap-2 text-sm">
            <Checkbox checked={!muted.includes(topic)} disabled={saving} onCheckedChange={(checked) => change(topic, checked === true)} />
            {ADMIN_TOPIC_LABELS[topic]}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
