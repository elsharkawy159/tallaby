import { w } from "../library.lib";
import type { JobTemplate } from "./types";

const CODE = [[w("المعرفة التقنية", "Technical knowledge"), 25], [w("جودة الكود", "Code quality"), 25], [w("حل المشكلات", "Problem-solving"), 20], [w("الاهتمام بالمستخدم", "Care for the user"), 15], [w("التواصل", "Communication"), 15]] as const;
const CODE_LINK = { type: "url", label: w("رابط GitHub أو مشروع عملت عليه", "GitHub or a link to a project you worked on") } as const;

export const PRODUCT = {
  full_stack: {
    department: "engineering",
    title: w("مطور ويب متكامل (Full-Stack)", "Full-Stack Developer"),
    about: w("تبني مزايا يستخدمها التجار وعملاؤهم كل يوم، من قاعدة البيانات إلى الشاشة.", "You'll build features sellers and their customers use every day, from the database to the screen."),
    doing: [
      w("بناء مزايا كاملة باستخدام TypeScript وNext.js وPostgreSQL.", "Build complete features with TypeScript, Next.js and PostgreSQL."),
      w("ربط طلبي بخدمات الدفع والشحن وغيرها.", "Connect Tallaby to payment, shipping and other services."),
      w("كتابة اختبارات ومراجعة كود الزملاء.", "Write tests and review colleagues' code."),
      w("تحسين السرعة والأمان وحل المشكلات في الموقع المباشر.", "Improve speed and security and fix problems on the live site."),
      w("مناقشة الأفكار مع المنتج والتصميم قبل البناء.", "Discuss ideas with product and design before building."),
    ],
    need: [
      w("خبرة سنتين على الأقل في تطوير الويب.", "At least two years in web development."),
      w("خبرة عملية في TypeScript وReact أو Next.js.", "Hands-on TypeScript with React or Next.js."),
      w("فهم جيد لـ SQL وتصميم قواعد البيانات.", "A good understanding of SQL and database design."),
      w("كود واضح يسهل على غيرك تعديله.", "Clear code others can change easily."),
      w("قراءة المراجع التقنية بالإنجليزية.", "Able to read technical docs in English."),
    ],
    plus: [w("خبرة في أنظمة الدفع أو التجارة الإلكترونية.", "Experience with payments or e-commerce."), w("خبرة في Supabase أو Drizzle أو Docker.", "Experience with Supabase, Drizzle or Docker.")],
    link: "linkedin",
    ask: [
      CODE_LINK,
      { type: "multiple_choice", label: w("بأي تقنيات عملت في مشروع حقيقي؟", "Which of these have you used on a real project?"), options: [w("TypeScript", "TypeScript"), w("Next.js", "Next.js"), w("PostgreSQL", "PostgreSQL"), w("Redis", "Redis"), w("Docker", "Docker")], allowOther: true },
      { type: "long_text", label: w("احكِ لنا عن مشكلة تقنية صعبة حللتها.", "Tell us about a hard technical problem you solved."), max: 2000 },
    ],
    test: w("مهمة برمجية", "Coding task"),
    scorecard: CODE,
  },
  frontend: {
    department: "engineering",
    title: w("مطور واجهات أمامية", "Frontend Developer"),
    about: w("تبني واجهات سريعة وسهلة للتجار وعملائهم، بالعربية أولًا وعلى الهاتف أولًا.", "You'll build fast, easy interfaces for sellers and their customers, Arabic first and mobile first."),
    doing: [
      w("بناء الواجهات باستخدام React وNext.js وTailwind CSS.", "Build interfaces with React, Next.js and Tailwind CSS."),
      w("تحويل التصميمات إلى صفحات دقيقة على كل شاشة.", "Turn designs into accurate pages on every screen."),
      w("دعم العربية والإنجليزية في كل صفحة.", "Support Arabic and English on every page."),
      w("تحسين سرعة الصفحات وسهولة استخدامها للجميع.", "Improve page speed and accessibility."),
      w("كتابة مكونات يعاد استخدامها واختبارها.", "Write and test reusable components."),
    ],
    need: [
      w("خبرة سنتين على الأقل في تطوير الواجهات.", "At least two years in frontend development."),
      w("إجادة TypeScript وReact وCSS.", "Strong TypeScript, React and CSS."),
      w("عناية بالتفاصيل والمسافات والحركة.", "Care for details, spacing and motion."),
      w("خبرة في العمل مع واجهات API.", "Experience working with APIs."),
    ],
    plus: [w("خبرة في الواجهات العربية (RTL).", "Experience with right-to-left interfaces."), w("خبرة في تحسين أداء الصفحات.", "Experience improving page performance.")],
    link: "linkedin",
    ask: [
      CODE_LINK,
      { type: "yes_no", label: w("هل بنيت واجهة عربية من اليمين إلى اليسار؟", "Have you built a right-to-left Arabic interface?") },
      { type: "long_text", label: w("احكِ لنا عن واجهة تفخر بها. ما أصعب جزء فيها؟", "Tell us about an interface you're proud of. What was the hardest part?"), max: 2000 },
    ],
    test: w("بناء واجهة صغيرة", "Small interface task"),
    scorecard: CODE,
  },
  qa_tester: {
    department: "engineering",
    title: w("مختبر جودة برمجيات", "QA Tester"),
    about: w("تكتشف المشكلات قبل أن يراها التاجر، وتساعد الفريق على الإطلاق بثقة.", "You'll find problems before sellers do and help the team release with confidence."),
    doing: [
      w("اختبار المزايا الجديدة على الهاتف والكمبيوتر.", "Test new features on phones and computers."),
      w("كتابة حالات اختبار واضحة وتحديثها.", "Write clear test cases and keep them up to date."),
      w("تسجيل كل مشكلة بخطوات تكرارها وصورها.", "Report each problem with steps to repeat it and screenshots."),
      w("إعادة اختبار الإصلاحات والمزايا القديمة قبل الإطلاق.", "Retest fixes and existing features before each release."),
      w("اختبار الطلب والدفع والشحن بالعربية والإنجليزية.", "Test ordering, payment and shipping in Arabic and English."),
    ],
    need: [
      w("خبرة سنة على الأقل في اختبار مواقع أو تطبيقات.", "At least one year testing websites or apps."),
      w("عين دقيقة وفضول لتجربة ما لا يتوقعه أحد.", "A sharp eye and the curiosity to try what nobody expects."),
      w("كتابة تقارير مشكلات واضحة.", "Clear bug reports."),
      w("فهم أساسي لطريقة عمل الويب وواجهات API.", "A basic understanding of the web and APIs."),
    ],
    plus: [w("خبرة في الاختبار الآلي باستخدام Playwright أو Cypress.", "Automated testing with Playwright or Cypress."), w("اختبار متاجر إلكترونية أو أنظمة دفع.", "Experience testing online stores or payments.")],
    link: "linkedin",
    ask: [
      { type: "single_choice", label: w("ما خبرتك في الاختبار الآلي؟", "What's your experience with automated testing?"), options: [w("لم أجربه بعد", "None yet"), w("أساسيات", "Basics"), w("استخدمته في العمل", "Used it at work")] },
      { type: "long_text", label: w("كيف تختبر صفحة إتمام الطلب؟ اذكر أهم خمس حالات.", "How would you test a checkout page? List your five most important cases."), max: 2000 },
    ],
    test: w("مهمة اختبار", "Testing task"),
    scorecard: [[w("الدقة", "Attention to detail"), 30], [w("تصميم حالات الاختبار", "Test case design"), 25], [w("كتابة التقارير", "Bug reports"), 20], [w("المعرفة التقنية", "Technical knowledge"), 15], [w("التواصل", "Communication"), 10]],
  },
  product_designer: {
    department: "product",
    title: w("مصمم منتجات (UI/UX)", "Product Designer (UI/UX)"),
    about: w("تصمم تجربة بسيطة تجعل إدارة المتجر سهلة حتى لمن يستخدم هذه الأدوات لأول مرة.", "You'll design simple experiences that make running a store easy, even for first-time users."),
    doing: [
      w("فهم احتياج التجار من المقابلات والبيانات.", "Learn what sellers need from interviews and data."),
      w("رسم مسارات الاستخدام والنماذج الأولية واختبارها.", "Sketch flows and prototypes and test them."),
      w("تصميم واجهات واضحة للهاتف والكمبيوتر.", "Design clear interfaces for phones and computers."),
      w("تطوير نظام التصميم والحفاظ على اتساقه.", "Grow the design system and keep it consistent."),
      w("العمل مع المطورين حتى الإطلاق ومراجعة النتيجة.", "Work with developers through launch and review the result."),
    ],
    need: [
      w("خبرة سنتين على الأقل في تصميم المنتجات الرقمية.", "At least two years designing digital products."),
      w("إجادة Figma.", "Strong Figma skills."),
      w("أعمال تشرح المشكلة والقرارات، لا الشكل النهائي فقط.", "Work that explains the problem and decisions, not only the final look."),
      w("خبرة في تصميم واجهات عربية.", "Experience designing Arabic interfaces."),
    ],
    plus: [w("خبرة في لوحات التحكم أو التجارة الإلكترونية.", "Experience with dashboards or e-commerce."), w("معرفة بأساسيات HTML وCSS.", "Basic HTML and CSS.")],
    link: "portfolio",
    ask: [
      { type: "yes_no", label: w("هل صممت واجهة عربية من اليمين إلى اليسار؟", "Have you designed a right-to-left Arabic interface?") },
      { type: "long_text", label: w("احكِ لنا عن قرار تصميم غيّرته بعد اختبار مع مستخدمين.", "Tell us about a design decision you changed after testing with users."), max: 2000 },
    ],
    test: w("مهمة تصميم", "Design task"),
    scorecard: [[w("فهم المستخدم", "Understanding users"), 25], [w("تصميم التجربة", "Experience design"), 25], [w("تصميم الواجهة", "Interface design"), 25], [w("شرح القرارات", "Explaining decisions"), 15], [w("العمل مع الفريق", "Teamwork"), 10]],
  },
  product_manager: {
    department: "product",
    title: w("مدير منتج", "Product Manager"),
    about: w("تقرر مع الفريق ما نبنيه ولماذا، وتتابعه حتى يصل إلى التجار ويفيدهم.", "You'll decide with the team what we build and why, and see it through until it helps sellers."),
    doing: [
      w("التحدث مع التجار باستمرار لفهم مشكلاتهم.", "Talk to sellers often to understand their problems."),
      w("ترتيب الأولويات حسب الأثر والجهد.", "Set priorities by impact and effort."),
      w("كتابة متطلبات قصيرة وواضحة.", "Write short, clear requirements."),
      w("قيادة العمل مع التصميم والتطوير حتى الإطلاق.", "Lead work with design and engineering through launch."),
      w("قياس استخدام كل ميزة وتحديد الخطوة التالية.", "Measure how each feature is used and decide what comes next."),
    ],
    need: [
      w("خبرة سنتين على الأقل في إدارة منتج رقمي.", "At least two years managing a digital product."),
      w("قرارات تجمع بين الأرقام وآراء المستخدمين.", "Decisions that combine data and user feedback."),
      w("كتابة وتواصل واضحان بالعربية والإنجليزية.", "Clear writing and communication in Arabic and English."),
      w("فهم جيد لطريقة بناء البرمجيات.", "A good understanding of how software is built."),
    ],
    plus: [w("خبرة في التجارة الإلكترونية أو أدوات الأعمال.", "Experience in e-commerce or business tools."), w("استخدام SQL أو أدوات تحليل المنتجات.", "Experience with SQL or product analytics.")],
    link: "linkedin",
    ask: [
      "english",
      { type: "long_text", label: w("احكِ لنا عن ميزة أطلقتها. كيف عرفت أنها نجحت؟", "Tell us about a feature you launched. How did you know it worked?"), max: 2000 },
      { type: "long_text", label: w("ما أول شيء تحسّنه في طلبي؟ ولماذا؟", "What would you improve first in Tallaby, and why?"), max: 2000 },
    ],
    test: w("دراسة حالة منتج", "Product case study"),
    scorecard: [[w("فهم المستخدم", "Understanding users"), 25], [w("ترتيب الأولويات", "Prioritization"), 25], [w("التحليل", "Analysis"), 20], [w("التواصل", "Communication"), 15], [w("قيادة التنفيذ", "Driving delivery"), 15]],
  },
} as const satisfies Record<string, JobTemplate>;
