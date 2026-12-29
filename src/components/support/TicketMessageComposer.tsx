"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Button, IconButton, TextField } from "@mui/material";
import {
  Close as CloseIcon,
  EmojiEmotionsOutlined,
  ImageOutlined,
} from "@mui/icons-material";
import { SUPPORT_EMOJIS } from "@/lib/support/emojis";
import "@/styles/frontend/default/zivo/components/common/TicketComposer.css";
import {
  SUPPORT_ATTACHMENT_ACCEPT,
  SUPPORT_ATTACHMENT_MAX_COUNT,
  validateSupportAttachment,
  type SupportAttachmentError,
} from "@/lib/support/attachments";

type TicketMessageComposerProps = {
  value: string;
  onChange: (value: string) => void;
  pendingFiles: File[];
  onPendingFilesChange: (files: File[]) => void;
  onSubmit: () => void;
  submitting?: boolean;
  disabled?: boolean;
  placeholder?: string;
  submitLabel?: string;
  loadingLabel?: string;
  attachLabel?: string;
  emojiLabel?: string;
  attachmentErrors?: Record<SupportAttachmentError, string>;
  extraActions?: React.ReactNode;
  minRows?: number;
  maxRows?: number;
  showSubmit?: boolean;
};

function insertAtCursor(
  text: string,
  insertion: string,
  textarea: HTMLTextAreaElement,
  onChange: (value: string) => void,
) {
  const start = textarea.selectionStart ?? text.length;
  const end = textarea.selectionEnd ?? text.length;
  const next = text.slice(0, start) + insertion + text.slice(end);
  onChange(next);
  requestAnimationFrame(() => {
    const pos = start + insertion.length;
    textarea.selectionStart = pos;
    textarea.selectionEnd = pos;
    textarea.focus();
  });
}

export default function TicketMessageComposer({
  value,
  onChange,
  pendingFiles,
  onPendingFilesChange,
  onSubmit,
  submitting = false,
  disabled = false,
  placeholder,
  submitLabel = "Send",
  loadingLabel = "Sending...",
  attachLabel = "Attach image",
  emojiLabel = "Insert emoji",
  attachmentErrors,
  extraActions,
  minRows = 2,
  maxRows = 5,
  showSubmit = true,
}: TicketMessageComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const emojiRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);

  useEffect(() => {
    const urls = pendingFiles.map((file) => URL.createObjectURL(file));
    setPreviewUrls(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [pendingFiles]);

  useEffect(() => {
    if (!emojiOpen) return;
    const handleClick = (event: MouseEvent) => {
      if (emojiRef.current?.contains(event.target as Node)) return;
      setEmojiOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [emojiOpen]);

  const canSubmit =
    !disabled &&
    !submitting &&
    (value.trim().length > 0 || pendingFiles.length > 0);

  const handlePickFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!picked.length) return;

    const next = [...pendingFiles];
    for (const file of picked) {
      const error = validateSupportAttachment(file, next.length);
      if (error) {
        alert(attachmentErrors?.[error] ?? error);
        continue;
      }
      next.push(file);
    }
    onPendingFilesChange(next.slice(0, SUPPORT_ATTACHMENT_MAX_COUNT));
  };

  const removeFile = (index: number) => {
    onPendingFilesChange(pendingFiles.filter((_, i) => i !== index));
  };

  const handleEmojiPick = (emoji: string) => {
    const textarea = textareaRef.current;
    if (textarea) {
      insertAtCursor(value, emoji, textarea, onChange);
    } else {
      onChange(value + emoji);
    }
    setEmojiOpen(false);
  };

  return (
    <div className="zivo-casefile-writerbox">
      {pendingFiles.length > 0 && (
        <div className="zivo-casefile-writerbox-glances">
          {pendingFiles.map((file, index) => (
            <div
              key={`${file.name}-${index}`}
              className="zivo-casefile-writerbox-glance"
            >
              <Image
                src={previewUrls[index] ?? ""}
                alt={file.name}
                width={72}
                height={72}
                unoptimized
              />
              <button
                type="button"
                className="zivo-casefile-writerbox-glance-drop"
                onClick={() => removeFile(index)}
                aria-label="Discard"
              >
                <CloseIcon fontSize="small" />
              </button>
            </div>
          ))}
        </div>
      )}

      <TextField
        inputRef={textareaRef}
        multiline
        minRows={minRows}
        maxRows={maxRows}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        fullWidth
        size="small"
        disabled={disabled || submitting}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            if (canSubmit) onSubmit();
          }
        }}
      />

      <div className="zivo-casefile-writerbox-utensilrail">
        <div className="zivo-casefile-writerbox-utensils">
          <div className="zivo-casefile-writerbox-glyph-enclose" ref={emojiRef}>
            <IconButton
              size="small"
              className="zivo-casefile-writerbox-utensil-ctl"
              aria-label={emojiLabel}
              disabled={disabled || submitting}
              onClick={() => setEmojiOpen((open) => !open)}
            >
              <EmojiEmotionsOutlined fontSize="small" />
            </IconButton>
            {emojiOpen && (
              <div
                className="zivo-casefile-writerbox-glyph-pane"
                role="listbox"
              >
                {SUPPORT_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    className="zivo-casefile-writerbox-glyph-ctl"
                    onClick={() => handleEmojiPick(emoji)}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>

          <IconButton
            size="small"
            className="zivo-casefile-writerbox-utensil-ctl"
            aria-label={attachLabel}
            disabled={
              disabled ||
              submitting ||
              pendingFiles.length >= SUPPORT_ATTACHMENT_MAX_COUNT
            }
            onClick={() => fileInputRef.current?.click()}
          >
            <ImageOutlined fontSize="small" />
          </IconButton>
          <input
            ref={fileInputRef}
            type="file"
            accept={SUPPORT_ATTACHMENT_ACCEPT}
            multiple
            hidden
            onChange={handlePickFiles}
          />
        </div>

        <div className="zivo-casefile-answer-acts">
          {showSubmit && (
            <Button
              variant="contained"
              className="zivo-locus-insert-ctl zivo-casefile-writerbox-sendoff"
              onClick={onSubmit}
              disabled={!canSubmit}
            >
              {submitting ? loadingLabel : submitLabel}
            </Button>
          )}
          {extraActions}
        </div>
      </div>
    </div>
  );
}
