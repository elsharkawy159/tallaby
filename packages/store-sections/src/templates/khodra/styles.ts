export const styles = `
.wrap { box-sizing: border-box; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: clamp(20px, 5vw, 80px); padding-block: clamp(48px, 6vw, 96px); }
h1, h2, h3, p, figure, blockquote { margin: 0; }
h1, h2, h3 { font-family: var(--sf-font-heading); font-weight: 750; line-height: 1.2; text-wrap: balance; }
h1 { font-size: clamp(42px, 6.3vw, 96px); }
h2 { font-size: clamp(32px, 4.3vw, 64px); }
h3 { font-size: clamp(21px, 2vw, 32px); }
p, blockquote { line-height: 1.6; }
img { display: block; max-inline-size: 100%; }
.button, .outline, .link { display: inline-flex; align-items: center; justify-content: center; min-block-size: 48px; min-inline-size: 44px; font-weight: 700; }
.button, .outline { border-radius: 32px; padding-inline: 30px; text-decoration: none; }
.button { background: var(--sf-sun); color: #fff; }
.outline { border: 1px solid currentColor; }
a:focus-visible, summary:focus-visible { outline: 3px solid currentColor; outline-offset: 3px; }
.eyebrow { font-weight: 700; font-size: 15px; }
.split { display: grid; align-items: center; gap: clamp(24px, 6vw, 96px); }
@media (min-width: 760px) { .split { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
`;
