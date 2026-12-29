"use client";

import type { ReactNode } from "react";

/** Page-level save row, aligned with the form cards rather than a single section. */
export default function AdminFormActions({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="admin-form-page-actions">
      <div className="admin-form-page-actions-row">{children}</div>
    </div>
  );
}
