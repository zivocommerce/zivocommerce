import { seoMetadata } from "@/lib/seo";
import "@/styles/frontend/default/zivo/pages/user/checkout/Checkout.css";

export const dynamic = "force-dynamic";

type Props = { children: React.ReactNode };

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}) {
  const params = await props.params;
  return await seoMetadata(params.locale, "checkout");
}

export default function CheckoutLayout({ children }: Props) {
  return children;
}
