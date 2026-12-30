import { cn } from "@workspace/ui/lib/utils"
import {
  sanitizeRichTextHtml,
  isRichTextEmpty,
  hasRichTextMedia,
  mergeRichTextMediaFallback,
} from "./sanitize-html"

interface RichTextContentProps {
  html: string | null | undefined
  className?: string
  dir?: "ltr" | "rtl" | "auto"
  /** Keeps tables. For text written with the editor's `tables`. */
  tables?: boolean
}

export function RichTextContent({ html, className, dir, tables = false }: RichTextContentProps) {
  if (isRichTextEmpty(html)) return null

  const sanitized = sanitizeRichTextHtml(html ?? "", { tables })

  return (
    <div
      className={cn("rich-text-content", className)}
      dir={dir}
      dangerouslySetInnerHTML={{ __html: sanitized }}
    />
  )
}

export {
  isRichTextEmpty,
  sanitizeRichTextHtml,
  hasRichTextMedia,
  mergeRichTextMediaFallback,
}
