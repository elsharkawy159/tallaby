/** Dafa's shared type scale, margins, buttons and the stitched-label edge. Included in each scoped stylesheet. */
export const styles = `
.wrap { box-sizing: border-box; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: clamp(16px, 4vw, 64px); padding-block: clamp(40px, 5vw, 88px); }
h1, h2, h3, p { margin: 0; }
h1, h2, h3 { font-family: var(--sf-font-heading); color: inherit; font-weight: 600; line-height: 1.2; text-wrap: balance; }
h1 { font-size: clamp(40px, 5vw, 84px); }
h2 { font-size: clamp(30px, 3.4vw, 54px); }
h3 { font-size: clamp(22px, 1.9vw, 30px); }
p { line-height: 1.7; }
a { color: inherit; text-underline-offset: 0.25em; }
a:focus-visible, summary:focus-visible { outline: 3px solid currentColor; outline-offset: 3px; }
img { display: block; max-inline-size: 100%; }
.button, .link { display: inline-flex; align-items: center; min-block-size: 44px; min-inline-size: 44px; }
.link { text-decoration: underline; font-weight: 600; }
.button { justify-content: center; padding-inline: 26px; background: var(--sf-brand); color: var(--sf-brand-ink); border-radius: var(--sf-radius); font-weight: 700; text-decoration: none; }
.stitched { position: relative; }
.stitched::after { content: ""; position: absolute; inset: 7px; border: 1.5px dashed currentColor; border-radius: calc(var(--sf-radius) * 0.6); opacity: 0.45; pointer-events: none; }
`;
