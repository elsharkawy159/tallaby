/**
 * Copy for the Claude Design email library (customer + seller lifecycle mail).
 * Arabic follows the designs word for word where they fit real data; English
 * mirrors it. `{name}` placeholders go through `interpolate`.
 */

export interface KitCopy {
  forSellers: string;
  order: string;
  progress: [string, string, string, string];
  needHelp: string;
  replyOrWrite: string;
  sentTo: string;
  poweredBy: string;
  /** Label above the social icons in every footer. */
  followUs: string;
  /** Seller mail: the Tallaby community Facebook group, above the social icons. */
  communityTitle: string;
  communityText: string;
  communityCta: string;
  sellerReason: string;
  sellerHelp: string;
  orWhatsApp: string;
  whatsapp: string;
  notificationSettings: string;
  marketingReason: string;
  unsubscribe: string;
  qty: string;
  seller: string;
  sku: string;
}

export interface TransactionalCopy {
  kit: KitCopy;
  orderConfirmationV2: {
    title: string;
    preview: string;
    eyebrow: string;
    heading: string;
    lead: string;
    arrivesBy: string;
    track: string;
    yourItems: string;
    codNote: string;
    /** COD with a deposit (ROADMAP.md F-21). */
    depositNote: string;
    help: string;
    helpTrack: string;
    footer: string;
  };
  orderShipped: {
    subject: string;
    preview: string;
    previewNoDate: string;
    eyebrow: string;
    heading: string;
    lead: string;
    carrier: string;
    tracking: string;
    arrivesBy: string;
    track: string;
    inShipment: string;
    shippingAddress: string;
    payment: string;
    amountDue: string;
  };
  /** A pickup order (F-194): what differs from "shipped". */
  orderReadyForPickup: {
    subject: string;
    previewNoDate: string;
    eyebrow: string;
    heading: string;
    lead: string;
    track: string;
    inShipment: string;
    shippingAddress: string;
  };
  orderDelivered: {
    subject: string;
    preview: string;
    pill: string;
    heading: string;
    lead: string;
    question: string;
    tapStars: string;
    writeReview: string;
    returnNote: string;
    returnLink: string;
    returnNoteNoLink: string;
    returnWithin: string;
  };
  orderCancelled: {
    subject: string;
    preview: string;
    pill: string;
    heading: string;
    leadCustomer: string;
    leadSeller: string;
    leadSystem: string;
    reason: string;
    codNote: string;
    refundNote: string;
    items: string;
    shopAgain: string;
  };
  refundIssued: {
    subject: string;
    preview: string;
    eyebrow: string;
    heading: string;
    lead: string;
    amount: string;
    method: string;
    date: string;
    walletNote: string;
    viewWallet: string;
    viewOrder: string;
    refundedItems: string;
    reason: string;
    itemsValue: string;
    shipping: string;
    shippingNotRefunded: string;
    total: string;
    methods: Record<"wallet" | "original" | "manual", string>;
  };
  abandonedCart: {
    subject: string;
    /** The store app's reminder (F-158) names the store: the address is Tallaby's. */
    reminderSubject: string;
    preview: string;
    previewCoupon: string;
    eyebrow: string;
    heading: string;
    lead: string;
    subtotal: string;
    discount: string;
    totalAfter: string;
    total: string;
    coupon: string;
    couponUntil: string;
    complete: string;
  };
  backInStock: {
    subject: string;
    preview: string;
    eyebrow: string;
    heading: string;
    lead: string;
    shop: string;
    reason: string;
    unsubscribe: string;
  };
  /** Store email campaigns (F-16a): the seller writes subject + text. */
  storeCampaign: {
    shop: string;
    viewProduct: string;
    reason: string;
    unsubscribe: string;
    testBanner: string;
    testSubject: string;
    couponLabel: string;
    was: string;
    phone: string;
    whatsapp: string;
  };
  /** Win-back email (F-16e); subject/body are the default when the seller leaves them empty. */
  winback: {
    subject: string;
    body: string;
    shop: string;
    reason: string;
  };
  welcomeVerify: {
    subject: string;
    preview: string;
    eyebrow: string;
    heading: string;
    headingNoName: string;
    lead: string;
    confirm: string;
    linkNote: string;
    fallback: string;
    ignore: string;
  };
  passwordReset: {
    subject: string;
    preview: string;
    eyebrow: string;
    heading: string;
    lead: string;
    cta: string;
    linkNote: string;
    fallback: string;
    ignore: string;
  };
  sellerNewOrder: {
    subject: string;
    preview: string;
    pill: string;
    from: string;
    orderLabel: string;
    meta: string;
    oneItem: string;
    items: string;
    shipBy: string;
    shipByNote: string;
    promised: string;
    prepare: string;
    invoice: string;
    toPack: string;
    subtotal: string;
    shipping: string;
    toCollect: string;
    orderTotal: string;
    shipTo: string;
    payment: string;
    help: string;
    helpCancel: string;
    helpQuestions: string;
  };
  sellerOrderCancelled: {
    subject: string;
    preview: string;
    pill: string;
    headingCustomer: string;
    headingOther: string;
    lead: string;
    dontShip: string;
    dontShipNote: string;
    reason: string;
    value: string;
    stock: string;
    stockRestored: string;
    stockUnchanged: string;
    items: string;
    viewOrder: string;
  };
  sellerWalletTopUp: {
    subject: string;
    preview: string;
    pill: string;
    heading: string;
    lead: string;
    balance: string;
    previous: string;
    reference: string;
    method: string;
    date: string;
    details: string;
    amount: string;
    fee: string;
    paid: string;
    viewWallet: string;
    topUpAgain: string;
    /** Used instead of the top-up lines when the payment started a plan (F-161). */
    plan: { subject: string; preview: string; pill: string; heading: string; lead: string; amount: string };
    notYou: string;
    contactUs: string;
    methods: Record<
      "kashier" | "paymob" | "card" | "wallet" | "instapay" | "bank_transfer" | "manual",
      string
    >;
  };
  sellerPayout: {
    subject: string;
    preview: string;
    eyebrow: string;
    heading: string;
    lead: string;
    leadPeriod: string;
    reference: string;
    account: string;
    date: string;
    details: string;
    net: string;
    statement: string;
    bankNote: string;
    bankLink: string;
  };
  sellerLowStock: {
    subject: string;
    subjectOne: string;
    preview: string;
    pill: string;
    heading: string;
    headingOne: string;
    lead: string;
    remaining: string;
    outOfStock: string;
    sold: string;
    update: string;
    note: string;
  };
  sellerStoreCreated: {
    subject: string;
    preview: string;
    pill: string;
    heading: string;
    lead: string;
    /** Shown to a seller who isn't activated: {days} (trialDays) and {min}. */
    trial: string;
    trialDays: { one: string; two: string; few: string; many: string };
    storeName: string;
    storeLink: string;
    stepsTitle: string;
    done: string;
    steps: [string, string][];
    addProduct: string;
    design: string;
    helpCenter: string;
  };
  /** Store setup reminders (F-94): 24 hours and 7 days after signup, while the store isn't set up. Sent in Arabic. */
  sellerSetupReminder: {
    day1: {
      subject: string;
      preview: string;
      pill: string;
      heading: string;
      lead: string;
      cta: string;
    };
    day7: {
      subject: string;
      preview: string;
      pill: string;
      heading: string;
      lead: string;
      cta: string;
    };
    /** "{n} steps" phrases: one, two, several ({n}). */
    stepsLeft: { one: string; two: string; many: string };
    stepsTitle: string;
    done: string;
    steps: Record<
      "product" | "delivery" | "theme" | "identity" | "wallet",
      [string, string]
    >;
    reasonsTitle: string;
    reasons: {
      templates: [string, string];
      ai: [string, string];
      free: [string, string];
    };
    /** {fee}: the free plan's order fee in EGP, already formatted. */
    freeWithFee: string;
    footerReason: string;
    optOut: string;
  };
  /** Website › Templates "Request a theme" (F-77): ready or declined. */
  sellerThemeRequest: {
    ready: {
      subject: string;
      preview: string;
      pill: string;
      heading: string;
      lead: string;
      cta: string;
    };
    declined: {
      subject: string;
      preview: string;
      pill: string;
      heading: string;
      lead: string;
      cta: string;
    };
    replyTitle: string;
    requestTitle: string;
    requested: string;
    reference: string;
  };
  /** Tallaby Pay earnings (F-100g): a withdrawal paid or rejected, an identity not verified. */
  sellerTallabyPay: {
    payoutPaid: { subject: string; preview: string; pill: string; heading: string; lead: string; cta: string };
    payoutRejected: { subject: string; preview: string; pill: string; heading: string; lead: string; cta: string };
    kycRejected: { subject: string; preview: string; pill: string; heading: string; lead: string; cta: string };
    amount: string;
    store: string;
    reference: string;
    date: string;
    reasonTitle: string;
  };
}

export const transactionalEn: TransactionalCopy = {
  kit: {
    forSellers: "for sellers",
    order: "Order",
    progress: ["Confirmed", "Shipped", "Out for delivery", "Delivered"],
    needHelp: "Need help?",
    replyOrWrite: "Reply to this email or write to",
    sentTo: "This email was sent to",
    poweredBy: "Powered by Tallaby",
    followUs: "Follow Tallaby",
    communityTitle: "Join the Tallaby community",
    communityText: "Our Facebook group for sellers. Ask any question and get help from the Tallaby team and other sellers.",
    communityCta: "Join the group",
    sellerReason: "You get this email because you sell on Tallaby.",
    sellerHelp: "Need help? Email",
    orWhatsApp: "or message us on",
    whatsapp: "WhatsApp",
    notificationSettings: "Notification settings",
    marketingReason: "You get this email because you left items in your cart.",
    unsubscribe: "Unsubscribe",
    qty: "Qty {quantity}",
    seller: "Seller: {name}",
    sku: "SKU {sku}",
  },
  orderConfirmationV2: {
    title: "Your order {orderNumber} is confirmed",
    preview: "We received order {orderNumber} and are getting it ready.",
    eyebrow: "Order confirmed",
    heading: "Thanks for your order, {name}",
    lead: "We received your order and are getting it ready. We'll email you again when it ships.",
    arrivesBy: "Arrives by",
    track: "Track your order",
    yourItems: "Your items",
    codNote: "Please have {total} ready for the courier.",
    depositNote:
      "This store asks for a {deposit} deposit first: pay it to the store from your order page, then have {remainder} ready for the courier. Orders whose deposit isn't paid within 48 hours are cancelled.",
    help: "Need help with this order?",
    helpTrack: "You can track your order any time from",
    footer: "Confirmation for order {orderNumber}, sent to",
  },
  orderShipped: {
    subject: "Your order {orderNumber} has shipped",
    preview: "Your order is on its way. Expected delivery {date}.",
    previewNoDate: "Your order {orderNumber} is on its way.",
    eyebrow: "Shipped",
    heading: "Your order is on its way",
    lead: "We handed your order to the courier. You can follow the shipment as it moves.",
    carrier: "Courier",
    tracking: "Tracking number",
    arrivesBy: "Arrives by",
    track: "Track shipment",
    inShipment: "In this shipment",
    shippingAddress: "Shipping address",
    payment: "Payment",
    amountDue: "Amount due:",
  },
  orderReadyForPickup: {
    subject: "Your order {orderNumber} is ready for pickup",
    previewNoDate: "You can pick up your order {orderNumber} now.",
    eyebrow: "Ready for pickup",
    heading: "Your order is ready",
    lead: "You can pick it up from the store. Have your order number with you.",
    track: "View order",
    inShipment: "Your order",
    shippingAddress: "Pickup place",
  },
  orderDelivered: {
    subject: "Your order {orderNumber} was delivered · rate your purchase",
    preview: "Order {orderNumber} arrived. Tell us what you think.",
    pill: "Delivered",
    heading: "Your order arrived, we hope you love it",
    lead: "Your order was delivered on {date}. Your review helps other shoppers and helps sellers improve.",
    question: "What do you think of it?",
    tapStars: "Tap a star to write your review.",
    writeReview: "Write a review",
    returnNote: "Something wrong with it? You can",
    returnLink: "request a return",
    returnNoteNoLink:
      "Something wrong with it? Reply to this email and we'll help.",
    returnWithin: "within {days} days of delivery",
  },
  orderCancelled: {
    subject: "Your order {orderNumber} was cancelled",
    preview: "Order {orderNumber} was cancelled.",
    pill: "Cancelled",
    heading: "Your order was cancelled",
    leadCustomer:
      "Order {orderNumber} was cancelled on {date} at your request.",
    leadSeller: "Order {orderNumber} was cancelled on {date} by the seller.",
    leadSystem: "Order {orderNumber} was cancelled on {date}.",
    reason: "Reason: {reason}",
    codNote: "Since you chose cash on delivery, you won't be charged anything.",
    refundNote:
      "Any amount you paid ({amount}) will be refunded. We'll email you when it's done.",
    items: "Cancelled items",
    shopAgain: "Shop again",
  },
  refundIssued: {
    subject: "{amount} refunded for your order {orderNumber}",
    preview: "{amount} was refunded to you.",
    eyebrow: "Refunded",
    heading: "We refunded {amount}",
    lead: "Your refund for order {orderNumber} was approved.",
    amount: "Amount",
    method: "Method",
    date: "Date",
    walletNote:
      "Your wallet balance is available now and you can use it on your next order.",
    viewWallet: "View wallet",
    viewOrder: "View order",
    refundedItems: "Refunded items",
    reason: "Reason: {reason}",
    itemsValue: "Items value",
    shipping: "Shipping",
    shippingNotRefunded: "Not refunded",
    total: "Total refund",
    methods: {
      wallet: "Tallaby wallet",
      original: "Original payment method",
      manual: "Bank transfer",
    },
  },
  abandonedCart: {
    subject: "You left something in your cart",
    reminderSubject: "Your order from {store} isn't finished yet",
    preview: "Your items are still waiting for you.",
    previewCoupon:
      "Your items are still waiting. Use code {code} for {discount} off.",
    eyebrow: "Your cart is waiting",
    heading: "Forgot something in your cart?",
    lead: "We saved the items you chose. You can go back to your cart and finish your order.",
    subtotal: "Subtotal",
    discount: "Discount {code}",
    totalAfter: "Total after discount",
    total: "Total",
    coupon: "{discount} off with code",
    couponUntil: "until {date}",
    complete: "Complete your order",
  },
  backInStock: {
    subject: "{product} is back in stock",
    preview: "The item you asked about is available again at {store}.",
    eyebrow: "Back in stock",
    heading: "It's back!",
    lead: "You asked us to tell you when this item is available again. It is in stock now at {store}, but quantities are limited, so order soon.",
    shop: "Order now",
    reason:
      "You get this email because you asked to be told when this item is back in stock.",
    unsubscribe: "Stop these alerts",
  },
  storeCampaign: {
    shop: "Shop now",
    viewProduct: "View product",
    reason:
      "You get this email because you ordered from {store} or subscribed to its newsletter.",
    unsubscribe: "Unsubscribe",
    testBanner: "Test email: only you received this.",
    testSubject: "[Test] {subject}",
    couponLabel: "Discount code",
    was: "Was",
    phone: "Phone",
    whatsapp: "WhatsApp",
  },
  winback: {
    subject: "We miss you at {store}",
    body: "It's been a while since your last order, and we have new things we think you'll like.\n\nTake a look at what's new at {store}. We'd love to see you again!",
    shop: "See what's new",
    reason: "You get this email because you ordered from {store} before.",
  },
  welcomeVerify: {
    subject: "Welcome to Tallaby · confirm your email",
    preview: "Confirm your email to activate your Tallaby account.",
    eyebrow: "Welcome",
    heading: "Welcome to Tallaby, {name}",
    headingNoName: "Welcome to Tallaby",
    lead: "Confirm your email address to activate your account and start shopping.",
    confirm: "Confirm my email",
    linkNote: "The link works for a limited time and can be used once.",
    fallback: "Button not working? Copy this link into your browser:",
    ignore:
      "Didn't create a Tallaby account? You can safely ignore this email.",
  },
  passwordReset: {
    subject: "Reset your password",
    preview: "You asked to reset your password.",
    eyebrow: "Account security",
    heading: "Reset your password",
    lead: "We got a request to reset your account password. Tap the button to choose a new one.",
    cta: "Set a new password",
    linkNote: "The link works for a limited time and can be used once.",
    fallback: "Button not working? Copy this link into your browser:",
    ignore:
      "Didn't ask for this? Ignore this email and your password stays the same.",
  },
  sellerNewOrder: {
    subject: "New order {orderNumber} · {total}",
    preview: "New order {orderNumber} for {total}, {payment}.",
    pill: "New order",
    from: "You have a new order from",
    orderLabel: "Order",
    meta: "{date} · {items}",
    oneItem: "1 item",
    items: "{count} items",
    shipBy: "Ship by {date}.",
    shipByNote: "Shipping fast keeps your seller rating high.",
    promised: "The customer was promised delivery by {date}.",
    prepare: "Prepare the order",
    invoice: "Print packing slip",
    toPack: "Items to pack",
    subtotal: "Subtotal",
    shipping: "Shipping (paid by customer)",
    toCollect: "Amount to collect",
    orderTotal: "Order total",
    shipTo: "Ship to",
    payment: "Payment",
    help: "Can't fulfil this order?",
    helpCancel: "Cancel it from your dashboard",
    helpQuestions: "so the customer is told right away. Questions? Write to",
  },
  sellerOrderCancelled: {
    subject: "Order {orderNumber} was cancelled",
    preview: "Order {orderNumber} was cancelled. Don't ship it.",
    pill: "Cancelled",
    headingCustomer: "The customer cancelled the order",
    headingOther: "The order was cancelled",
    lead: "Order {orderNumber} was cancelled on {date}.",
    dontShip: "Don't ship this order.",
    dontShipNote: "If you already handed it to a courier, ask for it back.",
    reason: "Reason",
    value: "Value",
    stock: "Stock",
    stockRestored: "Restored automatically",
    stockUnchanged: "Not changed",
    items: "Items",
    viewOrder: "View order",
  },
  sellerWalletTopUp: {
    subject: "Your wallet was topped up with {amount}",
    preview: "{amount} was added to your wallet. Your balance is {balance}.",
    pill: "Top-up successful",
    heading: "We added {amount} to your wallet",
    lead: "The balance is available now and pays your store's platform fees automatically.",
    balance: "Current wallet balance",
    previous: "Previous balance",
    reference: "Reference",
    method: "Payment method",
    date: "Date",
    details: "Transaction details",
    amount: "Top-up amount",
    fee: "Payment fee",
    paid: "Amount paid",
    viewWallet: "View wallet",
    topUpAgain: "Top up again",
    plan: {
      subject: "Your {plan} plan is on",
      preview: "We received {amount}. Your {plan} plan is on.",
      pill: "Payment successful",
      heading: "Your {plan} plan is on",
      lead: "We received {amount}. Your plan renews from your wallet balance, so top up before the renewal date.",
      amount: "Amount",
    },
    notYou: "Didn't make this top-up?",
    contactUs: "Contact us right away",
    methods: {
      kashier: "Online payment (Kashier)",
      paymob: "Online payment (Paymob)",
      card: "Card",
      wallet: "Mobile wallet",
      instapay: "InstaPay",
      bank_transfer: "Bank transfer",
      manual: "Added by Tallaby",
    },
  },
  sellerPayout: {
    subject: "{amount} was sent to your account",
    preview: "We sent your earnings.",
    eyebrow: "Payout sent",
    heading: "We sent {amount} to your account",
    lead: "It usually arrives within 1 to 3 business days.",
    leadPeriod:
      "Earnings for {period}. It usually arrives within 1 to 3 business days.",
    reference: "Payout number",
    account: "Account",
    date: "Date",
    details: "Earnings details",
    net: "Net payout",
    statement: "View statement",
    bankNote: "Bank details wrong?",
    bankLink: "Update them before the next payout",
  },
  sellerLowStock: {
    subject: "Alert: {count} products are running low",
    subjectOne: "Alert: a product is running low",
    preview:
      "{count} products are running low. Restock to avoid missing orders.",
    pill: "Low stock",
    heading: "{count} products are running low",
    headingOne: "A product is running low",
    lead: "When stock reaches zero the product can't be ordered. Restock to avoid missing orders.",
    remaining: "{count} left",
    outOfStock: "Out of stock",
    sold: "{count} sold this week",
    update: "Update stock",
    note: "You can change the alert threshold for each product from its page in the dashboard.",
  },
  sellerStoreCreated: {
    subject: "Your store is ready on Tallaby",
    preview: "Your store is created. Finish 4 steps to get your first order.",
    pill: "Store created",
    heading: "Congratulations, your store is ready",
    lead: "You created {storeName} on Tallaby. Finish the steps below to start receiving orders.",
    trial: "Your store is free for {days}. Top up your wallet once, from {min}, to keep it online after that. Your balance never expires.",
    trialDays: { one: "one day", two: "two days", few: "{n} days", many: "{n} days" },
    storeName: "Store name",
    storeLink: "Store link",
    stepsTitle: "Get started in 4 steps",
    done: "Done",
    steps: [
      ["Create your store", "Done"],
      ["Add your first product", "Photos, price and stock"],
      ["Set up shipping", "Choose couriers and delivery areas"],
      ["Set up payments", "Cash on delivery or online payment"],
    ],
    addProduct: "Add your first product",
    design: "Customise your store design",
    helpCenter: "Help center",
  },
  sellerSetupReminder: {
    day1: {
      subject: "Your store is waiting for you",
      preview: "{steps} left and you're ready for your first order.",
      pill: "Store not ready yet",
      heading: "Your store is waiting for you",
      lead: "Hi {name}, you started {storeName} on Tallaby. {steps} left and you're ready for your customers' first order.",
      cta: "Finish setting up your store",
    },
    day7: {
      subject: "Last reminder: your store is still waiting",
      preview:
        "Finish your store in minutes. The free plan has no monthly fee.",
      pill: "Last reminder",
      heading: "There's still time to finish your store",
      lead: "Hi {name}, {storeName} isn't ready yet. This is the last email we'll send you about setting it up.",
      cta: "Finish your store now",
    },
    stepsLeft: { one: "One step", two: "Two steps", many: "{n} steps" },
    stepsTitle: "What's left",
    done: "Done",
    steps: {
      product: ["Add your products", "Photos, prices and categories"],
      delivery: ["Set your delivery prices", "What delivery costs in each area"],
      theme: ["Choose your theme", "A ready design you can edit"],
      identity: ["Set your store identity", "Your logo, colours and fonts"],
      wallet: ["Top up your wallet", "Your first top-up keeps your store online"],
    },
    reasonsTitle: "Why finish now",
    reasons: {
      templates: [
        "Ready templates for your business",
        "Pick one and edit it, no code needed.",
      ],
      ai: [
        "Products with AI",
        "Snap a product photo and Tallaby writes the name and description in Arabic and English.",
      ],
      free: ["The free plan", "No monthly fee, only a small fee per order."],
    },
    freeWithFee: "No monthly fee, only {fee} per order.",
    footerReason:
      "You get this email because you opened a seller account on Tallaby and your store isn't set up yet.",
    optOut: "Stop these reminders",
  },
  sellerThemeRequest: {
    ready: {
      subject: "Your requested theme is ready",
      preview: "The theme you asked for is now in your Templates gallery.",
      pill: "Theme ready",
      heading: "Your theme is ready",
      lead: "We added the theme you asked for to the Templates gallery. Open it, preview it and use it on your store.",
      cta: "Open Templates",
    },
    declined: {
      subject: "About your theme request",
      preview: "We couldn't build the theme you asked for.",
      pill: "Request closed",
      heading: "We couldn't build this theme",
      lead: "Thank you for your request. We couldn't add this theme to the gallery. You can send a new request any time.",
      cta: "See your requests",
    },
    replyTitle: "Our reply",
    requestTitle: "Your request",
    requested: "Sent on",
    reference: "Reference",
  },
  sellerTallabyPay: {
    payoutPaid: {
      subject: "We sent your Tallaby Pay withdrawal: {amount}",
      preview: "{amount} is on its way to your account.",
      pill: "Withdrawal sent",
      heading: "Your withdrawal is on its way",
      lead: "We sent {amount} from your Tallaby Pay earnings to the account you chose.",
      cta: "Open Earnings",
    },
    payoutRejected: {
      subject: "Your Tallaby Pay withdrawal was declined",
      preview: "{amount} is back in your available earnings.",
      pill: "Withdrawal declined",
      heading: "We couldn't send this withdrawal",
      lead: "{amount} is back in your available earnings. Check the reason below, then send a new request.",
      cta: "Open Earnings",
    },
    kycRejected: {
      subject: "We couldn't verify your identity for Tallaby Pay",
      preview: "Send your details again to withdraw your earnings.",
      pill: "Not verified",
      heading: "We couldn't verify your identity",
      lead: "To withdraw Tallaby Pay earnings, your legal name and ID must match. Check the reason below and send your details again.",
      cta: "Send my details again",
    },
    amount: "Amount",
    store: "Store",
    reference: "Transfer reference",
    date: "Date",
    reasonTitle: "Reason",
  },
};

export const transactionalAr: TransactionalCopy = {
  kit: {
    forSellers: "للبائعين",
    order: "طلب",
    progress: ["تم التأكيد", "تم الشحن", "جاري التوصيل", "تم التوصيل"],
    needHelp: "تحتاج مساعدة؟",
    replyOrWrite: "رُد على هذه الرسالة أو راسلنا على",
    sentTo: "أُرسلت هذه الرسالة إلى",
    poweredBy: "يعمل على طلبي",
    followUs: "تابع طلبي",
    communityTitle: "انضم لمجتمع طلبي",
    communityText: "جروب فيسبوك للتجار. اسأل أي سؤال واطلب المساعدة من فريق طلبي والتجار.",
    communityCta: "انضم للجروب",
    sellerReason: "تصلك هذه الرسالة لأنك تبيع على طلبي.",
    sellerHelp: "تحتاج مساعدة؟ راسلنا على",
    orWhatsApp: "أو تواصل معنا عبر",
    whatsapp: "واتساب",
    notificationSettings: "إعدادات الإشعارات",
    marketingReason: "تصلك هذه الرسالة لأنك تركت منتجات في سلتك.",
    unsubscribe: "إلغاء الاشتراك",
    qty: "الكمية {quantity}",
    seller: "البائع: {name}",
    sku: "رمز المنتج {sku}",
  },
  orderConfirmationV2: {
    title: "تم تأكيد طلبك {orderNumber}",
    preview: "استلمنا طلبك رقم {orderNumber} ونجهّزه الآن.",
    eyebrow: "تم تأكيد الطلب",
    heading: "شكرًا لطلبك يا {name}",
    lead: "استلمنا طلبك ونجهّزه الآن، وسنراسلك مرة أخرى عند شحنه.",
    arrivesBy: "يصل بحلول",
    track: "تتبّع طلبك",
    yourItems: "منتجاتك",
    codNote: "يُرجى تجهيز {total} لمندوب التوصيل.",
    depositNote:
      "هذا المتجر يطلب عربونًا {deposit} أولًا: ادفعه للمتجر من صفحة طلبك، ثم جهّز {remainder} لمندوب التوصيل. الطلبات التي لا يُدفع عربونها خلال 48 ساعة تُلغى.",
    help: "تحتاج مساعدة بخصوص هذا الطلب؟",
    helpTrack: "ويمكنك تتبّع طلبك في أي وقت من",
    footer: "رسالة تأكيد للطلب رقم {orderNumber}، أُرسلت إلى",
  },
  orderShipped: {
    subject: "تم شحن طلبك {orderNumber}",
    preview: "طلبك في الطريق إليك. التوصيل المتوقع {date}.",
    previewNoDate: "طلبك {orderNumber} في الطريق إليك.",
    eyebrow: "تم الشحن",
    heading: "طلبك في الطريق إليك",
    lead: "سلّمنا طلبك لشركة الشحن. يمكنك متابعة الشحنة لحظة بلحظة.",
    carrier: "شركة الشحن",
    tracking: "رقم التتبع",
    arrivesBy: "يصل بحلول",
    track: "تتبّع الشحنة",
    inShipment: "في هذه الشحنة",
    shippingAddress: "عنوان الشحن",
    payment: "الدفع",
    amountDue: "المبلغ المطلوب:",
  },
  orderReadyForPickup: {
    subject: "طلبك {orderNumber} جاهز للاستلام",
    previewNoDate: "يمكنك استلام طلبك {orderNumber} الآن.",
    eyebrow: "جاهز للاستلام",
    heading: "طلبك جاهز",
    lead: "يمكنك استلامه من المتجر. احتفظ برقم الطلب معك.",
    track: "عرض الطلب",
    inShipment: "طلبك",
    shippingAddress: "مكان الاستلام",
  },
  orderDelivered: {
    subject: "تم توصيل طلبك {orderNumber} · قيّم مشترياتك",
    preview: "وصل طلبك {orderNumber}. شاركنا رأيك في المنتج.",
    pill: "تم التوصيل",
    heading: "وصل طلبك، نتمنى أن ينال إعجابك",
    lead: "تم توصيل طلبك يوم {date}. رأيك يساعد المتسوقين الآخرين والبائعين على التحسّن.",
    question: "ما رأيك في المنتج؟",
    tapStars: "اضغط على عدد النجوم لكتابة تقييمك.",
    writeReview: "اكتب تقييمك",
    returnNote: "هناك مشكلة في المنتج؟ يمكنك",
    returnLink: "طلب إرجاع",
    returnNoteNoLink: "هناك مشكلة في المنتج؟ رُد على هذه الرسالة وسنساعدك.",
    returnWithin: "خلال {days} يومًا من الاستلام",
  },
  orderCancelled: {
    subject: "تم إلغاء طلبك {orderNumber}",
    preview: "تم إلغاء طلبك {orderNumber}.",
    pill: "تم الإلغاء",
    heading: "تم إلغاء طلبك",
    leadCustomer: "أُلغي الطلب رقم {orderNumber} بتاريخ {date} بناءً على طلبك.",
    leadSeller: "أُلغي الطلب رقم {orderNumber} بتاريخ {date} من قِبل البائع.",
    leadSystem: "أُلغي الطلب رقم {orderNumber} بتاريخ {date}.",
    reason: "السبب: {reason}",
    codNote: "بما أن الدفع عند الاستلام، لن يتم تحصيل أي مبلغ منك.",
    refundNote:
      "سيتم رد أي مبلغ دفعته ({amount})، وسنراسلك عند إتمام الاسترداد.",
    items: "المنتجات الملغاة",
    shopAgain: "تسوّق مرة أخرى",
  },
  refundIssued: {
    subject: "تم رد {amount} لطلبك {orderNumber}",
    preview: "تم رد {amount} إليك.",
    eyebrow: "تم الاسترداد",
    heading: "أعدنا لك {amount}",
    lead: "تمت الموافقة على استرداد طلبك رقم {orderNumber}.",
    amount: "المبلغ",
    method: "الطريقة",
    date: "التاريخ",
    walletNote: "رصيد المحفظة متاح الآن ويمكنك استخدامه في طلبك القادم.",
    viewWallet: "عرض المحفظة",
    viewOrder: "عرض الطلب",
    refundedItems: "المنتجات المستردة",
    reason: "السبب: {reason}",
    itemsValue: "قيمة المنتجات",
    shipping: "رسوم الشحن",
    shippingNotRefunded: "غير مستردة",
    total: "إجمالي الاسترداد",
    methods: {
      wallet: "محفظة طلبي",
      original: "وسيلة الدفع الأصلية",
      manual: "تحويل بنكي",
    },
  },
  abandonedCart: {
    subject: "نسيت شيئًا في سلتك",
    reminderSubject: "طلبك من {store} لم يكتمل بعد",
    preview: "منتجاتك ما زالت في انتظارك.",
    previewCoupon:
      "منتجاتك ما زالت في انتظارك. استخدم كود {code} لخصم {discount}.",
    eyebrow: "سلتك في انتظارك",
    heading: "نسيت شيئًا في سلتك؟",
    lead: "احتفظنا لك بالمنتجات التي اخترتها. يمكنك العودة إلى سلتك وإكمال طلبك.",
    subtotal: "المجموع الفرعي",
    discount: "خصم {code}",
    totalAfter: "الإجمالي بعد الخصم",
    total: "الإجمالي",
    coupon: "خصم {discount} بكود",
    couponUntil: "حتى {date}",
    complete: "أكمل الطلب",
  },
  backInStock: {
    subject: "{product} رجع تاني",
    preview: "المنتج اللي طلبت نبلغك بيه متوفر دلوقتي في {store}.",
    eyebrow: "رجع المخزون",
    heading: "رجع تاني!",
    lead: "طلبت مننا نبلغك أول ما المنتج ده يرجع. هو متوفر دلوقتي في {store}، بس الكمية محدودة، فاطلبه بسرعة.",
    shop: "اطلب دلوقتي",
    reason: "وصلك الإيميل ده لأنك طلبت نبلغك لما المنتج ده يرجع.",
    unsubscribe: "إيقاف التنبيهات دي",
  },
  storeCampaign: {
    shop: "تسوّق دلوقتي",
    viewProduct: "شوف المنتج",
    reason:
      "وصلك الإيميل ده لأنك طلبت قبل كده من {store} أو اشتركت في النشرة بتاعته.",
    unsubscribe: "إلغاء الاشتراك",
    testBanner: "إيميل تجربة: وصلك إنت بس.",
    testSubject: "[تجربة] {subject}",
    couponLabel: "كود الخصم",
    was: "كان",
    phone: "الهاتف",
    whatsapp: "واتساب",
  },
  winback: {
    subject: "وحشتنا في {store}",
    body: "بقالك فترة مطلبتش مننا، وعندنا حاجات جديدة هتعجبك.\n\nبص على الجديد في {store}، مستنيينك!",
    shop: "شوف الجديد",
    reason: "وصلك الإيميل ده لأنك طلبت من {store} قبل كده.",
  },
  welcomeVerify: {
    subject: "أهلًا بك في طلبي · أكّد بريدك الإلكتروني",
    preview: "أكّد بريدك الإلكتروني لتفعيل حسابك في طلبي.",
    eyebrow: "مرحبًا بك",
    heading: "أهلًا بك في طلبي يا {name}",
    headingNoName: "أهلًا بك في طلبي",
    lead: "أكّد بريدك الإلكتروني لتفعيل حسابك والبدء في التسوق.",
    confirm: "تأكيد البريد الإلكتروني",
    linkNote: "الرابط صالح لفترة محدودة ويمكن استخدامه مرة واحدة فقط.",
    fallback: "الزر لا يعمل؟ انسخ هذا الرابط في المتصفح:",
    ignore: "لم تنشئ حسابًا على طلبي؟ يمكنك تجاهل هذه الرسالة بأمان.",
  },
  passwordReset: {
    subject: "إعادة تعيين كلمة المرور",
    preview: "طلبت إعادة تعيين كلمة المرور.",
    eyebrow: "أمان الحساب",
    heading: "إعادة تعيين كلمة المرور",
    lead: "تلقّينا طلبًا لإعادة تعيين كلمة المرور لحسابك. اضغط على الزر لاختيار كلمة مرور جديدة.",
    cta: "تعيين كلمة مرور جديدة",
    linkNote: "الرابط صالح لفترة محدودة ويمكن استخدامه مرة واحدة فقط.",
    fallback: "الزر لا يعمل؟ انسخ هذا الرابط في المتصفح:",
    ignore: "لم تطلب ذلك؟ تجاهل هذه الرسالة وستبقى كلمة مرورك كما هي.",
  },
  sellerNewOrder: {
    subject: "طلب جديد {orderNumber} · {total}",
    preview: "طلب جديد رقم {orderNumber} بقيمة {total}، {payment}.",
    pill: "طلب جديد",
    from: "لديك طلب جديد من",
    orderLabel: "طلب رقم",
    meta: "{date} · {items}",
    oneItem: "منتج واحد",
    items: "{count} منتجات",
    shipBy: "اشحن قبل {date}.",
    shipByNote: "الشحن السريع يحافظ على تقييمك كبائع.",
    promised: "وُعد العميل بالتوصيل بحلول {date}.",
    prepare: "جهّز الطلب",
    invoice: "طباعة إيصال التغليف",
    toPack: "منتجات للتغليف",
    subtotal: "المجموع الفرعي",
    shipping: "الشحن (يدفعه العميل)",
    toCollect: "المبلغ المطلوب تحصيله",
    orderTotal: "إجمالي الطلب",
    shipTo: "الشحن إلى",
    payment: "الدفع",
    help: "لا تستطيع تنفيذ هذا الطلب؟",
    helpCancel: "ألغِه من لوحة التحكم",
    helpQuestions: "ليصل إشعار للعميل فورًا. لديك أسئلة؟ راسلنا على",
  },
  sellerOrderCancelled: {
    subject: "أُلغي الطلب {orderNumber}",
    preview: "أُلغي الطلب {orderNumber}. لا تقم بشحنه.",
    pill: "تم الإلغاء",
    headingCustomer: "ألغى العميل الطلب",
    headingOther: "تم إلغاء الطلب",
    lead: "أُلغي الطلب رقم {orderNumber} بتاريخ {date}.",
    dontShip: "لا تقم بشحن هذا الطلب.",
    dontShipNote: "إذا سلّمته لمندوب الشحن بالفعل، اطلب إرجاعه.",
    reason: "السبب",
    value: "القيمة",
    stock: "المخزون",
    stockRestored: "أُعيد تلقائيًا",
    stockUnchanged: "لم يتغير",
    items: "المنتجات",
    viewOrder: "عرض الطلب",
  },
  sellerWalletTopUp: {
    subject: "تم شحن محفظتك بمبلغ {amount}",
    preview: "تمت إضافة {amount} إلى محفظتك. رصيدك الحالي {balance}.",
    pill: "تم الشحن بنجاح",
    heading: "أضفنا {amount} إلى محفظتك",
    lead: "الرصيد متاح الآن ويُستخدم تلقائيًا لدفع رسوم المنصة في متجرك.",
    balance: "رصيد المحفظة الحالي",
    previous: "الرصيد السابق",
    reference: "رقم العملية",
    method: "طريقة الدفع",
    date: "التاريخ",
    details: "تفاصيل العملية",
    amount: "مبلغ الشحن",
    fee: "رسوم الدفع",
    paid: "المبلغ المدفوع",
    viewWallet: "عرض المحفظة",
    topUpAgain: "شحن مرة أخرى",
    plan: {
      subject: "باقة {plan} مفعّلة الآن",
      preview: "استلمنا {amount}، وباقة {plan} مفعّلة الآن.",
      pill: "تم الدفع بنجاح",
      heading: "باقة {plan} مفعّلة الآن",
      lead: "استلمنا {amount}. تتجدد باقتك من رصيد محفظتك، فاشحنها قبل موعد التجديد.",
      amount: "المبلغ",
    },
    notYou: "لم تقم بهذه العملية؟",
    contactUs: "تواصل معنا فورًا",
    methods: {
      kashier: "دفع إلكتروني عبر Kashier",
      paymob: "دفع إلكتروني عبر Paymob",
      card: "بطاقة",
      wallet: "محفظة إلكترونية",
      instapay: "إنستاباي",
      bank_transfer: "تحويل بنكي",
      manual: "أضافها فريق طلبي",
    },
  },
  sellerPayout: {
    subject: "تم تحويل {amount} إلى حسابك",
    preview: "أرسلنا أرباحك.",
    eyebrow: "تم تحويل الأرباح",
    heading: "أرسلنا {amount} إلى حسابك",
    lead: "يصل المبلغ عادةً خلال 1 إلى 3 أيام عمل.",
    leadPeriod:
      "أرباح الفترة {period}. يصل المبلغ عادةً خلال 1 إلى 3 أيام عمل.",
    reference: "رقم التحويل",
    account: "الحساب",
    date: "التاريخ",
    details: "تفاصيل الأرباح",
    net: "صافي التحويل",
    statement: "عرض كشف الحساب",
    bankNote: "هل البيانات البنكية غير صحيحة؟",
    bankLink: "حدّثها قبل التحويل القادم",
  },
  sellerLowStock: {
    subject: "تنبيه: {count} منتجات أوشكت على النفاد",
    subjectOne: "تنبيه: منتج أوشك على النفاد",
    preview:
      "{count} منتجات أوشكت على النفاد. أعد التخزين لتجنب فقدان الطلبات.",
    pill: "مخزون منخفض",
    heading: "{count} منتجات أوشكت على النفاد",
    headingOne: "منتج أوشك على النفاد",
    lead: "عندما يصل المخزون إلى صفر لا يمكن طلب المنتج. أعد التخزين لتجنّب فقدان الطلبات.",
    remaining: "{count} متبقي",
    outOfStock: "نفد المخزون",
    sold: "بيع {count} هذا الأسبوع",
    update: "تحديث المخزون",
    note: "يمكنك تغيير حد التنبيه لكل منتج من صفحة المنتج في لوحة التحكم.",
  },
  sellerStoreCreated: {
    subject: "متجرك جاهز على طلبي",
    preview: "تم إنشاء متجرك. أكمل 4 خطوات لاستقبال أول طلب.",
    pill: "تم إنشاء المتجر",
    heading: "مبروك، متجرك جاهز",
    lead: "أنشأت {storeName} على طلبي بنجاح. أكمل الخطوات التالية لتبدأ باستقبال الطلبات.",
    trial: "متجرك مجاني لمدة {days}. اشحن محفظتك مرة واحدة، ابتداءً من {min}، ليستمر بعدها. رصيدك لا تنتهي صلاحيته.",
    trialDays: { one: "يوم واحد", two: "يومين", few: "{n} أيام", many: "{n} يومًا" },
    storeName: "اسم المتجر",
    storeLink: "رابط المتجر",
    stepsTitle: "ابدأ في 4 خطوات",
    done: "تم",
    steps: [
      ["إنشاء المتجر", "تم"],
      ["أضف أول منتج", "الصور والسعر والمخزون"],
      ["فعّل الشحن", "اختر شركات الشحن ومناطق التوصيل"],
      ["فعّل طرق الدفع", "الدفع عند الاستلام أو الدفع الإلكتروني"],
    ],
    addProduct: "أضف أول منتج",
    design: "خصّص تصميم المتجر",
    helpCenter: "مركز المساعدة",
  },
  sellerSetupReminder: {
    day1: {
      subject: "متجرك مستني يكمل",
      preview: "فاضل {steps} وتبقى جاهز تستقبل أول طلب.",
      pill: "متجرك لسه مكملش",
      heading: "متجرك مستني يكمل",
      lead: "أهلاً {name}، إنت بدأت تجهّز {storeName} على طلبي. فاضل {steps} وتبقى جاهز تستقبل أول طلب من عملائك.",
      cta: "كمّل تجهيز متجرك",
    },
    day7: {
      subject: "آخر تذكير: متجرك لسه مستنيك",
      preview: "كمّل متجرك في دقايق، والباقة المجانية من غير اشتراك شهري.",
      pill: "آخر تذكير",
      heading: "لسه فيه وقت تكمّل متجرك",
      lead: "أهلاً {name}، {storeName} لسه مكملش. ده آخر إيميل هنبعتهولك عن تجهيز المتجر.",
      cta: "كمّل متجرك دلوقتي",
    },
    stepsLeft: { one: "خطوة واحدة", two: "خطوتين", many: "{n} خطوات" },
    stepsTitle: "اللي فاضل",
    done: "تم",
    steps: {
      product: ["ضيف منتجاتك وأقسامها", "الصور والسعر وقسم كل منتج"],
      delivery: ["حدّد أسعار الشحن", "سعر التوصيل لكل منطقة"],
      theme: ["اختار ثيم متجرك", "تصميم جاهز تعدّل عليه براحتك"],
      identity: ["جهّز هوية متجرك", "اللوجو والألوان والخطوط"],
      wallet: ["اشحن محفظتك", "أول شحنة ومتجرك يفضل شغال"],
    },
    reasonsTitle: "ليه تكمّل دلوقتي",
    reasons: {
      templates: [
        "قوالب جاهزة لنشاطك",
        "اختار قالب وعدّل عليه، من غير أي كود.",
      ],
      ai: [
        "منتجاتك بالذكاء الاصطناعي",
        "صوّر المنتج وطلبي يكتبلك الاسم والوصف بالعربي والإنجليزي.",
      ],
      free: [
        "الباقة المجانية",
        "من غير اشتراك شهري، ورسوم بسيطة على كل طلب بس.",
      ],
    },
    freeWithFee: "من غير اشتراك شهري، وعلى كل طلب {fee} بس.",
    footerReason:
      "وصلك الإيميل ده لأنك فتحت حساب تاجر على طلبي ولسه متجرك مكملش.",
    optOut: "مش عايز تذكيرات تاني",
  },
  sellerThemeRequest: {
    ready: {
      subject: "القالب الذي طلبته أصبح جاهزًا",
      preview: "أضفنا القالب الذي طلبته إلى معرض الثيمات.",
      pill: "القالب جاهز",
      heading: "قالبك جاهز",
      lead: "أضفنا القالب الذي طلبته إلى معرض الثيمات. افتحه واستعرضه ثم استخدمه في متجرك.",
      cta: "افتح الثيمات",
    },
    declined: {
      subject: "بخصوص طلب القالب",
      preview: "لم نتمكن من تنفيذ القالب الذي طلبته.",
      pill: "تم إغلاق الطلب",
      heading: "لم نتمكن من تنفيذ هذا القالب",
      lead: "شكرًا لطلبك. لم نتمكن من إضافة هذا القالب إلى المعرض، ويمكنك إرسال طلب جديد في أي وقت.",
      cta: "اعرض طلباتك",
    },
    replyTitle: "ردّنا",
    requestTitle: "طلبك",
    requested: "تاريخ الإرسال",
    reference: "الرابط المرجعي",
  },
  sellerTallabyPay: {
    payoutPaid: {
      subject: "حوّلنا لك سحب طلبي باي: {amount}",
      preview: "المبلغ {amount} في الطريق إلى حسابك.",
      pill: "تم التحويل",
      heading: "سحبك في الطريق إليك",
      lead: "حوّلنا {amount} من أرباح طلبي باي إلى الحساب الذي اخترته.",
      cta: "افتح الأرباح",
    },
    payoutRejected: {
      subject: "لم نتمكن من تنفيذ سحب طلبي باي",
      preview: "عاد المبلغ {amount} إلى أرباحك المتاحة.",
      pill: "تم رفض السحب",
      heading: "لم نتمكن من تحويل هذا السحب",
      lead: "عاد المبلغ {amount} إلى أرباحك المتاحة. اطلع على السبب بالأسفل، ثم أرسل طلبًا جديدًا.",
      cta: "افتح الأرباح",
    },
    kycRejected: {
      subject: "لم نتمكن من التحقق من هويتك في طلبي باي",
      preview: "أرسل بياناتك مرة أخرى لسحب أرباحك.",
      pill: "لم يتم التحقق",
      heading: "لم نتمكن من التحقق من هويتك",
      lead: "لسحب أرباح طلبي باي، يجب أن يطابق اسمك القانوني بيانات هويتك. اطلع على السبب بالأسفل وأرسل بياناتك مرة أخرى.",
      cta: "أرسل بياناتي مرة أخرى",
    },
    amount: "المبلغ",
    store: "المتجر",
    reference: "رقم التحويل",
    date: "التاريخ",
    reasonTitle: "السبب",
  },
};
