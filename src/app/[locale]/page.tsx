import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { getHomeBanners } from "@/lib/data/site";
import Carousel from "@/components/common/Carousel";
import HomeSectionEmpty from "@/components/common/HomeSectionEmpty";
import HomeBelowFold, {
  HomeBelowFoldFallback,
} from "@/components/user/HomeBelowFold";

import { seoMetadata } from "@/lib/seo";
import "@/styles/frontend/default/zivo/pages/user/home/Home.css";

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}) {
  const params = await props.params;
  return await seoMetadata(params.locale, "start");
}

export default async function HomePage(props: {
  params: Promise<{ locale: string }>;
}) {
  const params = await props.params;
  const { locale } = params;
  // Banners alone: the first slide URL is in this response before products,
  // brands, blocks, or the journal query finish.
  const banners = await getHomeBanners(locale);
  const carousel =
    banners.length === 0 ? (
      await homeCarouselEmpty(locale)
    ) : (
      <Carousel images={banners} />
    );

  return (
    <div className="zivo-start-screen">
      {carousel}
      <Suspense fallback={<HomeBelowFoldFallback />}>
        <HomeBelowFold locale={locale} />
      </Suspense>
    </div>
  );
}

async function homeCarouselEmpty(locale: string) {
  const t = await getTranslations({ locale, namespace: "frontend" });
  return (
    <div className="zivo-start-reel-vacant">
      <HomeSectionEmpty
        title={t("start.vacantStartPennantHeading")}
        description={t("start.vacantStartPennantBlurb")}
      />
    </div>
  );
}
