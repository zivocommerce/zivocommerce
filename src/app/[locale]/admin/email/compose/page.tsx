import { getSiteSettings } from "@/lib/site/getSiteSettings";
import ComposeEmail from "./ComposeEmail";

export default async function ComposeEmailPage() {
  return <ComposeEmail settings={await getSiteSettings()} />;
}
