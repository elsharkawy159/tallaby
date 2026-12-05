/** One type scale, margin and keyboard treatment for every Mihna section: a clean grid, square corners, teal for action. */
export const styles = `
.wrap { box-sizing: border-box; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: clamp(16px, 4vw, 64px); padding-block: clamp(40px, 5vw, 88px); }
h1, h2, h3, p, dl, dd { margin: 0; }
h1, h2, h3 { font-family: var(--sf-font-heading); color: var(--sf-ink); line-height: 1.25; text-wrap: balance; }
h1 { font-size: clamp(32px, 3.9vw, 68px); font-weight: 700; }
h2 { font-size: clamp(26px, 2.6vw, 44px); font-weight: 600; }
h3 { font-size: clamp(18px, 1.4vw, 22px); font-weight: 600; }
p, dd { line-height: 1.7; }
a { color: inherit; text-underline-offset: 0.24em; }
a:focus-visible, summary:focus-visible { outline: 3px solid var(--sf-brand); outline-offset: 3px; }
img { display: block; }
.head { display: flex; justify-content: space-between; align-items: end; gap: 8px 16px; flex-wrap: wrap; padding-block-end: 16px; border-block-end: 1px solid var(--sf-line); }
.button, .link { display: inline-flex; min-block-size: 44px; min-inline-size: 44px; align-items: center; }
.link { text-decoration: underline; font-weight: 600; }
.button { box-sizing: border-box; background: var(--sf-brand); color: var(--sf-brand-ink); padding-inline: 28px; border-radius: var(--sf-radius); font-weight: 600; text-decoration: none; justify-content: center; }
.button:hover { background: var(--sf-ink); }
`;
