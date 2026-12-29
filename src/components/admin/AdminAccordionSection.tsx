"use client";

import { useState, type ReactNode } from "react";
import AdminFormSection from "@/components/admin/AdminFormSection";

interface AdminAccordionSectionProps {
  title: string;
  hint?: string;
  defaultExpanded?: boolean;
  /** Tips and optional notes stay a quiet disclosure. Entry sections stay open. */
  collapsible?: boolean;
  children: ReactNode;
}

export default function AdminAccordionSection({
  title,
  hint,
  defaultExpanded = false,
  collapsible = false,
  children,
}: AdminAccordionSectionProps) {
  const [open, setOpen] = useState(defaultExpanded);

  if (!collapsible) {
    return (
      <AdminFormSection title={title} titleHint={hint}>
        {children}
      </AdminFormSection>
    );
  }

  return (
    <section className="admin-form-disclosure">
      <button
        type="button"
        className="admin-form-disclosure-toggle"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {title}
      </button>
      {open ? (
        <div className="admin-form-section-fields">{children}</div>
      ) : null}
    </section>
  );
}
