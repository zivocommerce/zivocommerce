import { StoreTime } from "@/components/StoreTime";
import { notFound } from "next/navigation";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { getBlogPostBySlug } from "@/lib/data/content";
import { getCachedCdnImageUrl } from "@/utils/cdn";
import { rewriteHtmlMediaSrc } from "@/lib/content/rewriteHtmlMediaSrc";
import { entityMetadata } from "@/lib/seo";
import Breadcrumb from "@/components/common/Breadcrumb";
import BlogPostViewCount from "@/components/user/BlogPostViewCount";
import ReferralPageShare from "@/components/common/ReferralPageShare";
import { sanitizeRichText } from "@/lib/richText/policy";
import "@/styles/rich-text.css";
import PageHero from "@/components/common/PageHero";
import "@/styles/frontend/default/zivo/pages/user/blog/BlogDetail.css";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata(props: Props) {
  const params = await props.params;
  const post = await getBlogPostBySlug(params.slug, params.locale);
  if (!post) notFound();
  const title = post.seoTitle || post.title;
  const description = post.seoDescription || post.excerpt || undefined;
  return await entityMetadata(params.locale, `post/${params.slug}`, {
    title,
    description,
    openGraph: {
      title,
      description,
      images: post.coverImageKey
        ? [
            {
              url: getCachedCdnImageUrl(post.coverImageKey, post.title, {
                updatedAt: post.updatedAt ?? post.publishedAt,
              }),
            },
          ]
        : [],
    },
  });
}

export default async function BlogDetailPage(props: Props) {
  const params = await props.params;
  const { locale, slug } = params;
  const t = await getTranslations({ locale, namespace: "frontend" });
  const post = await getBlogPostBySlug(slug, locale);

  if (!post) notFound();

  const postTags = Array.isArray(post.tags) ? post.tags : [];

  const processedContent = rewriteHtmlMediaSrc(post.content || "", (src) =>
    getCachedCdnImageUrl(src, "Blog Image", {
      updatedAt: post.updatedAt ?? post.publishedAt,
    }),
  );

  return (
    <div className="zivo-notes-specsheet-screen">
      <PageHero title={t("notes.heading")} />
      <article className="zivo-notes-specsheet-holder">
        <Breadcrumb
          locale={locale}
          items={[
            { label: t("notes.heading"), path: "/blog" },
            { label: post.title },
          ]}
        />
        {post.coverImageKey && (
          <div className="zivo-notes-specsheet-lid">
            <Image
              src={getCachedCdnImageUrl(post.coverImageKey, post.title, {
                updatedAt: post.updatedAt ?? post.publishedAt,
              })}
              alt={post.title}
              fill
              sizes="100vw"
              priority
            />
          </div>
        )}
        <header className="zivo-notes-specsheet-crest">
          <h1 className="zivo-notes-specsheet-headingtext">{post.title}</h1>
          <div className="zivo-notes-specsheet-asideinfo">
            {post.publishedAt && (
              <span className="zivo-notes-specsheet-daystamp">
                <StoreTime value={post.publishedAt} dateOnly />
              </span>
            )}
            <BlogPostViewCount
              slug={slug}
              locale={locale}
              initialCount={post.viewCount || 0}
              publishedAt={post.publishedAt}
              labels={{
                views: t("notes.looks"),
                newlyPublished: t("notes.freshlyReleased"),
              }}
              className="zivo-notes-specsheet-looks"
            />
          </div>
          {postTags.length > 0 && (
            <div className="zivo-notes-specsheet-labeltags">
              {postTags.map((tag: string, i: number) => (
                <span key={i} className="zivo-notes-specsheet-labeltag">
                  {tag}
                </span>
              ))}
            </div>
          )}
          {post.excerpt && (
            <p className="zivo-notes-specsheet-snippet">{post.excerpt}</p>
          )}
        </header>
        <ReferralPageShare className="zivo-notes-specsheet-passon" />
        <div
          className="zivo-notes-specsheet-matter"
          dangerouslySetInnerHTML={{
            __html: sanitizeRichText(processedContent),
          }}
        />
      </article>
    </div>
  );
}
