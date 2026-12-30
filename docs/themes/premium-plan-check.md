# The premium UI plan, checked

The owner's "Tallaby themes: premium UI improvement plan" (2026-12-30), compared with the code the same day. Checked by reading code and pictures; no speed or sales numbers were measured.

**Verdict: adopt it.** Its main point, distinctiveness, is right and is our real problem. Its second point, discovery, is mostly built already.

| The plan says | What we found | Decision |
|---|---|---|
| P0 Themes look alike | True for the older ones: 103 of 110 use one shared kit with three headers. Not for the 38 flagships, which draw their own sections but aren't released | Release the flagships; `identity-gate.md` for everything new |
| P0 Collection pages need sort, filters, chips, reset, count, no results | Built on every storefront: filter panel on computers and a sheet on phones, applied-filter chips, "clear all", result count, empty state | Keep. Next step is each theme's own look for them |
| P1 Shoppable look | Built as a library section (`gallery-shop-look`); few themes use it | Atelier themes should |
| P1 Sticky buy bar | Built on product pages for phones, a setting in theme files | Keep |
| P1 Restrained motion | Motion levels exist; durations were not written down | Now in `release-checklist.md` |
| Build in code, apart from the ready-made sections | Already how flagships are made | Keep |
| Share behaviour, not looks | Same rule | In `README.md` |
| Five directions | Useful. Our flagships have no quiet one | `directions.md` |
| A brief per theme | We had six concept lines, without collection, product and motion | `briefs/_template.md` |
| Release gates, accessibility, speed targets | Partly tested by code (contrast, tap targets); keyboard and speed were not on a list | `release-checklist.md` |
| Opt-in moves for existing stores, with undo | Already so: stores keep their copy, picking a theme can be undone | Keep |
| Test with merchants, compare sales before and after | Not done, no baseline | Open: needs the first release and real stores |

**Not taken as written:** boxed promotions and discount blocks, because templates carry no offer copy (only the product's own old price); and numbers about other platforms, which come from small samples.
