import { seoMetadata } from "@/lib/seo";
import "@/styles/frontend/default/zivo/pages/user/search/Search.css";

type Props = { children: React.ReactNode };

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}) {
  const params = await props.params;
  return await seoMetadata(params.locale, "search");
}

export default function SearchLayout({ children }: Props) {
  return children;
}
