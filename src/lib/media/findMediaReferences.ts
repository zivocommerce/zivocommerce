import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";

export type MediaReference = {
  kind: "blog" | "product" | "site" | "media";
  label: string;
};

/** Includes references in drafts as well as published storefront content. */
export async function findMediaReferences(
  storageKey: string,
): Promise<MediaReference[]> {
  const { data, error } = await getGen3BrowserClient()
    .rpc("media_library_references", { asset_key: storageKey })
    .overrideTypes<MediaReference[], { merge: false }>();
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error("Invalid media reference response");
  return data;
}
