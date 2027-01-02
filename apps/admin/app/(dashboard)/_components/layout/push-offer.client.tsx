'use client'

import { useState, useSyncExternalStore, useTransition } from 'react'
import { toast } from 'sonner'
import { BellRing, LoaderCircle } from 'lucide-react'
import { Button } from '@workspace/ui/components/button'
import { turnOnAlerts, useKeepDeviceSaved, usePushDevice } from '@/lib/push/push-device.client'

/** "Not now" hides the card on this device; the bell and the notifications page still offer it. */
const DISMISS_KEY = 'tallaby-admin:push-offer-dismissed'

function wasDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

const neverChanges = () => () => {}

function useTurnOn(publicKey: string) {
  const [busy, start] = useTransition()
  const turnOn = () =>
    start(async () => {
      const result = await turnOnAlerts(publicKey)
      if (result.ok) toast.success('Alerts are on for this device.')
      else toast.error(result.error)
    })
  return { busy, turnOn }
}

/** Home: offers alerts while they are off on this device, like the seller dashboard's card. */
export function PushOfferCard({ publicKey }: { publicKey: string }) {
  const device = usePushDevice()
  const dismissed = useSyncExternalStore(neverChanges, wasDismissed, () => true)
  const [closed, setClosed] = useState(false)
  const { busy, turnOn } = useTurnOn(publicKey)

  if (dismissed || closed || device.kind !== 'ready' || device.on || device.permission === 'denied') return null

  const close = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // Private mode: it shows again next time.
    }
    setClosed(true)
  }

  return (
    <section
      aria-label="Alerts on this device"
      className="flex flex-wrap items-center gap-3 rounded-[14px] border bg-card px-4 py-3.5 shadow-xs sm:px-5"
    >
      <BellRing className="size-5 shrink-0 text-primary-ink" aria-hidden />
      <div className="min-w-0 flex-1 basis-60">
        <p className="text-sm font-semibold">Get alerts on this device</p>
        <p className="mt-0.5 text-[13px] text-muted-foreground">New orders, sellers, payments and requests, also when the admin is closed.</p>
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={turnOn} disabled={busy}>
          {busy && <LoaderCircle className="size-3.5 animate-spin" />}
          Turn on alerts
        </Button>
        <Button size="sm" variant="ghost" onClick={close}>
          Not now
        </Button>
      </div>
    </section>
  )
}

/** In the bell's panel: one button while alerts are off here. */
export function PushOfferRow({ publicKey }: { publicKey: string }) {
  const device = usePushDevice()
  const { busy, turnOn } = useTurnOn(publicKey)
  if (device.kind !== 'ready' || device.on || device.permission === 'denied') return null
  return (
    <button
      type="button"
      onClick={turnOn}
      disabled={busy}
      className="flex w-full items-center justify-center gap-2 border-t px-4 py-2.5 text-sm font-medium hover:bg-muted/60 disabled:opacity-60"
    >
      {busy ? <LoaderCircle className="size-4 animate-spin" /> : <BellRing className="size-4" />}
      Turn on alerts on this device
    </button>
  )
}

/** Once per load, on every page. Renders nothing. */
export function KeepDeviceSaved({ publicKey }: { publicKey: string }) {
  useKeepDeviceSaved(publicKey)
  return null
}
