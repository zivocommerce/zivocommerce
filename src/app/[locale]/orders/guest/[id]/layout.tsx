import "@/styles/frontend/default/zivo/pages/user/checkout/GuestOrder.css";
import { getTranslations } from "next-intl/server";
import { entityMetadata } from "@/lib/seo";

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string; id: string }>;
};

export async function generateMetadata(props: Props) {
  const { locale, id } = await props.params;
  const t = await getTranslations({ locale, namespace: "bill" });
  return entityMetadata(locale, `orders/guest/${id}`, {
    title: t("settle.anonPurchaseAcked"),
    description: t("purchases.heading"),
  });
}

export default function GuestOrderLayout({ children }: Props) {
  return children;
}
