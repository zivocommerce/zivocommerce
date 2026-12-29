"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import { EditorContent, useEditor } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import {
  AddPhotoAlternateOutlined,
  FormatAlignCenter,
  FormatAlignJustify,
  FormatAlignLeft,
  FormatAlignRight,
  FormatBold,
  FormatClear,
  FormatColorFill,
  FormatColorText,
  FormatItalic,
  FormatListBulleted,
  FormatListNumbered,
  FormatQuote,
  FormatUnderlined,
  InsertLink,
  Redo,
  StrikethroughS,
  Undo,
} from "@mui/icons-material";
import { richTextExtensions } from "@/lib/richText/extensions";
import {
  canonicalHtml,
  prepareEditorHtml,
  serializeEditorHtml,
} from "@/lib/richText/editorHtml";

type Props = {
  content: string;
  onChange: (value: string) => void;
  onUploadImage?: (file: File) => Promise<string>;
  onEditor?: (editor: Editor | null) => void;
  contentClassName?: string;
};

type Align = "left" | "center" | "right" | "justify";

const HEADING_LEVELS = [1, 2, 3, 4, 5, 6] as const;

function representsExactly(editor: Editor, prepared: string) {
  return (
    canonicalHtml(serializeEditorHtml(editor.state.doc)) ===
    canonicalHtml(prepared)
  );
}

function ToolButton({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={active ? "rt-tool is-active" : "rt-tool"}
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function ColorTool({
  label,
  icon,
  onPick,
}: {
  label: string;
  icon: ReactNode;
  onPick: (color: string) => void;
}) {
  return (
    <label className="rt-tool" title={label}>
      {icon}
      <input
        type="color"
        className="rt-color-input"
        aria-label={label}
        onChange={(event) => onPick(event.target.value)}
      />
    </label>
  );
}

export default function RichTextEditor({
  content,
  onChange,
  onUploadImage,
  onEditor,
  contentClassName = "admin-blog-storefront-preview-body",
}: Props) {
  const t = useTranslations("admin.richText");
  const extensions = useMemo(() => richTextExtensions(), []);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const lastEmitted = useRef(content);
  const [initialHtml] = useState(() => prepareEditorHtml(content));
  const [lossy, setLossy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    extensions,
    content: initialHtml,
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: {
        class: `rt-content ${contentClassName}`,
      },
    },
    onCreate: ({ editor: created }) => {
      setLossy(!representsExactly(created, initialHtml));
    },
    onUpdate: ({ editor: updated }) => {
      const html = serializeEditorHtml(updated.state.doc);
      lastEmitted.current = html;
      onChangeRef.current(html);
    },
  });

  useEffect(() => {
    onEditor?.(editor);
    return () => onEditor?.(null);
  }, [editor, onEditor]);

  useEffect(() => {
    if (!editor || content === lastEmitted.current) return;
    const prepared = prepareEditorHtml(content);
    editor.commands.setContent(prepared, { emitUpdate: false });
    lastEmitted.current = content;
    setLossy(!representsExactly(editor, prepared));
  }, [content, editor]);

  if (!editor) {
    return <div className="rt-loading" />;
  }

  const level = HEADING_LEVELS.find((value) =>
    editor.isActive("heading", { level: value }),
  );
  const state = {
    block: level ? `h${level}` : "p",
    bold: editor.isActive("bold"),
    italic: editor.isActive("italic"),
    underline: editor.isActive("underline"),
    strike: editor.isActive("strike"),
    bulletList: editor.isActive("bulletList"),
    orderedList: editor.isActive("orderedList"),
    blockquote: editor.isActive("blockquote"),
    link: editor.isActive("link"),
    align: (["left", "center", "right", "justify"] as Align[]).find((value) =>
      editor.isActive({ textAlign: value }),
    ),
    canUndo: editor.can().undo(),
    canRedo: editor.can().redo(),
  };

  const chain = () => editor.chain().focus();

  const setBlock = (value: string) => {
    if (value === "p") chain().setParagraph().run();
    else {
      const level = Number(value.slice(1)) as (typeof HEADING_LEVELS)[number];
      chain().setHeading({ level }).run();
    }
  };

  const editLink = () => {
    const current = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt(t("linkPrompt"), current ?? "https://");
    if (url === null) return;
    if (!url.trim()) {
      chain().extendMarkRange("link").unsetLink().run();
      return;
    }
    chain().extendMarkRange("link").setLink({ href: url.trim() }).run();
  };

  const pickImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !onUploadImage) return;
    setUploading(true);
    try {
      const src = await onUploadImage(file);
      chain()
        .insertContent({ type: "inlineImage", attrs: { src, alt: "" } })
        .run();
    } catch (error) {
      console.error("Failed to upload image:", error);
      window.alert(t("uploadFailed"));
    } finally {
      setUploading(false);
    }
  };

  const alignTools: Array<[Align, string, ReactNode]> = [
    ["left", t("alignLeft"), <FormatAlignLeft key="l" fontSize="small" />],
    [
      "center",
      t("alignCenter"),
      <FormatAlignCenter key="c" fontSize="small" />,
    ],
    ["right", t("alignRight"), <FormatAlignRight key="r" fontSize="small" />],
    [
      "justify",
      t("alignJustify"),
      <FormatAlignJustify key="j" fontSize="small" />,
    ],
  ];

  return (
    <div className="rt-editor">
      <div className="rt-toolbar" role="toolbar" aria-label={t("toolbar")}>
        <select
          className="rt-block-select"
          value={state.block}
          aria-label={t("paragraph")}
          onChange={(event) => setBlock(event.target.value)}
        >
          <option value="p">{t("paragraph")}</option>
          {HEADING_LEVELS.map((level) => (
            <option key={level} value={`h${level}`}>
              {t("heading", { level })}
            </option>
          ))}
        </select>
        <span className="rt-divider" />
        <ToolButton
          label={t("bold")}
          active={state.bold}
          onClick={() => chain().toggleBold().run()}
        >
          <FormatBold fontSize="small" />
        </ToolButton>
        <ToolButton
          label={t("italic")}
          active={state.italic}
          onClick={() => chain().toggleItalic().run()}
        >
          <FormatItalic fontSize="small" />
        </ToolButton>
        <ToolButton
          label={t("underline")}
          active={state.underline}
          onClick={() => chain().toggleUnderline().run()}
        >
          <FormatUnderlined fontSize="small" />
        </ToolButton>
        <ToolButton
          label={t("strike")}
          active={state.strike}
          onClick={() => chain().toggleStrike().run()}
        >
          <StrikethroughS fontSize="small" />
        </ToolButton>
        <ColorTool
          label={t("textColor")}
          icon={<FormatColorText fontSize="small" />}
          onPick={(color) => chain().setColor(color).run()}
        />
        <ColorTool
          label={t("backgroundColor")}
          icon={<FormatColorFill fontSize="small" />}
          onPick={(color) => chain().setBackgroundColor(color).run()}
        />
        <span className="rt-divider" />
        <ToolButton
          label={t("bulletList")}
          active={state.bulletList}
          onClick={() => chain().toggleBulletList().run()}
        >
          <FormatListBulleted fontSize="small" />
        </ToolButton>
        <ToolButton
          label={t("orderedList")}
          active={state.orderedList}
          onClick={() => chain().toggleOrderedList().run()}
        >
          <FormatListNumbered fontSize="small" />
        </ToolButton>
        <ToolButton
          label={t("blockquote")}
          active={state.blockquote}
          onClick={() => chain().toggleBlockquote().run()}
        >
          <FormatQuote fontSize="small" />
        </ToolButton>
        <span className="rt-divider" />
        {alignTools.map(([value, label, icon]) => (
          <ToolButton
            key={value}
            label={label}
            active={state.align === value}
            onClick={() => chain().setTextAlign(value).run()}
          >
            {icon}
          </ToolButton>
        ))}
        <span className="rt-divider" />
        <ToolButton label={t("link")} active={state.link} onClick={editLink}>
          <InsertLink fontSize="small" />
        </ToolButton>
        {onUploadImage ? (
          <ToolButton
            label={uploading ? t("uploading") : t("image")}
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
          >
            <AddPhotoAlternateOutlined fontSize="small" />
          </ToolButton>
        ) : null}
        <ToolButton
          label={t("clear")}
          onClick={() => chain().unsetAllMarks().unsetTextAlign().run()}
        >
          <FormatClear fontSize="small" />
        </ToolButton>
        <span className="rt-divider" />
        <ToolButton
          label={t("undo")}
          disabled={!state.canUndo}
          onClick={() => chain().undo().run()}
        >
          <Undo fontSize="small" />
        </ToolButton>
        <ToolButton
          label={t("redo")}
          disabled={!state.canRedo}
          onClick={() => chain().redo().run()}
        >
          <Redo fontSize="small" />
        </ToolButton>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={pickImage}
        />
      </div>
      {lossy ? (
        <p className="rt-warning" role="status">
          {t("lossyWarning")}
        </p>
      ) : null}
      <EditorContent editor={editor} className="rt-scroll" />
    </div>
  );
}
