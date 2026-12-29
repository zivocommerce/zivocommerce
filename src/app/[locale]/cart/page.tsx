import { getTranslations } from "next-intl/server";
import PageHero from "@/components/common/PageHero";
import CartPageClient from "./CartPageClient";

type Props = { params: Promise<{ locale: string }> };

export default async function CartPage(props: Props) {
  const params = await props.params;
  const { locale } = params;
  const t = await getTranslations({ locale, namespace: "bill" });

  return (
    <div className="zivo-bag-screen">
      <PageHero title={t("bag.heading")} />
      <div className="zivo-bag-holder">
        <CartPageClient />
      </div>
    </div>
  );
}
