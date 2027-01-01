/** Words that say nothing about a product, normalised as `wordsOf` writes them. */
export const STOP_WORDS = new Set(
  `انا انت انتي انتو احنا هو هي هم ده دي دا دول كده كدا اللي الي في فى من علي عن مع بس لو او ولا يا هل ما مش لا اه ايوه ايوا طب طيب يعني كل اي ايه اية ايش شو ليه ازاي ازي كام بكام بكم كم سعر سعره سعرها السعر اسعار الاسعار تمن
  عايز عاوز عايزه عاوزه عايزة محتاج محتاجه حابب حابه ابغي ابي اريد نفسي ممكن لوسمحت سمحت فضلك عندك عندكو عندكم عندكوا موجود موجوده متوفر متوفره متاح متاحه فيه فيها منه منها ليها ليه له لها حاجه حاجة شي شيء نوع انواع تبيع تبيعوا بتبيع بتبيعوا بتبيعو اشوف شوف وريني قولي قوللي هات اجيب جيب اشتري شراء طلب اطلب مقاس مقاسات المقاس لون الوان اللون الوان حجم موديل موديلات منتج منتجات المنتجات احسن افضل حلو حلوه كويس كويسه مناسب مناسبه ينفع تنفع لسه تاني تانيه غير برضه كمان جدا اوي قوي النهارده دلوقتي امتي فين مين رجاء شكرا سلام عليكم اهلا صباح مساء الخير خير حضرتك جنيه جنيها ميزانيه ميزانيتي حدود تحت اقل اكتر اكثر فوق ارخص اغلي رخيص رخيصه غالي عرض عروض خصم خصومات تخفيض بين فرق الفرق قارن مقارنه ايهم انهي انهو
  ماعدا عدا except besides beside apart
  i im a an the is are am do does did you your have has had any some with for of to in on at and or not no yes me my we it its this that these those what which who how much many price cost cheap cheapest expensive best good want need looking show find buy get please can could would there available stock under below less than over more size sizes color colour colors compare between difference hi hello thanks product products something else other sell egp le pounds
  ana 3ayez 3ayz 3awez 3awz 3ayza 3andko 3andkom 3andokom fe fi feh el bkam bikam b kam eh aih mn men wla wala da di dy law momken s3r se3r mawgood mawgoda mesh msh 7aga keda ya`.split(/\s+/),
);

/** Everyday Arabic in Latin letters that no English sentence has. */
export const FRANCO_WORDS = new Set("ana enta enty ayez ayza awez awza andko andkom andokom bkam bikam kam el feh fein ezay ezzay leh eh mesh msh momken mawgood mawgoda gazma gezma shanta kotshy fostan tarha tawseel law sa7 aywa salam shokran".split(" "));

/** What shoppers call the same thing. Each line is one group, Arabic, English and Franco. */
export const SAME_WORDS: readonly string[][] = `
جزمه جزم حذاء احذيه شوز كوتشي كوتشيات سنيكرز shoe shoes sneaker sneakers gazma gezma kotshy
شنطه شنط حقيبه حقائب bag bags backpack handbag shanta
تيشرت تيشيرت تيشرتات tshirt tshirts tee tishirt
قميص قمصان shirt shirts amees
بنطلون بنطال بناطيل جينز pants trousers jeans bantalon
فستان فساتين dress dresses fostan
جاكيت جواكت سويتر هودي jacket hoodie sweater
طرحه طرح حجاب ايشارب scarf hijab tar7a
هدوم ملابس لبس clothes clothing hdoom
شمعه شموع شمع candle candles sham3a
ريحه رائحه روائح معطر عطر برفان scent scented perfume fragrance re7a
موبايل موبيل تليفون هاتف جوال mobile phone smartphone
سماعه سماعات هيدفون ايربودز headphone headphones earbuds earphones headset airpods sama3a sama3at
شاحن شواحن charger chargers sha7en
كابل كبل وصله cable
ساعه ساعات watch smartwatch sa3a
خلاط خلاطات blender 5alat khalat
قلايه قلايات fryer airfryer 2alaya
مكواه مكاوي iron
مروحه مراوح fan marwa7a
لمبه لمبات اباجوره اضاءه lamp light bulb
كوبايه كوبايات مج كوب mug cup
ترمس ترامس ثرمس حراري حراريه thermos flask thermal insulated termos
هديه هدايا gift gifts hdeya hadeya
رجالي راجل رجال شبابي men mens regaly
حريمي نسائي ستات بناتي women womens ladies 7areemy
اطفال طفل ولادي عيال بيبي kids kid baby children atfal
اسود سودا سوداء black eswed iswid soda
ابيض بيضا بيضاء white abyad
احمر حمرا حمراء red a7mar
ازرق زرقا زرقاء كحلي blue navy azra2
اخضر خضرا خضراء زيتي green a5dar
اصفر صفرا صفراء yellow asfar
بيج beige
رمادي رصاصي grey gray
وردي بمبي روز pink bamby
بني brown bonny`
  .trim()
  .split("\n")
  .map((line) => line.split(" "));

/** A question about the store itself. Normalised word starts. */
export const TOPIC_WORDS = {
  returns: "استرجاع استرداد ارجع ارجاع ترجيع ارجعه ارجعها مرتجع رجعت استبدال ابدل ابدله ابدلها تبديل اغير اغيره اغيرها ضمان مكسور مكسوره اتكسر اتكسرت تالف تالفه عيب معيوب return refund exchange replace warranty broken damaged defective rga3 arga3 trga3",
  delivery: "شحن بتشحن تشحن هتشحن بيشحن يشحن توصيل بتوصل توصلو توصلوا يوصل هيوصل بيوصل توصيلها مصاريف دليفري محافظ deliver shipping ship sh7n sha7n tawseel twseel tewsal",
  payment: "دفع ادفع الدفع كاش فيزا كارت انستاباي انستا فودافون تقسيط قسط اقساط محفظه تحويل عربون استلام pay payment cash visa card instapay vodafone installment cod deposit adfa3 daf3",
} as const;
