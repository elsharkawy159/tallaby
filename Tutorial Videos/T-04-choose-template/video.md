---
id: T-04
slug: choose-template
feature: Choose your store's theme
roadmap: "§2.1 Website (themes)"
dashboard_path: /stores/[storeId]/website/templates
status: draft
duration_seconds: 34.1
voice: "Hanafi – Educational – Egyptian (DWMVT5WflKt0P8OPpIrY), eleven_v4, generation VzSUY6VL0yXzp3EpAXiO"
made_on: 2026-12-26
replaces: https://youtube.com/shorts/9jGoOXYKP_Y
youtube_url:
youtube_embed:
youtube_title: "اختيار ثيم لمتجرك في 4 خطوات | Tallaby"
youtube_title_ar: "طريقة اختيار ثيم لمتجرك على طلبي #Shorts"
youtube_title_en: "How to choose a theme for your Tallaby store #Shorts"
---

**Second version.** The first one (https://youtube.com/shorts/9jGoOXYKP_Y) says «القالب»; the dashboard now says «الثيم». It is still opened by the dashboard's «كيف يعمل؟» button. After uploading this one: put its links above, change the T-04 id in `apps/dashboard/lib/tutorials/tutorial-videos.ts`, and take the old Short down.

## YouTube (copy and paste)

**Title**

```text
اختيار ثيم لمتجرك في 4 خطوات | Tallaby
```

**Description**

```text
طريقة اختيار ثيم لمتجرك من لوحة التحكم في طلبي.

1. افتح «الثيمات» من المتجر الإلكتروني.
2. اختر الفئة المناسبة لعملك.
3. اضغط «معاينة» لترى الثيم على الهاتف.
4. اضغط «استخدام الثيم» وأكّد.

إذا كان متجرك منشورًا، يُطبَّق الثيم على المسودة: اضغط «نشر التغييرات» ليراه عملاؤك.

https://tallaby.com
```

## Steps shown

| Time | Step | Voice |
|---|---|---|
| 0–4.5 s | Title card | «هَنِخْتَار ثِيم لِمَتْگَرَك عَلَى طَلَبي، فِي أَرْبَع خُطُوَات بَسِيطَة.» |
| 4.5–9.3 s | 1. افتح «الثيمات» من المتجر الإلكتروني | «وَاحِد: مِن المَتْگَر الإِلِكْتُرُونِي، اِفْتَح الثِّيمَات.» |
| 9.3–14.1 s | 2. اختر الفئة المناسبة لعملك | «اِتْنِين: اِخْتَار الفِئَة المُنَاسْبَة لِشُغْلَك.» |
| 14.1–20.1 s | 3. اضغط «معاينة» لترى الثيم على الهاتف | «تَلَاتَة: اِضْغَط مُعَايْنَة، وِشُوف الثِّيم عَلَى المُوبَايِل.» |
| 20.1–26.7 s | 4. اضغط «استخدام الثيم» وأكّد | «أَرْبَعَة: اِضْغَط اِسْتِخْدَام الثِّيم، وِأَكِّد.» |
| 26.7–31.5 s | Result | «وِكِدَه مَتْگَرَك لُه شَكْل گْدِيد، وِمُنْتَگَاتَك زَيّ مَا هِيَّ.» |
| 31.5–34.1 s | End card: المتجر الإلكتروني ‹ الثيمات | Nothing is spoken |

## Voiceover script (full تشكيل, exactly as generated)

هَنِخْتَار ثِيم لِمَتْگَرَك عَلَى طَلَبي، فِي أَرْبَع خُطُوَات بَسِيطَة. وَاحِد: مِن المَتْگَر الإِلِكْتُرُونِي، اِفْتَح الثِّيمَات. اِتْنِين: اِخْتَار الفِئَة المُنَاسْبَة لِشُغْلَك. تَلَاتَة: اِضْغَط مُعَايْنَة، وِشُوف الثِّيم عَلَى المُوبَايِل. أَرْبَعَة: اِضْغَط اِسْتِخْدَام الثِّيم، وِأَكِّد. وِكِدَه مَتْگَرَك لُه شَكْل گْدِيد، وِمُنْتَگَاتَك زَيّ مَا هِيَّ.

Take 1 of `_voice-bank/T-04-choose-template` (22.24 s), one generation, default settings, no tags. **Not transcribed** (the ElevenLabs credits ran out) and **nobody has listened yet:** check every word by ear before `status` becomes `ready`. Cuts sit in the take's real pauses; nothing is sped up or stretched.

## Caption / post text

اختر ثيم متجرك في 4 خطوات: افتح «الثيمات»، اختر الفئة، اضغط «معاينة»، ثم «استخدام الثيم» وأكّد. منتجاتك تبقى كما هي، ومتجرك المنشور لا يتغير حتى تنشر.

## Tags

طلبي, Tallaby, ثيمات المتجر, تصميم المتجر, لوحة التحكم, متجر إلكتروني, شرح, مصر

## Notes

- **Source files checked (2026-12-26):** `website/templates/{page,templates.client,template-card.client,template-preview.client}.tsx`, `website/website-overview.client.tsx`, and the theme's preview page in `apps/ecommerce` (`(template-preview)/template-preview/[key]`). Labels are the strings from `apps/dashboard/messages/ar.json` and `packages/store-editor/src/messages/ar.json`.
- **Not checked:** the page was read in the code, not opened on production.
- **The closing sentence is ahead of the page.** It says the store has a new look. For a store that is already live (the case shown), the theme goes to the draft and the live store changes only after «نشر التغييرات». The screen says so: the toast, the box «تغييرات غير منشورة» and the outlined publish button. A never-published store with an active product goes live at once.
- «معاينة» opens the theme's page in a new browser tab. The browser's own bar and going back to the dashboard tab are not shown.
- Not checked at runtime: which niches and which first themes a home store sees, and the order of the categories. The categories «health» and «pets» have no Arabic label in the messages, so the real page may show those English words; they are left out. **This may be a real bug on the page.**
- Website › Overview's live preview, visibility switch and links are left out.
- **Pictures:** the repo's own theme screenshots (`rokn`, `sakina`, `tallaby-classic`); the shop names in them are the themes' demo content.
- **Fictional data:** store "نور", last published 10 ديسمبر 2026.
- The first version's files are in `work/old/`.
- **Rebuild:** `node work/screen.mjs`, then `_kit/build.mjs` and `_kit/render.sh` (see `_kit/README.md`).
