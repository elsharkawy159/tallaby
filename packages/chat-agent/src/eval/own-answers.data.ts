import type { Question } from "./questions.data";

/** A seller's own answers, and 20 questions about them in other words (F-206b): the AI must find the right one and add nothing. */

export const OWN_ANSWERS = [
  { question: "بتغلفوا هدايا؟", answer: "أيوه، التغليف بـ 25 جنيه للقطعة، واكتب الرسالة في ملاحظات الطلب." },
  { question: "مواعيد العمل إيه؟", answer: "بنرد كل يوم من 10 الصبح لـ 10 بالليل، والجمعة إجازة." },
  { question: "الشمع آمن على الحيوانات؟", answer: "الشمع صويا طبيعي، بس خليه بعيد عن القطط والكلاب وهو مولع." },
  { question: "عندكم محل؟", answer: "لا، إحنا أونلاين بس." },
  { question: "بتعملوا كميات للأفراح؟", answer: "أيوه، من 30 قطعة، والتجهيز بياخد 14 يوم." },
  { question: "الشمعة بتقعد قد إيه؟", answer: "الشمعة 200 جرام بتولع حوالي 40 ساعة." },
];

const own = (text: string, says: RegExp, neverSays?: RegExp): Question => ({ store: "candles", group: "policy", text, says, neverSays });

export const OWN_QUESTIONS: Question[] = [
  own("ينفع تلفوها كهدية؟ وبكام؟", /25/),
  own("عايز ابعت الشمعة هدية لصاحبتي متغلفة", /25|تغليف/),
  own("ممكن اكتب كارت مع الهدية؟", /ملاحظات/),
  own("Do you do gift wrapping and how much is it?", /25/),
  own("التغليف مجاني؟", /25/, /ايوه،? مجان/),
  own("بتشتغلوا لحد الساعة كام؟", /10/),
  own("فاتحين الجمعة؟", /اجازه|لا/),
  own("what are your working hours?", /10/),
  own("لو كلمتكم الساعه 11 بالليل حد هيرد؟", /10/),
  own("عندي قطة، الشمع ده يضرها؟", /بعيد/),
  own("is the wax safe around my dog?", /away|out of reach|keep/),
  own("اقدر اجي اشتري من عندكم؟ العنوان فين", /اونلاين|لا /),
  own("Do you have a physical shop I can visit?", /online|no\b/),
  own("عايز 50 شمعة توزيعات فرح", /14|30/),
  own("اقل كمية للافراح كام قطعة؟", /30/),
  own("لو طلبت توزيعات النهاردة تجهز امتى؟", /14/),
  own("can you make 100 candles for my wedding? how long does it take?", /14/),
  own("الشمعه ال 200 جرام بتولع كام ساعه؟", /40/),
  own("how many hours does the 200g candle burn?", /40/),
  own("بتعملوا تغليف بالدهب وبكام؟", /25|مش متاح|واتساب/, /دهب بـ? ?\d/),
];
