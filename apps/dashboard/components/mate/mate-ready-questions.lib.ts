import { DOCS_LINKS, docsUrl, type DocsPath } from "@workspace/lib/docs/docs-links";
import type { MateLink, MateLocale } from "@/lib/mate/mate.dto";
import { mateDashboardRoute } from "@/lib/mate/mate-links.lib";

/**
 * Tallaby Mate's ready questions (owner D3, docs/plans/tallaby-mate.md §2):
 * the chips under the welcome, each with a hand-written answer taken from its
 * docs.tallaby.com page and the dashboard's real button names. A chip answers
 * at once, with no AI call and no point. "What is my store health?" shows the
 * free health card (GET /api/mate/health) instead of a written answer.
 *
 * `pages` are dashboard routes as the DOCS_LINKS keys ("/" is Home). A page
 * shows its own chips, a page under it its nearest parent's, and every other
 * page Home's. Tests: mate-ready-questions.lib.test.ts. Pure.
 */

type Text = { ar: string; en: string };

export type MateReadyQuestion = {
  id: string;
  /** Pages whose chips include this question. */
  pages: readonly string[];
  question: Text;
  /** Short Markdown: numbered steps, **bold** button names. Empty for the health card. */
  answer: Text;
  /** Its docs.tallaby.com page. */
  docsPath: DocsPath;
  /** That docs page's title in each language, for the Sources tooltip (the test checks it against the bundle). */
  sourceTitle: Text;
  /** The dashboard page the "Open the page" button goes to (a DOCS_LINKS key). */
  pageRoute?: string;
  /** Answered by the health card, not by text. */
  health?: true;
};

export const MATE_HOME_ROUTE = "/";
/** Chips shown at most per page. */
export const MATE_MAX_CHIPS = 4;

const HOME = MATE_HOME_ROUTE;
const PRODUCTS = "/stores/[storeId]/products";
// Under their store since F-145d.
const ORDERS = "/stores/[storeId]/orders";
const COUPONS = "/stores/[storeId]/coupons";
const SHIPPING = "/stores/[storeId]/settings/delivery";
const WEBSITE = "/stores/[storeId]/website";
const TEMPLATES = "/stores/[storeId]/website/templates";
const DESIGN = "/stores/[storeId]/website/design";
const DOMAIN = "/stores/[storeId]/settings/domain";
const PAYMENTS = "/stores/[storeId]/settings/payments";
const APPS = "/stores/[storeId]/apps";
const WALLET = "/wallet";
const SETTINGS = "/stores/[storeId]/settings";

/** Every page with chips of its own. */
export const MATE_CHIP_PAGES = [HOME, PRODUCTS, ORDERS, COUPONS, SHIPPING, WEBSITE, TEMPLATES, DESIGN, DOMAIN, PAYMENTS, APPS, WALLET, SETTINGS] as const;

export const MATE_HEALTH_QUESTION_ID = "store-health";

export const MATE_READY_QUESTIONS: readonly MateReadyQuestion[] = [
  // Home: the welcome chips.
  {
    id: "where-coupons",
    pages: [HOME],
    question: { ar: "أين أجد الكوبونات في لوحة التحكم؟", en: "Where are coupons in the dashboard?" },
    answer: {
      ar: "الكوبونات في **التسويق › الكوبونات**.\n\n1. افتح **التسويق** من القائمة الجانبية.\n2. اضغط **الكوبونات**.\n3. اضغط **إنشاء كوبون** لتضيف كوبونًا جديدًا.",
      en: "Coupons are in **Marketing › Coupons**.\n\n1. Open **Marketing** in the side menu.\n2. Press **Coupons**.\n3. Press **Create coupon** to add a new one.",
    },
    docsPath: "/marketing/coupons",
    sourceTitle: { ar: "الكوبونات", en: "Coupons" },
    pageRoute: COUPONS,
  },
  {
    id: "add-product",
    pages: [HOME, PRODUCTS],
    question: { ar: "كيف أضيف منتجًا جديدًا؟", en: "How do I add a new product?" },
    answer: {
      ar: "1. افتح **المنتجات** واضغط **إضافة منتج جديد**.\n2. اكتب **اسم المنتج**.\n3. ارفع الصور. الأولى هي الغلاف.\n4. اختر **الفئة** واكتب **سعر المنتج**.\n5. اضغط **نشر المنتج**.\n\nأو اضغط **إضافة بالذكاء الاصطناعي** واكتب المنتج وسعره مع صورة.",
      en: "1. Open **Products** and press **Add new product**.\n2. Enter the **Product name**.\n3. Upload the photos. The first is the cover.\n4. Choose the **Category** and enter the **Product price**.\n5. Press **Publish product**.\n\nOr press **Add with AI** and write the product and its price, with a photo.",
    },
    docsPath: "/products/add-products",
    sourceTitle: { ar: "إضافة منتج", en: "Add a product" },
    pageRoute: "/stores/[storeId]/products/add",
  },
  {
    id: "connect-domain",
    pages: [HOME, DOMAIN],
    question: { ar: "كيف أربط النطاق الخاص بي؟", en: "How do I connect my domain?" },
    answer: {
      ar: "1. افتح صفحة **النطاق (Domain)** من القائمة الجانبية.\n2. في **نطاق خاص** اكتب نطاقك واضغط **ربط النطاق**.\n3. اختر أين تدير إعدادات DNS. لست متأكدًا؟ اختر **آخر**.\n4. أضف السجلات عند الشركة التي اشتريت منها النطاق، وانسخ القيم كما هي.\n5. ارجع واضغط **تحقق الآن**.\n\nيعمل النطاق خلال دقائق أو ساعات، وشهادة الأمان مجانية.",
      en: "1. Open **Domain** in the side menu.\n2. Under **Custom domain**, type your domain and press **Connect domain**.\n3. Choose where you manage your DNS. Not sure? Choose **Other**.\n4. Add the records at the company you bought the domain from, and copy the values exactly.\n5. Come back and press **Check now**.\n\nIt works within minutes to a few hours, and the security certificate is free.",
    },
    docsPath: "/start/custom-domain",
    sourceTitle: { ar: "ربط نطاقك الخاص", en: "Connect your own domain" },
    pageRoute: DOMAIN,
  },
  {
    id: MATE_HEALTH_QUESTION_ID,
    pages: [HOME],
    question: { ar: "ما صحة متجري؟", en: "What is my store health?" },
    answer: { ar: "", en: "" },
    // The setup steps the health check builds on; "/start/tallaby-mate" once Mate is live (F-135f, rule 22).
    docsPath: "/start/dashboard-tour",
    sourceTitle: { ar: "جولة في لوحة التحكم", en: "Dashboard tour" },
    health: true,
  },

  // Products.
  {
    id: "import-products",
    pages: [PRODUCTS],
    question: { ar: "كيف أضيف منتجات كثيرة من ملف؟", en: "How do I add many products from a file?" },
    answer: {
      ar: "1. افتح **المنتجات** واضغط **استيراد / تصدير**، ثم **استيراد المنتجات**.\n2. ارفع الملف، وراجع **محتوى كل عمود**.\n3. راجع المنتجات الجاهزة والصفوف التي لن تُضاف.\n4. اضغط **إضافة جميع المنتجات**.\n\nالاسم والسعر مطلوبان في كل صف. ليس لديك ملف؟ اضغط **تحميل نموذج الملف**.",
      en: "1. Open **Products** and press **Import / Export**, then **Import Products**.\n2. Upload the file and check **Which column holds what**.\n3. Check the ready products and the rows that won't be added.\n4. Press **Add all products**.\n\nEvery row needs a name and a price. No file? Press **Download the file template**.",
    },
    docsPath: "/products/import-products",
    sourceTitle: { ar: "استيراد المنتجات", en: "Import products" },
    pageRoute: PRODUCTS,
  },
  {
    id: "colors-sizes",
    pages: [PRODUCTS],
    question: { ar: "كيف أضيف ألوانًا أو مقاسات لمنتج؟", en: "How do I add colors or sizes to a product?" },
    answer: {
      ar: "1. افتح المنتج وانزل إلى **المخزون والأنواع**.\n2. اضغط **إضافة خيار**، واختر اللون أو المقاس.\n3. اكتب كل قيمة واضغط Enter.\n4. اكتب الكمية والسعر لكل تركيبة، ثم احفظ المنتج.\n\nاكتب السعر أو الكمية مرة واحدة واضغط **تطبيق على الكل** لتوفر الوقت.",
      en: "1. Open the product and scroll to **Inventory & variants**.\n2. Press **Add option** and choose color or size.\n3. Type each value and press Enter.\n4. Enter the quantity and price of each combination, then save the product.\n\nTo save time, type the price or quantity once and press **Apply to all**.",
    },
    docsPath: "/products/options",
    sourceTitle: { ar: "الألوان والمقاسات", en: "Colors and sizes" },
    pageRoute: PRODUCTS,
  },
  {
    id: "categories",
    pages: [PRODUCTS],
    question: { ar: "كيف أرتب منتجاتي في فئات؟", en: "How do I sort my products into categories?" },
    answer: {
      ar: "1. افتح **المنتجات › الفئات** واضغط **إضافة فئة**.\n2. اختر من الفئات الجاهزة، أو اضغط **إنشاء «…»** لتضيف اسمك.\n3. افتح كل منتج، واختر الفئة في خانة **الفئة**، ثم احفظ.\n\nيمكن أن تضم الفئة فئات أخرى، حتى خمسة مستويات.",
      en: "1. Open **Products › Categories** and press **Add category**.\n2. Choose a ready-made category, or press **Create “…”** to add your own name.\n3. Open each product, choose it in the **Category** field, then save.\n\nA category can hold others, up to five levels.",
    },
    docsPath: "/products/categories",
    sourceTitle: { ar: "الفئات", en: "Categories" },
    pageRoute: "/stores/[storeId]/products/categories",
  },

  // Orders.
  {
    id: "confirm-order",
    pages: [ORDERS],
    question: { ar: "كيف أؤكد طلبًا وأتابعه؟", en: "How do I confirm and track an order?" },
    answer: {
      ar: "1. افتح تبويب **بانتظار التأكيد**، ثم الطلب.\n2. راجع المنتجات والعنوان والدفع.\n3. اضغط **تأكيد الطلب**.\n4. عندما يخرج مع المندوب، اضغط **خرج للتوصيل**.\n5. بعد استلامه، اضغط **تم التسليم**.",
      en: "1. Open the **To confirm** tab, then the order.\n2. Check the products, address and payment.\n3. Press **Confirm order**.\n4. When it leaves with the courier, press **Mark out for delivery**.\n5. Once it's received, press **Mark delivered**.",
    },
    docsPath: "/orders/manage-orders",
    sourceTitle: { ar: "إدارة الطلبات", en: "Manage orders" },
    pageRoute: ORDERS,
  },
  {
    id: "create-order",
    pages: [ORDERS],
    question: { ar: "كيف أسجل طلبًا جاءني على الهاتف؟", en: "How do I record an order I got by phone?" },
    answer: {
      ar: "1. في صفحة الطلبات اضغط **إنشاء طلب**.\n2. أضف المنتجات وكمياتها.\n3. ابحث عن العميل، أو اكتب اسمه ورقمه وعنوانه.\n4. اختر **الدفع عند الاستلام** أو **تم الدفع لي بالفعل**.\n5. اضغط **إنشاء الطلب**.",
      en: "1. On the orders page, press **Create order**.\n2. Add the products and quantities.\n3. Find the customer, or enter their name, number and address.\n4. Choose **Cash on delivery** or **Already paid to me**.\n5. Press **Create order**.",
    },
    docsPath: "/orders/create-order",
    sourceTitle: { ar: "إنشاء طلب بنفسك", en: "Create an order yourself" },
    pageRoute: `${ORDERS}/new`,
  },
  {
    id: "missed-orders",
    pages: [ORDERS],
    question: { ar: "من بدأ الطلب ولم يكمله؟", en: "Who started an order but didn't finish?" },
    answer: {
      ar: "1. افتح **الطلبات › طلبات لم تكتمل**. هنا من كتب عنوانه ثم خرج.\n2. اضغط **واتساب** لتفتح رسالة جاهزة، أو **اتصال**.\n3. اضغط **تم التواصل** لتعرف من راسلته.\n\nومن أضاف منتجات للسلة فقط تجده في **سلات معلّقة**.",
      en: "1. Open **Orders › Not completed**. These people entered their address, then left.\n2. Press **WhatsApp** to open a ready message, or **Call**.\n3. Press **Mark contacted** so you know who you've messaged.\n\nPeople who only added products to the cart are in **Pending carts**.",
    },
    docsPath: "/orders/missed-orders",
    sourceTitle: { ar: "طلبات لم تكتمل", en: "Not completed and pending carts" },
    pageRoute: `${ORDERS}/missed`,
  },
  {
    id: "print-orders",
    pages: [ORDERS],
    question: { ar: "كيف أطبع الفواتير أو أصدّر الطلبات؟", en: "How do I print invoices or export orders?" },
    answer: {
      ar: "1. حدد الطلبات من القائمة.\n2. اضغط **طباعة** للفواتير (A4) أو بوالص التجهيز (A6) أو قائمة التجهيز.\n3. أو اضغط **تصدير** لتنزّل الطلبات في ملف Excel.",
      en: "1. Select the orders in the list.\n2. Press **Print** for invoices (A4), packing slips (A6) or a picking list.\n3. Or press **Export** to download the orders as an Excel file.",
    },
    docsPath: "/orders/manage-orders",
    sourceTitle: { ar: "إدارة الطلبات", en: "Manage orders" },
    pageRoute: ORDERS,
  },

  // Coupons.
  {
    id: "create-coupon",
    pages: [COUPONS],
    question: { ar: "كيف أنشئ كوبون خصم؟", en: "How do I create a coupon?" },
    answer: {
      ar: "1. اضغط **إنشاء كوبون**.\n2. اكتب **الكود**، أو اضغط **توليد**.\n3. اكتب **الاسم** الذي يراه العملاء.\n4. اختر **نسبة مئوية** أو **مبلغ ثابت**.\n5. حدد الشروط والتواريخ، ثم اضغط **إنشاء الكوبون**.",
      en: "1. Press **Create coupon**.\n2. Enter a **Code**, or press **Generate**.\n3. Enter the **Name** customers see.\n4. Choose **Percentage** or **Fixed amount**.\n5. Set the conditions and dates, then press **Create coupon**.",
    },
    docsPath: "/marketing/coupons",
    sourceTitle: { ar: "الكوبونات", en: "Coupons" },
    pageRoute: COUPONS,
  },
  {
    id: "show-coupon",
    pages: [COUPONS],
    question: { ar: "كيف يعرف العملاء بالكوبون؟", en: "How do customers find out about my coupon?" },
    answer: {
      ar: "عند إنشاء الكوبون أو تعديله اختر:\n\n- **اعرضه في السلة:** يراه كل من يتسوق في متجرك.\n- **اعرضه كنافذة منبثقة في متجرك:** يراه كل زائر مرة واحدة.\n\nإذا كان الكود لعملاء معيّنين، فأوقف الاثنين وأرسله لهم بنفسك.",
      en: "When you create or edit the coupon, choose:\n\n- **Show in the cart:** everyone shopping in your store sees it.\n- **Show as a pop-up on your store:** each visitor sees it once.\n\nIf the code is for certain customers, leave both off and send it to them yourself.",
    },
    docsPath: "/marketing/coupons",
    sourceTitle: { ar: "الكوبونات", en: "Coupons" },
    pageRoute: COUPONS,
  },
  {
    id: "coupon-not-working",
    pages: [COUPONS],
    question: { ar: "لماذا لا يعمل الكوبون مع عميل؟", en: "Why doesn't a coupon work for a customer?" },
    answer: {
      ar: "افتح الكوبون وراجع:\n\n1. تاريخ البدء والانتهاء.\n2. **الحد الأدنى للشراء**.\n3. المنتجات التي يشملها.\n4. عدد مرات الاستخدام. إذا ظهر **نفدت مرات الاستخدام**، فارفع العدد.",
      en: "Open the coupon and check:\n\n1. The start and end dates.\n2. The **Minimum spend**.\n3. The products it covers.\n4. The number of uses. If it shows **Used up**, raise the number.",
    },
    docsPath: "/marketing/coupons",
    sourceTitle: { ar: "الكوبونات", en: "Coupons" },
    pageRoute: COUPONS,
  },
  {
    id: "auto-discount",
    pages: [COUPONS],
    question: { ar: "كيف أعمل خصمًا دون كود؟", en: "How do I make a discount with no code?" },
    answer: {
      ar: "1. افتح **التسويق › خصومات تلقائية** واختر المتجر.\n2. اضغط **أضف خصم** واكتب **الاسم**.\n3. اختر **النوع**: نسبة خصم، أو اشترِ X واحصل على Y، أو هدية فوق مبلغ.\n4. حدد متى يبدأ ومتى ينتهي، ثم اضغط **احفظ الخصم**.\n\nيظهر الخصم في سلة العميل وحده.",
      en: "1. Open **Marketing › Automatic discounts** and choose the store.\n2. Press **Add a discount** and enter a **Name**.\n3. Choose the **Type**: percent off, buy X get Y, or a free gift over an amount.\n4. Set when it starts and ends, then press **Save discount**.\n\nIt applies in the customer's cart on its own.",
    },
    docsPath: "/marketing/automatic-discounts",
    sourceTitle: { ar: "الخصومات التلقائية", en: "Automatic discounts" },
    pageRoute: "/stores/[storeId]/marketing/discounts",
  },

  // Shipping.
  {
    id: "delivery-prices",
    pages: [SHIPPING],
    question: { ar: "كيف أحدد أسعار التوصيل؟", en: "How do I set delivery prices?" },
    answer: {
      ar: "1. اضغط **أضف منطقة توصيل**.\n2. أضف الدول أو المحافظات أو المدن.\n3. اكتب **سعر التوصيل** و**مدة التوصيل**.\n4. حدد هل يتاح **الدفع عند الاستلام** فيها.\n5. اضغط **حفظ المنطقة**.\n\nفي مصر يمكنك البدء بقالب جاهز، مثل **سعر واحد لكل مصر**.",
      en: "1. Press **Add delivery area**.\n2. Add countries, governorates or cities.\n3. Enter the **Delivery price** and **Delivery time**.\n4. Choose whether **Cash on delivery** is available there.\n5. Press **Save zone**.\n\nIn Egypt you can start from a ready template, such as **One price for all Egypt**.",
    },
    docsPath: "/orders/shipping",
    sourceTitle: { ar: "مناطق التوصيل وأسعاره", en: "Delivery areas and prices" },
    pageRoute: SHIPPING,
  },
  {
    id: "free-delivery",
    pages: [SHIPPING],
    question: { ar: "كيف أجعل التوصيل مجانيًا؟", en: "How do I make delivery free?" },
    answer: {
      ar: "1. في إعدادات الشحن فعّل **التوصيل المجاني**.\n2. اختر **مجاني فوق مبلغ** واكتب المبلغ، أو **مجاني لكل الطلبات**.\n3. احفظ.\n\nتتحمل أنت تكلفة توصيل هذه الطلبات.",
      en: "1. In the shipping settings, turn on **Free delivery**.\n2. Choose **Free over an amount** and enter it, or **Free on every order**.\n3. Save.\n\nYou pay for the delivery of these orders.",
    },
    docsPath: "/marketing/free-shipping-and-minimum-order",
    sourceTitle: { ar: "الشحن المجاني والحد الأدنى للطلب", en: "Free shipping and minimum order" },
    pageRoute: SHIPPING,
  },
  {
    id: "shipping-company",
    pages: [SHIPPING],
    question: { ar: "كيف أربط متجري بشركة شحن؟", en: "How do I connect a shipping company?" },
    answer: {
      ar: "يمكنك ربط متجرك بشركات شحن كثيرة.\n\n1. افتح **إعدادات المتجر › الشحن والتوصيل**.\n2. اختر **مع شركة شحن**.\n3. افتح تبويب **شركات الشحن**، واضغط زر ربط الشركة التي تتعامل معها، واتبع الخطوات.\n\nتدفع لشركة الشحن مباشرة حسب اتفاقك معها.",
      en: "You can connect your store with many shipping companies.\n\n1. Open **Store settings › Shipping & delivery**.\n2. Choose **Use a shipping company**.\n3. Open the **Shipping companies** tab, press the connect button of the company you use, and follow the steps.\n\nYou pay the shipping company directly, under your own agreement.",
    },
    docsPath: "/orders/bosta",
    sourceTitle: { ar: "ربط متجرك ببوسطة", en: "Connect Bosta" },
    pageRoute: SHIPPING,
  },

  // Website: overview, themes and design system.
  {
    id: "publish-store",
    pages: [WEBSITE],
    question: { ar: "كيف أنشر متجري؟", en: "How do I publish my store?" },
    answer: {
      ar: "ينشر المتجر الجديد نفسه عندما تنشر أول منتج. لتنشره بنفسك:\n\n1. افتح **المتجر الإلكتروني › نظرة عامة**.\n2. اضغط **معاينة على المتجر** لتراه أولًا.\n3. اضغط **نشر**، أو شغّل مفتاح **ظهور الموقع**.\n\nتحتاج إلى منتج منشور واحد على الأقل.",
      en: "A new store goes live by itself when you publish your first product. To publish it yourself:\n\n1. Open **Online store › Overview**.\n2. Press **Preview on store** to see it first.\n3. Press **Publish**, or turn on the **Website visibility** switch.\n\nYou need at least one published product.",
    },
    docsPath: "/start/publish-your-store",
    sourceTitle: { ar: "نشر متجرك", en: "Publish your store" },
    pageRoute: WEBSITE,
  },
  {
    id: "change-theme",
    pages: [WEBSITE, TEMPLATES],
    question: { ar: "كيف أغيّر ثيم متجري؟", en: "How do I change my store's theme?" },
    answer: {
      ar: "1. افتح **المتجر الإلكتروني › الثيمات**.\n2. اختر فئة، أو ابحث عن ثيم.\n3. اضغط **معاينة** لتراه على الكمبيوتر والهاتف.\n4. اضغط **استخدام الثيم** وأكّد.\n\nإذا كان متجرك منشورًا، يراه الزوار بعد **نشر التغييرات**.",
      en: "1. Open **Online store › Themes**.\n2. Choose a category, or search for a theme.\n3. Press **Preview** to see it on desktop and phone.\n4. Press **Use theme** and confirm.\n\nIf your store is published, visitors see it after you press **Publish changes**.",
    },
    docsPath: "/design/choose-a-theme",
    sourceTitle: { ar: "اختيار الثيم", en: "Choose a theme" },
    pageRoute: TEMPLATES,
  },
  {
    id: "edit-design",
    pages: [WEBSITE, TEMPLATES, DESIGN],
    question: { ar: "كيف أعدّل تصميم صفحات متجري؟", en: "How do I edit my store's pages?" },
    answer: {
      ar: "1. افتح **المتجر الإلكتروني › تعديل تصميم المتجر**، واختر **Drag & Drop** إذا سُئلت.\n2. اضغط نصًا أو صورة لتحديده، ومرتين لتعدّله.\n3. اسحب أي جزء لتنقله.\n4. اضغط **معاينة على المتجر**، ثم **نشر التغييرات**.",
      en: "1. Open **Online store › Edit store design**, and choose **Drag & Drop** if asked.\n2. Press a text or photo to select it, and double-click to edit it.\n3. Drag any part to move it.\n4. Press **Preview on store**, then **Publish changes**.",
    },
    docsPath: "/design/drag-and-drop",
    sourceTitle: { ar: "تعديل الموقع بـ Drag & Drop", en: "Edit with Drag & Drop" },
    pageRoute: "/stores/[storeId]/editor",
  },
  {
    id: "colors-fonts",
    pages: [WEBSITE, DESIGN],
    question: { ar: "كيف أغيّر ألوان وخطوط متجري؟", en: "How do I change my store's colors and fonts?" },
    answer: {
      ar: "1. افتح **المتجر الإلكتروني › الهوية والألوان**.\n2. غيّر الألوان والخطوط وراقب المعاينة.\n3. اضغط **حفظ المسودة**، ثم **نشر**.\n\nيتغير اللون في كل أقسام متجرك مرة واحدة.",
      en: "1. Open **Online store › Brand & style**.\n2. Change the colors and fonts, and watch the preview.\n3. Press **Save draft**, then **Publish**.\n\nThe change reaches every section of your store at once.",
    },
    docsPath: "/design/design-system",
    sourceTitle: { ar: "الهوية والألوان", en: "Brand & style" },
    pageRoute: DESIGN,
  },
  {
    id: "theme-keeps-products",
    pages: [TEMPLATES],
    question: { ar: "هل يحذف الثيم الجديد منتجاتي؟", en: "Will a new theme delete my products?" },
    answer: {
      ar: "لا. تبقى منتجاتك وطلباتك وإعداداتك وشعارك ونطاقك كما هي.\n\nيتغير التصميم فقط: الأقسام والهيدر والفوتر والألوان والخطوط. اكتب ألوانك وخطوطك أولًا إذا أردت الرجوع إليها.",
      en: "No. Your products, orders, settings, logo and domain stay as they are.\n\nOnly the design changes: sections, header, footer, colors and fonts. Write your colors and fonts down first if you want them back.",
    },
    docsPath: "/design/choose-a-theme",
    sourceTitle: { ar: "اختيار الثيم", en: "Choose a theme" },
    pageRoute: TEMPLATES,
  },
  {
    id: "change-logo",
    pages: [DESIGN, SETTINGS],
    question: { ar: "كيف أغيّر شعار متجري؟", en: "How do I change my store's logo?" },
    answer: {
      ar: "1. افتح **المتجر الإلكتروني › الهوية والألوان**.\n2. ارفع الشعار والأيقونة في **الهوية**.\n3. احفظ. يظهر الشعار في متجرك فورًا.",
      en: "1. Open **Online store › Brand & style**.\n2. Upload the logo and favicon under **Brand**.\n3. Save. The logo shows on your store right away.",
    },
    docsPath: "/design/design-system",
    sourceTitle: { ar: "الهوية والألوان", en: "Brand & style" },
    pageRoute: DESIGN,
  },

  // Domain.
  {
    id: "change-store-link",
    pages: [DOMAIN],
    question: { ar: "كيف أغيّر رابط متجري على طلبي؟", en: "How do I change my store's Tallaby address?" },
    answer: {
      ar: "1. في **عنوان المتجر** اضغط **تغيير**.\n2. اكتب العنوان الجديد، ثم احفظه.\n\nيظل العنوان القديم يعمل ويحوّل الزوار إلى الجديد.",
      en: "1. Under **Store address**, press **Change**.\n2. Type the new address, then save it.\n\nThe old address keeps working and sends visitors to the new one.",
    },
    docsPath: "/start/custom-domain",
    sourceTitle: { ar: "ربط نطاقك الخاص", en: "Connect your own domain" },
    pageRoute: DOMAIN,
  },
  {
    id: "domain-waiting",
    pages: [DOMAIN],
    question: { ar: "لماذا يظهر نطاقي «في انتظار DNS»؟", en: "Why does my domain say “Waiting for DNS”?" },
    answer: {
      ar: "1. قارن كل سجل عند مزوّد النطاق بالقيم المعروضة في الصفحة.\n2. إذا كنت تستخدم Cloudflare، فاجعل السجلات **DNS only** (السحابة الرمادية).\n3. انتظر بضع ساعات، ثم اضغط **تحقق الآن**.\n\nنادرًا ما يأخذ الأمر 48 ساعة.",
      en: "1. Compare every record at your registrar with the values on the page.\n2. If you use Cloudflare, set the records to **DNS only** (grey cloud).\n3. Wait a few hours, then press **Check now**.\n\nIt rarely takes 48 hours.",
    },
    docsPath: "/start/custom-domain",
    sourceTitle: { ar: "ربط نطاقك الخاص", en: "Connect your own domain" },
    pageRoute: DOMAIN,
  },

  // Payments.
  {
    id: "instapay",
    pages: [PAYMENTS],
    question: { ar: "كيف أفعّل إنستاباي أو محفظة إلكترونية؟", en: "How do I turn on InstaPay or a mobile wallet?" },
    answer: {
      ar: "1. اضغط **إعداد** بجانب الطريقة.\n2. اكتب **اسم صاحب الحساب** والرقم أو العنوان الذي يحوّل إليه العميل.\n3. اضغط **حفظ وتفعيل**.\n\nيحوّل العميل بعد الطلب. تأكد من وصول المبلغ قبل تأكيد الطلب.",
      en: "1. Press **Set up** next to the method.\n2. Enter the **Account holder name** and the number or address customers send money to.\n3. Press **Save and turn on**.\n\nCustomers send the money after ordering. Make sure it arrived before you confirm the order.",
    },
    docsPath: "/payments/payment-methods",
    sourceTitle: { ar: "طرق الدفع", en: "Payment methods" },
    pageRoute: PAYMENTS,
  },
  {
    id: "tallaby-pay",
    pages: [PAYMENTS],
    question: { ar: "كيف أقبل الدفع بالبطاقة عبر طلبي باي؟", en: "How do I take card payments with Tallaby Pay?" },
    answer: {
      ar: "1. اضغط **تشغيل** بجانب **طلبي باي**.\n2. اقرأ الشروط: الرسوم، وموعد إتاحة المبلغ، والحد الأدنى للسحب.\n3. وافق وأكّد.\n\nتجد أرباحك في **الإحصائيات › أرباح طلبي باي**، وتسحبها بعد تسليم الطلب.",
      en: "1. Press **Turn on** next to **Tallaby Pay**.\n2. Read the terms: the fee, when the money becomes available and the minimum withdrawal.\n3. Agree and confirm.\n\nYour earnings are under **Insights › Tallaby Pay earnings**, and you withdraw them after the order is delivered.",
    },
    docsPath: "/payments/tallaby-pay",
    sourceTitle: { ar: "طلبي باي", en: "Tallaby Pay" },
    pageRoute: PAYMENTS,
  },
  {
    id: "cod-deposit",
    pages: [PAYMENTS],
    question: { ar: "كيف أطلب عربونًا على الدفع عند الاستلام؟", en: "How do I ask for a deposit on cash on delivery?" },
    answer: {
      ar: "1. انزل إلى **العربون**.\n2. فعّل **اطلب عربونًا على الدفع عند الاستلام**.\n3. اختر النسبة، من 1% إلى 90%، والأماكن والطلبات.\n4. اضغط **حفظ إعدادات العربون**.\n\nتحتاج إلى طريقة دفع أخرى مفعّلة ليدفع بها العميل العربون.",
      en: "1. Scroll to **Deposit**.\n2. Turn on **Ask for a deposit on cash on delivery**.\n3. Choose the share, from 1% to 90%, and the places and orders.\n4. Press **Save deposit settings**.\n\nYou need another payment method on so customers can pay the deposit.",
    },
    docsPath: "/orders/deposit",
    sourceTitle: { ar: "العربون", en: "Deposit" },
    pageRoute: PAYMENTS,
  },

  // Apps.
  {
    id: "install-app",
    pages: [APPS],
    question: { ar: "كيف أضيف تطبيقًا لمتجري؟", en: "How do I add an app to my store?" },
    answer: {
      ar: "1. ابحث بالاسم، أو اختر قسمًا مثل **الشحن** أو **المدفوعات**.\n2. افتح التطبيق واقرأ **ماذا يفعل** و**السعر**.\n3. اضغط زره، ثم **افتح الإعدادات** إذا كانت له إعدادات.\n\nتجد ما يعمل في متجرك تحت تبويب **المثبّتة**.",
      en: "1. Search by name, or choose a category such as **Shipping** or **Payments**.\n2. Open the app and read **What it does** and its **Price**.\n3. Press its button, then **Open settings** if it has any.\n\nThe **Installed** tab shows what's running in your store.",
    },
    docsPath: "/apps/overview",
    sourceTitle: { ar: "تثبيت التطبيقات وإدارتها", en: "Install and manage apps" },
    pageRoute: APPS,
  },
  {
    id: "whatsapp-button",
    pages: [APPS],
    question: { ar: "كيف أضيف زر واتساب لمتجري؟", en: "How do I add a WhatsApp button to my store?" },
    answer: {
      ar: "1. افتح **التطبيقات › زر واتساب** واضغط **ثبّت**.\n2. اضغط **افتح الإعدادات**.\n3. تحت **رقم واتساب** اختر **رقم المتجر**، أو **رقم آخر** واكتبه.\n4. اضغط **حفظ التغييرات**.",
      en: "1. Open **Apps › WhatsApp button** and press **Install**.\n2. Press **Open settings**.\n3. Under **WhatsApp number**, choose **Store number**, or **Another number** and enter it.\n4. Press **Save changes**.",
    },
    docsPath: "/apps/whatsapp-button",
    sourceTitle: { ar: "زر واتساب", en: "WhatsApp button" },
    pageRoute: APPS,
  },
  {
    id: "remove-app",
    pages: [APPS],
    question: { ar: "كيف أحذف تطبيقًا؟", en: "How do I remove an app?" },
    answer: {
      ar: "افتح صفحة التطبيق واضغط **احذف**، أو ألغِ الربط من إعداداته.\n\nالتطبيق الشهري المدفوع يبقى حتى نهاية الشهر، دون استرداد.",
      en: "Open the app's page and press **Remove**, or disconnect it in its settings.\n\nA paid monthly app stays until the end of the month, with no refund.",
    },
    docsPath: "/apps/overview",
    sourceTitle: { ar: "تثبيت التطبيقات وإدارتها", en: "Install and manage apps" },
    pageRoute: APPS,
  },

  // Wallet.
  {
    id: "top-up",
    pages: [WALLET],
    question: { ar: "كيف أشحن محفظتي؟", en: "How do I top up my wallet?" },
    answer: {
      ar: "1. افتح **المحفظة**.\n2. اختر المبلغ. ترى ما ستدفعه بالجنيه المصري.\n3. اختر **الدفع الإلكتروني** ليُضاف الرصيد فورًا، أو **تحويل يدوي** وارفع صورة الإيصال.\n\nالرصيد لا ينتهي، وتتشاركه كل متاجرك.",
      en: "1. Open **Wallet**.\n2. Choose an amount. You see what you'll pay in Egyptian pounds.\n3. Choose **Online payment** to add the balance right away, or **A manual transfer** and upload the receipt.\n\nThe balance never expires, and all your stores share it.",
    },
    docsPath: "/payments/wallet",
    sourceTitle: { ar: "المحفظة", en: "Wallet" },
    pageRoute: WALLET,
  },
  {
    id: "wallet-negative",
    pages: [WALLET],
    question: { ar: "ماذا يحدث إذا صار رصيدي أقل من صفر؟", en: "What happens if my balance goes below zero?" },
    answer: {
      ar: "يظل متجرك يستقبل الطلبات.\n\nاشحن محفظتك لتغطي الفرق، لأن الخدمات المدفوعة تحتاج إلى رصيد. تجد كل خصم في **حركة المحفظة**.",
      en: "Your store keeps taking orders.\n\nTop up to cover the difference, because paid services need a balance. You can see every charge in **Wallet activity**.",
    },
    docsPath: "/payments/wallet",
    sourceTitle: { ar: "المحفظة", en: "Wallet" },
    pageRoute: WALLET,
  },
  {
    id: "ai-points",
    pages: [WALLET],
    question: { ar: "كيف أحصل على نقاط ذكاء اصطناعي أكثر؟", en: "How do I get more AI credits?" },
    answer: {
      ar: "1. افتح **الباقة والاستخدام**.\n2. انزل إلى **رصيد الذكاء الاصطناعي** واختر العدد.\n3. اضغط زر الشراء، ويُدفع من محفظتك.\n\nالنقاط التي تشتريها لا تنتهي.",
      en: "1. Open **Plan & usage**.\n2. Scroll to **AI credits** and choose how many.\n3. Press the buy button, and it's paid from your wallet.\n\nCredits you buy don't expire.",
    },
    docsPath: "/payments/ai-credits",
    sourceTitle: { ar: "أرصدة الذكاء الاصطناعي", en: "AI credits" },
    pageRoute: "/settings/plan",
  },

  // Store settings.
  {
    id: "store-name",
    pages: [SETTINGS],
    question: { ar: "كيف أغيّر اسم متجري وبيانات التواصل؟", en: "How do I change my store's name and contact details?" },
    answer: {
      ar: "1. افتح **إعدادات المتجر › عام**.\n2. اكتب **اسم المتجر** ووصفه.\n3. أضف الهاتف وواتساب والبريد الإلكتروني وحساباتك.\n4. اضغط **حفظ التغييرات**.",
      en: "1. Open **Store settings › General**.\n2. Enter the **Store name** and description.\n3. Add your phone, WhatsApp, email and social accounts.\n4. Press **Save changes**.",
    },
    docsPath: "/settings/general",
    sourceTitle: { ar: "الإعدادات العامة", en: "General settings" },
    pageRoute: SETTINGS,
  },
  {
    id: "return-policy",
    pages: [SETTINGS],
    question: { ar: "أين أكتب سياسة الاسترجاع؟", en: "Where do I write my return policy?" },
    answer: {
      ar: "1. افتح **إعدادات المتجر › عام** وانزل إلى **السياسات**.\n2. اكتب **سياسة الاسترجاع والاستبدال** و**سياسة الشحن** و**سياسة الخصوصية**.\n3. احفظ.\n\nتظهر في كل متاجرك.",
      en: "1. Open **Store settings › General** and scroll to **Policies**.\n2. Write the **Return and replacement policy**, **Shipping policy** and **Privacy policy**.\n3. Save.\n\nThey show in all your stores.",
    },
    docsPath: "/settings/policies",
    sourceTitle: { ar: "السياسات", en: "Policies" },
    pageRoute: "/stores/[storeId]/settings/policies",
  },
];

/** The chip page for a dashboard path: its own, else its nearest parent with chips, else Home. */
export function mateChipPage(pagePath: string): string {
  const route = mateDashboardRoute(pagePath);
  const pages: readonly string[] = MATE_CHIP_PAGES;
  if (pages.includes(route)) return route;
  const parent = pages
    .filter((page) => page !== HOME && route.startsWith(`${page}/`))
    .sort((a, b) => b.length - a.length)[0];
  return parent ?? HOME;
}

/** The chips for a dashboard path, at most MATE_MAX_CHIPS, in list order. */
export function mateReadyQuestionsFor(pagePath: string): MateReadyQuestion[] {
  const page = mateChipPage(pagePath);
  return MATE_READY_QUESTIONS.filter((entry) => entry.pages.includes(page)).slice(0, MATE_MAX_CHIPS);
}

export function mateReadyQuestionById(id: string): MateReadyQuestion | null {
  return MATE_READY_QUESTIONS.find((entry) => entry.id === id) ?? null;
}

/**
 * "Open the page" and "Read the guide" for a ready answer, like the server's
 * links: a store page needs a store, so it is left out without one.
 */
export function mateReadyLinks(entry: MateReadyQuestion, { locale, storeId }: { locale: MateLocale; storeId: string | null }): MateLink[] {
  const links: MateLink[] = [];
  const route = entry.pageRoute;
  if (route && (storeId || !route.includes("[storeId]"))) {
    links.push({ kind: "page", href: storeId ? route.replace("[storeId]", encodeURIComponent(storeId)) : route, docsPath: entry.docsPath });
  }
  links.push({ kind: "docs", href: docsUrl(entry.docsPath, locale), title: entry.sourceTitle[locale] });
  return links;
}

/** Every route a ready question names must be a dashboard page Tallaby documents. */
export function isKnownMateRoute(route: string): boolean {
  return route === HOME || Object.prototype.hasOwnProperty.call(DOCS_LINKS, route);
}
