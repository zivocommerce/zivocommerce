import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import Image from "next/image";
import { getCategories } from "@/lib/data/categories";
import type { StorefrontCategory } from "@/lib/data/categories";
import { seoMetadata } from "@/lib/seo";
import PageHero from "@/components/common/PageHero";
import "@/styles/frontend/default/zivo/pages/user/categories/Category.css";
import { firstCatalogParagraph } from "@/lib/catalog/intro";

const CATEGORY_CARD_CHILD_LIMIT = 6;

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata(props: Props) {
  const params = await props.params;
  return await seoMetadata(params.locale, "groups");
}

function CategoryCard({ category }: { category: StorefrontCategory }) {
  return (
    <article className="zivo-group-tile">
      <Link
        href={`/category/${category.slug}`}
        className="zivo-group-tile-primaryzone"
      >
        <div className="zivo-group-photo">
          <Image
            src={category.image}
            alt={category.name}
            fill
            sizes="(max-width: 768px) 50vw, 25vw"
          />
        </div>
        <div className="zivo-group-titletext">{category.name}</div>
        {category.description ? (
          <div className="zivo-group-blurb">
            {firstCatalogParagraph(category.description)}
          </div>
        ) : null}
      </Link>
      {category.children.length > 0 ? (
        <ul className="zivo-group-tile-kids">
          {category.children
            .slice(0, CATEGORY_CARD_CHILD_LIMIT)
            .map((child) => (
              <li key={child.slug}>
                <Link href={`/category/${child.slug}`}>{child.name}</Link>
              </li>
            ))}
        </ul>
      ) : null}
    </article>
  );
}

export default async function CategoriesPage(props: Props) {
  const params = await props.params;
  const { locale } = params;
  const t = await getTranslations({ locale, namespace: "frontend" });
  const categories = await getCategories(locale);

  return (
    <div className="zivo-group-specsheet-screen">
      <PageHero title={t("groups.heading")} />
      <div className="zivo-group-specsheet-holder">
        {categories.length === 0 ? (
          <div className="zivo-group-roster-vacant">{t("groups.vacant")}</div>
        ) : (
          <div className="zivo-groups-mesh">
            {categories.map((category) => (
              <CategoryCard key={category.slug} category={category} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
