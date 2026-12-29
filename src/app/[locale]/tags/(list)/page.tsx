import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { getAllTags } from "@/lib/data/tags";
import { seoMetadata } from "@/lib/seo";
import PageHero from "@/components/common/PageHero";
import "@/styles/frontend/default/zivo/pages/user/tags/TagDetail.css";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata(props: Props) {
  const params = await props.params;
  return await seoMetadata(params.locale, "labelmarks");
}

export default async function TagsPage(props: Props) {
  const params = await props.params;
  const { locale } = params;
  const t = await getTranslations({ locale, namespace: "frontend" });
  const tags = await getAllTags(locale);

  return (
    <div className="zivo-labeltag-roster-screen">
      <PageHero title={t("labelmarks.heading")} />
      <div className="zivo-labeltag-roster-holder">
        {tags.length === 0 ? (
          <div className="zivo-labeltag-roster-vacant">
            {t("labelmarks.vacant")}
          </div>
        ) : (
          <div className="zivo-labeltags-mesh">
            {tags.map((tag) => (
              <Link
                key={tag.slug}
                href={`/tags/${tag.slug}`}
                className="zivo-labeltag-tile"
              >
                <span
                  className="zivo-labeltag-tile-chipcolor"
                  style={{ backgroundColor: tag.color || "#ea580c" }}
                  aria-hidden
                />
                <span className="zivo-labeltag-tile-titletext">{tag.name}</span>
                {tag.description ? (
                  <span className="zivo-labeltag-tile-blurb">
                    {tag.description}
                  </span>
                ) : null}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
