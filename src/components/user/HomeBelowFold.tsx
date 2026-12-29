import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import {
  getHomeProductShelves,
  getHomeBrands,
  getHomeBlogPosts,
} from "@/lib/data/home";
import { getHomeBlocks } from "@/lib/data/site";
import HomeBlocks from "@/components/common/HomeBlocks";
import HomeProductShelves from "@/components/user/HomeProductShelves";
import HomeBrandGrid from "@/components/user/HomeBrandGrid";
import BlogGrid from "@/components/user/BlogGrid";
import HomeReveal from "@/components/common/HomeReveal";
import HomeSectionEmpty from "@/components/common/HomeSectionEmpty";
import ThresholdPromoBanner from "@/components/user/ThresholdPromoBanner";
import ProductSkeleton from "@/components/user/skeleton/ProductSkeleton";
import BrandSkeleton from "@/components/user/skeleton/BrandSkeleton";
import BlogSkeleton from "@/components/user/skeleton/BlogSkeleton";
import { siteConfig } from "@/config/site.config";

export function HomeBelowFoldFallback() {
  return (
    <div className="zivo-start-under-crease-spare" aria-hidden="true">
      <div className="zivo-start-atlas-pile">
        <div className="zivo-swift-guide-holder zivo-swift-guide-holder--shelfrow">
          <ProductSkeleton count={siteConfig.pagination.homeProducts} />
        </div>
        <div className="zivo-swift-guide-holder zivo-swift-guide-holder--shelfrow">
          <BrandSkeleton />
        </div>
      </div>
      <div className="zivo-piece-anchors-bandsec" />
      <div className="zivo-swift-guide-holder zivo-swift-guide-holder--shelfrow">
        <BlogSkeleton count={siteConfig.pagination.homeBlogPosts} />
      </div>
    </div>
  );
}

export default async function HomeBelowFold({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "frontend" });
  const [productShelves, brands, posts, blocks] = await Promise.all([
    getHomeProductShelves(locale),
    getHomeBrands(locale),
    getHomeBlogPosts(locale, siteConfig.pagination.homeBlogPosts),
    getHomeBlocks(locale),
  ]);

  return (
    <>
      <ThresholdPromoBanner locale={locale} />

      <div className="zivo-start-atlas-pile">
        <HomeReveal delayMs={60}>
          <HomeProductShelves
            featured={productShelves.featured}
            sale={productShelves.sale}
            collectionTitle={t("start.shelfTitle")}
            saleTitle={t("start.dealTitle")}
            allProductsHref={`/products`}
            allProductsLabel={t("mast.everyShelfitems")}
            emptyTitle={t("start.vacantCatalogTitle")}
            emptyDescription={t("start.vacantCatalogDesc")}
            emptyActionHref={`/products`}
            emptyActionLabel={t("shared.lookatExtra")}
          />
        </HomeReveal>

        <div className="zivo-swift-guide-holder zivo-swift-guide-holder--shelfrow">
          <div className="zivo-swift-guide-crest">
            <div className="zivo-swift-guide-crest-west">
              <h2 className="zivo-swift-guide-headline">
                {t("makers.heading")}
              </h2>
            </div>
            <Link href={`/brands`} className="zivo-lookat-extra-anchor">
              {t("mast.everyMakers")}
            </Link>
          </div>
          <HomeBrandGrid
            brands={brands}
            emptyTitle={t("start.vacantMakersHeading")}
            emptyDescription={t("start.vacantMakersBlurb")}
            emptyActionHref={`/brands`}
            emptyActionLabel={t("shared.lookatExtra")}
          />
        </div>
      </div>

      <HomeReveal delayMs={80}>
        <HomeBlocks
          blocks={blocks}
          emptyTitle={t("start.vacantStartChunkHeading")}
          emptyDescription={t("start.vacantStartChunkBlurb")}
        />
      </HomeReveal>

      <div className="zivo-swift-guide-holder zivo-swift-guide-holder--shelfrow">
        <div className="zivo-swift-guide-crest">
          <div className="zivo-swift-guide-crest-west">
            <h2 className="zivo-swift-guide-headline">{t("notes.heading")}</h2>
          </div>
          <Link href={`/blog`} className="zivo-lookat-extra-anchor">
            {t("shared.lookatExtra")}
          </Link>
        </div>
        {posts.length === 0 ? (
          <HomeSectionEmpty
            title={t("start.vacantNotesHeading")}
            description={t("start.vacantNotesBlurb")}
            actionHref={`/blog`}
            actionLabel={t("shared.lookatExtra")}
          />
        ) : (
          <BlogGrid
            posts={posts}
            emptyMessage={t("start.vacantNotesBlurb")}
            readMoreLabel={t("shared.readupExtra")}
            viewCountLabels={{
              views: t("notes.looks"),
              newlyPublished: t("notes.freshlyReleased"),
            }}
          />
        )}
      </div>
    </>
  );
}
