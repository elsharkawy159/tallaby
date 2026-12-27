import { describe, expect, it } from "vitest";
import { sanitizeCodeHtml } from "./sanitize-code";
import { findBlockedConstructs } from "./blocked";
import { CODE_CAROUSEL_ATTRS, CODE_MARKS, CODE_POPUP_ATTRS, isCodeCarouselAttr, isCodePopupAttr } from "./code-actions";

const clean = (html: string) => sanitizeCodeHtml(html, { nodeId: "n1" });

describe("sanitizeCodeHtml: allowed markup survives", () => {
  it("keeps a realistic product card", () => {
    const html =
      '<article class="card" data-product="42">' +
      '<a href="/products/linen-shirt" class="card__link">' +
      '<picture><source srcset="https://cdn.example.com/a.webp 1x, https://cdn.example.com/a@2x.webp 2x" type="image/webp" />' +
      '<img src="https://cdn.example.com/a.jpg" alt="Linen shirt" width="400" height="500" loading="lazy" decoding="async" /></picture>' +
      '<h3 class="card__title">Linen shirt</h3></a>' +
      '<p class="card__price"><s>EGP 900</s> <strong>EGP 750</strong> <small>VAT included</small></p>' +
      '<span class="badge" aria-label="On sale" role="status">Sale</span>' +
      "</article>";
    expect(clean(html)).toBe(html);
  });

  it("keeps a table", () => {
    const html =
      '<table class="sizes"><caption>Size guide</caption>' +
      "<thead><tr><th>Size</th><th colspan=\"2\">Chest</th></tr></thead>" +
      '<tbody><tr><td>M</td><td rowspan="2">100</td><td>cm</td></tr></tbody>' +
      "<tfoot><tr><td>All sizes in cm</td></tr></tfoot></table>";
    expect(clean(html)).toBe(html);
  });

  it("keeps a details FAQ", () => {
    const html =
      '<section class="faq"><h2>FAQ</h2>' +
      "<details open><summary>Do you ship to Alexandria?</summary><p>Yes, in 2 to 3 days.</p></details>" +
      "<details><summary>Can I return an item?</summary><p>Within <em>14 days</em>.</p></details>" +
      '<ol start="3" reversed type="a"><li>One</li></ol>' +
      '<p>Updated <time datetime="2026-11-26">today</time>.<br />Questions? <a href="mailto:hi@example.com">Email us</a> or <a href="tel:+201000000000">call</a>.</p>' +
      "</section>";
    expect(clean(html)).toBe(html);
  });

  it("keeps an inline SVG icon with a gradient, in browser case", () => {
    const html =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">' +
      "<title>Star</title>" +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox">' +
      '<stop offset="0" stop-color="#f90" /><stop offset="1" stop-color="#f30" stop-opacity="0.8" /></linearGradient></defs>' +
      '<path d="M12 2l3 7h7l-6 4 2 7-6-4-6 4 2-7-6-4h7z" fill="url(#g)" stroke="#000" stroke-width="1" stroke-linejoin="round" />' +
      "</svg>";
    const out = clean(html);
    expect(out).toContain("<linearGradient ");
    expect(out).toContain("</linearGradient>");
    expect(out).toContain('viewBox="0 0 24 24"');
    expect(out).toContain('gradientUnits="objectBoundingBox"');
    // The gradient id and its reference are prefixed together.
    expect(out).toContain('id="c-n1-g"');
    expect(out).toContain('fill="url(#c-n1-g)"');
    // Self-closed SVG children come back with an explicit end tag.
    expect(out).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">' +
        "<title>Star</title>" +
        '<defs><linearGradient id="c-n1-g" x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox">' +
        '<stop offset="0" stop-color="#f90"></stop><stop offset="1" stop-color="#f30" stop-opacity="0.8"></stop></linearGradient></defs>' +
        '<path d="M12 2l3 7h7l-6 4 2 7-6-4-6 4 2-7-6-4h7z" fill="url(#c-n1-g)" stroke="#000" stroke-width="1" stroke-linejoin="round"></path>' +
        "</svg>",
    );
  });

  it("accepts SVG names in any case", () => {
    expect(clean('<SVG VIEWBOX="0 0 1 1"><LINEARGRADIENT ID="a"></LINEARGRADIENT></SVG>')).toBe(
      '<svg viewBox="0 0 1 1"><linearGradient id="c-n1-a"></linearGradient></svg>',
    );
  });
});

describe("sanitizeCodeHtml: ids", () => {
  it("prefixes every id and ARIA id reference", () => {
    expect(clean('<div id="hero"><h2 id="t">Hi</h2><p aria-labelledby="t hero">x</p></div>')).toBe(
      '<div id="c-n1-hero"><h2 id="c-n1-t">Hi</h2><p aria-labelledby="c-n1-t c-n1-hero">x</p></div>',
    );
  });

  it("uses the node id it was given", () => {
    expect(sanitizeCodeHtml('<p id="a">x</p>', { nodeId: "node_9-Z" })).toBe('<p id="c-node_9-Z-a">x</p>');
  });

  it("drops an empty id", () => {
    expect(clean('<p id="">x</p>')).toBe("<p>x</p>");
  });
});

describe("sanitizeCodeHtml: links", () => {
  it("forces rel on target=_blank", () => {
    expect(clean('<a href="https://example.com" target="_blank">x</a>')).toBe(
      '<a href="https://example.com" target="_blank" rel="noopener noreferrer">x</a>',
    );
    expect(clean('<a href="https://example.com" target="_BLANK" rel="nofollow opener">x</a>')).toBe(
      '<a href="https://example.com" target="_blank" rel="noopener noreferrer nofollow">x</a>',
    );
  });

  it("drops any other target", () => {
    expect(clean('<a href="/x" target="_top">x</a>')).toBe('<a href="/x">x</a>');
    expect(clean('<a href="/x" target="checkout">x</a>')).toBe('<a href="/x">x</a>');
  });

  it("keeps allowed hrefs and drops the rest", () => {
    expect(clean('<a href="#faq">x</a>')).toBe('<a href="#faq">x</a>');
    expect(clean('<a href="?page=2">x</a>')).toBe('<a href="?page=2">x</a>');
    expect(clean('<a href="http://example.com">x</a>')).toBe('<a href="http://example.com">x</a>');
    expect(clean('<a href="//evil.com">x</a>')).toBe("<a>x</a>");
    expect(clean('<a href="\\\\evil.com">x</a>')).toBe("<a>x</a>");
    expect(clean('<a href="/\\evil.com">x</a>')).toBe("<a>x</a>");
    expect(clean('<a href="ftp://example.com">x</a>')).toBe("<a>x</a>");
  });

  it("allows only https or relative image sources", () => {
    expect(clean('<img src="/a.png" alt="" />')).toBe('<img src="/a.png" alt="" />');
    expect(clean('<img src="http://example.com/a.png" alt="a" />')).toBe('<img alt="a" />');
    expect(clean('<img srcset="/a.png 1x, http://x.com/b.png 2x" alt="a" />')).toBe('<img alt="a" />');
  });
});

describe("sanitizeCodeHtml: style", () => {
  it("keeps a safe style", () => {
    expect(clean('<div style="color: red; padding: 1rem 2rem; background-image: url(https://cdn.example.com/a.jpg)">x</div>')).toBe(
      '<div style="color: red; padding: 1rem 2rem; background-image: url(https://cdn.example.com/a.jpg)">x</div>',
    );
  });

  it("drops a style that fails as a whole", () => {
    expect(clean('<div style="color: red; background: url(javascript:alert(1))">x</div>')).toBe("<div>x</div>");
    expect(clean('<div style="width: expression(alert(1))">x</div>')).toBe("<div>x</div>");
    expect(clean('<div style="background: url(//evil.com/a.png)">x</div>')).toBe("<div>x</div>");
    expect(clean('<div style="color: red; behavior: url(x.htc)">x</div>')).toBe("<div>x</div>");
    expect(clean('<div style="color: re\\64">x</div>')).toBe("<div>x</div>");
    expect(clean('<div style="not a declaration">x</div>')).toBe("<div>x</div>");
  });
});

describe("sanitizeCodeHtml: removed content", () => {
  it("removes blocked tags with their content and never leaks their text", () => {
    expect(clean("<p>a</p><script>alert(1)</script><style>p{color:red}</style><textarea>secret</textarea><p>b</p>")).toBe(
      "<p>a</p><p>b</p>",
    );
    expect(clean('<form action="/x"><input name="card" /><button>Pay</button></form><p>ok</p>')).toBe("<p>ok</p>");
  });

  it("removes comments and conditional comments", () => {
    expect(clean("<!-- hi --><p>a</p><!--[if IE]><p>ie</p><![endif]-->")).toBe("<p>a</p>");
  });

  it("drops a link inside an SVG but keeps its text", () => {
    expect(clean('<svg><a href="https://example.com"><text>x</text></a></svg>')).toBe("<svg>x</svg>");
  });

  it("removes every event handler", () => {
    expect(clean('<div onclick="x()" ONMOUSEOVER="y()" data-x="1">a</div>')).toBe('<div data-x="1">a</div>');
  });

  it("drops data-* names the builder and storefront runtimes read", () => {
    expect(
      clean('<div data-node-id="x" data-section-id="y" data-editor-action="delete" data-sf-link="/a" data-part="p" data-slot="s" data-card="1">a</div>'),
    ).toBe('<div data-card="1">a</div>');
  });

  it("keeps data-setting, the editor's click-to-input mark (F-146d)", () => {
    const marked = '<h2 data-setting="heading">a</h2><p data-setting="slide-1.line">b</p>';
    expect(clean(marked)).toBe(marked);
  });

  it("keeps the sideways row's mark, always without a value, and no other data-sf-*", () => {
    expect(clean("<div data-sf-rail>a</div>")).toBe("<div data-sf-rail>a</div>");
    expect(clean('<div DATA-SF-RAIL="javascript-x">a</div>')).toBe("<div data-sf-rail>a</div>");
    expect(clean('<div data-sf-rail-x data-sf-rails data-sf-scroll="horizontal" data-sf-swap="1">a</div>')).toBe("<div>a</div>");
  });

  it("keeps the marks of our own photo comparison, dots and counting numbers, with their own values only", () => {
    const marks = '<div data-sf-ba style="--sf-ba: 50%"><div data-sf-ba-layer="after">a</div><div data-sf-ba-layer="before">b</div><div data-sf-ba-rail><div data-sf-ba-handle tabindex="0" role="slider">c</div></div></div>';
    expect(clean(marks)).toBe(marks);
    const dots = '<div data-sf-hotspot="text" data-hs-static><button type="button" data-sf-hotspot-dot aria-expanded="false">+</button><div data-sf-hotspot-pop>a</div></div><b data-sf-count><i data-sf-count-live>7</i></b>';
    expect(clean(dots)).toBe(dots);
    expect(clean('<div data-sf-ba="1" data-sf-ba-layer="top" data-sf-hotspot="" data-hs-static="x" data-hs-open data-sf-count="9">a</div>')).toBe("<div>a</div>");
    const steps = '<div data-sf-steps="3" data-sf-track><i data-sf-step-item="0" data-sf-step-own>a</i><i data-sf-steps-media data-sf-step-media="7">b</i><i data-sf-scroll="progress" data-sf-axis="y"></i></div>';
    expect(clean(steps)).toBe(steps);
    expect(clean('<div data-sf-steps="99" data-sf-step="1" data-sf-step-item="8" data-sf-scroll="scrub-photo" data-sf-frame="x" data-sf-live>a</div>')).toBe("<div>a</div>");
    // The handle alone takes the keyboard focus.
    expect(clean('<div tabindex="0">a</div><div data-sf-ba-handle tabindex="2">b</div><button tabindex="-1">c</button>')).toBe('<div>a</div><div data-sf-ba-handle>b</div><button type="button">c</button>');
    expect(clean('<div inert="false">a</div><button inert>b</button>')).toBe('<div inert>a</div><button type="button" inert>b</button>');
    expect(clean('<img data-tl-slide="image" src="/a.png"><p data-tl-slide="photo">x</p>')).toBe('<img data-tl-slide="image" src="/a.png" /><p>x</p>');
  });

  it("keeps the motion marks (F-148a) with exactly their values, and drops every other", () => {
    expect(CODE_MARKS["data-sf-scroll"]).toEqual(["progress", "parallax", "zoom", "fade-exit", "track", "highlight"]);
    expect(CODE_MARKS["data-sf-depth"]).toEqual(["-2", "-1", "1", "2"]);
    expect(CODE_MARKS["data-sf-frame"]).toEqual([""]);
    expect(CODE_MARKS["data-sf-swap"]).toEqual([""]);
    for (const effect of CODE_MARKS["data-sf-scroll"]!) {
      expect(clean(`<div data-sf-scroll="${effect}">a</div>`), effect).toBe(`<div data-sf-scroll="${effect}">a</div>`);
    }
    for (const depth of ["-2", "-1", "1", "2"]) {
      expect(clean(`<img data-sf-scroll="parallax" data-sf-depth="${depth}" src="/a.png">`)).toBe(`<img data-sf-scroll="parallax" data-sf-depth="${depth}" src="/a.png" />`);
    }
    const frame = '<section data-tl-motion="2" data-sf-track><div data-sf-frame><img data-sf-scroll="zoom" src="/a.png" /></div><a href="/p" data-sf-swap><img src="/a.png" /><img src="/b.png" /></a><h2 data-reveal="blur-in">a</h2></section>';
    expect(clean(frame)).toBe(frame);
    expect(clean(' <div DATA-TL-MOTION=" 2 ">a</div>')).toBe(' <div data-tl-motion="2">a</div>');
    for (const bad of [
      'data-tl-motion="3"', 'data-tl-motion="1"', "data-tl-motion", 'data-tl-motions="2"',
      'data-sf-scroll="horizontal"', 'data-sf-scroll="scrub-photo"', 'data-sf-scroll="scrub-copy"', 'data-sf-scroll="Parallax"', "data-sf-scroll",
      'data-sf-depth="9"', 'data-sf-depth="0"', 'data-sf-depth="+1"', 'data-sf-depth="1.5"', "data-sf-depth",
      'data-sf-frame="1"', 'data-sf-swap="x"', 'data-sf-mv="2"', "data-sf-live", 'data-sf-h="4"', "data-sf-h-pin", "data-sf-scrub",
    ]) {
      expect(clean(`<div ${bad}>a</div>`), bad).toBe("<div>a</div>");
    }
  });

  it("drops attribute values that carry markup", () => {
    expect(clean('<img src="/a.png" alt="</style><b>" title="ok" />')).toBe('<img src="/a.png" title="ok" />');
  });

  it("keeps the carousel contract's attributes as written, with every value it allows (CODE_CAROUSEL_ATTRS)", () => {
    const samples: Record<string, string[]> = {
      "data-carousel": [""], "data-carousel-track": [""], "data-carousel-slide": [""], "data-carousel-bar": [""], "data-carousel-play": [""],
      "data-carousel-dot": ["0", "1", "5", "49"], "data-carousel-go": ["-1", "1"], "data-interval": ["3000", "10000"], "data-autoplay": ["0", "1"],
    };
    expect(Object.keys(samples).sort()).toEqual(Object.keys(CODE_CAROUSEL_ATTRS).sort());
    for (const [name, values] of Object.entries(samples)) {
      for (const value of values) {
        expect(isCodeCarouselAttr(name, value), `${name}=${value}`).toBe(true);
        const html = value ? `<div ${name}="${value}">a</div>` : `<div ${name}>a</div>`;
        expect(clean(html), `${name}=${value}`).toBe(html);
      }
    }
    expect(isCodeCarouselAttr("data-carousel-go", "2")).toBe(false);
    expect(isCodeCarouselAttr("data-carousel-dot", "-1")).toBe(false);
    expect(isCodeCarouselAttr("data-autoplay", "true")).toBe(false);
    expect(isCodeCarouselAttr("data-carousel-ready", "")).toBe(false);
    // A whole slideshow as the kit writes it survives byte for byte.
    const show = '<div data-carousel data-interval="6000" data-autoplay="1" role="region" aria-roledescription="carousel"><div data-carousel-track><div data-carousel-slide aria-roledescription="slide"><img data-tl-slide="image" src="/a.png" /></div></div><div data-carousel-bar><button type="button" data-carousel-dot="0" aria-current="true">1</button><button type="button" data-carousel-play aria-pressed="false">p</button><button type="button" data-carousel-go="-1">b</button><button type="button" data-carousel-go="1">n</button></div></div>';
    expect(clean(show)).toBe(show);
  });

  it("keeps the popup contract's attributes as written, with every value it allows (CODE_POPUP_ATTRS), and nothing else", () => {
    const samples: Record<string, string[]> = {
      "data-tl-popup": ["enter", "exit", "timer"],
      "data-tl-popup-delay": ["0", "5", "30", "300"],
      "data-tl-popup-once": ["visitor", "session"],
      "data-tl-popup-place": ["center", "corner"],
      "data-tl-popup-close": [""],
    };
    expect(Object.keys(samples).sort()).toEqual(Object.keys(CODE_POPUP_ATTRS).sort());
    for (const [name, values] of Object.entries(samples)) {
      for (const value of values) {
        expect(isCodePopupAttr(name, value), `${name}=${value}`).toBe(true);
        const html = value ? `<div ${name}="${value}">a</div>` : `<div ${name}>a</div>`;
        expect(clean(html), `${name}=${value}`).toBe(html);
      }
    }
    for (const [name, value] of [["data-tl-popup", "scroll"], ["data-tl-popup", ""], ["data-tl-popup-delay", "-1"], ["data-tl-popup-delay", "1000"], ["data-tl-popup-delay", "05"], ["data-tl-popup-once", "always"], ["data-tl-popup-place", "top"], ["data-tl-popup-close", "x"], ["data-tl-popup-open", ""], ["data-tl-popup-x", "1"]] as const) {
      expect(isCodePopupAttr(name, value), `${name}=${value}`).toBe(false);
      expect(clean(`<div ${name}="${value}">a</div>`), `${name}=${value}`).toBe("<div>a</div>");
    }
    // A popup as the kit writes it survives byte for byte; popover and command attributes never do.
    const box = '<div data-tl-popup="timer" data-tl-popup-delay="10" data-tl-popup-once="visitor" data-tl-popup-place="corner" class="pu"><button type="button" data-tl-popup-close aria-label="Close">x</button></div>';
    expect(clean(box)).toBe(box);
    expect(clean('<div data-tl-popup="enter" popover="manual"><button popovertarget="x" commandfor="x" command="show-modal">x</button></div>')).toBe('<div data-tl-popup="enter"><button type="button">x</button></div>');
  });

  it("drops a data-* value that is a javascript: URL", () => {
    expect(clean('<div data-href="javascript:alert(1)" data-ok="yes">a</div>')).toBe('<div data-ok="yes">a</div>');
  });
});

describe("sanitizeCodeHtml: buttons", () => {
  it("always writes type=button and keeps only the global attributes", () => {
    expect(
      clean('<button class="btn" id="go" title="Go" dir="rtl" lang="ar" role="tab" style="color: red" aria-label="Go" aria-controls="menu" data-x="1">Go <strong>now</strong></button>'),
    ).toBe(
      '<button type="button" class="btn" id="c-n1-go" title="Go" dir="rtl" lang="ar" role="tab" style="color: red" aria-label="Go" aria-controls="c-n1-menu" data-x="1">Go <strong>now</strong></button>',
    );
    for (const source of ["<button>x</button>", "<button type>x</button>", '<button type="submit">x</button>', "<BUTTON TYPE=ReSeT>x</BUTTON>", '<button type="button" type="submit">x</button>', '<button type="&#115;ubmit">x</button>', "<button type=menu>x"]) {
      expect(clean(source), source).toBe('<button type="button">x</button>');
    }
  });

  it("lets the keyboard skip a link that is hidden from screen readers, and nothing else", () => {
    const hidden = '<a href="/products/x" tabindex="-1" aria-hidden="true"><img src="/a.png" alt="" /></a>';
    expect(clean(hidden)).toBe(hidden);
    expect(clean('<A ARIA-HIDDEN="true" href="/x" TABINDEX=" -1 ">x</A>')).toBe('<a aria-hidden="true" href="/x" tabindex="-1">x</a>');
    expect(clean('<button><a href="/x" tabindex="-1" aria-hidden="true">x</a></button>')).toBe('<button type="button"><a href="/x" tabindex="-1" aria-hidden="true">x</a></button>');
    // A link people can see stays within the keyboard's reach.
    for (const hides of ["", ' aria-hidden="false"', " aria-hidden", ' aria-hidden=""', ' aria-hidden="true false"', ' aria-label="true"', ` title=' aria-hidden="true"'`]) {
      expect(clean(`<a href="/x" tabindex="-1"${hides}>x</a>`), hides).not.toContain("tabindex");
      expect(clean(`<a href="/x" tabindex="-1"${hides}>x</a>`), hides).toContain('href="/x"');
    }
    // A value that tries to break out is only text, and not the word "true".
    expect(clean(`<a href="/x" tabindex="-1" aria-hidden='true" onfocus="alert(1)'>x</a>`)).toBe('<a href="/x" aria-hidden="true&quot; onfocus=&quot;alert(1)">x</a>');
    for (const value of ["0", "1", "-2", "-1x", "- 1", "-1.0", "", "-01"]) expect(clean(`<a href="/x" tabindex="${value}" aria-hidden="true">x</a>`), value).toBe('<a href="/x" aria-hidden="true">x</a>');
    for (const tag of ["button", "div", "span", "summary", "li"]) expect(clean(`<${tag} tabindex="-1" aria-hidden="true">x</${tag}>`), tag).not.toContain("tabindex");
  });

  it("drops every attribute that submits, opens or commands something", () => {
    const attrs = [
      'form="f"', 'formaction="/x"', 'formmethod="post"', 'formtarget="_blank"', 'formenctype="text/plain"', "formnovalidate", 'FormAction="https://evil.example"',
      'name="a"', 'value="b"', 'popovertarget="p"', 'popovertargetaction="show"', 'popover="auto"', 'command="show-modal"', 'commandfor="d"', 'COMMANDFOR="d"',
      'interestfor="d"', 'invoketarget="d"', "autofocus", "disabled", 'accesskey="x"', 'tabindex="9"', 'onclick="x()"', "contenteditable", 'is="x-y"', 'slot="s"', 'href="/x"',
    ];
    for (const attr of attrs) expect(clean(`<button ${attr}>x</button>`), attr).toBe('<button type="button">x</button>');
    expect(clean(`<button ${attrs.join(" ")}>x</button>`)).toBe('<button type="button">x</button>');
  });

  it("gives no other tag a type, name or popover attribute", () => {
    expect(clean('<div type="button" name="a" popover id="p">x</div>')).toBe('<div id="c-n1-p">x</div>');
  });

  it("turns a button inside a link or another button into a span with the same look and action", () => {
    expect(clean('<a href="/products"><button class="btn" type="submit">Shop</button></a>')).toBe('<a href="/products"><span class="btn">Shop</span></a>');
    expect(clean('<a href="/p"><b><button data-tl-action="add-to-cart" data-tl-product="p1">Add</button></b></a>')).toBe(
      '<a href="/p"><b><span data-tl-action="add-to-cart" data-tl-product="p1">Add</span></b></a>',
    );
    expect(clean("<button>a<b><button class=x>b</button></b></button>")).toBe('<button type="button">a<b><span class="x">b</span></b></button>');
    // After the link or button closed, a button is a button again.
    expect(clean('<a href="/p">x</a><button>y</button><button>z</button>')).toBe('<a href="/p">x</a><button type="button">y</button><button type="button">z</button>');
    // An unclosed button ends where the next one starts, as in a browser.
    expect(clean("<button>a<button>b")).toBe('<button type="button">a</button><button type="button">b</button>');
  });

  it("drops a button inside an SVG but keeps its text, and removes one inside a form", () => {
    expect(clean("<svg><button>x</button></svg>")).toBe("<svg>x</svg>");
    expect(clean("<form><button>Pay</button></form><button>ok</button>")).toBe('<button type="button">ok</button>');
  });
});

describe("sanitizeCodeHtml: data-tl-*", () => {
  it("keeps a wishlist button of a product", () => {
    expect(clean('<button data-tl-action="wishlist" data-tl-product="p1" aria-pressed="false">x</button>')).toBe(
      '<button type="button" data-tl-action="wishlist" data-tl-product="p1" aria-pressed="false">x</button>',
    );
    expect(clean('<button data-tl-action="wish-list" data-tl-product="p 1">x</button>')).toBe('<button type="button">x</button>');
  });

  it("keeps the four attributes with valid values", () => {
    expect(clean('<button data-tl-action="add-to-cart" data-tl-product="0f7c-A_9">Add</button>')).toBe(
      '<button type="button" data-tl-action="add-to-cart" data-tl-product="0f7c-A_9">Add</button>',
    );
    expect(clean('<a href="/products/x" data-tl-action=" buy-now " data-tl-product=p1>Buy</a>')).toBe('<a href="/products/x" data-tl-action="buy-now" data-tl-product="p1">Buy</a>');
    expect(clean('<button DATA-TL-ACTION="toggle" Data-TL-Target="menu">Menu</button><nav id="menu">x</nav>')).toBe(
      '<button type="button" data-tl-action="toggle" data-tl-target="c-n1-menu">Menu</button><nav id="c-n1-menu">x</nav>',
    );
    expect(clean("<span data-tl-cart-count></span>")).toBe("<span data-tl-cart-count></span>");
    // A value is emptied, never passed on.
    expect(clean('<span data-tl-cart-count="7">7</span>')).toBe("<span data-tl-cart-count>7</span>");
  });

  it("reads an entity-encoded value as its text", () => {
    expect(clean('<b data-tl-action="&#116;oggle" data-tl-target="m&#101;nu">x</b>')).toBe('<b data-tl-action="toggle" data-tl-target="c-n1-menu">x</b>');
  });

  it("drops a value that isn't on the list", () => {
    const bad = [
      'data-tl-action="submit"', 'data-tl-action="Toggle"', 'data-tl-action="toggle add-to-cart"', "data-tl-action", 'data-tl-action="constructor"',
      'data-tl-product="a b"', 'data-tl-product="a/b"', 'data-tl-product="&quot;]&gt;"', `data-tl-product="${"a".repeat(65)}"`, 'data-tl-product=""', 'data-tl-product="منتج"',
      'data-tl-target=""', 'data-tl-target="a b"', 'data-tl-target="<b>"', 'data-tl-target="javascript:alert(1)"',
    ];
    for (const attr of bad) expect(clean(`<i ${attr}>x</i>`), attr).toBe("<i>x</i>");
  });

  it("drops every other data-tl-* name, the runtime's own included", () => {
    expect(clean('<i data-tl-open data-tl-collapsible="" data-tl-x="1" data-tl-actions="toggle" data-tl-="a" DATA-TL-OPEN="1" data-tlx="ok">x</i>')).toBe('<i data-tlx="ok">x</i>');
  });
});

describe("sanitizeCodeHtml: nodeId", () => {
  it("throws on a bad nodeId", () => {
    for (const nodeId of ["", "a b", "a\"b", "x".repeat(65), "<x>", "a.b"]) {
      expect(() => sanitizeCodeHtml("<p>x</p>", { nodeId })).toThrow();
    }
    expect(() => sanitizeCodeHtml("<p>x</p>", { nodeId: undefined as unknown as string })).toThrow();
  });

  it("returns '' for empty input", () => {
    expect(clean("")).toBe("");
  });
});

describe("findBlockedConstructs", () => {
  it("reports kinds with 1-based line and column", () => {
    const source = [
      '<div class="x">',          // 1
      "  <script>alert(1)</script>", // 2
      '  <img src="a.png" onerror="x()">', // 3
      '  <a href="java&#x09;script:alert(1)">x</a>', // 4
      "  <form><iframe></iframe></form>", // 5
      "<style>p{}</style><object></object><embed>", // 6
      '<meta charset="utf-8"><base href="/"><link rel="stylesheet">', // 7
      "{%- javascript -%}alert(1){% endjavascript %}", // 8
      "</div>",
    ].join("\n");
    const issues = findBlockedConstructs(source).map(({ kind, line, column }) => ({ kind, line, column }));
    expect(issues).toEqual([
      { kind: "script", line: 2, column: 3 },
      { kind: "event_handler", line: 3, column: 20 },
      { kind: "javascript_url", line: 4, column: 12 },
      { kind: "form", line: 5, column: 3 },
      { kind: "iframe", line: 5, column: 9 },
      { kind: "style_tag", line: 6, column: 1 },
      { kind: "object", line: 6, column: 19 },
      { kind: "object", line: 6, column: 36 },
      { kind: "meta", line: 7, column: 1 },
      { kind: "base", line: 7, column: 23 },
      { kind: "link", line: 7, column: 38 },
      { kind: "javascript_tag", line: 8, column: 1 },
    ]);
  });

  it("finds entity-encoded and split javascript: schemes", () => {
    expect(findBlockedConstructs('<a href="&#106;avascript&colon;x">').map((i) => i.kind)).toEqual(["javascript_url"]);
    expect(findBlockedConstructs('<a href="java\nscript:x">')[0]).toMatchObject({ kind: "javascript_url", line: 1, column: 10 });
    expect(findBlockedConstructs('<a href="JaVaScRiPt:x">').map((i) => i.kind)).toEqual(["javascript_url"]);
  });

  it("still checks inside comment and raw blocks", () => {
    const source = "{% comment %}<script>x</script>{% endcomment %}\n{% raw %}<iframe>{% endraw %}";
    expect(findBlockedConstructs(source).map(({ kind, line }) => ({ kind, line }))).toEqual([
      { kind: "script", line: 1 },
      { kind: "iframe", line: 2 },
    ]);
  });

  it("does not report allowed code or look-alike names", () => {
    expect(
      findBlockedConstructs(
        '<div class="hero" data-on="1"><link-card></link-card><baseline></baseline>{% stylesheet %}.a{}{% endstylesheet %}<p>Shipping on time</p></div>',
      ),
    ).toEqual([]);
  });

  it("writes messages that name no other platform", () => {
    const all = findBlockedConstructs('<script><style><form><iframe><object><meta><base><link><a onclick="x" href="javascript:x">{% javascript %}');
    expect(new Set(all.map((i) => i.kind)).size).toBe(11);
    for (const issue of all) {
      expect(issue.message).toMatch(/\S/);
      expect(issue.message.toLowerCase()).not.toMatch(/shopify|salla|zid|woocommerce|wix|squarespace|bigcommerce/);
    }
  });
});
