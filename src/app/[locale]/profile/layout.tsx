import { seoMetadata } from "@/lib/seo";
import "@/styles/frontend/default/zivo/pages/user/profile/Profile.css";
import "@/styles/frontend/default/zivo/pages/user/orders/Orders.css";

type Props = { children: React.ReactNode };

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}) {
  const params = await props.params;
  return await seoMetadata(params.locale, "profile");
}

export default function ProfileLayout({ children }: Props) {
  return children;
}
