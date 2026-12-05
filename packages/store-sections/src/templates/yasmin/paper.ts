/** Shared typesetting for the studio's catalogue pages. Included in each scoped stylesheet. */
export const paperStyles = `
.sheet { box-sizing: border-box; max-width: var(--sf-max-width, 1320px); margin-inline: auto; padding: clamp(36px, 6vw, 88px) clamp(18px, 5vw, 76px); }
h1, h2, h3, p { margin: 0; }
h1, h2, h3 { color: var(--sf-brand); font-family: var(--sf-font-heading); font-weight: 500; text-wrap: balance; }
h1 { font-size: clamp(46px, 6.5vw, 94px); line-height: 1.12; }
h2 { font-size: clamp(36px, 4vw, 60px); line-height: 1.2; }
p { line-height: 1.7; }
a { color: inherit; }
a:focus-visible, summary:focus-visible { outline: 3px solid var(--sf-brand); outline-offset: 3px; }
img { display: block; max-width: 100%; border-radius: var(--sf-radius, 0px); }
.cta { display: inline-flex; align-items: center; justify-content: center; min-height: 46px; padding-inline: 24px; background: var(--sf-brand); color: var(--sf-brand-ink); text-decoration: none; border-radius: var(--sf-radius, 0px); }
.rule { display: block; width: 48px; height: 4px; background: var(--sf-sun); margin-block-end: 20px; }
`;
