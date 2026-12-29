import { getTranslations } from "next-intl/server";
import { searchSite } from "@/lib/data/search";
import { buildAlternates } from "@/lib/seo";
import SearchForm from "./SearchForm";
import SearchResults from "./SearchResults";
import PageHero from "@/components/common/PageHero";

type Props = { params: Promise<{ locale: string; query: string }> };

export async function generateMetadata(props: Props) {
  const params = await props.params;
  return {
    alternates: await buildAlternates(
      params.locale,
      `search/${encodeURIComponent(params.query)}`,
    ),
  };
}

export default async function SearchPage(props: Props) {
  const params = await props.params;
  const { locale, query: rawQuery } = params;
  const query = decodeURIComponent(rawQuery);
  const t = await getTranslations({ locale, namespace: "frontend" });

  const { products, posts } = query.trim()
    ? await searchSite(query, locale)
    : { products: [], posts: [] };

  const hasQuery = Boolean(query.trim());

  return (
    <div className="zivo-find-screen">
      <PageHero title={t("shared.find")} />
      <div className="zivo-find-holder">
        <div className="zivo-find-crest">
          <SearchForm key={query} locale={locale} initialQuery={query} />
          {hasQuery && (
            <p className="zivo-find-lookup">
              {t("find.outcomesToward")}:{" "}
              <span className="zivo-find-term">&quot;{query}&quot;</span> -{" "}
              <span className="zivo-find-outcome-tally">{products.length}</span>{" "}
              {t("find.shelfitemsHit")},{" "}
              <span className="zivo-find-outcome-tally">{posts.length}</span>{" "}
              {t("find.entriesHit")}
            </p>
          )}
        </div>
        {hasQuery && (
          <SearchResults
            products={products}
            posts={posts}
            productSectionTitle={t("shelfitem.heading")}
            blogSectionTitle={t("notes.heading")}
            noResultsMessage={t("find.noneOutcomes")}
            viewCountLabels={{
              views: t("notes.looks"),
              newlyPublished: t("notes.freshlyReleased"),
            }}
          />
        )}
      </div>
    </div>
  );
}
