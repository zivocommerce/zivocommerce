import { seoMetadata } from "@/lib/seo";
import "@/styles/frontend/default/zivo/pages/user/login/Login.css";

type Props = { children: React.ReactNode };

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}) {
  const params = await props.params;
  return await seoMetadata(params.locale, "login");
}

export default function LoginLayout({ children }: Props) {
  return children;
}
