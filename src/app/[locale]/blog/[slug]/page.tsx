import { StoreTime } from "@/components/StoreTime";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import Image from "next/image";
import Breadcrumb from "@/components/common/Breadcrumb";
import {
  getBlogCategoryBySlug,
  getBlogPostsByCategory,
} from "@/lib/data/content";
import { getCachedCdnImageUrl } from "@/utils/cdn";
import BlogViewCountLabel from "@/components/user/BlogViewCountLabel";
import { entityMetadata } from "@/lib/seo";
import PageHero from "@/components/common/PageHero";
import CatalogIntro from "@/components/common/CatalogIntro";
import BlogPagination from "@/components/user/BlogPagination";
import { paginateItems, parsePageParam } from "@/lib/blog/paginate";
import { siteConfig } from "@/config/site.config";
import "@/styles/frontend/default/zivo/pages/user/blog/BlogCategory.css";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ page?: string }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata(props: Props) {
  const params = await props.params;
  const category = await getBlogCategoryBySlug(params.slug, params.locale);
  if (!category) notFound();
  return await entityMetadata(params.locale, `blog/${params.slug}`, {
    title: category.seoTitle || category.name,
    description: category.seoDescription || category.description,
  });
}

export default async function BlogCategoryPage(props: Props) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const { locale, slug } = params;
  const t = await getTranslations({ locale, namespace: "frontend" });

  const category = await getBlogCategoryBySlug(slug, locale);
  if (!category) notFound();

  const posts = await getBlogPostsByCategory(category.id, locale);
  const page = paginateItems(
    posts,
    parsePageParam(searchParams.page),
    siteConfig.pagination.blogPostsPerPage,
  );

  return (
    <div className="zivo-notes-group-screen">
      <PageHero title={category.name} />
      <div className="zivo-notes-group-holder">
        <Breadcrumb
          locale={locale}
          items={[
            { label: t("notes.heading"), path: "/blog" },
            { label: category.name },
          ]}
        />

        <CatalogIntro
          title={category.name}
          imageSrc={
            category.imageKey
              ? getCachedCdnImageUrl(category.imageKey, category.name, {
                  updatedAt: category.updatedAt,
                })
              : null
          }
          imageAlt={category.name}
          description={category.description}
        />

        {page.totalItems === 0 ? (
          <div className="zivo-notes-group-vacant">
            {t("notes.noneEntries")}
          </div>
        ) : (
          <>
            <div className="zivo-notes-group-mesh">
              {page.items.map((post: any) => (
                <Link
                  key={post.slug}
                  href={`/post/${post.slug}`}
                  className="zivo-notes-tile"
                >
                  {post.coverImageKey && (
                    <div className="zivo-notes-tile-photo">
                      <Image
                        src={getCachedCdnImageUrl(
                          post.coverImageKey,
                          post.title,
                          {
                            updatedAt: post.updatedAt ?? post.publishedAt,
                          },
                        )}
                        alt={post.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 320px"
                        style={{ objectFit: "cover" }}
                      />
                    </div>
                  )}
                  <div className="zivo-notes-tile-matter">
                    <h2 className="zivo-notes-tile-headingtext">
                      {post.title}
                    </h2>
                    {post.excerpt && (
                      <p className="zivo-notes-tile-snippet">{post.excerpt}</p>
                    )}
                    <div className="zivo-notes-tile-asideinfo">
                      {post.publishedAt && (
                        <span className="zivo-notes-tile-daystamp">
                          <StoreTime value={post.publishedAt} dateOnly />
                        </span>
                      )}
                      <BlogViewCountLabel
                        viewCount={post.viewCount}
                        publishedAt={post.publishedAt}
                        labels={{
                          views: t("notes.looks"),
                          newlyPublished: t("notes.freshlyReleased"),
                        }}
                        className="zivo-notes-tile-looks"
                      />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
            <BlogPagination
              currentPage={page.currentPage}
              totalItems={page.totalItems}
              itemsPerPage={page.itemsPerPage}
            />
          </>
        )}
      </div>
    </div>
  );
}
