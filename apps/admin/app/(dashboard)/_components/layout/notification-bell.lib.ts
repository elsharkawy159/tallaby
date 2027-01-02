import { ADMIN_PRODUCT_LABELS, adminNotificationProduct, notificationCount, notificationText, type NotificationItem } from '@workspace/lib/notifications'
import { PROVIDER_LABELS as INTEGRATION_PROVIDERS } from '../../stores/stores.lib'

const TOP_UP_METHODS: Record<string, string> = {
  vodafone_cash: 'Vodafone Cash',
  instapay: 'InstaPay',
  e_cash: 'e& Cash',
  orange_cash: 'Orange Cash',
  we_pay: 'WE Cash',
}

/** "Seller · Store", leaving out what is missing or repeated. */
function who(seller: string, store: string): string {
  return [seller, store !== seller && store].filter((name) => name !== false && name !== '').map((name) => isolate(String(name))).join(' · ')
}

/** An Arabic name keeps its own direction, so the number and amount after it stay in order. Plain characters: alerts on a device show them too. */
function isolate(name: string): string {
  return /[\u0590-\u08ff]/.test(name) ? `\u2068${name}\u2069` : name
}

/** The bell's English copy for one admin notification. */
export function describeAdminNotification(n: Pick<NotificationItem, 'type' | 'data'> & { storeId?: string | null }): {
  title: string
  body: string
} {
  const seller = notificationText(n.data, 'sellerName')
  const store = notificationText(n.data, 'storeName')
  const subdomain = notificationText(n.data, 'subdomain')

  switch (n.type) {
    case 'seller_created':
      return { title: 'New seller signed up', body: seller || 'A new seller account was created.' }
    case 'store_created':
      return {
        title: 'New store opened',
        body: [store, subdomain && `(${subdomain})`].filter(Boolean).join(' ') || 'A seller opened another store.',
      }
    case 'store_published':
      return {
        title: 'Store website published',
        body: store ? `${store} is now live.` : 'A store website went live for the first time.',
      }
    case 'top_up_requested': {
      const amount = notificationText(n.data, 'amount')
      const method = TOP_UP_METHODS[notificationText(n.data, 'method')] ?? ''
      const detail = [amount && `EGP ${amount}`, method && `via ${method}`].filter(Boolean).join(' ')
      return {
        title: 'Top-up awaiting review',
        body: [seller, detail].filter(Boolean).join(' · ') || 'A manual top-up needs review.',
      }
    }
    case 'top_up_paid': {
      // `amount` is the EGP paid. Wallets are EGP since 0217, so a new top-up has no other credit; a bell row from
      // the USD period (2026-11-06 to the conversion) still carries `creditAmount` in USD and shows it, as history.
      const amount = notificationText(n.data, 'amount')
      const currency = notificationText(n.data, 'currency') || 'EGP'
      const credit = notificationText(n.data, 'creditAmount')
      const creditCurrency = notificationText(n.data, 'creditCurrency')
      const raw = notificationText(n.data, 'method')
      const method = raw === 'kashier' ? 'Kashier' : (TOP_UP_METHODS[raw] ?? raw)
      const paid = amount && `${currency} ${amount}`
      const got =
        credit && creditCurrency && creditCurrency !== currency
          ? creditCurrency === 'USD'
            ? `$${credit}`
            : `${creditCurrency} ${credit}`
          : ''
      const detail = [paid && (got ? `${paid} (${got})` : paid), method && `via ${method}`].filter(Boolean).join(' ')
      return {
        title: 'Top-up paid online',
        body: [seller, detail].filter(Boolean).join(' · ') || 'A seller topped up their wallet online.',
      }
    }
    case 'referral_signup': {
      const referrer = notificationText(n.data, 'referrerName')
      return {
        title: 'New seller from a referral',
        body: [seller, referrer && `referred by ${referrer}`].filter(Boolean).join(' · ') ||
          'A seller signed up through a referral link.',
      }
    }
    case 'feature_request_created': {
      const title = notificationText(n.data, 'title')
      return {
        title: 'New roadmap idea',
        body: [store, title && `“${title}”`].filter(Boolean).join(' · ') || 'A seller suggested a feature.',
      }
    }
    case 'product_created': {
      const count = notificationCount(n.data)
      const title = notificationText(n.data, 'title')
      const what = count > 1 ? `${count} products` : title && `“${title}”`
      return {
        title: count > 1 ? 'Products added' : 'New product added',
        body: [who(seller, store), what].filter(Boolean).join(' · ') || 'A seller added a product.',
      }
    }
    case 'first_order_received': {
      const orderNumber = notificationText(n.data, 'orderNumber')
      return {
        title: 'First order for a seller',
        body: [who(seller, store), orderNumber && `#${orderNumber}`].filter(Boolean).join(' · ') ||
          'A seller received their first order.',
      }
    }
    case 'order_created': {
      const orderNumber = notificationText(n.data, 'orderNumber')
      const amount = notificationText(n.data, 'amount')
      return {
        title: 'New order',
        body: [who(seller, store), orderNumber && `#${orderNumber}`, amount && `${notificationText(n.data, 'currency') || 'EGP'} ${amount}`]
          .filter(Boolean)
          .join(' · '),
      }
    }
    case 'partner_joined':
      return { title: 'New partner', body: notificationText(n.data, 'personName') || 'Deleted account' }
    case 'product_sign_in': {
      const product = adminNotificationProduct(n)
      return {
        title: product ? `Sign-in: ${ADMIN_PRODUCT_LABELS[product]}` : 'Sign-in',
        body: [notificationText(n.data, 'personName') || 'Deleted account', store].filter(Boolean).join(' · '),
      }
    }
    case 'integration_connected': {
      const provider = notificationText(n.data, 'provider')
      const name = INTEGRATION_PROVIDERS[provider] ?? provider
      return {
        title: name ? `${name} connected` : 'Integration connected',
        body: who(seller, store) || 'A store connected an integration.',
      }
    }
    case 'store_unpublished':
      return {
        title: 'Store website taken offline',
        body: [who(seller, store), subdomain && `(${subdomain})`].filter(Boolean).join(' ') ||
          'A seller turned their website off.',
      }
    case 'theme_requested':
      return {
        title: 'Theme requested',
        body: who(seller, store) || 'A seller asked for a new theme.',
      }
    case 'freelancer_service_submitted': {
      const name = notificationText(n.data, 'freelancerName')
      const service = notificationText(n.data, 'title')
      return {
        title: n.data?.edit === true ? 'Freelancer service edited' : 'Freelancer service to review',
        body: [service, name && `by ${name}`].filter(Boolean).join(' ') || 'A freelancer sent a service to review.',
      }
    }
    case 'freelancer_reported': {
      const name = notificationText(n.data, 'freelancerName')
      return {
        title: 'Freelancer reported',
        body: [name, seller && `by ${seller}`].filter(Boolean).join(' ') || 'A seller reported a freelancer.',
      }
    }
    case 'talent_review_requested': {
      const about = notificationText(n.data, 'about') === 'proposal' ? 'proposal' : 'job'
      return {
        title: `Refused ${about} to look at`,
        body: `${notificationText(n.data, 'name') || 'Someone'} says the automatic check was wrong.`,
      }
    }
    case 'talent_sending_paused':
      return {
        title: 'Posting and sending paused',
        body: `${notificationText(n.data, 'name') || 'Someone'} had too many refused texts today.`,
      }
    case 'talent_chat_reported':
      return {
        title: 'Conversation reported',
        body: `${notificationText(n.data, 'name') || 'Someone'} reported a conversation on Tallaby Talent.`,
      }
    case 'talent_review_reported':
      return {
        title: 'Review reported',
        body: `${notificationText(n.data, 'name') || 'Someone'} reported a review on Tallaby Talent.`,
      }
    case 'domain_order_stuck': {
      const domain = notificationText(n.data, 'domain')
      return {
        title: 'Domain order stuck',
        body: [domain, notificationText(n.data, 'status')].filter(Boolean).join(' · ') || 'A bought domain has waited over an hour.',
      }
    }
    case 'registrar_credit_low':
      return {
        title: 'name.com credit low',
        body: 'Add funds on name.com before sellers can buy more domains.',
      }
    case 'registrar_notice': {
      const domain = notificationText(n.data, 'domain')
      return {
        title: 'Registry notice',
        body: [domain, notificationText(n.data, 'eventName')].filter(Boolean).join(' · ') || 'name.com sent a notice about a domain.',
      }
    }
    case 'app_requested':
      return {
        title: 'App requested',
        body: [store, notificationText(n.data, 'appKey')].filter(Boolean).join(' · ') || 'A seller asked for an app.',
      }
    case 'referral_payout_requested': {
      const amount = notificationText(n.data, 'amount')
      // Bells from before 0242 have no partner name.
      const partner = notificationText(n.data, 'partnerName') || store
      return {
        title: 'Partner withdrawal requested',
        body: [partner, amount && `EGP ${amount}`].filter(Boolean).join(' · ') || 'A partner asked to withdraw their commission.',
      }
    }
    case 'partner_identity_submitted':
      return {
        title: 'Partner ID to check',
        body: notificationText(n.data, 'partnerName') || 'A partner sent an ID to check.',
      }
    case 'talent_identity_submitted':
      return { title: 'Freelancer ID to check', body: 'A freelancer sent an ID for the badge on their profile.' }
    case 'tallaby_pay_payout_requested': {
      const amount = notificationText(n.data, 'amount')
      return {
        title: 'Tallaby Pay withdrawal requested',
        body: [who(seller, store), amount && `EGP ${amount}`].filter(Boolean).join(' · ') ||
          'A store asked to withdraw its earnings.',
      }
    }
    case 'tallaby_pay_kyc_submitted': {
      const legalName = notificationText(n.data, 'legalName')
      return {
        title: 'Identity to verify',
        body: [seller, legalName && legalName !== seller && `as ${legalName}`].filter(Boolean).join(' ') ||
          'A seller sent their legal name and ID for Tallaby Pay.',
      }
    }
    case 'tallaby_pay_refund_requested': {
      const amount = notificationText(n.data, 'amount')
      const orderNumber = notificationText(n.data, 'orderNumber')
      const source = notificationText(n.data, 'source')
      const title =
        source === 'paid_twice'
          ? 'Paid twice: refund in EasyKash'
          : source === 'paid_after_cancel'
            ? 'Paid after cancel: refund in EasyKash'
            : 'Tallaby Pay refund requested'
      return {
        title,
        body: [store, orderNumber && `#${orderNumber}`, amount && `EGP ${amount}`].filter(Boolean).join(' · ') ||
          'A Tallaby Pay payment needs a refund.',
      }
    }
    case 'account_deletion_requested': {
      const purgeAfter = notificationText(n.data, 'purgeAfter').slice(0, 10)
      return {
        title: 'Account deletion requested',
        body: [seller || notificationText(n.data, 'email'), purgeAfter && `deleted after ${purgeAfter}`].filter(Boolean).join(' · ') ||
          'A seller asked to delete their account.',
      }
    }
    case 'store_deleted':
      return {
        title: 'Store deleted',
        body: [who(seller, store), subdomain && `(${subdomain})`].filter(Boolean).join(' ') ||
          'A seller deleted a store.',
      }
    default:
      return { title: 'Notification', body: '' }
  }
}
