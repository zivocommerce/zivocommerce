"use client";

import { useEffect, useState } from "react";
import { getSupportAttachmentPresignedUrl } from "@/lib/support/attachmentUrls";

type TicketAttachmentThumbProps = {
  messageId: string;
  storageKey: string;
  onClick: (url: string) => void;
};

export default function TicketAttachmentThumb({
  messageId,
  storageKey,
  onClick,
}: TicketAttachmentThumbProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    setSrc(null);

    getSupportAttachmentPresignedUrl(messageId, storageKey)
      .then((presignedUrl) => {
        if (!cancelled) {
          setSrc(presignedUrl);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [messageId, storageKey]);

  if (failed) {
    return (
      <div className="zivo-casefile-talk-annex zivo-casefile-talk-annex--fault">
        !
      </div>
    );
  }

  if (!src) {
    return (
      <div className="zivo-casefile-talk-annex zivo-casefile-talk-annex--waitingload" />
    );
  }

  return (
    <button
      type="button"
      className="zivo-casefile-talk-annex"
      onClick={() => onClick(src)}
      aria-label="Open photo"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" loading="lazy" />
    </button>
  );
}
