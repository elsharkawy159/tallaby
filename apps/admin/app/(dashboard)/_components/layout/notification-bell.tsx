'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Bell, CheckCheck } from 'lucide-react'
import { Button } from '@workspace/ui/components/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@workspace/ui/components/popover'
import { cn } from '@workspace/ui/lib/utils'
import {
  adminNotificationHref,
  type AdminNotificationType,
  type NotificationItem,
} from '@workspace/lib/notifications'
import { ago, dateTime } from '@/components/admin-ui/format'
import { describeAdminNotification } from './notification-bell.lib'
import { ProductBadge } from './product-badge'
import { PushOfferRow } from './push-offer.client'
import { useLiveNotifications } from './notifications-live.client'

export function NotificationBell({ pushPublicKey }: { pushPublicKey: string | null }) {
  const { feed, refresh, markRead } = useLiveNotifications()
  const [open, setOpen] = useState(false)
  // Ids that were unread when the panel opened: opening marks them read, but
  // they keep their "new" look until the panel closes.
  const [seenNow, setSeenNow] = useState<ReadonlySet<string>>(() => new Set())
  const unread = feed?.unreadCount ?? 0

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setSeenNow(new Set())
        if (!next) return
        // Opening the bell marks what it shows as read (owner, 2026-11-25).
        void (async () => {
          const current = (await refresh()) ?? feed
          const ids = current?.items.filter((item) => !item.readAt).map((item) => item.id) ?? []
          if (ids.length === 0) return
          setSeenNow(new Set(ids))
          await markRead(ids)
        })()
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative size-9"
          aria-label={unread > 0 ? `Notifications (${unread} unread)` : 'Notifications'}
        >
          <Bell className="text-muted-foreground" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-white tabular-nums">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-1.5rem))] p-0">
        <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
          <p className="text-sm font-semibold">Notifications</p>
          {unread > 0 && (
            <Button variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-xs" onClick={() => void markRead()}>
              <CheckCheck className="size-3.5" />
              Mark all read
            </Button>
          )}
        </div>
        <div className="max-h-[min(28rem,70vh)] overflow-y-auto overscroll-contain">
          {feed === null ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">Loading…</p>
          ) : feed.items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">You&apos;re all caught up.</p>
          ) : (
            <ul className="divide-y">
              {feed.items.map((item) => (
                <NotificationRow
                  key={item.id}
                  item={item}
                  isNew={!item.readAt || seenNow.has(item.id)}
                  onOpen={() => {
                    setOpen(false)
                    if (!item.readAt) void markRead([item.id])
                  }}
                />
              ))}
            </ul>
          )}
        </div>
        {pushPublicKey && <PushOfferRow publicKey={pushPublicKey} />}
        <Link
          href="/notifications"
          onClick={() => setOpen(false)}
          className="block border-t px-4 py-2.5 text-center text-sm font-medium text-primary-ink hover:bg-muted/60"
        >
          See all notifications
        </Link>
      </PopoverContent>
    </Popover>
  )
}

function NotificationRow({
  item,
  isNew,
  onOpen,
}: {
  item: NotificationItem<AdminNotificationType>
  isNew: boolean
  onOpen: () => void
}) {
  const { title, body } = describeAdminNotification(item)
  const href = adminNotificationHref(item)
  const content = (
    <>
      <span
        aria-hidden
        className={cn('mt-1.5 size-2 shrink-0 rounded-full', isNew ? 'bg-primary' : 'bg-transparent')}
      />
      <span className="min-w-0 flex-1">
        <span className={cn('block text-sm', isNew && 'font-semibold')}>{title}</span>
        {body && <span className="block truncate text-xs text-muted-foreground">{body}</span>}
        <span className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
          <ProductBadge item={item} />
          <time dateTime={item.createdAt} title={dateTime(item.createdAt)}>
            {ago(item.createdAt)}
          </time>
        </span>
      </span>
    </>
  )
  const className = 'flex w-full gap-3 px-4 py-3 text-start transition-colors hover:bg-muted/60'

  return (
    <li>
      {href ? (
        <Link href={href} onClick={onOpen} className={className}>
          {content}
        </Link>
      ) : (
        <button type="button" onClick={onOpen} className={className}>
          {content}
        </button>
      )}
    </li>
  )
}
