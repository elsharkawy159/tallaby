import Image from "next/image";
import { APP_GLYPHS } from "@workspace/apps/glyphs";
import type { AppId } from "@workspace/apps";
import { cn } from "@workspace/ui/lib/utils";
import { appLogoSrc, manifestOf } from "@/lib/apps-site/apps-catalog";

/**
 * An app's tile, as in the dashboard's App Center: the company's own logo, or
 * the app's mark on its colour. Server only: the glyphs are the whole Simple
 * Icons set. Client lists get it as a node.
 */
export function AppLogo({ id, size = 56, className }: { id: AppId; size?: number; className?: string }) {
  const app = manifestOf(id);
  const src = appLogoSrc(app);
  return (
    <span
      aria-hidden
      className={cn("grid flex-none place-items-center overflow-hidden", src ? "bg-white shadow-[inset_0_0_0_1px_rgb(13_55_67/0.1)]" : "shadow-[inset_0_0_0_1px_rgb(127_127_127/0.16)]", className)}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.27), ...(src ? {} : { background: app.icon.background }) }}
    >
      {src ? (
        <Image src={src} alt="" width={size} height={size} className={cn("size-full object-contain", id === "tallaby_pay" && "p-[14%]")} />
      ) : (
        <svg viewBox="0 0 24 24" className="size-[52%]" style={{ fill: app.icon.foreground }}>
          <path d={APP_GLYPHS[id].path} />
        </svg>
      )}
    </span>
  );
}
