import type { FoundPage } from "../reader.types";
import { getFirstMetaContent, getFirstText, normalizeText, type Page } from "./page.lib";

const MAX_TEXT = 20_000;
const FRAME = "script,style,noscript,template,svg,nav,header,footer,aside,form,iframe,button,select,[role=navigation],[role=dialog],[aria-hidden=true],[hidden]";

/** The page's own words, one line for each block, without the menu and the footer. Null when nothing is written there. */
export function readPolicyPage($: Page, url: string): FoundPage | null {
  const title = getFirstText($, ["main h1", "h1"]) ?? getFirstMetaContent($, ['meta[property="og:title"]']) ?? getFirstText($, ["title"]) ?? "";
  $(FRAME).remove();
  const main = ["main", "[role=main]", "article", ".entry-content", "#content"].map((selector) => $(selector).first()).find((part) => normalizeText(part.text()).length >= 80) ?? $("body");
  main.find("p,li,h1,h2,h3,h4,h5,h6,tr,div,section,br,dt,dd").each((_, el) => void $(el).append("\n"));
  const text = main
    .text()
    .split("\n")
    .map(normalizeText)
    .filter((line, index, lines) => line && line !== lines[index - 1])
    .join("\n")
    .slice(0, MAX_TEXT);
  return text.length >= 40 && !text.includes("\uFFFD") ? { url, title: title.slice(0, 200), text } : null;
}
