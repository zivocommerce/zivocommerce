import { seoMetadata } from "@/lib/seo";
import "@/styles/frontend/default/zivo/pages/user/cart/Cart.css";

type Props = { children: React.ReactNode };

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}) {
  const params = await props.params;
  return await seoMetadata(params.locale, "cart");
}

export default function CartLayout({ children }: Props) {
  return children;
}
