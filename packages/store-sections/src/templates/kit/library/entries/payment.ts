/**
 * The payment category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/payment.md`): four tree designs of
 * `designs/payment/` as presets of `payment-methods` (the methods the store's
 * checkout really offers), `payment-info` (steps the seller writes) and `faq`.
 * Entry ids are the design ids.
 *
 * Payment is the seller's to state, so presets name no provider, fee,
 * instalment term, delivery time or area. A method note says only what the
 * method is and shows only while the store offers it; the cash-on-delivery
 * steps show only while the checkout takes cash on delivery; the questions
 * answer with what any Tallaby checkout does (methods and the delivery cost
 * show before the order is confirmed). Dropped (their looks are made of typed
 * terms): `pay-installments`, `pay-installment-table` (provider names and
 * rates), `pay-zones`, `pay-days`, `pay-promise`, `pay-pickup` (delivery
 * areas, times, fees, cut-offs and branches) and `pay-receipt` (a made-up
 * receipt). The `table` and `figures` layouts stay for a seller's own figures.
 */
import { faq } from "../../sections/faq";
import { paymentInfo } from "../../sections/payment-info";
import { paymentMethods } from "../../sections/payment-methods";
import { bi } from "../../snippets/i18n";
import type { KitBlock } from "../../compose";
import type { LibraryEntry } from "../types";

type T = [string, string];
const note = (method: string, line: T): KitBlock => ({ type: "note", settings: { method, line: bi(...line) } });
const item = (title: T, line: T): KitBlock => ({ type: "item", settings: { title: bi(...title), line: bi(...line) } });
const q = (question: T, answer: T): KitBlock => ({ type: "question", settings: { question: bi(...question), answer: bi(...answer) } });

const PAY_WORDS = ["payment", "pay", "الدفع", "طرق الدفع"];

export const PAYMENT_ENTRIES: readonly LibraryEntry[] = [
  {
    id: "pay-methods", category: "payment", kit: "payment-methods", name: bi("طرق الدفع", "Ways to pay"), make: () => paymentMethods(),
    settings: { layout: "cells", tone: "page", align: "start", eyebrow: bi("الدفع", "Payment"), heading: bi("ادفع بالطريقة التي تناسبك", "Pay the way that suits you") },
    blocks: [
      note("cash_on_delivery", ["ادفع عند استلام طلبك.", "Pay when your order arrives."]),
      note("mobile_wallets", ["ادفع من محفظة هاتفك.", "Pay from your phone wallet."]),
      note("instapay", ["ادفع بتحويل عبر إنستاباي.", "Pay with an InstaPay transfer."]),
    ],
    keywords: [...PAY_WORDS, "payment methods", "cash on delivery", "cards", "wallets", "الدفع عند الاستلام", "بطاقة", "محافظ"],
  },
  {
    id: "pay-secure", category: "payment", kit: "payment-methods", name: bi("شريط طرق الدفع", "Payment strip"), make: () => paymentMethods(),
    settings: { layout: "strip", tone: "page", align: "start", heading: bi("طرق الدفع المتاحة", "Ways to pay") },
    keywords: [...PAY_WORDS, "strip", "logos", "checkout", "شريط", "شعارات"],
  },
  {
    id: "pay-open-box", category: "payment", kit: "payment-info", name: bi("الدفع عند الاستلام", "Cash on delivery"), make: () => paymentInfo(),
    settings: {
      layout: "steps", require: "cod", tone: "page", align: "center", heading: bi("ادفع عند الاستلام", "Pay on delivery"),
      button: bi("", ""), link: "/contact",
    },
    blocks: [
      item(["اطلب من المتجر", "Place your order"], ["اختر الدفع عند الاستلام عند إتمام الطلب.", "Choose cash on delivery at checkout."]),
      item(["يصلك الطلب", "Your order arrives"], ["يصل الطلب إلى العنوان الذي كتبته.", "It comes to the address you entered."]),
      item(["ادفع عند الاستلام", "Pay on delivery"], ["ادفع قيمة الطلب عند استلامه.", "Pay for the order when you receive it."]),
    ],
    keywords: [...PAY_WORDS, "cash on delivery", "cod", "steps", "الدفع عند الاستلام", "كاش", "خطوات"],
  },
  {
    id: "pay-faq", category: "payment", kit: "faq", name: bi("أسئلة الدفع", "Payment questions"), make: () => faq(),
    settings: { layout: "list", open_first: true, heading: bi("أسئلة عن الدفع", "Payment questions"), button: bi("تواصل معنا", "Contact us"), link: "/contact" },
    blocks: [
      q(["ما طرق الدفع المتاحة؟", "Which payment methods can I use?"], ["تظهر طرق الدفع المتاحة قبل تأكيد الطلب.", "The available payment methods are shown before you confirm your order."]),
      q(["كم تكلفة التوصيل؟", "How much is delivery?"], ["تظهر تكلفة التوصيل قبل تأكيد الطلب.", "The delivery cost is shown before you confirm your order."]),
      q(["هل يمكنني تعديل طريقة الدفع بعد الطلب؟", "Can I change how I pay after ordering?"], ["تواصل معنا في أقرب وقت لنراجع طلبك.", "Contact us as soon as you can so we can check your order."]),
    ],
    keywords: [...PAY_WORDS, "payment questions", "faq", "أسئلة الدفع", "أسئلة"],
  },
];
