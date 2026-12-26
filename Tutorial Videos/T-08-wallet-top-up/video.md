---
id: T-08
slug: wallet-top-up
feature: Top up your wallet
roadmap: "§2.1 Money (wallet in EGP again since 2026-12-23)"
dashboard_path: /wallet (after paying: /wallet/top-up)
status: draft
duration_seconds: 30.5
voice: "Hanafi – Educational – Egyptian (DWMVT5WflKt0P8OPpIrY), eleven_v4, generation uteWYMmOsI8DT2RzMCNj"
made_on: 2026-12-26
replaces: https://youtube.com/shorts/eGLMKw2w4Xg
youtube_url:
youtube_embed:
youtube_title: "شحن محفظة متجرك في 4 خطوات | Tallaby"
youtube_title_ar: "طريقة شحن محفظة متجرك على طلبي #Shorts"
youtube_title_en: "How to top up your Tallaby wallet #Shorts"
---

**Second version.** The first one (https://youtube.com/shorts/eGLMKw2w4Xg) shows the wallet in dollars and is still opened by the dashboard's «كيف يعمل؟» button. After uploading this one: put its links above, change the T-08 id in `apps/dashboard/lib/tutorials/tutorial-videos.ts`, and take the old Short down.

**Not rendered yet** (2026-12-26, low memory): run the last two rebuild commands in Notes.

## YouTube (copy and paste)

**Title**

```text
شحن محفظة متجرك في 4 خطوات | Tallaby
```

**Description**

```text
طريقة شحن محفظة متجرك على طلبي بالجنيه من لوحة التحكم.

1. افتح «المحفظة» من القائمة.
2. اختر المبلغ، مثل 500 جنيه.
3. اختر «الدفع الإلكتروني».
4. اضغط «اشحن الآن» وأكمل الدفع.

https://tallaby.com
```

## Steps shown

| Time | Step | Voice |
|---|---|---|
| 0–4.3 s | Title card | «هَنِشْحِن مَحْفَظِة مَتْگَرَك عَلَى طَلَبي، فِي أَرْبَع خُطُوَات بَسِيطَة.» |
| 4.3–9.7 s | 1. افتح «المحفظة» من القائمة | «وَاحِد: اِفْتَح المَحْفَظَة مِن المِنْيُو.» |
| 9.7–14.9 s | 2. اختر المبلغ، مثل 500 جنيه | «اِتْنِين: اِخْتَار المَبْلَغ، زَيّ خُمْسُمِيِّة گْنِيه.» |
| 14.9–19.5 s | 3. اختر «الدفع الإلكتروني» | «تَلَاتَة: اِخْتَار الدَّفْع الإِلِكْتُرُونِي.» |
| 19.5–24.5 s | 4. اضغط «اشحن الآن» وأكمل الدفع | «أَرْبَعَة: اِضْغَط اِشْحَن الآن، وِكَمِّل الدَّفْع.» |
| 24.5–27.9 s | Result | «وِكِدَه الرَّصِيد وِصِل المَحْفَظَة فِي سَاعِتْهَا.» |
| 27.9–30.5 s | End card: المحفظة ‹ شحن المحفظة | Nothing is spoken |

## Voiceover script (full تشكيل, exactly as generated)

هَنِشْحِن مَحْفَظِة مَتْگَرَك عَلَى طَلَبي، فِي أَرْبَع خُطُوَات بَسِيطَة. وَاحِد: اِفْتَح المَحْفَظَة مِن المِنْيُو. اِتْنِين: اِخْتَار المَبْلَغ، زَيّ خُمْسُمِيِّة گْنِيه. تَلَاتَة: اِخْتَار الدَّفْع الإِلِكْتُرُونِي. أَرْبَعَة: اِضْغَط اِشْحَن الآن، وِكَمِّل الدَّفْع. وِكِدَه الرَّصِيد وِصِل المَحْفَظَة فِي سَاعِتْهَا.

Take 1 of `_voice-bank/T-08-wallet-top-up` (18.72 s), one generation, default settings, no tags. **Not transcribed** (the ElevenLabs credits ran out) and **nobody has listened yet:** check every word by ear before `status` becomes `ready`.

## Caption / post text

اشحن محفظة متجرك بالجنيه في 4 خطوات: افتح «المحفظة»، اختر المبلغ، اختر «الدفع الإلكتروني»، ثم اضغط «اشحن الآن». يُضاف الرصيد فور نجاح الدفع ولا تنتهي صلاحيته.

## Tags

طلبي, Tallaby, شحن المحفظة, محفظة المتجر, الدفع الإلكتروني, لوحة التحكم, متجر إلكتروني, شرح, مصر

## Notes

- **Source files checked (2026-12-26):** `wallet/{page,store-wallet.data,top-up.client}.tsx`, `wallet/top-up/page.tsx`, `store-wallet.lib.ts`. Labels are the strings from `apps/dashboard/messages/ar.json`.
- **Not checked:** the page was read in the code, not opened on production. The plans section on this page (F-161a) is not deployed and not shown.
- The payment company's own page is not shown: the button says «جارٍ فتح صفحة الدفع…», then the page after paying.
- The electronic payment card's details (card logos, secure payment line) and the provider's name are left out.
- **Fictional data:** store "نور", balance 30 جنيه, top-up 500 جنيه.
- **Rebuild:** `node work/screen.mjs`, `_kit/build.mjs`, `hyperframes render`, `_kit/finish.mjs`. The first version's files are in `work/old/`.
