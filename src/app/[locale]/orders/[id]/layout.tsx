import { getTranslations } from "next-intl/server";
import { entityMetadata } from "@/lib/seo";

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string; id: string }>;
};

export async function generateMetadata(props: Props) {
  const { locale, id } = await props.params;
  const t = await getTranslations({ locale, namespace: "bill" });
  return entityMetadata(locale, `orders/${id}`, {
    title: t("purchases.purchaseSpec"),
    description: t("purchases.heading"),
  });
}

export default function OrderDetailLayout({ children }: Props) {
  return children;
}
