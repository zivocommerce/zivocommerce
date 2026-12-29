import { StoreTime } from "@/components/StoreTime";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import Image from "next/image";
import { getBlogData } from "@/lib/data/content";
import { getCachedCdnImageUrl } from "@/utils/cdn";
import BlogViewCountLabel from "@/components/user/BlogViewCountLabel";
import { seoMetadata } from "@/lib/seo";
import PageHero from "@/components/common/PageHero";
import BlogPagination from "@/components/user/BlogPagination";
import { paginateItems, parsePageParam } from "@/lib/blog/paginate";
import { siteConfig } from "@/config/site.config";
import "@/styles/frontend/default/zivo/pages/user/blog/BlogList.css";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ page?: string }>;
};

export async function generateMetadata(props: Props) {
  const params = await props.params;
  return await seoMetadata(params.locale, "notes");
}

export default async function BlogListPage(props: Props) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const { locale } = params;
  const t = await getTranslations({ locale, namespace: "frontend" });
  const { categories, posts } = await getBlogData(locale);
  const page = paginateItems(
    posts,
    parsePageParam(searchParams.page),
    siteConfig.pagination.blogPostsPerPage,
  );

  const renderCategoryTree = (
    parentId: string | null = null,
    level = 0,
  ): React.ReactNode => {
    const children = categories.filter((c: any) => c.parentId === parentId);
    if (!children.length) return null;
    return children.map((cat: any) => {
      const hasChildren = categories.some((c: any) => c.parentId === cat.id);
      return (
        <div
          key={cat.id}
          className="zivo-group-hierarchy-entryitem"
          style={{ paddingLeft: `${level * 1.5}rem` }}
        >
          <div className="zivo-group-entryitem-crest">
            <span className="zivo-group-gapfill" />
            {hasChildren ? (
              <span className="zivo-group-anchor zivo-group-elder">
                {cat.name}
              </span>
            ) : (
              <Link href={cat.fullPath} className="zivo-group-anchor">
                {cat.name}
              </Link>
            )}
          </div>
          {hasChildren && renderCategoryTree(cat.id, level + 1)}
        </div>
      );
    });
  };

  return (
    <div className="zivo-notes-roster-screen">
      <PageHero title={t("notes.heading")} />
      <div className="zivo-notes-roster-holder">
        <div className="zivo-notes-matter-encloser">
          <aside className="zivo-notes-siderail">
            <h2 className="zivo-siderail-headingtext">{t("notes.groups")}</h2>
            <nav className="zivo-group-hierarchy">{renderCategoryTree()}</nav>
          </aside>
          <main className="zivo-notes-primaryzone">
            {page.totalItems === 0 ? (
              <div className="zivo-notes-roster-vacant">
                {t("notes.noneEntriesReady")}
              </div>
            ) : (
              <>
                <div className="zivo-notes-entryposts-roster">
                  {page.items.map((post: any) => (
                    <Link
                      key={post.slug}
                      href={`/post/${post.slug}`}
                      className="zivo-notes-entrypost-entryitem"
                    >
                      {post.coverImageKey && (
                        <div className="zivo-entrypost-entryitem-photo">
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
                            sizes="(max-width: 767px) 100vw, 256px"
                          />
                        </div>
                      )}
                      <div className="zivo-entrypost-entryitem-matter">
                        <h3 className="zivo-entrypost-entryitem-headingtext">
                          {post.title}
                        </h3>
                        {post.excerpt && (
                          <p className="zivo-entrypost-entryitem-snippet">
                            {post.excerpt}
                          </p>
                        )}
                        <div className="zivo-entrypost-entryitem-asideinfo">
                          {post.publishedAt && (
                            <span className="zivo-entrypost-entryitem-daystamp">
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
                            className="zivo-entrypost-entryitem-looks"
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
          </main>
        </div>
      </div>
    </div>
  );
}
