"use client";

import { StoreTime } from "@/components/StoreTime";
import type { TicketMessage } from "@/lib/support/gen3Support";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Typography } from "@mui/material";
import { normalizeAttachmentKeys } from "@/lib/support/attachmentUrls";
import TicketAttachmentThumb from "@/components/support/TicketAttachmentThumb";
import TicketImageLightbox from "@/components/support/TicketImageLightbox";

type TicketChatProps = {
  messages: TicketMessage[];
  viewerRole: "USER" | "ADMIN";
  notice?: string;
};

const IMAGE_ONLY_BODIES = new Set([
  "Sent an image",
  "发送了一张图片",
  "發送了一張圖片",
  "画像を送信しました",
  "이미지를 보냈습니다",
  "发送了图片",
]);

function isNearBottom(element: HTMLElement, threshold = 64) {
  return (
    element.scrollHeight - element.scrollTop - element.clientHeight <= threshold
  );
}

function scrollContainerToBottom(
  container: HTMLElement,
  behavior: ScrollBehavior,
) {
  container.scrollTo({
    top: container.scrollHeight,
    behavior,
  });
}

export default function TicketChat({
  messages,
  viewerRole,
  notice,
}: TicketChatProps) {
  const messagesRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);
  const prevCountRef = useRef(0);
  const prevLastIdRef = useRef<string | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);

  useEffect(() => {
    const container = messagesRef.current;
    if (!container) return;

    const handleScroll = () => {
      stickToBottomRef.current = isNearBottom(container);
    };

    handleScroll();
    container.addEventListener("scroll", handleScroll, { passive: true });
    // Keep the latest message visible when the reply box grows or shrinks.
    const observer =
      viewerRole === "ADMIN" && typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            if (stickToBottomRef.current)
              scrollContainerToBottom(container, "instant");
          })
        : null;
    observer?.observe(container);
    return () => {
      observer?.disconnect();
      container.removeEventListener("scroll", handleScroll);
    };
  }, [viewerRole]);

  useLayoutEffect(() => {
    const container = messagesRef.current;
    if (!container || messages.length === 0) return;

    const lastMessage = messages[messages.length - 1];
    const isInitialLoad = prevCountRef.current === 0;
    const hasNewMessage =
      messages.length > prevCountRef.current ||
      lastMessage.id !== prevLastIdRef.current;

    const lastIsMine =
      viewerRole === "USER"
        ? lastMessage.authorType === "USER"
        : lastMessage.authorType === "ADMIN";

    prevCountRef.current = messages.length;
    prevLastIdRef.current = lastMessage.id;

    if (!hasNewMessage && !isInitialLoad) return;

    const shouldScroll =
      isInitialLoad ||
      stickToBottomRef.current ||
      (hasNewMessage && lastIsMine);

    if (!shouldScroll) return;

    const behavior: ScrollBehavior = isInitialLoad ? "auto" : "smooth";

    scrollContainerToBottom(container, behavior);
    requestAnimationFrame(() => {
      scrollContainerToBottom(container, "auto");
      stickToBottomRef.current = true;
    });
  }, [messages, viewerRole]);

  return (
    <div className="zivo-casefile-talk-pane">
      {notice && <p className="zivo-casefile-talk-bulletin">{notice}</p>}
      <div className="zivo-casefile-talk-notes" ref={messagesRef}>
        {messages.map((msg) => {
          const isMine =
            viewerRole === "USER"
              ? msg.authorType === "USER"
              : msg.authorType === "ADMIN";
          const attachmentKeys = normalizeAttachmentKeys(msg.attachmentKeys);
          const showBody =
            !!msg.body?.trim() &&
            !(
              attachmentKeys.length > 0 &&
              IMAGE_ONLY_BODIES.has(msg.body.trim())
            );

          return (
            <div
              key={msg.id}
              className={`zivo-casefile-talk-orb ${isMine ? "zivo-casefile-talk-orb--own" : "zivo-casefile-talk-orb--otherparty"}`}
            >
              <div className="zivo-casefile-talk-orb-asideinfo">
                <span className="zivo-casefile-talk-orb-writer">
                  {msg.authorName || msg.authorType}
                </span>
                <span className="zivo-casefile-talk-orb-clock">
                  <StoreTime value={msg.createdAt} />
                </span>
              </div>
              {showBody && (
                <Typography
                  component="p"
                  className="zivo-casefile-talk-orb-core"
                >
                  {msg.body}
                </Typography>
              )}
              {attachmentKeys.length > 0 && (
                <div className="zivo-casefile-talk-annexes">
                  {attachmentKeys.map((key) => (
                    <TicketAttachmentThumb
                      key={key}
                      messageId={msg.id}
                      storageKey={key}
                      onClick={setPreviewSrc}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <TicketImageLightbox
        open={!!previewSrc}
        src={previewSrc}
        onClose={() => setPreviewSrc(null)}
      />
    </div>
  );
}
