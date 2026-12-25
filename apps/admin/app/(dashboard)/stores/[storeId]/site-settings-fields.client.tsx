"use client";

import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import { shrinkPhoto } from "@workspace/lib/images/client";
import { MEDIA_BUCKET } from "@workspace/lib/media";
import { getSocialPlatform } from "@workspace/store-sections/social";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { cn } from "@workspace/ui/lib/utils";
import { createSignedUpload, createUploadPaths, recordUpload } from "@/app/(builder)/stores/[storeId]/editor/admin-store-media.server";
import { createClient } from "@/supabase/client";

export function Group({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h4 className="text-sm font-semibold">{title}</h4>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export function Field({ id, label, hint, error, children, className }: { id: string; label: string; hint?: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id} className="text-xs font-medium">
        {label}
      </Label>
      {children}
      {error ? <p className="text-xs text-destructive-foreground">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/** An image the storefront shows: a preview, Upload (to the store's media library) and a URL field. */
export function ImageField({
  storeId,
  id,
  label,
  hint,
  value,
  onChange,
  shape = "square",
}: {
  storeId: string;
  id: string;
  label: string;
  hint: string;
  value: string;
  onChange: (url: string) => void;
  shape?: "square" | "wide";
}) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const upload = async (picked: File) => {
    setUploading(true);
    try {
      // "wide" is the banner and the share image, the rest the logo and the browser icon.
      const file = await shrinkPhoto(picked, shape === "wide" ? "catalog" : "logo");
      const paths = await createUploadPaths(storeId, { shared: false, types: [file.type] });
      if (!paths.success) throw new Error(paths.error === "invalidType" ? "Use a JPG, PNG, WebP or SVG image." : "The upload could not start.");
      const signed = await createSignedUpload(storeId, paths.data[0]!);
      if (!signed.success) throw new Error("The upload could not start.");
      const { error } = await createClient()
        .storage.from(MEDIA_BUCKET)
        .uploadToSignedUrl(signed.data.path, signed.data.token, file, { cacheControl: "31536000", contentType: file.type });
      if (error) throw new Error(error.message);
      const recorded = await recordUpload(storeId, { storagePath: signed.data.path, filename: file.name });
      if (!recorded.success) throw new Error(recorded.error === "tooLarge" ? "The image is too large." : "The image was not accepted.");
      onChange(recorded.data.url);
      toast.success(`${label} uploaded. Save to use it.`);
    } catch (error) {
      toast.error((error as Error).message || "Upload failed. Try again.");
    } finally {
      setUploading(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="flex gap-3">
      <div
        className={cn(
          "relative grid shrink-0 place-items-center overflow-hidden rounded-lg border bg-[repeating-conic-gradient(var(--muted)_0_25%,transparent_0_50%)] bg-[length:12px_12px]",
          shape === "wide" ? "h-16 w-28" : "size-16",
        )}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element -- any host the seller used; preview only
          <img src={value} alt="" className="size-full object-contain" />
        ) : (
          <ImagePlus className="size-5 text-muted-foreground" aria-hidden />
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-1.5">
        <Label htmlFor={id} className="text-xs font-medium">
          {label}
        </Label>
        <div className="flex gap-1.5">
          <Input id={id} dir="ltr" value={value} onChange={(e) => onChange(e.target.value)} placeholder="https://…" className="h-8 text-xs" />
          <input
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void upload(file);
            }}
          />
          <Button type="button" variant="outline" size="sm" className="h-8 shrink-0" onClick={() => input.current?.click()} disabled={uploading}>
            {uploading ? <LoaderCircle className="size-3.5 animate-spin" aria-hidden /> : "Upload"}
          </Button>
          {value && (
            <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0" onClick={() => onChange("")} aria-label={`Remove ${label.toLowerCase()}`}>
              <Trash2 className="size-3.5" aria-hidden />
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
    </div>
  );
}

const choiceClass = (on: boolean) =>
  cn("h-7 px-2 text-xs", on && "bg-primary-soft text-primary-ink hover:bg-primary-soft hover:text-primary-ink");

export function Choice({
  label,
  options,
  value,
  onChange,
  allowClear = false,
}: {
  label: string;
  options: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
  allowClear?: boolean;
}) {
  return (
    <div className="space-y-1.5" role="group" aria-label={label}>
      <p className="text-xs font-medium">{label}</p>
      <div className="flex flex-wrap gap-1">
        {allowClear && (
          <Button type="button" size="sm" variant="soft" aria-pressed={value === ""} className={choiceClass(value === "")} onClick={() => onChange("")}>
            Theme
          </Button>
        )}
        {options.map((o) => (
          <Button
            key={o.id}
            type="button"
            size="sm"
            variant="soft"
            aria-pressed={value === o.id}
            className={choiceClass(value === o.id)}
            onClick={() => onChange(o.id)}
          >
            {o.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

export function SocialIcon({ platform, className, muted = false }: { platform: string; className?: string; muted?: boolean }) {
  const p = getSocialPlatform(platform);
  if (!p) return null;
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill={muted ? "currentColor" : p.color}>
      <path d={p.icon} />
    </svg>
  );
}
