import { hiddenOn } from "./places.lib";
import { widgetCss } from "./widget.css";
import { FRAME_MESSAGES, type WidgetLook } from "./widget.types";

/**
 * Tallaby Chat's button on another website. It lives in a shadow root, so the
 * website's styles and ours never meet. The chat itself is our own page in a
 * frame, loaded the first time a shopper opens it.
 */

const script = (document.currentScript ?? document.querySelector("script[data-site][src*='/widget.js']")) as HTMLScriptElement | null;
const key = script?.dataset.site;
const page = window as unknown as { tallabyChat?: true };

function pageLocale(): "ar" | "en" {
  const { lang, dir } = document.documentElement;
  return /^ar/i.test(lang) || dir === "rtl" || /[\u0600-\u06ff]/.test(document.title) ? "ar" : "en";
}

function draw(look: WidgetLook, origin: string) {
  const locale = pageLocale();
  const labels = look.labels[locale];
  const text = look.text[locale];

  const host = document.createElement("div");
  // Inline and important: nothing in the website's own styles can move or hide it.
  for (const [name, value] of [["all", "initial"], ["position", "fixed"], ["z-index", "2147483000"], ["width", "0"], ["height", "0"], [look.side, "0"], ["bottom", "0"]] as const) host.style.setProperty(name, value, "important");
  const root = host.attachShadow({ mode: "open" });
  const css = widgetCss(look, text !== "");
  try {
    // Also works where the website forbids inline styles.
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    root.adoptedStyleSheets = [sheet];
  } catch {
    root.appendChild(document.createElement("style")).textContent = css;
  }

  const button = document.createElement("button");
  button.type = "button";
  button.className = "button";
  button.lang = locale;
  button.dir = locale === "ar" ? "rtl" : "ltr";
  button.setAttribute("aria-label", text || labels.open);
  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-expanded", "false");
  if (look.image) {
    const image = button.appendChild(document.createElement("img"));
    image.src = look.image;
    image.alt = "";
  } else {
    const svg = button.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "svg"));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    for (const line of look.icon) svg.appendChild(document.createElementNS(svg.namespaceURI!, "path")).setAttribute("d", line);
  }
  if (text) button.appendChild(document.createElement("span")).textContent = text;

  const panel = document.createElement("dialog");
  panel.className = "panel";
  panel.setAttribute("aria-label", text || labels.open);
  // Until the chat has loaded, and if it never does: a way back.
  const back = panel.appendChild(document.createElement("button"));
  back.type = "button";
  back.className = "back";
  back.textContent = "×";
  back.setAttribute("aria-label", labels.close);
  root.append(button, panel);

  const phone = window.matchMedia("(max-width: 767px)");
  let frame: HTMLIFrameElement | null = null;
  let pageOverflow = "";

  /** On phones the keyboard makes the visible page smaller: the chat keeps to what is left. */
  const fit = () => {
    const visible = window.visualViewport;
    const on = panel.open && phone.matches && visible;
    panel.style.height = on ? `${visible.height}px` : "";
    panel.style.top = on ? `${visible.offsetTop}px` : "";
  };

  const close = () => {
    if (!panel.open) return;
    panel.close();
    document.documentElement.style.overflow = pageOverflow;
    button.setAttribute("aria-expanded", "false");
    button.focus();
  };

  const open = () => {
    if (!frame) {
      frame = panel.appendChild(document.createElement("iframe"));
      frame.title = text || labels.open;
      frame.src = `${origin}/frame/${key}/${locale}`;
    } else frame.contentWindow?.postMessage(FRAME_MESSAGES.open, origin);
    pageOverflow = document.documentElement.style.overflow;
    if (phone.matches) {
      panel.showModal();
      document.documentElement.style.overflow = "hidden";
    } else panel.show();
    button.setAttribute("aria-expanded", "true");
    fit();
    if (panel.classList.contains("ready")) frame.focus();
  };

  button.addEventListener("click", () => (panel.open ? close() : open()));
  back.addEventListener("click", close);
  panel.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });
  panel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });
  // Turned or resized while open: a sheet and a panel are opened in different ways.
  phone.addEventListener("change", () => {
    if (!panel.open) return;
    close();
    open();
  });
  window.visualViewport?.addEventListener("resize", fit);
  window.visualViewport?.addEventListener("scroll", fit);
  window.addEventListener("message", (event) => {
    if (!frame || event.source !== frame.contentWindow || event.origin !== origin) return;
    if (event.data === FRAME_MESSAGES.close) close();
    if (event.data === FRAME_MESSAGES.ready) {
      panel.classList.add("ready");
      if (panel.open) frame.focus();
    }
  });

  let path = "";
  const place = () => {
    if (!host.isConnected) document.body.appendChild(host);
    if (path === location.pathname) return;
    path = location.pathname;
    const hidden = hiddenOn(path, look.hiddenPaths);
    if (hidden) close();
    button.hidden = hidden;
  };
  place();
  // Many stores change page without loading one, and some of them redraw the whole body.
  setInterval(place, 1000);
}

async function start(origin: string) {
  const answer = await fetch(`${origin}/api/widget?key=${encodeURIComponent(key!)}`, { credentials: "omit" });
  if (answer.status === 200) draw((await answer.json()) as WidgetLook, origin);
}

if (script && key && !page.tallabyChat) {
  page.tallabyChat = true;
  const { origin } = new URL(script.src);
  // Nothing here may ever break the store's page.
  const go = () => void start(origin).catch(() => {});
  if (document.readyState === "complete") go();
  else window.addEventListener("load", go, { once: true });
}
