/**
 * Every manifest, in App Center order (by category, then the order sellers
 * most often need them). A new app: one file here + its line below.
 */
import aiAssistants from "./ai-assistants";
import developerApi from "./developer-api";
import coupons from "./coupons";
import automaticDiscounts from "./automatic-discounts";
import quantityOffers from "./quantity-offers";
import bundles from "./bundles";
import emailCampaigns from "./email-campaigns";
import cartRemindersEmail from "./cart-reminders-email";
import cartRemindersWhatsapp from "./cart-reminders-whatsapp";
import catalogShare from "./catalog-share";
import orderProtection from "./order-protection";
import missedOrders from "./missed-orders";
import minOrder from "./min-order";
import storeApp from "./store-app";
import languages from "./languages";
import shoppableGallery from "./shoppable-gallery";
import aramex from "./aramex";
import bosta from "./bosta";
import crossSell from "./cross-sell";
import customerNotifications from "./customer-notifications";
import downsell from "./downsell";
import easykash from "./easykash";
import googleAnalytics from "./google-analytics";
import googleSearchConsole from "./google-search-console";
import googleSheets from "./google-sheets";
import googleTagManager from "./google-tag-manager";
import jtExpress from "./jt-express";
import kashier from "./kashier";
import metaCapi from "./meta-capi";
import metaPixel from "./meta-pixel";
import moyasar from "./moyasar";
import mylerz from "./mylerz";
import paylink from "./paylink";
import paymob from "./paymob";
import paypal from "./paypal";
import paytabs from "./paytabs";
import xpay from "./xpay";
import fawaterak from "./fawaterak";
import myfatoorah from "./myfatoorah";
import opay from "./opay";
import priceRounding from "./price-rounding";
import productFeeds from "./product-feeds";
import qrCodes from "./qr-codes";
import removeBranding from "./remove-branding";
import salesPopup from "./sales-popup";
import shopifyImport from "./shopify-import";
import sizeChart from "./size-chart";
import sms from "./sms";
import snapchatPixel from "./snapchat-pixel";
import tabby from "./tabby";
import tallabyPay from "./tallaby-pay";
import tiktokPixel from "./tiktok-pixel";
import topLoader from "./top-loader";
import shipblu from "./shipblu";
import wassalha from "./wassalha";
import whatsapp from "./whatsapp";
import tallabyChat from "./tallaby-chat";
import whatsappButton from "./whatsapp-button";
import customers from "./customers";
import inventory from "./inventory";
import codDeposit from "./cod-deposit";
import reviews from "./reviews";
import tallabySouq from "./tallaby-souq";
import customDomain from "./custom-domain";
import customerRequirements from "./customer-requirements";
import newsletterSubscribers from "./newsletter-subscribers";
import forms from "./forms";
import blog from "./blog";
import checkoutForm from "./checkout-form";
import storeSeo from "./store-seo";
import freeShipping from "./free-shipping";
import deliveryRules from "./delivery-rules";
import ownRiders from "./own-riders";
import preOrder from "./pre-order";
import digitalProducts from "./digital-products";
import staff from "./staff";
import phoneAlerts from "./phone-alerts";
import storeVisits from "./store-visits";
import productImport from "./product-import";
import trustBadges from "./trust-badges";
import countdownBar from "./countdown-bar";
import labelPrinter from "./label-printer";
import seoAudit from "./seo-audit";
import orderRules from "./order-rules";

export const MANIFESTS = [
  aiAssistants,
  developerApi,
  tallabyChat,
  sizeChart,
  qrCodes,
  removeBranding,
  storeApp,
  languages,
  customDomain,
  customerRequirements,
  shoppableGallery,
  topLoader,
  whatsappButton,
  trustBadges,
  forms,
  blog,
  checkoutForm,
  storeSeo,
  digitalProducts,
  // Marketing tools (owner, 2026-11-27).
  downsell,
  crossSell,
  salesPopup,
  countdownBar,
  priceRounding,
  coupons,
  automaticDiscounts,
  quantityOffers,
  bundles,
  // Paid cart reminders (F-158, owner 2026-12-27).
  cartRemindersWhatsapp,
  cartRemindersEmail,
  emailCampaigns,
  newsletterSubscribers,
  reviews,
  tallabySouq,
  catalogShare,
  freeShipping,
  // Orders (owner, 2026-11-27).
  orderProtection,
  missedOrders,
  minOrder,
  customers,
  inventory,
  codDeposit,
  deliveryRules,
  preOrder,
  staff,
  phoneAlerts,
  ownRiders,
  labelPrinter,
  seoAudit,
  orderRules,
  metaPixel,
  googleAnalytics,
  googleTagManager,
  metaCapi,
  tiktokPixel,
  snapchatPixel,
  productFeeds,
  googleSearchConsole,
  storeVisits,
  bosta,
  shipblu,
  wassalha,
  mylerz,
  jtExpress,
  aramex,
  // Tallaby Pay first among the payment gateways (owner, 2026-11-18).
  tallabyPay,
  paymob,
  kashier,
  easykash,
  xpay,
  paytabs,
  fawaterak,
  myfatoorah,
  opay,
  moyasar,
  paylink,
  tabby,
  paypal,
  googleSheets,
  shopifyImport,
  productImport,
  customerNotifications,
  whatsapp,
  sms,
] as const;
