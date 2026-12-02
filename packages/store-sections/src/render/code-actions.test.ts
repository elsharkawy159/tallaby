// @vitest-environment jsdom
/**
 * The code sections' first-party behaviour in a DOM (F-119b). The markup is
 * what the cleaner writes (`sanitizeCodeHtml`), in the renderer's wrapper.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sanitizeCodeHtml } from "../code/sanitize-code";
import { cartCountText, findCodeAnchor, startCodeActions } from "./code-actions.client";

const node = (nodeId: string, html: string) => `<div data-node-id="${nodeId}" class="code-node">${sanitizeCodeHtml(html, { nodeId })}</div>`;
const $ = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const shown = (el: HTMLElement) => window.getComputedStyle(el).display !== "none";
const click = (el: Element, init: MouseEventInit = {}) => {
  const event = new window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init });
  el.dispatchEvent(event);
  return event;
};
const key = (target: EventTarget, name: string, init: KeyboardEventInit = {}) => {
  const event = new window.KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};
const frame = () => new Promise((resolve) => setTimeout(resolve, 40));

let count = 0;
let onProduct: ReturnType<typeof vi.fn<(action: string, productId: string) => Promise<unknown>>>;
let running: ReturnType<typeof startCodeActions> | undefined;
const start = (html: string) => {
  document.body.innerHTML = html;
  running = startCodeActions(document, { onProduct, cartCount: () => count });
};

beforeEach(() => {
  count = 0;
  onProduct = vi.fn(async () => undefined);
});
afterEach(() => {
  running?.stop();
  running = undefined;
  document.body.innerHTML = "";
  document.head.innerHTML = "";
});

describe("ids with any character in them", () => {
  it("never break a click, and a real one is still found", () => {
    const errors = vi.fn();
    window.addEventListener("error", errors);
    const odd = 'a\nb"c\\d\t]';
    document.body.innerHTML = `<div class="code-node" data-node-id="n1"><a href="#a%0Ab">x</a><a href="#nope%00%7F%22%5C">y</a><button data-tl-action="toggle">m</button><p>panel</p></div>`;
    $("button").setAttribute("data-tl-target", odd);
    $("p").id = odd;
    running = startCodeActions(document, { onProduct, cartCount: () => 0 });
    for (const link of document.querySelectorAll("a")) expect(click(link).defaultPrevented).toBe(false);
    expect(shown($("p"))).toBe(false);
    click($("button"));
    expect(shown($("p"))).toBe(true);
    expect(errors).not.toHaveBeenCalled();
    window.removeEventListener("error", errors);
  });
});

describe("add-to-cart and buy-now", () => {
  it("asks the host for the checked product and stops the link around it", () => {
    start(node("n1", '<a href="/products/x"><button data-tl-action="add-to-cart" data-tl-product="p1"><b>Add</b></button></a><button data-tl-action="buy-now" data-tl-product="p2">Buy</button>'));
    expect(click($("b")).defaultPrevented).toBe(true);
    expect(onProduct).toHaveBeenCalledWith("add-to-cart", "p1");
    click($("button"));
    expect(onProduct).toHaveBeenLastCalledWith("buy-now", "p2");
  });

  it("asks the host to change the wishlist and says on the button what is in it", () => {
    const wished = new Set(["p1"]);
    document.body.innerHTML = node("n1", '<button data-tl-action="wishlist" data-tl-product="p1">x</button><i data-tl-action="wishlist" data-tl-product="p2">x</i><b data-tl-action="wishlist">x</b>');
    running = startCodeActions(document, { onProduct, cartCount: () => 0, isWished: (id) => wished.has(id) });
    expect($("button").getAttribute("aria-pressed")).toBe("true");
    expect($("i").getAttribute("aria-pressed")).toBe("false");
    expect($("b").hasAttribute("aria-pressed")).toBe(false);
    click($("i"));
    expect(onProduct).toHaveBeenCalledWith("wishlist", "p2");
    wished.add("p2");
    running.refresh();
    expect($("i").getAttribute("aria-pressed")).toBe("true");
  });

  it("is busy until it settles and never runs twice", async () => {
    let done = () => {};
    onProduct.mockImplementation(() => new Promise<void>((resolve) => (done = resolve)));
    start(node("n1", '<button data-tl-action="add-to-cart" data-tl-product="p1">Add</button>'));
    const button = $("button");
    click(button);
    click(button);
    expect(onProduct).toHaveBeenCalledTimes(1);
    expect(button.getAttribute("aria-busy")).toBe("true");
    done();
    await frame();
    expect(button.hasAttribute("aria-busy")).toBe(false);
    onProduct.mockRejectedValueOnce(new Error("offline"));
    click(button);
    await frame();
    expect(button.hasAttribute("aria-busy")).toBe(false);
  });

  it("acts only inside a code node, and leaves a button without a product or a new-tab click alone", () => {
    start(
      `<button id="out" data-tl-action="add-to-cart" data-tl-product="p1">x</button>` +
        node("n1", '<a class="a" href="/p" data-tl-action="buy-now" data-tl-product="p1">x</a><a class="b" href="/p" data-tl-action="buy-now">y</a>'),
    );
    expect(click($("#out")).defaultPrevented).toBe(false);
    expect(click($(".a"), { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(click($(".b")).defaultPrevented).toBe(false);
    expect(onProduct).not.toHaveBeenCalled();
  });

  it("works from the keyboard on an element that isn't a button", async () => {
    start(node("n1", '<div data-tl-action="add-to-cart" data-tl-product="p1">Add</div><button data-tl-action="buy-now" data-tl-product="p1">Buy</button>'));
    const div = $("[role=button]");
    expect(div.tagName).toBe("DIV");
    expect(div.tabIndex).toBe(0);
    expect(key(div, "Enter").defaultPrevented).toBe(true);
    await frame();
    key(div, " ");
    await frame();
    key(div, "Enter", { repeat: true });
    expect(onProduct).toHaveBeenCalledTimes(2);
    // A real button clicks itself.
    expect(key($("button"), "Enter").defaultPrevented).toBe(false);
    expect($("button").hasAttribute("role")).toBe(false);
  });
});

describe("toggle", () => {
  const MENU = '<button class="open" data-tl-action="toggle" data-tl-target="menu">Menu</button><nav id="menu" style="display: flex"><a href="/x">x</a><button class="close" data-tl-action="toggle" data-tl-target="menu">Close</button></nav>';

  it("hides the panel when it starts, then opens and closes it with aria-expanded", () => {
    start(node("n1", MENU));
    const [open, menu] = [$(".open"), $("nav")];
    expect(shown(menu)).toBe(false);
    expect(menu.hasAttribute("data-tl-collapsible")).toBe(true);
    expect(open.getAttribute("aria-expanded")).toBe("false");
    expect(open.getAttribute("aria-controls")).toBe("c-n1-menu");
    click(open);
    // The author's own inline display is back.
    expect(menu.style.display).toBe("flex");
    expect(menu.hasAttribute("data-tl-open")).toBe(true);
    expect(open.getAttribute("aria-expanded")).toBe("true");
    click($(".close"));
    expect(shown(menu)).toBe(false);
    expect(open.getAttribute("aria-expanded")).toBe("false");
  });

  it("shows a panel the author's CSS hides", () => {
    document.head.innerHTML = "<style>.hidden{display:none}</style>";
    start(node("n1", '<button data-tl-action="toggle" data-tl-target="m">x</button><div id="m" class="hidden">y</div>'));
    click($("button"));
    expect(shown($("#c-n1-m"))).toBe(true);
    click($("button"));
    expect(shown($("#c-n1-m"))).toBe(false);
  });

  it("leaves a panel as designed while no button outside it is on screen (a desktop menu)", () => {
    document.head.innerHTML = '<style id="desktop">.open{display:none}</style>';
    start(node("n1", MENU));
    expect(shown($("nav"))).toBe(true);
    expect($("nav").hasAttribute("data-tl-collapsible")).toBe(false);
  });

  it("follows the screen size", async () => {
    start(node("n1", MENU));
    expect(shown($("nav"))).toBe(false);
    document.head.innerHTML = "<style>.open{display:none}</style>";
    window.dispatchEvent(new Event("resize"));
    await frame();
    expect(shown($("nav"))).toBe(true);
    document.head.innerHTML = "";
    window.dispatchEvent(new Event("resize"));
    await frame();
    expect(shown($("nav"))).toBe(false);
  });

  it("keeps a panel with no button outside it, or whose target is missing, visible", () => {
    start(node("n1", '<div id="a"><button data-tl-action="toggle" data-tl-target="a">x</button></div><button class="b" data-tl-action="toggle" data-tl-target="none">y</button>'));
    expect(shown($("#c-n1-a"))).toBe(true);
    expect(click($(".b")).defaultPrevented).toBe(false);
  });

  it("opens the panel of its own copy when a card repeats", () => {
    const card = node("n1", '<button data-tl-action="toggle" data-tl-target="m">x</button><p id="m">y</p>');
    start(card + card);
    const panels = document.querySelectorAll("p");
    click(document.querySelectorAll("button")[1]!);
    expect([...panels].map(shown)).toEqual([false, true]);
  });

  it("collapses a submenu once its menu opens", () => {
    start(node("n1", '<button class="a" data-tl-action="toggle" data-tl-target="m">x</button><div id="m"><button class="b" data-tl-action="toggle" data-tl-target="s">y</button><p id="s">z</p></div>'));
    click($(".a"));
    expect([shown($("#c-n1-m")), shown($("p"))]).toEqual([true, false]);
    click($(".b"));
    expect(shown($("p"))).toBe(true);
  });

  it("Escape closes the open panel and gives the focus back", () => {
    start(node("n1", MENU));
    expect(key(document, "Escape").defaultPrevented).toBe(false);
    click($(".open"));
    $("nav a").focus();
    key($("nav a"), "Escape");
    expect(shown($("nav"))).toBe(false);
    expect(document.activeElement).toBe($(".open"));
  });
});

describe("links to an id", () => {
  const scrolled: Element[] = [];
  beforeEach(() => {
    scrolled.length = 0;
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this);
    };
  });

  it("finds the id in its own node first, then in another, and never half of one", () => {
    start(node("a", '<a href="#faq">x</a><a class="own" href="#top">y</a><p id="top">t</p>') + node("b", '<h2 id="special-faq">no</h2><h2 id="faq">FAQ</h2><p id="top">other</p>'));
    expect(click($("a")).defaultPrevented).toBe(true);
    expect(scrolled.pop()).toBe($("#c-b-faq"));
    expect(document.activeElement).toBe($("#c-b-faq"));
    click($(".own"));
    expect(scrolled.pop()).toBe($("#c-a-top"));
    expect(findCodeAnchor(document, $(".code-node"), 'x"],[id="c-b-faq')).toBeNull();
  });

  it("leaves other links to the browser", () => {
    start('<section id="offers"></section><a id="out" href="#faq">x</a>' + node("a", '<a class="native" href="#offers">x</a><a class="top" href="#">y</a><p id="faq">z</p>'));
    for (const selector of ["#out", ".native", ".top"]) expect(click($(selector)).defaultPrevented, selector).toBe(false);
  });

  it("closes the menu it is in and opens what hides its target", () => {
    start(
      node("a", '<button class="m" data-tl-action="toggle" data-tl-target="menu">x</button><nav id="menu"><a href="#q">q</a></nav>') +
        node("b", '<button data-tl-action="toggle" data-tl-target="more">x</button><div id="more"><details><summary>s</summary><p id="q">a</p></details></div>'),
    );
    click($(".m"));
    click($("nav a"));
    expect(shown($("nav"))).toBe(false);
    expect(shown($("#c-b-more"))).toBe(true);
    expect(document.querySelector("details")!.open).toBe(true);
    expect(scrolled).toEqual([$("#c-b-q")]);
  });
});

describe("cart count", () => {
  it("is hidden at 0 and follows the cart", () => {
    start(node("a", '<span data-tl-cart-count="3">3</span>') + '<span id="out" data-tl-cart-count>9</span>');
    const badge = $(".code-node span");
    expect(shown(badge)).toBe(false);
    count = 2;
    running!.refresh();
    expect([shown(badge), badge.textContent]).toEqual([true, "2"]);
    count = 140;
    running!.refresh();
    expect(badge.textContent).toBe("99+");
    expect($("#out").textContent).toBe("9");
    expect(cartCountText(99)).toBe("99");
  });
});

describe("mounting", () => {
  it("picks up content that appears later and stops cleanly", async () => {
    count = 1;
    start("");
    document.body.insertAdjacentHTML("beforeend", node("a", '<span data-tl-cart-count></span><button data-tl-action="toggle" data-tl-target="m">x</button><p id="m">y</p>'));
    await frame();
    expect($("span").textContent).toBe("1");
    expect(shown($("p"))).toBe(false);
    running!.stop();
    click($("button"));
    expect(shown($("p"))).toBe(false);
    document.body.insertAdjacentHTML("beforeend", node("b", '<i data-tl-cart-count></i>'));
    await frame();
    expect($("i").textContent).toBe("");
  });
});
