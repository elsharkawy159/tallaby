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
  sendAdminTestPushAction,
  setMutedTopicsAction,
} from '@/actions/push'
import { turnOffAlerts, turnOnAlerts, usePushDevice } from '@/lib/push/push-device.client'

/**
 * Alerts on this device (ROADMAP.md F-06e, F-215), on the notifications page:
 * turn push on or off for this browser or installed app, send a test, and choose
 * what it is alerted about.
 */
export function AdminPushToggle() {
  // undefined: not known yet; null: push is not set up on the server.
  const [publicKey, setPublicKey] = useState<string | null | undefined>(undefined)
  const device = usePushDevice()
  const [busy, startBusy] = useTransition()
  const [testing, startTesting] = useTransition()

  useEffect(() => {
    let cancelled = false
    getAdminPushPublicKey().then(
      (key) => !cancelled && setPublicKey(key),
      () => !cancelled && setPublicKey(null),
    )
    return () => {
      cancelled = true
    }
  }, [])

  if (device.kind === 'unsupported') {
    return (
      <p className="text-[13px] text-muted-foreground">
        This browser can&apos;t show alerts. On an iPhone, add this page to your home screen and open it from there.
      </p>
    )
  }
  if (publicKey === undefined || publicKey === null || device.kind === 'checking') {
    return (
      <p className="text-[13px] text-muted-foreground">
        {publicKey === null ? "Alerts aren't set up on this server yet." : 'Checking this device…'}
      </p>
    )
  }

  const { on, permission, endpoint } = device

  const turnOn = () =>
    startBusy(async () => {
      const result = await turnOnAlerts(publicKey)
      if (result.ok) toast.success('Alerts are on for this device.')
      else toast.error(result.error)
    })

  const turnOff = () =>
    startBusy(async () => {
      if (await turnOffAlerts()) toast.success('Alerts are off for this device.')
      else toast.error('Something went wrong. Try again.')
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
      {on && endpoint && <DeviceTopics endpoint={endpoint} />}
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
