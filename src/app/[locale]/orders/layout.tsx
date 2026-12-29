import { seoMetadata } from "@/lib/seo";
import "@/styles/frontend/default/zivo/pages/user/orders/Orders.css";
import "@/styles/frontend/default/zivo/pages/user/orders/OrderDetail.css";

type Props = { children: React.ReactNode };

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}) {
  const params = await props.params;
  return await seoMetadata(params.locale, "orders");
}

export default function OrdersLayout({ children }: Props) {
  return children;
}
