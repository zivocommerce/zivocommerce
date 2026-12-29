import { Link } from "@/i18n/routing";

type HomeSectionEmptyProps = {
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
};

/** Polished empty panel for home catalog sections (no data yet). */
export default function HomeSectionEmpty({
  title,
  description,
  actionHref,
  actionLabel,
}: HomeSectionEmptyProps) {
  return (
    <div className="zivo-start-vacant-pane" role="status">
      <p className="zivo-start-vacant-headingtext">{title}</p>
      <p className="zivo-start-vacant-blurb">{description}</p>
      {actionHref && actionLabel ? (
        <Link href={actionHref} className="zivo-start-vacant-act">
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}
