import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";

export type ShopperListKind = "cart" | "wishlist";

export type ShopperListSummary = {
  owner: string;
  email: string | null;
  itemCount: number;
  lastActivity: string;
  currency: string | null;
  totalAmount: number | null;
};

export type ShopperListItem = {
  id: string;
  productSlug: string;
  addedAt: string;
  quantity: number;
  note: string | null;
  currency: string;
  product: {
    name: Record<string, string>;
    imageKeys: string[];
    isPublished: boolean;
  };
  variant: {
    sku: string;
    price: number;
    stock: number;
    attributes: Record<string, unknown>;
    isActive: boolean;
  };
};

type ShopperListPage = {
  total: number;
  matched: number;
  items: ShopperListSummary[];
};

export const SHOPPER_LIST_PAGE_SIZE = 50;

export async function listGen3ShopperSummaries(
  kind: ShopperListKind,
  search: string,
  page: number,
) {
  const { data, error } = await getGen3BrowserClient().rpc(
    "list_admin_shopper_summaries",
    {
      list_kind: kind,
      email_search: search,
      page_offset: page * SHOPPER_LIST_PAGE_SIZE,
      page_limit: SHOPPER_LIST_PAGE_SIZE,
    },
  );
  if (error) throw error;
  const value = data as unknown as ShopperListPage | null;
  if (
    !value ||
    !Array.isArray(value.items) ||
    typeof value.total !== "number" ||
    typeof value.matched !== "number"
  )
    throw new Error("Invalid shopper list response");
  return value;
}

export async function listGen3ShopperItems(
  kind: ShopperListKind,
  owner: string,
): Promise<ShopperListItem[]> {
  const client = getGen3BrowserClient();
  const rows: ShopperListItem[] = [];
  const pageLimit = 100;
  for (let offset = 0; ; offset += pageLimit) {
    const { data, error } = await client
      .rpc("list_admin_shopper_items", {
        list_kind: kind,
        target_owner: owner,
        page_offset: offset,
        page_limit: pageLimit,
      })
      .overrideTypes<ShopperListItem[], { merge: false }>();
    if (error) throw error;
    if (!Array.isArray(data))
      throw new Error("Invalid shopper detail response");
    rows.push(...data);
    if (data.length < pageLimit) return rows;
  }
}
