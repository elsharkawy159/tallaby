/** Shared type scale and controls of Jouri's sections: quiet burgundy type on white, rose buttons. */
export const styles = `
.wrap { box-sizing: border-box; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-inline: clamp(16px, 4vw, 64px); padding-block: clamp(36px, 4.5vw, 72px); }
h1, h2, h3, p { margin: 0; }
h1, h2, h3 { font-family: var(--sf-font-heading); color: var(--sf-ink); line-height: 1.3; text-wrap: balance; }
h1 { font-size: clamp(34px, 5vw, 76px); font-weight: 500; }
h2 { font-size: clamp(22px, 2.4vw, 34px); font-weight: 500; color: var(--sf-brand); }
p { line-height: 1.75; }
a { color: inherit; text-underline-offset: 0.25em; }
a:focus-visible, summary:focus-visible { outline: 3px solid var(--sf-brand); outline-offset: 3px; }
img { display: block; }
.button, .link { display: inline-flex; min-block-size: 44px; min-inline-size: 44px; align-items: center; }
.link { text-decoration: underline; }
.button { justify-content: center; padding-inline: 32px; border-radius: var(--sf-radius); background: var(--sf-sun); color: #ffffff; font-weight: 600; text-decoration: none; transition: opacity 0.2s; }
.button:hover { opacity: 0.88; }
.soft { background: var(--sf-shelf); color: var(--sf-brand); }
`;
