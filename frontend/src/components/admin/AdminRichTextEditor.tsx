"use client";

import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import Underline from "@tiptap/extension-underline";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useRef, type ReactNode } from "react";

function emptyHtml(html: string): boolean {
  const stripped = html.replace(/<[^>]*>/g, "").trim();
  return stripped.length === 0;
}

function normalizeOutgoingHtml(html: string): string {
  return emptyHtml(html) ? "" : html;
}

type ToolbarButtonProps = {
  active?: boolean;
  disabled?: boolean;
  title: string;
  onClick: () => void;
  children: ReactNode;
  compact?: boolean;
};

function ToolbarButton({ active, disabled, title, onClick, children, compact }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`rounded border font-semibold text-slate-700 transition hover:bg-white disabled:opacity-40 ${
        compact ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-1 text-xs"
      } ${active ? "border-sky-400 bg-sky-50 text-sky-900" : "border-transparent bg-transparent"}`}
    >
      {children}
    </button>
  );
}

type Props = {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  label?: ReactNode;
  className?: string;
  compact?: boolean;
  minHeight?: number;
};

export default function AdminRichTextEditor({
  value,
  onChange,
  placeholder = "Write a description…",
  label,
  className = "",
  compact = false,
  minHeight = compact ? 72 : 140,
}: Props) {
  const lastEmitted = useRef(value);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: "text-sky-700 underline",
        },
      }),
      Placeholder.configure({ placeholder }),
    ],
    content: value || "",
    editorProps: {
      attributes: {
        class: `admin-rich-text-prose focus:outline-none ${compact ? "text-sm" : ""}`,
      },
    },
    onUpdate: ({ editor: ed }) => {
      const html = normalizeOutgoingHtml(ed.getHTML());
      lastEmitted.current = html;
      onChange(html);
    },
  });

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    if (editor.isFocused) return;
    const incoming = (value ?? "").trim();
    if (incoming === lastEmitted.current) return;
    lastEmitted.current = incoming;
    editor.commands.setContent(incoming || "", { emitUpdate: false });
  }, [value, editor]);

  function setLink() {
    if (!editor) return;
    const previous = editor.getAttributes("link").href as string | undefined;
    const href = window.prompt("Link URL", previous ?? "https://");
    if (href === null) return;
    if (href === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
  }

  const toolbarGap = compact ? "gap-0.5" : "gap-1";
  const shellPad = compact ? "p-1" : "p-1.5";

  return (
    <div className={className}>
      {label ? <div className={`${compact ? "text-xs text-slate-500" : "text-sm"}`}>{label}</div> : null}
      <div
        className={`mt-1 overflow-hidden rounded-lg border border-slate-200 bg-white focus-within:ring-2 focus-within:ring-sky-200/80 ${compact ? "text-sm" : ""}`}
      >
        {editor ? (
          <div
            className={`flex flex-wrap items-center border-b border-slate-100 bg-slate-50/90 ${shellPad} ${toolbarGap}`}
            onMouseDown={(e) => e.preventDefault()}
          >
            <ToolbarButton
              compact={compact}
              title="Bold"
              active={editor.isActive("bold")}
              onClick={() => editor.chain().focus().toggleBold().run()}
            >
              B
            </ToolbarButton>
            <ToolbarButton
              compact={compact}
              title="Italic"
              active={editor.isActive("italic")}
              onClick={() => editor.chain().focus().toggleItalic().run()}
            >
              <span className="italic">I</span>
            </ToolbarButton>
            <ToolbarButton
              compact={compact}
              title="Underline"
              active={editor.isActive("underline")}
              onClick={() => editor.chain().focus().toggleUnderline().run()}
            >
              <span className="underline">U</span>
            </ToolbarButton>
            <span className="mx-0.5 h-4 w-px bg-slate-200" aria-hidden />
            <ToolbarButton
              compact={compact}
              title="Heading 2"
              active={editor.isActive("heading", { level: 2 })}
              onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            >
              H2
            </ToolbarButton>
            <ToolbarButton
              compact={compact}
              title="Heading 3"
              active={editor.isActive("heading", { level: 3 })}
              onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            >
              H3
            </ToolbarButton>
            <span className="mx-0.5 h-4 w-px bg-slate-200" aria-hidden />
            <ToolbarButton
              compact={compact}
              title="Bullet list"
              active={editor.isActive("bulletList")}
              onClick={() => editor.chain().focus().toggleBulletList().run()}
            >
              • List
            </ToolbarButton>
            <ToolbarButton
              compact={compact}
              title="Numbered list"
              active={editor.isActive("orderedList")}
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
            >
              1. List
            </ToolbarButton>
            <span className="mx-0.5 h-4 w-px bg-slate-200" aria-hidden />
            <ToolbarButton
              compact={compact}
              title="Insert link"
              active={editor.isActive("link")}
              onClick={setLink}
            >
              Link
            </ToolbarButton>
            <ToolbarButton
              compact={compact}
              title="Undo"
              disabled={!editor.can().undo()}
              onClick={() => editor.chain().focus().undo().run()}
            >
              Undo
            </ToolbarButton>
            <ToolbarButton
              compact={compact}
              title="Redo"
              disabled={!editor.can().redo()}
              onClick={() => editor.chain().focus().redo().run()}
            >
              Redo
            </ToolbarButton>
          </div>
        ) : null}
        <div className={`${compact ? "px-2 py-1.5" : "px-3 py-2"}`} style={{ minHeight }}>
          <EditorContent editor={editor} />
        </div>
      </div>
      {!compact ? (
        <p className="mt-1 text-xs text-slate-500">Formatted text is saved as HTML on customer-facing pages.</p>
      ) : null}
    </div>
  );
}