/**
 * The tracking category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/tracking.md`): the six tree designs of
 * `designs/tracking/` as presets of one kit section, `order-help`. Entry ids
 * are the design ids.
 *
 * No section can read an order, so no preset shows or promises an order's
 * status: shoppers go to their orders page (`/profile/orders`), the store's
 * own WhatsApp or one of the store's forms (`returns`, `feedback`, bound to
 * the store's form of that kind on insert). Copy states no time, window,
 * return period, pickup or free service (the trees' "14 days", "1–3 days",
 * "within 2 days" and "we swap it for free" are gone): those are the seller's
 * facts, typed in the `note` settings if true.
 */
import { orderHelp } from "../../sections/order-help";
import { bi } from "../../snippets/i18n";
import type { KitBlock, KitSettings } from "../../compose";
import type { LibraryEntry } from "../types";

type T = [string, string];
const item = (icon: string, title: T, text?: T, message?: T): KitBlock => ({
  type: "item", settings: { icon, title: bi(...title), ...(text && { text: bi(...text) }), ...(message && { message: bi(...message) }) },
});

const BASE: KitSettings = { tone: "page", link: "/profile/orders" };
const ORDER_WORDS = ["order tracking", "track order", "my order", "تتبع الطلب", "تتبع", "طلبي", "الطلب"];
const words = (...more: string[]): readonly string[] => [...ORDER_WORDS, ...more];

const entry = (id: string, name: T, settings: KitSettings, blocks: KitBlock[], keywords: readonly string[]): LibraryEntry => ({
  id, category: "tracking", kit: "order-help", name: bi(...name), make: () => orderHelp(), settings: { ...BASE, ...settings }, blocks, keywords,
});

export const TRACKING_ENTRIES: readonly LibraryEntry[] = [
  entry("track-ask", ["فين طلبي؟", "Where is my order?"],
    {
      layout: "ask", heading: bi("أين طلبي؟", "Where is my order?"),
      line: bi("إذا كان لديك حساب، ستجد حالة طلبك في صفحة طلباتي. وإذا طلبت بدون حساب، راسلنا برقم الطلب على واتساب.", "Signed in? Your order's status is on your orders page. Ordered as a guest? Send us your order number on WhatsApp."),
      button: bi("عرض طلباتي", "See my orders"), button_2: bi("اسأل عن طلبي على واتساب", "Ask about my order on WhatsApp"),
      message: bi("أين طلبي؟ رقم الطلب: ", "Where is my order? Order number: "),
      note: bi("رقم الطلب موجود في رسالة تأكيد الطلب.", "Your order number is in the order confirmation message."),
    },
    [], words("where is my order", "order status", "فين طلبي", "حالة الطلب")),
  entry("track-steps", ["مراحل الطلب", "Order stages"],
    {
      layout: "stages", eyebrow: bi("حالة الطلب", "Order status"), heading: bi("كيف يسير طلبك؟", "How your order moves"),
      button: bi("تابع طلباتي", "Follow my orders"),
    },
    [
      item("check", ["تأكيد الطلب", "Confirmed"], ["نتواصل معك لتأكيد الطلب والعنوان.", "We contact you to confirm the order and address."]),
      item("package", ["تجهيز الطلب", "Packed"], ["نجهّز المنتجات ونغلّفها بعناية.", "We get your items ready and pack them with care."]),
      item("truck", ["مع المندوب", "With the courier"], ["الطلب في الطريق إليك.", "Your order is on its way to you."]),
      item("pin", ["وصل الطلب", "Delivered"], ["إذا واجهت أي مشكلة، تواصل معنا.", "Any problem, contact us."]),
    ],
    words("order stages", "delivery stages", "مراحل الطلب", "مراحل التوصيل")),
  entry("track-returns", ["طلب استرجاع", "Return request"],
    {
      layout: "returns", heading: bi("أرجع منتجًا أو استبدله", "Return or exchange an item"),
      line: bi("أخبرنا بما تريد إرجاعه أو استبداله، وسنرد عليك.", "Tell us what you want to return or exchange, and we will reply."),
      button_2: bi("أرسل الطلب على واتساب", "Send your request on WhatsApp"),
      message: bi("أريد إرجاع أو استبدال منتج. رقم الطلب: ", "I want to return or exchange an item. Order number: "), form: "returns",
    },
    [
      item("chat", ["أرسل لنا الطلب", "Send us a request"], ["اكتب رقم الطلب والمنتج والسبب.", "Give us your order number, the item and the reason."]),
      item("check", ["نراجع الطلب", "We review it"], ["نتواصل معك لنتفق على الخطوة التالية.", "We contact you to agree on the next step."]),
      item("package", ["أرسل المنتج", "Send the item back"], ["بالطريقة التي نتفق عليها معك.", "The way we agree with you."]),
    ],
    words("returns", "return request", "exchange", "refund", "استرجاع", "استبدال", "مرتجع")),
  entry("track-reschedule", ["غيّر موعد التوصيل", "Change the delivery time"],
    {
      layout: "reschedule", heading: bi("لن تكون موجودًا؟", "Won't be home?"),
      line: bi("راسلنا قبل خروج المندوب لنتفق على موعد يناسبك.", "Message us before the courier sets off and we will agree a time that suits you."),
      items_title: bi("مواعيد التوصيل لدينا", "Our delivery windows"),
      button_2: bi("غيّر الموعد على واتساب", "Change the time on WhatsApp"),
      message: bi("أريد تغيير موعد توصيل طلبي. رقم الطلب: ", "I need to change my delivery time. Order number: "),
    },
    [], words("reschedule", "delivery time", "delivery windows", "موعد التوصيل", "معاد التوصيل", "تغيير الموعد")),
  entry("track-rate", ["وصل! قيّمنا", "Delivered, rate us"],
    {
      layout: "rate", heading: bi("وصل طلبك!", "Your order arrived!"),
      line: bi("كيف كانت تجربتك؟ رأيك يهمنا.", "How was everything? Your opinion helps us."),
      button_2: bi("أرسل رأيك على واتساب", "Send your opinion on WhatsApp"), form: "feedback",
    },
    [], words("delivered", "feedback", "rate us", "rating", "تقييم", "رأيك", "قيمنا")),
  entry("track-problem", ["مشكلة في الطلب", "Order problem"],
    {
      layout: "problems", heading: bi("هل توجد مشكلة؟", "Something wrong?"),
      line: bi("اختر المشكلة وسنكمل معك على واتساب. أضف رقم الطلب إلى الرسالة.", "Pick the issue and we will take it from there on WhatsApp. Add your order number to the message."),
    },
    [
      item("clock", ["تأخر الطلب", "It is late"], ["تجاوز الموعد المتوقع", "Past the expected time"], ["طلبي تأخر. رقم الطلب: ", "My order is late. Order number: "]),
      item("package", ["وصل تالفًا", "It arrived damaged"], ["صوّر العلبة والمنتج", "Take a photo of the box and item"], ["طلبي وصل تالفًا. رقم الطلب: ", "My order arrived damaged. Order number: "]),
      item("rotate", ["وصلني منتج خاطئ", "Wrong item"], ["أخبرنا بما وصلك", "Tell us what you received"], ["وصلني منتج خاطئ. رقم الطلب: ", "I received the wrong item. Order number: "]),
      item("search", ["ينقص الطلب منتج", "Something is missing"], ["أخبرنا بما ينقص", "Tell us what is missing"], ["ينقص طلبي منتج. رقم الطلب: ", "Something is missing from my order. Order number: "]),
    ],
    words("order problem", "late order", "damaged", "complaint", "مشكلة في الطلب", "متأخر", "شكوى", "تالف")),
];
