import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { newStats, readStylesheet, sectionCss } from "./css";
import { readObjectLiteral } from "./literal";
import { compileTailwind, emptyConfig, looksLikeTailwind, mergeOpacityClasses, readTailwindConfig, tailwindThemeCss } from "./tailwind.server";
import { TAILWIND_THEME_VERSION } from "./tailwind-theme.generated";

const require = createRequire(import.meta.url);

async function css(classes: string, options: { version?: 3 | 4; config?: string; css?: string } = {}) {
  const stats = newStats();
  const compiled = await compileTailwind({
    candidates: classes.split(" "),
    version: options.version ?? 3,
    config: (options.config && readTailwindConfig(options.config)) || emptyConfig(),
    css: options.css ?? "",
    stats,
  });
  const used = { tags: new Set(["div"]), classes: new Set(classes.split(" ")), ids: new Set<string>() };
  return { out: sectionCss(readStylesheet(compiled, stats), { used, rewrites: { renamed: new Map(), openStates: new Map() }, inlineVars: [] }), stats };
}

describe("Tailwind for pasted pages", () => {
  it("embeds the theme of the installed version (else run scripts/generate.mjs)", () => {
    const pkg = require.resolve("tailwindcss/package.json");
    expect(TAILWIND_THEME_VERSION).toBe(JSON.parse(readFileSync(pkg, "utf8")).version);
    expect(tailwindThemeCss()).toBe(readFileSync(join(dirname(pkg), "theme.css"), "utf8").replace(/\r\n/g, "\n"));
  });

  it("writes CSS a section can hold: no layers, @property, nesting or preflight", async () => {
    const { out } = await css("flex shadow-lg hover:bg-red-500/50 md:grid-cols-3 translate-y-2 space-y-4 animate-spin");
    expect(out).not.toMatch(/@layer|@property|&|box-sizing|:host/);
    expect(out).toContain("@media (width >= 48rem)");
    expect(out).toMatch(/\*, ::before, ::after \{[^}]*--tw-translate-x: 0;/);
    // The keyframes' name is where the scoper can rename it.
    expect(out).toContain("animation: spin 1s linear infinite");
    expect(out).toContain("@keyframes spin");
  });

  it("gives v3 pages v3's values", async () => {
    const v3 = (await css("shadow-sm rounded-sm rounded ring blur-sm bg-red-500 bg-gradient-to-r from-red-500")).out;
    expect(v3).toContain("--color-red-500: #ef4444");
    expect(v3).toContain("--radius-sm: 0.125rem");
    expect(v3).toContain("0 1px 2px 0 var(--tw-shadow-color, rgb(0 0 0 / 0.05))");
    expect(v3).toContain("calc(3px + var(--tw-ring-offset-width))");
    expect(v3).toContain("--blur-sm: 4px");
    expect(v3).toContain("--tw-gradient-position: to right;");
    const v4 = (await css("rounded-sm bg-red-500", { version: 4 })).out;
    expect(v4).toContain("oklch(");
    expect(v4).toContain("--radius-sm: 0.25rem");
  });

  it("rewrites the opacity classes v4 dropped", () => {
    expect(mergeOpacityClasses(["bg-black", "bg-opacity-50", "p-4"])).toEqual(["bg-black/50", "p-4"]);
    expect(mergeOpacityClasses(["bg-gray-900", "hover:bg-opacity-75"])).toEqual(["bg-gray-900", "hover:bg-gray-900/75"]);
    expect(mergeOpacityClasses(["text-lg", "text-white", "text-opacity-80"])).toEqual(["text-lg", "text-white/80"]);
  });

  it("reads tailwind.config as a literal: values in, code out", async () => {
    const config = `tailwind.config = { darkMode: 'class', // comment
      theme: { container: { center: true, padding: '1rem' }, extend: { colors: { brand: { DEFAULT: '#123456', 500: '#abcdef', }, ink: 'rgb(var(--ink) / <alpha-value>)', bad: 'red;} body{display:none' },
        fontFamily: { sans: ['Open Sans', ...defaultTheme.fontFamily.sans] }, spacing: { 18: '4.5rem' }, boxShadow: { glow: "0 0 10px red" }, screens: { '3xl': '1800px' },
        fontSize: { huge: ['5rem', { lineHeight: '1' }] }, keyframes: { wiggle: { '0%, 100%': { transform: 'rotate(-3deg)' }, '50%': { transform: 'rotate(3deg)' } } }, animation: { wiggle: 'wiggle 1s infinite' } } },
      plugins: [require('x'), function ({ addUtilities }) { globalThis.pwned = true }], } ; after()`;
    const parsed = readTailwindConfig(config)!;
    expect(parsed.darkClass).toBe(true);
    expect(parsed.skipped).toBeGreaterThanOrEqual(3);
    expect((globalThis as { pwned?: boolean }).pwned).toBeUndefined();
    const { out } = await css("bg-brand text-brand-500 font-sans mt-18 shadow-glow 3xl:p-4 text-huge animate-wiggle container dark dark:p-2 bg-bad", { config });
    expect(out).toContain("--color-brand: #123456");
    expect(out).toContain('--font-sans: "Open Sans"');
    expect(out).toContain("--spacing-18: 4.5rem");
    expect(out).toContain("@media (width >= 1800px)");
    expect(out).toContain("animation: wiggle 1s infinite");
    expect(out).toContain("margin-inline: auto");
    expect(out).toContain(":where(.dark, .dark *)");
    expect(out).not.toMatch(/display: ?none|bg-bad/);
  });

  it("parses literals without running anything, and stops at any garbage", () => {
    expect(readObjectLiteral("{a:1,'b-c':[true,null,'x\\'y',],d:{e:-2.5}}", 0)).toEqual({ value: { a: 1, "b-c": [true, null, "x'y"], d: { e: -2.5 } }, skipped: 0 });
    expect(readObjectLiteral("{a: f(1,{b:2}), c: 'x' + y, d: `t${z}`, e() { return 1 }, ...g, h: 5}", 0)).toEqual({ value: { h: 5 }, skipped: 5 });
    expect(readObjectLiteral("require('x')", 0)).toBeNull();
    for (const garbage of ["{", "{a", "{a:", "{a:[", "{]", "{)}", "{'a", "{a:`", "{a:/*", "{,,,", "{a:]}"]) expect(() => readObjectLiteral(garbage, 0)).not.toThrow();
    expect(Object.getPrototypeOf(readObjectLiteral('{"__proto__": {"x": 1}}', 0)!.value)).toBeNull();
  });

  it("compiles the page's own @apply and @theme, and never loads a file or plugin", async () => {
    const { out, stats } = await css("btn card", {
      css: '@import "tailwindcss"; @import "./secret.css"; @plugin "fs"; @config "/etc/passwd"; @source "/"; @theme { --color-neon: #0f0; } @layer components { .btn { @apply px-4 bg-neon hover:underline; } .card { @apply btn nope p-2; } }',
    });
    expect(out).toContain("--color-neon: #0f0");
    expect(out).toContain(".btn:hover");
    expect(out).toMatch(/\.card \{\s+padding/);
    expect(stats.imports).toEqual(["./secret.css"]);
    expect(stats.removed).toBeGreaterThanOrEqual(3);
  });

  it("tells utility classes from a page's own", () => {
    const set = (text: string) => new Set(text.split(" "));
    expect(looksLikeTailwind(set("py-16 bg-amber-50 max-w-4xl mx-auto px-6 flex-col text-3xl font-bold"), set(""))).toBe(true);
    expect(looksLikeTailwind(set("hero hero-title card card-body btn btn-primary nav"), set(""))).toBe(false);
  });
});
