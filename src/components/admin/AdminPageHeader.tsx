"use client";

type AdminPageHeaderProps = {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
};

/** Shared title row for admin list/form pages (CSS: `.admin-page-header`). */
export default function AdminPageHeader({
  title,
  subtitle,
  actions,
  className,
}: AdminPageHeaderProps) {
  return (
    <header
      className={["admin-page-header", className].filter(Boolean).join(" ")}
    >
      <div className="admin-page-header-row">
        <div className="admin-page-header-text">
          <h1 className="admin-page-title">{title}</h1>
          {subtitle ? <p className="admin-page-subtitle">{subtitle}</p> : null}
        </div>
        {actions ? (
          <div className="admin-page-header-actions">{actions}</div>
        ) : null}
      </div>
    </header>
  );
}
