# Identity gate

A shopper must recognise the theme with no logo, no words and no colour. The gate runs twice: on the brief, and on the finished pictures.

```
node .claude/skills/store-templates/scripts/theme-identity.mjs <new>,<neighbour>,<neighbour>,<neighbour> [--phone]
```

It puts the tops of the home pages side by side in grey. Neighbours: every theme of the same trade, every theme of the same direction, and the three that look nearest.

## Pass

- [ ] At least **three** differences from each neighbour: skeleton, order of attention, photo treatment, letters, navigation, product card, motion.
- [ ] **Two signature sections** nobody else has, and both survive "Use this theme" (they list the store's own records).
- [ ] The collection and product pages carry the theme too: its card, its letters, its corners.
- [ ] It still passes on a phone.

**Fail:** only the colours, photos or fonts differ. Go back to the brief.

## First run, 2026-12-30

- **12 flagships: pass.** Each has its own first screen, category display and product card.
- **12 of the older kept themes: mostly fail.** `barber`, `ghorza` and `pure` are the same split page; `saat`, `pure`, `volt`, `rokn`, `sakina` and `karat` all follow with the same round categories. `shanta`, `kasr` and `karat` have a first screen of their own.
- **In the code:** of the 110 gallery themes, 103 are built on the shared kit, with three headers between them, and 57 have exactly eight home sections.
