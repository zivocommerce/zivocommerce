import type { ReactNode } from "react";

/** Inline message for a checkout section that still needs attention. */
export default function CheckoutFault({ children }: { children: ReactNode }) {
  return (
    <p className="zivo-settle-slot-fault" role="alert" data-settle-fault>
      {children}
    </p>
  );
}

/** Bring the first flagged checkout field or section into view. */
export function focusFirstCheckoutFault(root: ParentNode = document) {
  const fault = root.querySelector<HTMLElement>(
    '.zivo-settle-matter [aria-invalid="true"], .zivo-settle-matter [data-settle-fault]',
  );
  if (!fault) return;
  fault.scrollIntoView({ block: "center" });
  if (fault.getAttribute("aria-invalid") === "true")
    fault.focus({ preventScroll: true });
}
