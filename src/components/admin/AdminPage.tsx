"use client";

import Container, { type ContainerProps } from "@mui/material/Container";

type AdminPageWidth = NonNullable<ContainerProps["maxWidth"]>;

type AdminPageProps = {
  children: React.ReactNode;
  /** List pages default to `lg`; forms often use `md`. */
  maxWidth?: AdminPageWidth;
  className?: string;
};

/**
 * Standard admin page chrome width. Vertical padding comes from `.admin-main`;
 * avoid stacking extra `py` on every page.
 */
export default function AdminPage({
  children,
  maxWidth = "lg",
  className,
}: AdminPageProps) {
  return (
    <Container
      maxWidth={maxWidth}
      className={["admin-page", className].filter(Boolean).join(" ")}
      disableGutters
    >
      {children}
    </Container>
  );
}
