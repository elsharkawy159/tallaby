import { FileText, ImageIcon } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import { isTalentImage, talentFileUrl, type TalentFile } from "@workspace/lib/freelancers";

const size = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/** Private files. Each link checks the person again before it opens. */
export function FileList({ files, className }: { files: TalentFile[]; className?: string }) {
  if (files.length === 0) return null;
  return (
    <ul className={cn("flex flex-wrap gap-2", className)}>
      {files.map((file) => {
        const Icon = isTalentImage(file) ? ImageIcon : FileText;
        return (
          <li key={file.id} className="min-w-0">
            <a
              href={talentFileUrl(file.id)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-11 max-w-[280px] items-center gap-2 rounded-(--s-r-field) border border-(--s-line) bg-(--s-surface) px-3 py-1.5 text-[13px] text-(--s-text) hover:border-(--s-outline-hover)"
            >
              <Icon aria-hidden className="size-4 shrink-0 text-(--s-subtle)" />
              <bdi className="truncate font-semibold">{file.name}</bdi>
              <span dir="ltr" className="shrink-0 text-xs text-(--s-subtle)">
                {size(file.size)}
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
