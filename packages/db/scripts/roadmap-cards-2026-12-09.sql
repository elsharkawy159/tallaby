-- Public /roadmap cards, 2026-12-09 (owner: "update dashboard /roadmap page").
-- PRODUCTION ONLY (`feature_requests` exists on production only; 0115 was never
-- applied on staging). One transaction; dry-run it with ROLLBACK first.
--
-- Source of truth for "launched": the tallaby.com/changelog entries
-- (apps/marketing/content/changelog/) and the ROADMAP.md §7 deploy log.
--  * Status moves are guarded on the old status, so a card someone already
--    moved in Admin is left alone. F-72 and L-bilingual-store were moved from
--    launched to waiting by the owner in Admin on 2026-12-09 01:22Z: untouched.
--  * F-12 (more carriers) and F-16 (WhatsApp campaigns) stay in progress.
--  * Not carded: digital products (not presented as live), anything built but
--    not deployed, Admin-only or internal work.
--  * New cards are insert-only by roadmap_ref.
--  * The guard at the end aborts (rolls back everything) if the counts differ.

BEGIN;

-- 1. Status moves -------------------------------------------------------------
-- COD deposit: live 2026-11-12 (0166), own rules 2026-11-28.
UPDATE public.feature_requests SET status = 'launched', launched_at = DATE '2026-11-12', updated_at = now()
 WHERE roadmap_ref = 'F-21' AND status = 'waiting';
-- Back-in-stock alerts (2026-10-30) and pre-orders (2026-11-25): both parts live.
UPDATE public.feature_requests SET status = 'launched', launched_at = DATE '2026-11-25', updated_at = now()
 WHERE roadmap_ref = 'F-23' AND status = 'in_progress';
-- WhatsApp order confirmation for every store (F-127) and the public API (F-17).
UPDATE public.feature_requests SET status = 'launched', launched_at = DATE '2026-12-03', updated_at = now()
 WHERE roadmap_ref IN ('F-14', 'F-17') AND status = 'waiting';

-- 2. New cards ------------------------------------------------------------------
INSERT INTO public.feature_requests
  (roadmap_ref, status, category, title, description, title_en, description_en, launched_at)
VALUES
  ('F-92', 'launched', 'products',
   'جدول المقاسات يقترح المقاس المناسب',
   'يكتب العميل مقاساته فيقترح له متجرك المقاس المناسب، فتقل المرتجعات بسبب المقاس.',
   'A size chart that suggests the right size',
   'Customers enter their measurements and your store suggests the size that fits, so fewer orders come back.',
   DATE '2026-11-12'),
  ('F-91', 'launched', 'products',
   'اطلب بيانات من العميل في المنتج',
   'مثل اسم يُطبع أو صورة يرفعها العميل، وتصلك مع الطلب.',
   'Ask the customer for details on a product',
   'Such as a name to print or a photo to upload, and you get it with the order.',
   DATE '2026-11-12'),
  ('F-100', 'launched', 'payments',
   'الدفع الإلكتروني بدون حساب بوابة دفع',
   'مع طلبي باي يدفع عملاؤك أونلاين دون أن تفتح حساب بوابة دفع، وتسحب نصيبك بعد توصيل الطلب.',
   'Online payments with no gateway account',
   'With Tallaby Pay, customers pay online without a payment gateway account of your own. You withdraw your share after delivery.',
   DATE '2026-11-20'),
  ('F-07f', 'launched', 'products',
   'حزم المنتجات بسعر واحد',
   'بِع عدة منتجات معًا كمنتج واحد بسعر واحد، مثل علبة هدايا، ويُخصم المخزون من كل منتج فيها.',
   'Product bundles at one price',
   'Sell several products together as one product at one price, such as a gift box. Stock comes off each product in it.',
   DATE '2026-11-27'),
  ('F-116', 'launched', 'marketing',
   'عرض قبل مغادرة صفحة الدفع',
   'إذا حاول العميل مغادرة صفحة الدفع دون طلب، يرى عرضًا تختاره: منتجًا أرخص أو كوبون خصم.',
   'An offer before customers leave checkout',
   'When a customer tries to leave checkout without ordering, they see an offer you pick: a cheaper product or a coupon.',
   DATE '2026-11-27'),
  ('L-whatsapp-button', 'launched', 'website',
   'زر واتساب في متجرك',
   'زر عائم في متجرك يفتح محادثة واتساب معك برسالة جاهزة، ليسألك العميل قبل أن يطلب.',
   'A WhatsApp button in your store',
   'A floating button opens a WhatsApp chat with you and a ready message, so customers can ask before they order.',
   DATE '2026-11-27'),
  ('L-store-fonts', 'launched', 'website',
   'خطوط أكثر، وخط مختلف لكل لغة',
   'اختر من خطوط جديدة لمتجرك، واختر خط النسخة العربية وخط النسخة الإنجليزية كلًّا على حدة.',
   'More fonts, and different fonts per language',
   'Pick from new fonts for your store, and choose the Arabic and English fonts separately.',
   DATE '2026-11-28'),
  ('F-118', 'launched', 'marketing',
   'منتجاتك على سوق طلبي',
   'سوق طلبي يجمع منتجات متاجر طلبي في مكان واحد. الظهور فيه مجاني، والطلب يتم من متجرك أنت.',
   'Your products on Tallaby Souq',
   'Tallaby Souq brings products from Tallaby stores together in one place. Listing is free, and orders happen in your own store.',
   DATE '2026-12-02'),
  ('F-125', 'launched', 'products',
   'فئات المتجر حتى خمسة مستويات',
   'رتّب منتجاتك في فئات داخل فئات حتى خمسة مستويات، ورتّبها بـ Drag & Drop.',
   'Store categories up to five levels deep',
   'Sort your products into categories inside categories, up to five levels, and reorder them with Drag & Drop.',
   DATE '2026-12-03'),
  ('F-134', 'launched', 'website',
   'صفحة للهيدر والفوتر وقائمة بالشكل الذي تريده',
   'غيّر أعلى متجرك وأسفله من صفحة واحدة: الشعار، وشريط الإعلانات، وقائمة من فئاتك وعلاماتك التجارية.',
   'A header and footer page, and a menu your way',
   'Change the top and bottom of your store from one page: the logo, the announcement bar, and a menu from your categories and brands.',
   DATE '2026-12-03'),
  ('F-119', 'launched', 'website',
   'عدّل متجرك بالكود، أو الصق صفحة جاهزة',
   'ثلاث طرق لتعديل تصميم المتجر: Drag & Drop، وUI Blocks للصق صفحة HTML جاهزة، ومحرر الكود للمطورين.',
   'Edit your store with code, or paste a ready page',
   'Three ways to edit your store design: Drag & Drop, UI Blocks to paste a ready HTML page, and the Code Editor for developers.',
   DATE '2026-12-03'),
  ('F-122', 'launched', 'website',
   'متجر الثيمات على themes.tallaby.com',
   'تصفح كل الثيمات المجانية حسب المجال والأسلوب واللون، وشاهد معاينة حية، ثم طبّق الثيم بضغطة.',
   'The theme store at themes.tallaby.com',
   'Browse every free theme by industry, style and color, see a live demo, then apply it in one click.',
   DATE '2026-12-03'),
  ('F-124', 'launched', 'other',
   'كل تطبيقات متجرك في apps.tallaby.com',
   'اكتشف التطبيقات التي تساعد متجرك على البيع، وأضف أيًّا منها إلى متجرك من نافذة واحدة.',
   'Every app for your store at apps.tallaby.com',
   'Find the apps that help your store sell, and add any of them to your store from one small window.',
   DATE '2026-12-03'),
  ('F-123', 'launched', 'other',
   'دليل طلبي لكل صفحة في لوحة التحكم',
   'على docs.tallaby.com تجد شرحًا قصيرًا لكل صفحة وتطبيق في طلبي، بالعربية والإنجليزية.',
   'Tallaby docs for every dashboard page',
   'docs.tallaby.com has a short guide to every Tallaby page and app, in Arabic and English.',
   DATE '2026-12-03'),
  ('F-128', 'launched', 'products',
   'إضافة منتج أسرع، مع فيديو وطلب مسبق',
   'نموذج إضافة المنتج أبسط، ويقبل فيديو للمنتج، وطلبًا مسبقًا بعدد أيام، وإخفاء المنتج عند نفاد المخزون.',
   'Faster product adding, with video and pre-order',
   'A simpler add product form that takes product videos, pre-orders by days, and can hide a product when it sells out.',
   DATE '2026-12-04'),

  -- Built and deployed, switched off until it is ready for every seller.
  ('F-135', 'in_progress', 'other',
   'Tallaby Mate: مساعد يجيب عن أسئلتك في لوحة التحكم',
   'اسأل «كيف أفعل…؟» أو «أين أجد…؟» داخل لوحة التحكم، واحصل على الإجابة ورابط الصفحة المناسبة.',
   'Tallaby Mate: answers to your questions in the dashboard',
   'Ask "how do I…" or "where is…" inside the dashboard, and get the answer with a link to the right page.',
   NULL)
ON CONFLICT (roadmap_ref) DO NOTHING;

-- 3. Guard ----------------------------------------------------------------------
DO $$
DECLARE
  n_launched int; n_in_progress int;
BEGIN
  SELECT count(*) INTO n_launched FROM public.feature_requests
   WHERE roadmap_ref IN ('F-21', 'F-23', 'F-14', 'F-17',
                         'F-92', 'F-91', 'F-100', 'F-07f', 'F-116', 'L-whatsapp-button', 'L-store-fonts',
                         'F-118', 'F-125', 'F-134', 'F-119', 'F-122', 'F-124', 'F-123', 'F-128')
     AND status = 'launched';
  SELECT count(*) INTO n_in_progress FROM public.feature_requests
   WHERE roadmap_ref = 'F-135' AND status = 'in_progress';
  IF n_launched <> 19 OR n_in_progress <> 1 THEN
    RAISE EXCEPTION 'roadmap cards guard: launched %, in progress % (expected 19, 1)', n_launched, n_in_progress;
  END IF;
END $$;

COMMIT;
