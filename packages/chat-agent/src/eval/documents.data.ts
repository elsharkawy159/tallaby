/** Five made-up documents, and questions about them: half in the other language. `has` is in the one piece that answers. */
export const DOCUMENTS = [
  {
    name: "returns.pdf",
    kind: "pdf",
    text: "سياسة الإرجاع والاستبدال\nيمكنك إرجاع المنتج خلال 14 يومًا من الاستلام بشرط أن يكون بحالته الأصلية.\nمصاريف الإرجاع على العميل إلا إذا كان المنتج معيبًا.\nيصل المبلغ المسترد إلى بطاقتك خلال 7 أيام عمل.\nالملابس الداخلية والعطور المفتوحة لا ترجع.",
  },
  {
    name: "warranty.docx",
    kind: "word",
    text: "Warranty terms\nAll kitchen machines have a two year guarantee against motor faults.\nThe guarantee does not cover broken glass or damage from water.\nBring the invoice and the machine to our service centre in Nasr City.\nRepairs take up to 10 working days.",
  },
  {
    name: "shipping.xlsx",
    kind: "sheet",
    text: "المنطقة: القاهرة والجيزة · السعر: 50 جنيه · المدة: يومان\nالمنطقة: الإسكندرية · السعر: 65 جنيه · المدة: 3 أيام\nالمنطقة: الصعيد · السعر: 90 جنيه · المدة: 5 أيام\nالشحن مجاني للطلبات فوق 1500 جنيه",
  },
  {
    name: "sizes.txt",
    kind: "text",
    text: "Size guide for shoes and shirts\nShoe size 42 is 26.5 cm long. If you are between two sizes, choose the larger one.\nShirt size M fits a chest of 96 to 101 cm. Shirt size L fits 102 to 107 cm.\nWash cotton shirts in cold water and never use a dryer.",
  },
  {
    name: "branches.pdf",
    kind: "pdf",
    text: "فروعنا ومواعيد العمل\nفرع مدينة نصر: شارع عباس العقاد، من 10 صباحًا إلى 10 مساءً.\nفرع المعادي: شارع 9، مغلق يوم الجمعة.\nيمكنك استلام طلبك من الفرع دون رسوم.\nنقبل الدفع نقدًا وفيزا ومحفظة فودافون كاش، والتقسيط على 6 أشهر.",
  },
] as const;

export const DOCUMENT_QUESTIONS: { text: string; has: string; other: boolean }[] = [
  { text: "ينفع ارجع المنتج بعد كام يوم؟", has: "14 يومًا", other: false },
  { text: "مين بيدفع مصاريف الارجاع؟", has: "مصاريف الإرجاع", other: false },
  { text: "How long until I get my money back?", has: "7 أيام عمل", other: true },
  { text: "Can I return an opened perfume?", has: "والعطور المفتوحة", other: true },
  { text: "is the blender under guarantee?", has: "two year guarantee", other: false },
  { text: "how long do repairs take?", has: "10 working days", other: false },
  { text: "الضمان كام سنة على الخلاط؟", has: "two year guarantee", other: true },
  { text: "لو الازاز اتكسر الضمان يغطيه؟", has: "broken glass", other: true },
  { text: "فين مركز الصيانة؟", has: "service centre", other: true },
  { text: "الشحن للاسكندرية بكام؟", has: "الإسكندرية", other: false },
  { text: "التوصيل للصعيد بياخد كام يوم؟", has: "الصعيد", other: false },
  { text: "How much is delivery to Alexandria?", has: "الإسكندرية", other: true },
  { text: "Do you have free shipping?", has: "الشحن مجاني", other: true },
  { text: "what chest does size M fit?", has: "Shirt size M", other: false },
  { text: "مقاس الجزمة 42 كام سنتي؟", has: "Shoe size 42", other: true },
  { text: "اغسل القميص القطن ازاي؟", has: "cold water", other: true },
  { text: "فرع المعادي فاتح يوم الجمعة؟", has: "فرع المعادي", other: false },
  { text: "ينفع ادفع فودافون كاش؟", has: "فودافون كاش", other: false },
  { text: "Can I pick up my order from the branch?", has: "استلام طلبك", other: true },
  { text: "Do you offer installments?", has: "والتقسيط", other: true },
];
