import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import type { MenuNode } from "@/lib/navigation/headerMenu";

export async function loadGen3HeaderMenu(language: string) {
  const { data, error } = await getGen3BrowserClient()
    .from("storefront_menus")
    .select("items")
    .eq("language", language)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function saveHeaderMenu(
  language: string,
  items: MenuNode[],
): Promise<void> {
  const { error } = await getGen3BrowserClient()
    .from("storefront_menus")
    .upsert({ language, items }, { onConflict: "language" });
  if (error) throw error;
}
