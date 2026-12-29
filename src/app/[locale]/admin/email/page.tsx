import { adminHref } from "@/lib/admin/adminPaths";
import { redirect } from "next/navigation";

export default async function EmailIndexPage(props: {
  params: Promise<{ locale: string }>;
}) {
  const params = await props.params;
  redirect(adminHref(params.locale, "/admin/email/outbox"));
}
