import { seoMetadata } from "@/lib/seo";
import "@/styles/frontend/default/zivo/pages/user/wishlist/Wishlist.css";

type Props = { children: React.ReactNode };

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}) {
  const params = await props.params;
  return await seoMetadata(params.locale, "wishlist");
}

export default function WishlistLayout({ children }: Props) {
  return children;
}
