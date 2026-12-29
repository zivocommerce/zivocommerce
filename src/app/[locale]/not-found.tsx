import { getLocale, getTranslations } from "next-intl/server";
import NotFoundContent from "@/components/common/NotFoundContent";
import { localizedPath } from "@/i18n/localizedPath";

export default async function NotFoundPage() {
  const locale = await getLocale();
  const t = await getTranslations("frontend");

  return (
    <NotFoundContent
      title={t("missing.heading")}
      message={t("missing.note")}
      backHome={t("missing.returnStart")}
      homeHref={localizedPath(locale, "/")}
    />
  );
}
