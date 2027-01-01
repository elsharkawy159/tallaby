import type { ReadyCode } from "../dto/chat.dto";
import { wordsOf } from "./words.lib";

/** Messages code can answer: free, instant, and never wrong. Anything unsure goes to the AI. */

const set = (words: string) => new Set(words.split(" "));
const GREETING = set("السلام سلام عليكم وعليكم ورحمه الله وبركاته اهلا هاي هلا مرحبا صباح مساء الخير النور ازيك ازيكم ازيكو عامل عاملين ايه يا جماعه hi hello hey good morning evening salam alo الو");
const THANKS = set("شكرا متشكر متشكره شكر تسلم تسلمي تسلموا ميرسي تمام اوك اوكي ok okay thanks thank you thx merci جدا كتير الله يخليك حبيبي so much very");

const ORDER = /(?:^| )(?:طلبي|طلبيتي|اوردري|الاوردر بتاعي|الطلب بتاعي|شحنتي|رقم الطلب|رقم الاوردر|my order|order number|track order|orderi)(?: |$)/;
const HUMAN = /(?:اكلم|كلمني|اتكلم مع|حولني)[^؟]{0,12}(?:حد|موظف|انسان|شخص|خدمه العملاء|مندوب)(?: |$)|(?:عايز|عاوز|عايزه|عاوزه) (?:موظف|خدمه العملاء|مندوب)(?: |$)|(?:talk|speak|chat) (?:to|with) (?:a |an |some)?(?:human|person|agent|one|someone|support)/;
const CONTACT = /(?:رقمكم|رقمكو|تليفونكم|تليفونكو|واتسابكم|رقم الواتس|رقم المحل|رقم التليفون|عنوانكم|عنوانكو|مكانكم|مكانكو|عنوان المحل|اتواصل معاكم|contact you|phone number|whatsapp number|your address|your whatsapp)/;

const CONTACT_MAX_WORDS = 7;

export function sortMessage(text: string): ReadyCode | null {
  const words = wordsOf(text);
  if (!words.length) return "unclear";
  if (words.every((word) => GREETING.has(word))) return "greeting";
  if (words.every((word) => THANKS.has(word))) return "thanks";
  const line = words.join(" ");
  if (HUMAN.test(line)) return "human";
  if (ORDER.test(line)) return "order_status";
  if (words.length <= CONTACT_MAX_WORDS && CONTACT.test(line)) return "contact";
  return null;
}
