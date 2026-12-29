"use client";

import ProductGrid from "@/components/user/ProductGrid";
import BlogGrid from "@/components/user/BlogGrid";
import type { ProductDisplay } from "@/utils/productHelper";
import type { SearchBlogPost } from "@/lib/data/search";
import type { BlogViewCountLabels } from "@/lib/blog/formatViewCount";

type SearchResultsProps = {
  products: ProductDisplay[];
  posts: SearchBlogPost[];
  productSectionTitle: string;
  blogSectionTitle: string;
  noResultsMessage: string;
  viewCountLabels: BlogViewCountLabels;
};

export default function SearchResults({
  products,
  posts,
  productSectionTitle,
  blogSectionTitle,
  noResultsMessage,
  viewCountLabels,
}: SearchResultsProps) {
  if (!products.length && !posts.length) {
    return <div className="zivo-shelves-vacant">{noResultsMessage}</div>;
  }

  return (
    <>
      {products.length > 0 && (
        <div className="zivo-find-bandsec">
          <h2 className="zivo-find-bandsec-headingtext">
            {productSectionTitle}
          </h2>
          <ProductGrid
            products={products}
            onAddToCart={() => {}}
            emptyMessage=""
          />
        </div>
      )}
      {posts.length > 0 && (
        <div className="zivo-find-bandsec">
          <h2 className="zivo-find-bandsec-headingtext">{blogSectionTitle}</h2>
          <BlogGrid posts={posts} viewCountLabels={viewCountLabels} />
        </div>
      )}
    </>
  );
}
