/**
 * The watches pack (niche editions, ROADMAP F-90): an everyday watch shop,
 * "Daqiqa" (Arabic for "minute"), selling unbranded fashion watches and
 * generic smartwatches: men's, women's, smart and sport, classic and dress,
 * sixteen products in four categories of four. Honest materials: stainless
 * steel cases, Japanese-style quartz movements, mineral glass, leather,
 * mesh and silicone straps; the smartwatches are generic, with no brand.
 * Data only; the looks draw it.
 *
 * Packshots: the generated white-background set in the `library-media`
 * bucket (`editionPhoto("watches", <slug>)`), square, front view.
 *
 * Art-directed photos: Pexels, each checked by eye at 1500px, dials cropped
 * and read (2026-11-11): watches on wood, paper, satin and a watchmaker's
 * bench; no people, hands, wrists or other body parts, no brand names or
 * logos on dials, none used by a template or another pack, none twice.
 * Hero 190819 (wide: a steel chronograph on dark wood, no maker's name) and
 * 8327595 (tall, shown by no look: tweezers and a case knife on a white
 * bench, an open pocket watch out of focus).
 * Tiles: men's 34069486 (a steel watch with a speckled navy dial on a block
 * stand, window shadows on wood), women's 34833638 (a small rose-gold square
 * watch on a pearl bracelet among white petals), smart and sport 13610157 (a
 * rose-gold smartwatch with a sand strap, screen off, on a quilted cream
 * bag), classic and dress 5058216 (a white-dial watch on a brown leather
 * strap on an oak bench). Banner 437037 (a black smartwatch with a plain
 * analogue face on pale grey). Story 8327593 (an open pocket watch movement,
 * a case knife, a crystal and a spring-bar tool on a white bench; a stamp on
 * the knife is too small to read). About 8327579 (a
 * staking set and its punches on a worn wooden bench).
 *
 * Left out after the check (brand or maker's name on the dial unless
 * noted): 11732775 (Rhythm), 9640592 (Visetti), 31050003 (DW), 5659200,
 * 33168866 (Seiko), 8364554 and 8364549 (Lancer), 35989300 and 3829448 and
 * 13695978 (Fossil), 1697218, 20527951 (a flag logo), 33524465 (Casio),
 * 33806278, 128619 (Rodolphe), 5895627 (Rotate), 10345984, 16189380
 * (Titan), 5788857 (Leatherman), 1338587 (Michael Kors box), 33123551
 * (a crown logo on the box), 32339442 (lettering on the box), 8968349
 * (Paidu), 34150926, 34150929 and 34150930 (a polo logo on the sweater),
 * 29864943 (a lip tint label), 9969234 (a notebook cover), 1162519 (a
 * "Notes" cover), 3599101 (a book page), 5405624 (book text), 8327720
 * (handwriting), 4452383 (a tin label), 9713527, 13056976 and 8160609 (a
 * wrist or a hand), 5349810 and 11717815 (earbuds, a phone or a keyboard
 * with a maker's name). Already used by a template: 31406895, 39559134,
 * 18662969, 30707908, 13007642, 31406900, 37735294, 37735302, 29730990,
 * 3646165, 26626530, 30094119. Close to `saat`'s own box shoot (15019856),
 * so not used: 15019857, 15019859.
 *
 * Looks: `saat`, the niche's template (one template per niche, ROADMAP
 * F-90): its default content and demo are this pack, so the template and the
 * edition are one shop. It is the pack's only look (the accessories switch,
 * 2026-11-12, took `jewelry-luxe` off). Four products per category, so each
 * of `saat`'s two category rows is one full row of four; the six-category
 * plan for `saat` v3 was dropped with its v4 redesign. No `reviews`: a pack
 * holds no invented buyer quotes.
 *
 * Generated photos (2026-11-15, `docs/systems/editions-photos.md`, checked
 * by eye; `scene-<slot>` in the same bucket) replace the Pexels hero,
 * men's tile, banner, story and about. Still Pexels: the women's (34833638)
 * and smart (13610157) tiles and the classic tile (5058216), whose generated
 * files came back as a round picture on white (to be made again), and the
 * hero tall 8327595, drawn by no look.
 *
 * Saat v4 photos (2026-11-12, checked by eye): classic and dress tile
 * 5058216 (a white-dial watch on a brown strap on an oak bench, in place of
 * 1228514, a pink flat lay that fought the midnight and steel palette);
 * story 8327593 (an open pocket watch movement, a case knife, a crystal and
 * a spring-bar tool on the white bench, in place of 8327595, which moves to
 * the unused phone hero slot); campaign 437037 (the black smartwatch with an
 * analogue face, moved from the phone hero slot to `banner`). 5058216 and
 * 8327593 were saat v3's own photos and are used nowhere else now. Left
 * out: 1228517 (the blush banner, same reason as 1228514).
 */
import { L } from "../../../../designs/_kit";
import { demoStore, handle, pexels } from "../../../library-template";
import { editionPhoto } from "../../media";
import type { Edition } from "../../types";

const shot = (slug: string) => editionPhoto("watches", slug);
const scene = (slot: string) => editionPhoto("watches", `scene-${slot}`);
const search = (q: string) => `/products?search=${encodeURIComponent(q)}`;

/** Category tiles, 3:4, in the categories' order. */
const TILES = [
  scene("tile-1"), // a steel watch with a speckled navy dial on a steel block, window-blind shadows on oak
  pexels(34833638, 1200), // a small rose-gold square watch on a pearl bracelet among white petals
  pexels(13610157, 1200), // a rose-gold smartwatch with a sand strap on a quilted cream bag
  pexels(5058216, 1200), // a white-dial watch with rose-gold hands on a brown leather strap, on an oak bench
];

export const WATCHES: Edition = {
  niche: "watches",
  // `saat` first: the niche's template, built with this pack as its own content.
  looks: ["saat"],
  priceBand: { min: 600, max: 4500 },
  // Square packshots on pure white: a square white stage shows each watch whole, and every one reads as one shoot.
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff" },
  demo: demoStore({
    name: L("دقيقة", "Daqiqa"),
    description: L(
      "ساعات رجالية ونسائية وذكية من الستانلس ستيل بماكينة كوارتز.",
      "Men's, women's and smart watches in stainless steel with quartz movements.",
    ),
    categories: [
      ["mens", "ساعات رجالية", "Men's watches", TILES[0]!],
      ["womens", "ساعات نسائية", "Women's watches", TILES[1]!],
      ["smart-sport", "ساعات ذكية ورياضية", "Smart and sport", TILES[2]!],
      ["classic-dress", "كلاسيكية وللسهرات", "Classic and dress", TILES[3]!],
    ],
    // The navy steel watch sells most (it leads `saat`'s best sellers).
    products: [
      ["black-smartwatch-silicone-strap", "smart-sport", "ساعة سمارت سوداء بسوار سيليكون", "Black Smartwatch with Silicone Strap", shot("black-smartwatch-silicone-strap"), 1900, { rating: 4.6, sold90: 233 }],
      ["navy-dial-steel-watch", "mens", "ساعة ستيل بميناء كحلي", "Navy Dial Steel Watch", shot("navy-dial-steel-watch"), 1850, { isFeatured: true, rating: 4.8, sold90: 286 }],
      ["rose-gold-mesh-womens-watch", "womens", "ساعة نسائية بلون ذهبي وردي وسوار شبكي", "Rose Gold Mesh Women's Watch", shot("rose-gold-mesh-womens-watch"), 1350, { isFeatured: true, rating: 4.8, sold90: 241 }],
      ["brown-leather-chronograph", "classic-dress", "ساعة كرونوغراف بسوار جلد بني", "Brown Leather Chronograph", shot("brown-leather-chronograph"), 2450, { isFeatured: true, rating: 4.7, sold90: 147 }],
      ["black-mesh-minimal-watch", "mens", "ساعة سوداء بسيطة بسوار شبكي", "Black Mesh Minimal Watch", shot("black-mesh-minimal-watch"), 1450, { rating: 4.7, sold90: 198 }],
      ["silver-pearl-dial-womens-watch", "womens", "ساعة نسائية فضية بميناء صدفي", "Silver Mother-of-Pearl Dial Women's Watch", shot("silver-pearl-dial-womens-watch"), 1750, { rating: 4.8, sold90: 163 }],
      ["pink-smartwatch", "smart-sport", "ساعة سمارت وردية", "Pink Smartwatch", shot("pink-smartwatch"), 1900, { rating: 4.6, sold90: 187 }],
      ["gold-black-dial-leather-watch", "classic-dress", "ساعة ذهبية بميناء أسود وسوار جلد", "Gold Watch with Black Dial and Leather Strap", shot("gold-black-dial-leather-watch"), 1700, { rating: 4.7, sold90: 176 }],
      ["silver-steel-white-dial-watch", "mens", "ساعة ستيل فضية بميناء أبيض", "Silver Steel Watch with White Dial", shot("silver-steel-white-dial-watch"), 1650, { compareAtPrice: 1950, rating: 4.6, sold90: 174 }],
      ["gold-oval-womens-watch", "womens", "ساعة نسائية ذهبية بميناء بيضاوي", "Gold Oval Women's Watch", shot("gold-oval-womens-watch"), 1550, { compareAtPrice: 1800, rating: 4.7, sold90: 139 }],
      ["black-silicone-sport-watch", "smart-sport", "ساعة رياضية سوداء بسوار مطاطي", "Black Sport Watch with Rubber Strap", shot("black-silicone-sport-watch"), 1250, { rating: 4.5, sold90: 168 }],
      ["rose-gold-brown-leather-watch", "classic-dress", "ساعة بلون ذهبي وردي بسوار جلد بني", "Rose Gold Watch with Brown Leather Strap", shot("rose-gold-brown-leather-watch"), 1500, { rating: 4.6, sold90: 131 }],
      ["two-tone-steel-watch", "mens", "ساعة ستيل بالفضي والذهبي", "Two-Tone Steel Watch", shot("two-tone-steel-watch"), 2100, { rating: 4.6, sold90: 121 }],
      ["burgundy-leather-womens-watch", "womens", "ساعة نسائية بسوار جلد خمري", "Burgundy Leather Women's Watch", shot("burgundy-leather-womens-watch"), 1150, { rating: 4.5, sold90: 152 }],
      ["silver-smartwatch-mesh-strap", "smart-sport", "ساعة سمارت دائرية فضية بسوار شبكي", "Round Silver Smartwatch with Mesh Strap", shot("silver-smartwatch-mesh-strap"), 2600, { compareAtPrice: 2950, rating: 4.5, sold90: 112 }],
      ["white-ceramic-womens-watch", "classic-dress", "ساعة سيراميك بيضاء", "White Ceramic Watch", shot("white-ceramic-womens-watch"), 2900, { rating: 4.8, sold90: 74 }],
    ],
  }),
  photos: {
    // `saat` shows the wide one: the chronograph sits near the middle, so square and 4:5 crops keep it.
    // `saat` does not show `tall` (tweezers and a case knife on a white bench, an open pocket watch out of focus).
    hero: { wide: scene("hero-wide"), tall: pexels(8327595, 1200) },
    tiles: TILES,
    // `saat`'s smartwatch campaign: a black smartwatch, screen off, beside a steel watch with a midnight dial on pale stone (wide on desktop, tall on phones; centred).
    banner: scene("banner"),
    // An open pocket watch movement and the bench tools on white (`saat`'s wide story photo).
    story: scene("story"),
    // A staking set on a worn wooden bench (`jewelry-luxe`'s about page).
    about: scene("about"),
  },
  copy: {
    announcement: [
      L("ساعات رجالية ونسائية وذكية", "Men's, women's and smart watches"),
      L("مواصفات واضحة لكل ساعة", "Clear specs for every watch"),
      L("تسوّق سهل من هاتفك", "Easy shopping from your phone"),
    ],
    labels: { about: L("عن دقيقة", "About Daqiqa"), search: L("ابحث عن ساعة", "Search for a watch") },
    // `saat`'s two header links: the whole catalog (also where the hero's and the about page's buttons go), then the smartwatches.
    nav: [
      { label: L("الساعات", "Watches"), href: "/products" },
      { label: L("الساعات الذكية", "Smart"), href: search("سمارت") },
    ],
    hero: {
      alt: L("ساعة كرونوغراف ستيل على خشب داكن", "A steel chronograph on dark wood"),
      eyebrow: L("ستانلس ستيل وكوارتز", "Stainless steel and quartz"),
      title: L("ساعة لكل يوم", "A watch for every day"),
      line: L(
        "ساعات رجالية ونسائية وذكية من الستانلس ستيل بماكينة كوارتز.",
        "Men's, women's and smart watches in stainless steel with quartz movements.",
      ),
      cta: L("تسوّق الساعات", "Shop watches"),
      // `saat`: the hero's second button, to the contact page.
      cta2: L("اسأل عن المقاس", "Ask about sizing"),
      // Kit: a small note under the buttons, and three short tags (a sticker on `karat`: read in order).
      note: L("مواصفات كل ساعة في صفحتها", "Specs on every watch's page"),
      badges: [L("ساعات", "Smart"), L("ذكية", "and classic"), L("وكلاسيكية", "watches")],
    },
    categories: {
      title: L("اختر ساعتك", "Choose your watch"),
      eyebrow: L("الأقسام", "Categories"),
      line: L("ساعات رجالية ونسائية وذكية ورياضية وكلاسيكية.", "Men's, women's, smart, sport and dress watches."),
    },
    products: {
      primary: {
        eyebrow: L("اختياراتنا", "Our picks"),
        // Over the four best sellers; it names no number.
        title: L("الساعات الأكثر طلبًا", "Our most-ordered watches"),
        line: L(
          "ساعة ستيل بميناء كحلي، وأخرى بلون ذهبي وردي بسوار شبكي، وكرونوغراف بسوار جلد بني: للعمل وللخروج.",
          "A steel watch with a navy dial, a rose gold mesh watch and a chronograph on brown leather: for work and for going out.",
        ),
        cta: L("كل الأكثر طلبًا", "All best sellers"),
      },
    },
    story: {
      alt: L("ماكينة ساعة جيب مفتوحة وأدوات صيانة على طاولة بيضاء", "An open pocket watch movement and repair tools on a white bench"),
      eyebrow: L("المواصفات", "Specs"),
      title: L("مواصفات واضحة لكل ساعة", "Clear specs for every watch"),
      text: L(
        "نذكر في صفحة كل ساعة خامة العلبة ونوع الماكينة والزجاج ومقاس السوار.",
        "Each watch's page lists its case, movement, glass and strap size.",
      ),
      cta: L("تعرّف علينا", "Our story"),
    },
    trust: [
      { title: L("مواصفات واضحة", "Clear specs"), line: L("الخامة والماكينة لكل ساعة", "Case and movement for every watch") },
      { title: L("تشكيلة متنوعة", "A full range"), line: L("رجالية ونسائية وذكية", "Men's, women's and smart") },
      { title: L("تسوّق سهل", "Easy shopping"), line: L("اطلب بسهولة من هاتفك", "Order easily from your phone") },
      { title: L("نجيب عن أسئلتك", "Here to help"), line: L("تواصل معنا لأي سؤال", "Contact us with any question") },
    ],
    newsletter: {
      title: L("تعرّف على الموديلات الجديدة أولًا", "See new watches first"),
      line: L("رسالة واحدة شهريًا: الساعات الجديدة ونصائح لاختيار المقاس واللون.", "One letter a month: new watches and tips on choosing the size and colour."),
      note: L("بدون رسائل مزعجة. يمكنك إلغاء الاشتراك في أي وقت.", "No spam. Unsubscribe any time."),
      eyebrow: L("النشرة البريدية", "Newsletter"),
      interests: [L("رجالية", "Men's"), L("نسائية", "Women's"), L("ذكية", "Smart"), L("كلاسيكية", "Classic")],
    },
    footer: {
      line: L(
        "ساعات رجالية ونسائية وذكية من الستانلس ستيل.",
        "Men's, women's and smart watches in stainless steel.",
      ),
    },
    about: {
      line: L("ساعات أنيقة بأسعار مناسبة.", "Good-looking watches at fair prices."),
      alt: L("طقم أدوات تثبيت وعدسة مكبّرة على طاولة صيانة خشبية", "A staking set and a loupe on a worn wooden workbench"),
      eyebrow: L("من نحن", "Who we are"),
      title: L("ساعات مختارة بعناية", "Watches chosen with care"),
      text: L(
        "دقيقة متجر للساعات. نختار علب الستانلس ستيل وماكينات الكوارتز والزجاج المعدني، ونذكر مواصفات كل ساعة في صفحتها.",
        "Daqiqa sells watches. We choose stainless steel cases, quartz movements and mineral glass, and list each watch's specs on its page.",
      ),
      more: L(
        "ولا نقدّم أي ساعة على أنها من علامة تجارية وهي ليست كذلك: ساعاتنا بدون علامة، والساعات الذكية عامة، ومواصفات كل ساعة مذكورة في صفحتها.",
        "And we never pass anything off as a brand: our watches carry no name, our smartwatches are generic, and each product page lists the specs.",
      ),
      cta: L("تسوّق الساعات", "Shop watches"),
    },
    contact: {
      title: L("تواصل معنا", "Contact us"),
      line: L(
        "اسألنا عن أي ساعة أو عن مقاس السوار.",
        "Ask us about any watch or strap size.",
      ),
      heading: L("اسأل عن ساعة أو عن طلبك", "Ask about a watch or your order"),
      // Kit: demo contact details; the seller's own replace them.
      phone: L("٠١٠٠ ٠٠٠ ٠٠٠٠", "+20 100 000 0000"),
      email: L("‏hello@daqiqa.example", "hello@daqiqa.example"),
      address: L("مدينة نصر، القاهرة", "Nasr City, Cairo"),
      hours: L("السبت إلى الخميس، ١٠ ص – ٦ م", "Saturday to Thursday, 10am to 6pm"),
    },
    faq: {
      line: L("المقاسات والمواصفات وطريقة الطلب.", "Sizing, specs and ordering."),
      question: L("كيف أعرف مقاس السوار؟", "How do I know the strap size?"),
      answer: L(
        "طول كل سوار مذكور في صفحة الساعة، وسوار الجلد والسيليكون به ثقوب متعددة للضبط.",
        "Each strap's length is on the watch's page, and leather and silicone straps have several holes to adjust.",
      ),
      // Kit: five questions true for any watch shop; the fifth is about paying.
      items: [
        {
          question: L("هل الساعة مقاومة للماء؟", "Is the watch water resistant?"),
          answer: L(
            "مستوى مقاومة الماء مذكور في صفحة كل ساعة. وإذا لم يُذكر، فأبعدها عن الماء.",
            "Each watch's page states its water resistance. If none is listed, keep it away from water.",
          ),
        },
        {
          question: L("ما نوع الماكينة والزجاج؟", "What movement and glass does it have?"),
          answer: L(
            "نوع الماكينة والزجاج وخامة العلبة مذكورة في صفحة كل ساعة.",
            "Each watch's page lists its movement, its glass and its case material.",
          ),
        },
        {
          question: L("كيف يتم التوصيل؟", "How does delivery work?"),
          answer: L(
            "تظهر طرق التوصيل وتكلفته عند إتمام الطلب حسب عنوانك.",
            "Delivery options and their cost are shown at checkout for your address.",
          ),
        },
        {
          question: L("هل يمكنني استبدال الساعة؟", "Can I exchange a watch?"),
          answer: L(
            "الاستبدال والاسترجاع حسب سياسة المتجر المذكورة في صفحة السياسات.",
            "Exchanges and returns follow the store's policy, shown on its policy page.",
          ),
        },
        {
          question: L("متى أدفع؟", "When do I pay?"),
          answer: L("تظهر طرق الدفع المتاحة عند إتمام الطلب.", "Available payment methods are shown at checkout."),
        },
      ],
    },
    // Kit: two more hero slides (photos: the story, then the banner).
    slides: [
      {
        alt: L("ماكينة ساعة جيب مفتوحة وأدوات صيانة على طاولة بيضاء", "An open pocket watch movement and repair tools on a white bench"),
        eyebrow: L("من الداخل", "Inside the case"),
        title: L("ماكينات كوارتز وزجاج معدني", "Quartz movements and mineral glass"),
        line: L("مواصفات كل ساعة مذكورة في صفحتها.", "Every watch's specs are on its page."),
        cta: L("تسوّق الساعات", "Shop watches"),
      },
      {
        alt: L("ساعة سمارت سوداء بجوار ساعة ستيل بميناء كحلي على حجر رمادي فاتح", "A black smartwatch beside a steel watch with a midnight dial on pale stone"),
        eyebrow: L("ذكية أم بعقارب؟", "Smart or hands?"),
        title: L("ساعات ذكية وساعات بعقارب", "Smartwatches and classic watches"),
        line: L("اختر ما يناسب يومك من التشكيلة.", "Pick the one that suits your day."),
        cta: L("تصفّح التشكيلة", "Browse the range"),
      },
    ],
    // Kit: what the shop writes down for every watch (photos: the four category tiles).
    features: {
      eyebrow: L("المواصفات", "Specs"),
      title: L("تفاصيل كل ساعة", "What we list for every watch"),
      line: L("نذكر هذه التفاصيل في صفحة كل ساعة.", "We list these details on every watch's page."),
      items: [
        {
          title: L("العلبة", "The case"),
          line: L("خامة العلبة وقطرها بالمليمتر.", "Case material and width in millimetres."),
          alt: L("ساعة ستيل بميناء كحلي على قاعدة معدنية فوق خشب", "A steel watch with a navy dial on a metal block on wood"),
        },
        {
          title: L("الماكينة", "The movement"),
          line: L("كوارتز أو ساعة ذكية ببطارية قابلة للشحن.", "Quartz, or a smartwatch with a rechargeable battery."),
          alt: L("ساعة نسائية مربعة بلون ذهبي وردي على سوار لؤلؤ بين بتلات بيضاء", "A small rose-gold square watch on a pearl bracelet among white petals"),
        },
        {
          title: L("الزجاج", "The glass"),
          line: L("نوع الزجاج فوق الميناء.", "The type of glass over the dial."),
          alt: L("ساعة ذكية بلون ذهبي وردي بسوار رملي على حقيبة كريمية", "A rose-gold smartwatch with a sand strap on a cream quilted bag"),
        },
        {
          title: L("السوار", "The strap"),
          line: L("الخامة والطول وطريقة الضبط.", "Material, length and how it adjusts."),
          alt: L("ساعة بميناء أبيض وسوار جلد بني على طاولة من خشب البلوط", "A white-dial watch on a brown leather strap on an oak bench"),
        },
      ],
    },
    // Kit: the photo wall. Demo handle: the seller's own replaces it.
    lookbook: { handle: L(handle("@daqiqa.shop"), handle("@daqiqa.shop")), line: L("صور من تشكيلتنا", "Photos from our range") },
    // Kit: the heading over the four promises.
    promises: { title: L("تسوّق براحة", "Shop with ease"), line: L("مواصفات واضحة وتواصل سهل لأي سؤال.", "Clear specs, and an easy way to ask us anything.") },
    // `saat`: the campaign beside the smart and sport row, on `photos.banner`; its button goes to `nav.1` (the smartwatches).
    banner: {
      alt: L("ساعة سمارت سوداء بجوار ساعة ستيل بميناء كحلي على حجر رمادي فاتح", "A black smartwatch beside a steel watch with a midnight dial on pale stone"),
      eyebrow: L("عقارب أم ساعة ذكية؟", "Hands or smart?"),
      title: L("ساعة ذكية بشكل كلاسيكي", "Smart, and still a watch"),
      line: L("واجهة بعقارب إذا أردت، وعدّاد للخطوات، وبطارية تكفي ٥ أيام.", "A face with hands if you like, a step counter, and a battery that lasts five days."),
      cta: L("تسوّق الساعات الذكية", "Shop smartwatches"),
    },
    custom: {
      // `saat` price menu: a title and one line, then three groups (a title, then rows of a service and its price: 3, 2 and 2 rows).
      "service-title": L("أسعار مختارة", "Selected prices"),
      "service-line": L("أسعار بعض الساعات بالجنيه.", "Prices of some of our watches."),
      "service-1-title": L("ساعات رجالية", "Men's watches"),
      "service-1-1-name": L("ساعة ستيل بميناء كحلي", "Navy dial steel watch"),
      "service-1-1-price": L("١٨٥٠ جنيه", "EGP 1850"),
      "service-1-2-name": L("ساعة سوداء بسيطة بسوار شبكي", "Black mesh minimal watch"),
      "service-1-2-price": L("١٤٥٠ جنيه", "EGP 1450"),
      "service-1-3-name": L("ساعة ستيل فضية بميناء أبيض", "Silver steel watch, white dial"),
      "service-1-3-price": L("١٦٥٠ جنيه", "EGP 1650"),
      "service-2-title": L("ساعات نسائية", "Women's watches"),
      "service-2-1-name": L("ساعة نسائية بلون ذهبي وردي", "Rose gold mesh watch"),
      "service-2-1-price": L("١٣٥٠ جنيه", "EGP 1350"),
      "service-2-2-name": L("ساعة نسائية فضية بميناء صدفي", "Silver mother-of-pearl watch"),
      "service-2-2-price": L("١٧٥٠ جنيه", "EGP 1750"),
      "service-3-title": L("ساعات ذكية", "Smartwatches"),
      "service-3-1-name": L("ساعة سمارت سوداء بسوار سيليكون", "Black smartwatch"),
      "service-3-1-price": L("١٩٠٠ جنيه", "EGP 1900"),
      "service-3-2-name": L("ساعة سمارت دائرية فضية", "Round silver smartwatch"),
      "service-3-2-price": L("٢٦٠٠ جنيه", "EGP 2600"),
    },
  },
  productPage: { copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("ساعات قد تعجبك", "More watches you may like") } },
};
