import {
  Activity,
  Bell,
  Coins,
  Contact,
  CreditCard,
  Globe,
  HandCoins,
  History,
  Home,
  IdCard,
  KeyRound,
  Landmark,
  LayoutTemplate,
  LineChart,
  ListTodo,
  Map as MapIcon,
  Megaphone,
  Newspaper,
  Package,
  PlugZap,
  Scale,
  ScanFace,
  Send,
  Settings,
  ShoppingCart,
  Sparkles,
  Store,
  Tag,
  TicketPercent,
  Truck,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import type { Metadata } from "next";
import { TODO_TYPES, todoTotal, type TodoCounts, type TodoType } from "@workspace/lib/admin";
import type { TodayCounts, TodayKey } from "@workspace/lib/notifications";
import { ADMIN_ROLES, type AdminPermissions, type AdminRole } from "@/lib/auth/middleware-types";

/**
 * The admin menu (docs/admin-design.md, F-156d): the one list of pages. The
 * sidebar, the shared tab bars, page titles, browser tab titles and the search
 * all read it. Several pages can sit behind one link: `pages` are its tabs, each
 * at its own address, and `also` are pages reached from elsewhere that keep the
 * link lit.
 */
export interface MenuPage {
  href: string;
  /** The page's heading and browser tab. */
  title: string;
  /** Its name in the shared tab bar, when shorter than the title. */
  tab?: string;
  /** Work that waits on this page: its badge, counted from To do. */
  todo?: readonly TodoType[];
  /** New records of this page since midnight in Cairo: "+4" beside its name. */
  today?: TodayKey;
  /** Other words the search finds it by. */
  keywords?: string;
}

export interface SidebarLink {
  key: string;
  title: string;
  icon: React.ElementType;
  pages: readonly [MenuPage, ...MenuPage[]];
  also?: readonly MenuPage[];
  /** Hidden from a role without it. Each page still checks for itself. */
  permission?: keyof AdminPermissions;
}

export interface SidebarSection {
  key: string;
  title: string;
  links: SidebarLink[];
}

/** Its badge is the unread count, which the open page keeps live. */
export const NOTIFICATIONS_KEY = "notifications";

export const sidebarSections: SidebarSection[] = [
  {
    key: "overview",
    title: "Overview",
    links: [
      { key: "home", title: "Home", icon: Home, pages: [{ href: "/", title: "Home", keywords: "dashboard overview" }] },
      {
        key: NOTIFICATIONS_KEY,
        title: "Notifications",
        icon: Bell,
        pages: [
          { href: "/notifications", title: "Notifications", tab: "All", keywords: "bell alerts activity sign-in login" },
          { href: "/notifications/settings", title: "Notification settings", tab: "Settings", keywords: "alerts device push turn on test mute" },
        ],
      },
      {
        key: "todo",
        title: "To do",
        icon: ListTodo,
        pages: [{ href: "/todo", title: "To do", todo: TODO_TYPES, keywords: "queue review waiting approve" }],
        also: [{ href: "/account-deletions", title: "Account deletions", keywords: "delete account" }],
      },
      { key: "analytics", title: "Analytics", icon: LineChart, pages: [{ href: "/analytics", title: "Analytics", keywords: "sales growth" }] },
    ],
  },
  {
    key: "sellers",
    title: "Sellers",
    links: [
      { key: "sellers", title: "Sellers", icon: UserRound, pages: [{ href: "/sellers", title: "Sellers", todo: ["seller"], today: "sellers" }] },
      { key: "stores", title: "Stores", icon: Store, pages: [{ href: "/stores", title: "Stores", keywords: "websites" }] },
      { key: "domains", title: "Domains", icon: Globe, pages: [{ href: "/domains", title: "Domains", todo: ["domain"] }] },
      {
        key: "messages",
        title: "Messages",
        icon: Send,
        pages: [{ href: "/seller-notifications", title: "Messages", keywords: "seller notifications push bell broadcast" }],
      },
    ],
  },
  {
    key: "sales",
    title: "Orders and products",
    links: [
      {
        key: "orders",
        title: "Orders",
        icon: ShoppingCart,
        pages: [
          { href: "/orders", title: "Orders", today: "orders" },
          { href: "/pending-carts", title: "Carts", keywords: "pending abandoned" },
        ],
      },
      { key: "customers", title: "Customers", icon: Users, pages: [{ href: "/customers", title: "Customers", keywords: "buyers guests" }] },
      { key: "products", title: "Products", icon: Package, pages: [{ href: "/products", title: "Products", todo: ["product"] }] },
      {
        key: "categories",
        title: "Categories",
        icon: Tag,
        pages: [
          { href: "/categories", title: "Categories" },
          { href: "/brands", title: "Brands" },
        ],
      },
      { key: "coupons", title: "Coupons", icon: TicketPercent, pages: [{ href: "/coupons", title: "Coupons", keywords: "discounts" }] },
    ],
  },
  {
    // Who brings sellers: partners (F-202a), and Tallaby's own sales employees (F-202d), whose pages not every role opens.
    key: "salesTeam",
    title: "Partners and sales team",
    links: [
      {
        key: "referrals",
        title: "Partners",
        icon: HandCoins,
        pages: [
          {
            href: "/referrals",
            title: "Partners",
            todo: ["referral_payout"],
            today: "partners",
            keywords: "referrals wallet link visits withdrawals commission",
          },
          { href: "/affiliate", title: "Affiliates" },
        ],
      },
      { key: "salesPeople", title: "People", icon: IdCard, permission: "canManageUsers", pages: [{ href: "/sales/people", title: "Sales people", keywords: "employees managers salary targets" }] },
      { key: "salesLeads", title: "Leads", icon: Contact, permission: "canManageUsers", pages: [{ href: "/sales/leads", title: "Leads", keywords: "shops contacts prospects assign import excel csv" }] },
      { key: "salesConflicts", title: "Conflicts and requests", icon: Scale, permission: "canManageUsers", pages: [{ href: "/sales/conflicts", title: "Conflicts and requests", todo: ["sales_case"], keywords: "disputes claims merchants employee left phone ask" }] },
      { key: "salesTemplates", title: "Templates", icon: LayoutTemplate, permission: "canManageUsers", pages: [{ href: "/sales/templates", title: "Plan templates", keywords: "bonus targets" }] },
      { key: "salesAccess", title: "Access", icon: KeyRound, permission: "canManageUsers", pages: [{ href: "/sales/access", title: "Sales access", keywords: "permissions pay" }] },
    ],
  },
  {
    key: "money",
    title: "Money",
    links: [
      {
        key: "wallets",
        title: "Wallets",
        icon: Wallet,
        pages: [
          { href: "/wallets", title: "Wallets", keywords: "store balance ledger credits" },
          { href: "/store-top-ups", title: "Top-ups to review", tab: "To review", todo: ["top_up"], keywords: "store instapay vodafone cash" },
        ],
      },
      {
        key: "tallabyPay",
        title: "Tallaby Pay",
        icon: Landmark,
        pages: [
          {
            href: "/tallaby-pay",
            title: "Tallaby Pay",
            todo: ["pay_payout", "pay_refund"],
            keywords: "easykash withdrawals payouts refunds",
          },
        ],
      },
      {
        key: "identityChecks",
        title: "ID checks",
        icon: ScanFace,
        permission: "canManageUsers",
        pages: [
          { href: "/identity-checks", title: "ID checks", todo: ["identity_check"], keywords: "kyc national id passport photos partners tallaby pay talent" },
        ],
      },
      { key: "payments", title: "Payments", icon: CreditCard, pages: [{ href: "/payments", title: "Payments" }] },
      { key: "billing", title: "Billing", icon: Coins, pages: [{ href: "/billing", title: "Billing", keywords: "plans prices exchange rate" }] },
    ],
  },
  {
    key: "services",
    title: "Services",
    links: [
      {
        key: "shipping",
        title: "Shipping",
        icon: Truck,
        pages: [
          { href: "/shipping", title: "Shipping", keywords: "delivery riders" },
          { href: "/fulfillment", title: "Fulfillment", todo: ["fulfillment"], keywords: "storage packaging requests" },
        ],
      },
      {
        key: "apps",
        title: "Apps",
        icon: PlugZap,
        pages: [
          { href: "/integrations", title: "Integrations", todo: ["integration"], keywords: "apps pixel errors" },
          { href: "/app-requests", title: "App requests", todo: ["app_request"] },
        ],
      },
      { key: "whatsapp", title: "WhatsApp", icon: WhatsAppIcon, pages: [{ href: "/whatsapp", title: "WhatsApp", keywords: "twilio messages templates" }] },
      {
        key: "marketing",
        title: "Marketing",
        icon: Megaphone,
        pages: [
          { href: "/ad-requests", title: "Ad campaigns", todo: ["ad_request"], keywords: "marketing ads" },
          { href: "/freelancers", title: "Freelancers", todo: ["freelancer_service", "freelancer_report", "talent_review", "talent_chat_report", "talent_review_report"], keywords: "marketing jobs chats proposals services portfolio ratings reviews reports media buyers" },
        ],
      },
    ],
  },
  {
    key: "tallaby",
    title: "Tallaby",
    links: [
      {
        key: "ai",
        title: "AI",
        icon: Sparkles,
        pages: [
          { href: "/ai-usage", title: "AI usage", tab: "Usage", keywords: "tokens cost" },
          { href: "/ai-messages", title: "AI messages", tab: "Messages", keywords: "chat answers like dislike feedback" },
          { href: "/chat-accounts", title: "Tallaby Chat", keywords: "chat.tallaby.com websites accounts trials plans readings" },
          { href: "/mate-questions", title: "Mate questions", keywords: "ai help chat" },
        ],
      },
      {
        key: "blog",
        title: "Blogs",
        icon: Newspaper,
        pages: [
          { href: "/blog", title: "Blog", tab: "Tallaby", keywords: "posts articles" },
          { href: "/store-blogs", title: "Store blogs", tab: "Stores", keywords: "posts articles sellers" },
        ],
      },
      {
        key: "roadmap",
        title: "Roadmap",
        icon: MapIcon,
        pages: [
          { href: "/roadmap", title: "Roadmap", keywords: "ideas feature requests" },
          { href: "/theme-requests", title: "Theme requests", todo: ["theme_request"], keywords: "templates" },
          { href: "/theme-reviews", title: "Theme reviews", todo: ["theme_review"], keywords: "templates stars rating" },
        ],
      },
    ],
  },
  {
    key: "system",
    title: "System",
    links: [
      { key: "audit", title: "Audit log", icon: History, pages: [{ href: "/audit", title: "Audit log", keywords: "history changes" }] },
      { key: "health", title: "Health", icon: Activity, pages: [{ href: "/system", title: "Health", todo: ["sales_cleanup"], keywords: "system jobs queue" }] },
      { key: "settings", title: "Settings", icon: Settings, pages: [{ href: "/settings", title: "Settings", keywords: "team rules" }] },
    ],
  },
];

/** The one section that is always open: it renders without a group trigger. */
export const PINNED_SECTION_KEY = "overview";

/** The groups an admin's role may open, with the links it may open. */
export const visibleSections = (role: AdminRole): SidebarSection[] =>
  sidebarSections
    .map((section) => ({ ...section, links: section.links.filter(({ permission }) => !permission || ADMIN_ROLES[role]?.[permission] === true) }))
    .filter((section) => section.links.length > 0);

const allLinks = sidebarSections.flatMap((section) => section.links);

export const linkHref = (link: SidebarLink) => link.pages[0].href;

/** Every page of the menu, with the link and group it sits under. */
export const menuPages = sidebarSections.flatMap((section) =>
  section.links.flatMap((link) => [...link.pages, ...(link.also ?? [])].map((page) => ({ ...page, link, section }))),
);

/** Whether `href` is the current page or one of its children. Home only matches exactly. */
export function isActiveHref(pathname: string, href: string): boolean {
  return pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
}

/** The menu page `pathname` belongs to: the longest matching address wins. */
export function activePage(pathname: string) {
  return menuPages
    .filter((page) => isActiveHref(pathname, page.href))
    .reduce<(typeof menuPages)[number] | null>((best, page) => (best && best.href.length >= page.href.length ? best : page), null);
}

/** The shared tab bar of `pathname`: the link whose tabs it is one of. A page under a tab (one seller, one request) has none. */
export function sectionTabs(pathname: string): SidebarLink | null {
  return allLinks.find((link) => link.pages.length > 1 && link.pages.some((page) => page.href === pathname)) ?? null;
}

/** The work waiting behind a link: its badge. */
export function linkCount(link: SidebarLink, counts: TodoCounts): number {
  return todoTotal(counts, link.pages.flatMap((page) => page.todo ?? []));
}

/** What the "+4" beside a link counts, or null. */
export function linkToday(link: SidebarLink, today: TodayCounts | null): number {
  const key: TodayKey | undefined = link.pages.find((page) => page.today)?.today;
  return key ? (today?.[key] ?? 0) : 0;
}

/** Sum of a section's badges, shown on its trigger while it is closed. */
export function sectionCount(section: SidebarSection, counts: TodoCounts): number {
  return section.links.reduce((sum, link) => sum + linkCount(link, counts), 0);
}

/** The same for the numbers of today. */
export function sectionToday(section: SidebarSection, today: TodayCounts | null): number {
  return section.links.reduce((sum, link) => sum + linkToday(link, today), 0);
}

/** A page's own entry, for its heading. Throws on an address that isn't in the menu. */
export function menuPage(href: string): MenuPage {
  const page = menuPages.find((entry) => entry.href === href);
  if (!page) throw new Error(`${href} is not in the admin menu`);
  return page;
}

/** `export const metadata = pageMetadata("/blog")`: "Blog · Tallaby Admin" (the suffix is the root layout's template). */
export function pageMetadata(href: string): Metadata {
  return { title: menuPage(href).title };
}
