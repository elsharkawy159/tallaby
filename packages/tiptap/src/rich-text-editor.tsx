"use client"



import { useEffect, useRef, useState, type ReactNode } from "react"

import { EditorContent, useEditor, type ChainedCommands, type Editor } from "@tiptap/react"

import {

  AlignCenter,

  AlignLeft,

  AlignRight,

  BetweenHorizontalStart,
  BetweenVerticalStart,
  Bold,

  Heading1,

  Heading2,

  Heading3,

  Highlighter,

  ImageIcon,

  Italic,

  Link2,

  List,

  ListOrdered,

  Quote,

  Redo2,

  Underline as UnderlineIcon,

  Table2,
  TableColumnsSplit,
  TableRowsSplit,
  Trash2,
  Undo2,

} from "lucide-react"

import { Button } from "@workspace/ui/components/button"

import { cn } from "@workspace/ui/lib/utils"

import { createRichTextExtensions } from "./editor-extensions"



const LABELS = {

  heading1: "Heading 1",

  heading2: "Heading 2",

  heading3: "Heading 3",

  bold: "Bold",

  italic: "Italic",

  underline: "Underline",

  highlight: "Highlight",

  bulletList: "Bullet list",

  numberedList: "Numbered list",

  quote: "Quote",

  link: "Link",

  image: "Image",

  alignLeft: "Align left",

  alignCenter: "Align center",

  alignRight: "Align right",

  primaryColor: "Primary color",

  undo: "Undo",

  redo: "Redo",

  linkUrl: "Link URL",

  imageUrl: "Image URL",

  table: "Table",

  addRow: "Add row",

  addColumn: "Add column",

  deleteRow: "Delete row",

  deleteColumn: "Delete column",

  deleteTable: "Delete table",

}

/** The toolbar's words; apps pass their translation. */

export type RichTextEditorLabels = typeof LABELS



interface RichTextEditorProps {

  value?: string

  onChange?: (html: string) => void

  placeholder?: string

  className?: string

  dir?: "ltr" | "rtl"

  disabled?: boolean

  onImageUpload?: (file: File) => Promise<string | null>

  /** The image picker's `accept` list (default JPEG and PNG). */

  imageAccept?: string

  labels?: RichTextEditorLabels

  /** Adds tables. Show and save the text with `tables` too, or they are cleaned away. */

  tables?: boolean

  /** False leaves the image button out. */

  images?: boolean

  /** Screen-reader name of the text box. */

  ariaLabel?: string


}



function ToolbarButton({

  active,

  disabled,

  onClick,

  children,

  label,

}: {

  active?: boolean

  disabled?: boolean

  onClick: () => void

  children: ReactNode

  label: string

}) {

  return (

    <Button

      type="button"

      variant={active ? "default" : "ghost"}

      size="sm"

      className="h-8 w-8 p-0"

      disabled={disabled}

      onMouseDown={(event) => event.preventDefault()}

      onClick={onClick}

      aria-label={label}

      title={label}

    >

      {children}

    </Button>

  )

}



/** Insert a table, or change the one the cursor is in. */

function TableButtons({ editor, text, disabled }: { editor: Editor; text: RichTextEditorLabels; disabled: boolean }) {

  const inTable = editor.isActive("table")

  const run = (change: (chain: ChainedCommands) => ChainedCommands) => () => change(editor.chain().focus()).run()

  return (

    <>

      {inTable ? (

        <>

          <ToolbarButton label={text.addRow} disabled={disabled} onClick={run((chain) => chain.addRowAfter())}>

            <BetweenHorizontalStart className="h-4 w-4" />

          </ToolbarButton>

          <ToolbarButton label={text.addColumn} disabled={disabled} onClick={run((chain) => chain.addColumnAfter())}>

            <BetweenVerticalStart className="h-4 w-4" />

          </ToolbarButton>

          <ToolbarButton label={text.deleteRow} disabled={disabled} onClick={run((chain) => chain.deleteRow())}>

            <TableRowsSplit className="h-4 w-4" />

          </ToolbarButton>

          <ToolbarButton label={text.deleteColumn} disabled={disabled} onClick={run((chain) => chain.deleteColumn())}>

            <TableColumnsSplit className="h-4 w-4" />

          </ToolbarButton>

          <ToolbarButton label={text.deleteTable} disabled={disabled} onClick={run((chain) => chain.deleteTable())}>

            <Trash2 className="h-4 w-4" />

          </ToolbarButton>

        </>

      ) : (

        <ToolbarButton label={text.table} disabled={disabled} onClick={run((chain) => chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }))}>

          <Table2 className="h-4 w-4" />

        </ToolbarButton>

      )}

    </>

  )

}



export function RichTextEditor({

  value = "",

  onChange,

  placeholder,

  className,

  dir = "ltr",

  disabled = false,

  onImageUpload,

  imageAccept = "image/jpeg,image/png",

  labels: text = LABELS,

  tables = false,

  images = true,

  ariaLabel,


}: RichTextEditorProps) {

  const imageInputRef = useRef<HTMLInputElement>(null)

  const [isUploadingImage, setIsUploadingImage] = useState(false)



  const editor = useEditor({

    immediatelyRender: false,

    extensions: createRichTextExtensions({ placeholder, tables }),

    content: value,

    editable: !disabled,

    editorProps: {

      attributes: {

        class: "rich-text-editor-content",

        dir,

        ...(ariaLabel ? { role: "textbox", "aria-multiline": "true", "aria-label": ariaLabel } : {}),

      },

    },

    onUpdate: ({ editor: currentEditor }) => {

      onChange?.(currentEditor.getHTML())

    },

  })



  useEffect(() => {

    if (!editor) return

    const current = editor.getHTML()

    if (value !== current) {

      editor.commands.setContent(value || "", { emitUpdate: false })

    }

  }, [editor, value])



  useEffect(() => {

    if (!editor) return

    editor.setEditable(!disabled)

  }, [editor, disabled])



  const handleSetLink = () => {

    if (!editor) return

    const previousUrl = editor.getAttributes("link").href as string | undefined

    const url = window.prompt(text.linkUrl, previousUrl ?? "https://")

    if (url === null) return

    if (url === "") {

      editor.chain().focus().extendMarkRange("link").unsetLink().run()

      return

    }

    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run()

  }



  const insertImage = (src: string, alt?: string) => {

    if (!editor) return

    editor.chain().focus().setImage({ src, alt: alt ?? "" }).run()

  }



  const handleAddImageByUrl = () => {

    if (!editor) return

    const url = window.prompt(text.imageUrl, "https://")

    if (!url?.trim()) return

    insertImage(url.trim())

  }



  const handleImageButtonClick = () => {

    if (onImageUpload) {

      imageInputRef.current?.click()

      return

    }

    handleAddImageByUrl()

  }



  const handleImageFileChange = async (

    event: React.ChangeEvent<HTMLInputElement>

  ) => {

    const file = event.target.files?.[0]

    event.target.value = ""



    if (!file || !editor || !onImageUpload) return



    setIsUploadingImage(true)

    try {

      const src = await onImageUpload(file)

      if (src) {

        insertImage(src, file.name)

      }

    } finally {

      setIsUploadingImage(false)

    }

  }



  if (!editor) return null



  return (

    <div

      className={cn(

        "rich-text-editor overflow-hidden rounded-[10px] border border-input bg-card transition-[border-color,box-shadow] focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20",

        disabled && "opacity-60",

        className

      )}

    >

      <input

        ref={imageInputRef}

        type="file"

        accept={imageAccept}

        className="hidden"

        onChange={handleImageFileChange}

      />



      <div className="flex flex-wrap items-center gap-0.5 border-b border-border bg-muted p-1.5">

        <ToolbarButton

          label={text.heading1}

          active={editor.isActive("heading", { level: 1 })}

          disabled={disabled}

          onClick={() =>

            editor.chain().focus().toggleHeading({ level: 1 }).run()

          }

        >

          <Heading1 className="h-4 w-4" />

        </ToolbarButton>

        <ToolbarButton

          label={text.heading2}

          active={editor.isActive("heading", { level: 2 })}

          disabled={disabled}

          onClick={() =>

            editor.chain().focus().toggleHeading({ level: 2 }).run()

          }

        >

          <Heading2 className="h-4 w-4" />

        </ToolbarButton>

        <ToolbarButton

          label={text.heading3}

          active={editor.isActive("heading", { level: 3 })}

          disabled={disabled}

          onClick={() =>

            editor.chain().focus().toggleHeading({ level: 3 }).run()

          }

        >

          <Heading3 className="h-4 w-4" />

        </ToolbarButton>



        <div className="mx-1 h-6 w-px bg-border" />



        <ToolbarButton

          label={text.bold}

          active={editor.isActive("bold")}

          disabled={disabled}

          onClick={() => editor.chain().focus().toggleBold().run()}

        >

          <Bold className="h-4 w-4" />

        </ToolbarButton>

        <ToolbarButton

          label={text.italic}

          active={editor.isActive("italic")}

          disabled={disabled}

          onClick={() => editor.chain().focus().toggleItalic().run()}

        >

          <Italic className="h-4 w-4" />

        </ToolbarButton>

        <ToolbarButton

          label={text.underline}

          active={editor.isActive("underline")}

          disabled={disabled}

          onClick={() => editor.chain().focus().toggleUnderline().run()}

        >

          <UnderlineIcon className="h-4 w-4" />

        </ToolbarButton>

        <ToolbarButton

          label={text.highlight}

          active={editor.isActive("highlight")}

          disabled={disabled}

          onClick={() => editor.chain().focus().toggleHighlight().run()}

        >

          <Highlighter className="h-4 w-4" />

        </ToolbarButton>



        <div className="mx-1 h-6 w-px bg-border" />



        <ToolbarButton

          label={text.bulletList}

          active={editor.isActive("bulletList")}

          disabled={disabled}

          onClick={() => editor.chain().focus().toggleBulletList().run()}

        >

          <List className="h-4 w-4" />

        </ToolbarButton>

        <ToolbarButton

          label={text.numberedList}

          active={editor.isActive("orderedList")}

          disabled={disabled}

          onClick={() => editor.chain().focus().toggleOrderedList().run()}

        >

          <ListOrdered className="h-4 w-4" />

        </ToolbarButton>

        <ToolbarButton

          label={text.quote}

          active={editor.isActive("blockquote")}

          disabled={disabled}

          onClick={() => editor.chain().focus().toggleBlockquote().run()}

        >

          <Quote className="h-4 w-4" />

        </ToolbarButton>

        <ToolbarButton

          label={text.link}

          active={editor.isActive("link")}

          disabled={disabled}

          onClick={handleSetLink}

        >

          <Link2 className="h-4 w-4" />

        </ToolbarButton>

        {images && (
<ToolbarButton

          label={text.image}

          disabled={disabled || isUploadingImage}

          onClick={handleImageButtonClick}

        >

          <ImageIcon className="h-4 w-4" />

        </ToolbarButton>
)}



        {tables && <TableButtons editor={editor} text={text} disabled={disabled} />}
        <div className="mx-1 h-6 w-px bg-border" />



        <ToolbarButton

          label={text.alignLeft}

          active={editor.isActive({ textAlign: "left" })}

          disabled={disabled}

          onClick={() => editor.chain().focus().setTextAlign("left").run()}

        >

          <AlignLeft className="h-4 w-4" />

        </ToolbarButton>

        <ToolbarButton

          label={text.alignCenter}

          active={editor.isActive({ textAlign: "center" })}

          disabled={disabled}

          onClick={() => editor.chain().focus().setTextAlign("center").run()}

        >

          <AlignCenter className="h-4 w-4" />

        </ToolbarButton>

        <ToolbarButton

          label={text.alignRight}

          active={editor.isActive({ textAlign: "right" })}

          disabled={disabled}

          onClick={() => editor.chain().focus().setTextAlign("right").run()}

        >

          <AlignRight className="h-4 w-4" />

        </ToolbarButton>



        <ToolbarButton

          label={text.primaryColor}

          disabled={disabled}

          onClick={() =>

            editor.chain().focus().setColor("var(--primary)").run()

          }

        >

          <span className="h-3 w-3 rounded-full bg-primary" />

        </ToolbarButton>



        <div className="mx-1 h-6 w-px bg-border" />



        <ToolbarButton

          label={text.undo}

          disabled={disabled || !editor.can().undo()}

          onClick={() => editor.chain().focus().undo().run()}

        >

          <Undo2 className="h-4 w-4" />

        </ToolbarButton>

        <ToolbarButton

          label={text.redo}

          disabled={disabled || !editor.can().redo()}

          onClick={() => editor.chain().focus().redo().run()}

        >

          <Redo2 className="h-4 w-4" />

        </ToolbarButton>

      </div>



      <EditorContent editor={editor} />

    </div>

  )

}


