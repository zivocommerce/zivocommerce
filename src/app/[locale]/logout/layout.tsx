import { seoMetadata } from "@/lib/seo";

type Props = { children: React.ReactNode };

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}) {
  const params = await props.params;
  return await seoMetadata(params.locale, "logout");
}

export default function LogoutLayout({ children }: Props) {
  return children;
}
