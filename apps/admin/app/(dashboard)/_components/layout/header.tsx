'use client'

import { ThemeSwitcher } from '@/components/theme-switcher'
import { InstallAppButton } from '@/components/install-app-button'
import { UserNav } from './user-nav'
import { NotificationBell } from './notification-bell'
import { CommandSearch } from './command-search.client'
import { MobileNavTrigger } from './mobile-nav'
import type { AdminUser } from '@/lib/auth/middleware-types'

/** The top bar: menu button, search, alerts and account. Each page shows its own title. */
export default function Header({ user }: { user: AdminUser }) {
  return (
    <header className="border-b border-border bg-background">
      <div className="flex h-16 items-center justify-between gap-2 px-3 sm:gap-4 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <MobileNavTrigger />
          <CommandSearch role={user.role} />
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <InstallAppButton />
          <ThemeSwitcher />
          <NotificationBell />
          <UserNav user={user} />
        </div>
      </div>
    </header>
  )
}
