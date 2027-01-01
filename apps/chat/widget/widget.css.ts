import type { WidgetLook } from "./widget.types";

const SIZE = 56;
const GAP = 12;

/** The button and the window around the frame. The colours and shape come from our server, never from the page. */
export function widgetCss({ background, ink, radius, dark, side, lift }: WidgetLook, hasText: boolean): string {
  const bottom = 20 + lift;
  const paper = dark ? "#161b1d" : "#fff";
  return [
    ":host{all:initial}",
    "*{box-sizing:border-box}",
    `.button{position:fixed;${side}:16px;bottom:calc(${bottom}px + env(safe-area-inset-bottom));display:flex;align-items:center;justify-content:center;gap:10px;height:${SIZE}px;${hasText ? "max-width:calc(100vw - 32px);padding:0 20px 0 18px" : `width:${SIZE}px;padding:0`};border:0;border-radius:${radius};overflow:hidden;cursor:pointer;background:${background};color:${ink};box-shadow:0 8px 24px rgb(0 0 0/.18);font:700 15px/1.6 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;white-space:nowrap;-webkit-tap-highlight-color:transparent}`,
    ".button[hidden]{display:none}",
    `.button:focus-visible,.back:focus-visible{outline:3px solid ${ink};outline-offset:-5px}`,
    ".button svg{flex:none;width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}",
    `.button img{flex:none;object-fit:cover;${hasText ? "width:32px;height:32px;border-radius:99px" : "width:100%;height:100%"}}`,
    ".button span{overflow:hidden;text-overflow:ellipsis}",
    `.panel{position:fixed;inset:auto;${side}:16px;bottom:${bottom + SIZE + GAP}px;width:380px;height:min(620px,calc(100dvh - ${bottom + SIZE + GAP + 16}px));max-width:none;max-height:none;margin:0;padding:0;border:0;border-radius:16px;overflow:hidden;background:${paper};color:${dark ? "#f2f5f4" : "#16211f"};box-shadow:0 0 0 1px rgb(0 0 0/.08),0 16px 48px rgb(0 0 0/.24)}`,
    "iframe{display:block;width:100%;height:100%;border:0;visibility:hidden}",
    ".ready iframe{visibility:visible}",
    ".back{position:absolute;top:8px;right:8px;width:44px;height:44px;border:0;border-radius:99px;background:none;color:inherit;font:28px/1 system-ui,sans-serif;cursor:pointer}",
    `.back:focus-visible{outline-color:currentColor}`,
    ".ready .back{display:none}",
    "@media (max-width:767px){.panel{left:0;right:0;top:0;bottom:auto;width:100%;height:100dvh;border-radius:0;box-shadow:none}}",
  ].join("\n");
}
