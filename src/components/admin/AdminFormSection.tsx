"use client";

import type { ReactNode } from "react";
import { IconButton, Tooltip } from "@mui/material";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";

type AdminFormSectionProps = {
  title: string;
  /** Longer help under the title (widens the left column). */
  description?: ReactNode;
  /** Compact help: info icon beside the title, shown on hover/focus. */
  titleHint?: ReactNode;
  children: ReactNode;
  className?: string;
};

/** Annotated form block: section title on the left, fields on the right. */
export default function AdminFormSection({
  title,
  description,
  titleHint,
  children,
  className,
}: AdminFormSectionProps) {
  const hintAria =
    typeof titleHint === "string" && titleHint.trim()
      ? titleHint
      : `${title} info`;

  return (
    <section
      className={["admin-form-section", className].filter(Boolean).join(" ")}
    >
      <div className="admin-form-section-meta">
        <div className="admin-form-section-title-row">
          <h2 className="admin-form-section-title">{title}</h2>
          {titleHint ? (
            <Tooltip
              title={titleHint}
              arrow
              placement="top-start"
              enterTouchDelay={0}
              leaveDelay={200}
              slotProps={{
                tooltip: {
                  sx: {
                    maxWidth: 320,
                    fontSize: "0.75rem",
                    lineHeight: 1.45,
                    fontWeight: 400,
                    "& a": {
                      color: "inherit",
                      textDecoration: "underline",
                    },
                  },
                },
              }}
            >
              <IconButton
                type="button"
                size="small"
                className="admin-form-section-hint"
                aria-label={hintAria}
              >
                <InfoOutlinedIcon sx={{ fontSize: 14 }} />
              </IconButton>
            </Tooltip>
          ) : null}
        </div>
        {description ? (
          <div className="admin-form-section-description">{description}</div>
        ) : null}
      </div>
      <div className="admin-form-section-fields">{children}</div>
    </section>
  );
}
