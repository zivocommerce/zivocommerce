"use client";

import { getPrimaryContentLanguage } from "@/i18n/locales";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import type { Editor } from "@tiptap/core";
import MediaLibraryDialog from "@/components/admin/MediaLibraryDialog";
import { mediaEmbedHtml, type MediaKind } from "@/lib/media/library";
import { Alert, Button } from "@mui/material";
import {
  inspectRichText,
  renderRichText,
  RICH_TEXT_CLASSES,
} from "@/lib/richText/policy";
import "@/styles/rich-text.css";

const RichTextEditor = dynamic(
  () => import("@/components/admin/RichTextEditor"),
  { ssr: false, loading: () => <div className="rt-loading" /> },
);

type EditorMode = "edit" | "html" | "preview";

type Props = {
  content: string;
  onChange: (value: string) => void;
  onUploadImage?: (file: File) => Promise<string>;
  labels: {
    edit: string;
    html: string;
    htmlHint: string;
    preview: string;
    previewHint: string;
  };
  editorKey?: string;
  height?: number;
  expandedHeight?: number;
  expandLabel?: string;
  collapseLabel?: string;
  language?: string;
  /** Which storefront typography the preview and editor imitate. */
  variant?: "article" | "product";
};

export default function AdminRichTextShell({
  content,
  onChange,
  onUploadImage,
  labels,
  editorKey,
  height = 320,
  expandedHeight,
  expandLabel,
  collapseLabel,
  language = getPrimaryContentLanguage(),
  variant = "article",
}: Props) {
  const t = useTranslations("admin");
  const checked = useMemo(() => inspectRichText(content), [content]);
  const invalid = checked.issues.length > 0;
  const bodyClassName =
    variant === "product"
      ? "admin-blog-storefront-preview-body is-product"
      : "admin-blog-storefront-preview-body";
  const [mode, setMode] = useState<EditorMode>("preview");
  const [expanded, setExpanded] = useState(false);
  const preview = useMemo(
    () => (mode === "preview" ? renderRichText(checked.html) : ""),
    [mode, checked.html],
  );
  const [libraryOpen, setLibraryOpen] = useState(false);
  const sourceRef = useRef<HTMLTextAreaElement>(null);
  const editorRef = useRef<Editor | null>(null);
  const editorHeight = expanded && expandedHeight ? expandedHeight : height;
  const modes: { value: EditorMode; label: string }[] = [
    { value: "edit", label: labels.edit },
    { value: "html", label: labels.html },
    { value: "preview", label: labels.preview },
  ];

  useEffect(() => {
    setMode("preview");
  }, [editorKey]);

  const trackEditor = useCallback((editor: Editor | null) => {
    editorRef.current = editor;
  }, []);

  const insertMedia = (asset: {
    kind: MediaKind;
    url: string;
    alt?: string;
    title?: string;
    description?: string;
    posterUrl?: string | null;
  }) => {
    const snippet = mediaEmbedHtml(asset.kind, asset.url, asset);
    const editor = editorRef.current;
    if (mode === "edit" && editor) {
      editor.chain().focus().insertContent(snippet).run();
      return;
    }

    if (mode === "html" && sourceRef.current) {
      const el = sourceRef.current;
      const start = el.selectionStart ?? content.length;
      const end = el.selectionEnd ?? start;
      onChange(content.slice(0, start) + snippet + content.slice(end));
      return;
    }

    setMode("html");
    onChange(
      `${content}${content.endsWith("\n") || !content ? "" : "\n"}${snippet}`,
    );
  };

  return (
    <div
      className="admin-richtext"
      data-mode={mode}
      style={
        { "--admin-richtext-height": `${editorHeight}px` } as CSSProperties
      }
    >
      <div className="admin-richtext-modes" role="group">
        {expandLabel && collapseLabel ? (
          <button
            type="button"
            className="admin-richtext-mode admin-richtext-expand"
            aria-expanded={expanded}
            onClick={() => setExpanded((open) => !open)}
          >
            {expanded ? collapseLabel : expandLabel}
          </button>
        ) : null}
        <button
          type="button"
          className="admin-richtext-mode"
          onClick={() => setLibraryOpen(true)}
        >
          {t("media.insert")}
        </button>
        {modes.map((item) => (
          <button
            key={item.value}
            type="button"
            className={
              mode === item.value
                ? "admin-richtext-mode is-active"
                : "admin-richtext-mode"
            }
            disabled={invalid && item.value === "edit"}
            aria-pressed={mode === item.value}
            onClick={() => setMode(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {invalid && (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              onClick={() => {
                setMode("html");
                onChange(checked.html);
              }}
            >
              {t("richText.clean")}
            </Button>
          }
        >
          {t("richText.restricted", { issues: checked.issues.join(", ") })}
        </Alert>
      )}
      {mode === "edit" && !invalid ? (
        <RichTextEditor
          key={editorKey ?? "default"}
          content={content}
          onChange={onChange}
          onUploadImage={onUploadImage}
          onEditor={trackEditor}
          contentClassName={bodyClassName}
        />
      ) : null}
      {mode === "html" ? (
        <div className="admin-richtext-panel">
          <p className="admin-richtext-hint">
            {labels.htmlHint}{" "}
            {t("richText.classes", { names: RICH_TEXT_CLASSES.join(", ") })}{" "}
            {t("richText.youtubeHint")}
          </p>
          <textarea
            ref={sourceRef}
            className="admin-richtext-source"
            value={content}
            aria-label={labels.html}
            aria-invalid={invalid}
            spellCheck={false}
            onChange={(event) => onChange(event.target.value)}
            onPaste={(event) => {
              const pasted = event.clipboardData.getData("text/plain");
              if (!/<iframe/i.test(pasted)) return;
              const converted = inspectRichText(pasted);
              if (converted.issues.length) return;
              event.preventDefault();
              const el = event.currentTarget;
              const start = el.selectionStart;
              const end = el.selectionEnd;
              onChange(
                content.slice(0, start) + converted.html + content.slice(end),
              );
            }}
          />
        </div>
      ) : null}
      {mode === "preview" ? (
        <div className="admin-richtext-panel">
          <p className="admin-richtext-hint">{labels.previewHint}</p>
          <div className="admin-blog-storefront-preview">
            <div
              className={bodyClassName}
              dangerouslySetInnerHTML={{ __html: preview }}
            />
          </div>
        </div>
      ) : null}
      <MediaLibraryDialog
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        language={language}
        onSelect={insertMedia}
      />
    </div>
  );
}
