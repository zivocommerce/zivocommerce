"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";

interface SuccessToastProps {
  message: string;
  show: boolean;
  onClose: () => void;
}

export default function SuccessToast({
  message,
  show,
  onClose,
}: SuccessToastProps) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const pathname = usePathname();
  const shownPathRef = useRef(pathname);
  onCloseRef.current = onClose;

  useEffect(() => {
    setHost(
      document.querySelector<HTMLElement>(".zivo-shell") ?? document.body,
    );
  }, []);

  useEffect(() => {
    if (!show) return;
    const timer = setTimeout(() => onCloseRef.current(), 3000);
    return () => clearTimeout(timer);
  }, [show]);

  useEffect(() => {
    if (shownPathRef.current === pathname) return;
    shownPathRef.current = pathname;
    if (show) onCloseRef.current();
  }, [pathname, show]);

  if (!show || !host) return null;

  return createPortal(
    <div
      className="zivo-ok-hint"
      role="status"
      aria-live="polite"
      onClick={onClose}
    >
      <div className="zivo-ok-hint-core">
        <svg
          className="zivo-ok-hint-mark"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M5 12.5 9.5 17 19 7.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <p className="zivo-ok-hint-note">{message}</p>
      </div>
    </div>,
    host,
  );
}
