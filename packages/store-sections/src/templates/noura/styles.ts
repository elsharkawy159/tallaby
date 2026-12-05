/** The same type scale, margins and keyboard treatment across the colour panels. */
export const styles = `
.wrap { box-sizing: border-box; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: clamp(20px, 4vw, 64px); padding-block: clamp(36px, 4.5vw, 72px); }
h1, h2, h3, p { margin: 0; }
h1, h2, h3 { font-family: var(--sf-font-heading); color: var(--sf-ink); line-height: 1.28; text-wrap: balance; }
h1 { font-size: clamp(36px, 4.6vw, 76px); font-weight: 700; }
h2 { font-size: clamp(27px, 3vw, 48px); font-weight: 600; }
p { line-height: 1.65; }
a { color: inherit; text-underline-offset: 0.22em; }
a:focus-visible, summary:focus-visible { outline: 3px solid var(--sf-ink); outline-offset: 3px; }
img { display: block; }
.button, .link { display: inline-flex; min-block-size: 44px; min-inline-size: 44px; align-items: center; }
.link { text-decoration: underline; }
.button { background: var(--sf-brand); color: var(--sf-brand-ink); padding-inline: 24px; border-radius: var(--sf-radius); font-weight: 700; text-decoration: none; justify-content: center; }
`;
