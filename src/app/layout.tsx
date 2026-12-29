import type { Metadata } from "next";
import { getSiteSettings } from "@/lib/site/getSiteSettings";
import { resolveSiteAssetUrl } from "@/lib/site/resolveSiteAssetUrl";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const iconUrl = resolveSiteAssetUrl(
    settings.faviconUrl,
    "Icon",
    settings.cacheVersion,
  );

  return {
    title: {
      default: settings.name,
      template: `%s | ${settings.name}`,
    },
    description: `${settings.name} - ${settings.tagline}`,
    icons: {
      icon: iconUrl,
      apple: iconUrl,
      shortcut: iconUrl,
    },
  };
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
