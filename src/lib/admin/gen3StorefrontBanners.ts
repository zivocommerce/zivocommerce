import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";

export type StorefrontBanner = {
  id: string;
  imageKey: string | null;
  backgroundColor: string | null;
  slug: string | null;
  position: string;
  eyebrow: string | null;
  title: string | null;
  subtitle: string | null;
  buttonText: string | null;
  url: string | null;
  locale: string;
  startDate: string | null;
  endDate: string | null;
  sortOrder: number;
  isActive: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
};

type BannerInput = Pick<StorefrontBanner, "position"> &
  Partial<
    Omit<StorefrontBanner, "id" | "createdAt" | "updatedAt" | "position">
  >;

const BANNER_FIELDS =
  "id,imageKey,backgroundColor,slug,position,eyebrow,title,subtitle,buttonText,url,locale,startDate,endDate,sortOrder,isActive,createdAt,updatedAt";

export const gen3StorefrontBanners = {
  async list({
    limit,
    nextToken,
    filter,
  }: {
    limit: number;
    nextToken?: string | null;
    filter?: { imageKey: { eq: string } };
  }) {
    const query = getGen3BrowserClient()
      .from("storefront_banners")
      .select(BANNER_FIELDS)
      .order("id")
      .limit(limit);
    if (nextToken) query.gt("id", nextToken);
    if (filter) query.eq("imageKey", filter.imageKey.eq);
    const { data, error } = await query.overrideTypes<
      StorefrontBanner[],
      { merge: false }
    >();
    if (error) throw error;
    return {
      data,
      nextToken: data.length === limit ? data[data.length - 1].id : null,
    };
  },

  async get({ id }: { id: string }) {
    const { data, error } = await getGen3BrowserClient()
      .from("storefront_banners")
      .select(BANNER_FIELDS)
      .eq("id", id)
      .maybeSingle()
      .overrideTypes<StorefrontBanner | null, { merge: false }>();
    if (error) throw error;
    return { data };
  },

  async create(input: BannerInput) {
    const { data, error } = await getGen3BrowserClient()
      .from("storefront_banners")
      .insert(input)
      .select(BANNER_FIELDS)
      .single()
      .overrideTypes<StorefrontBanner, { merge: false }>();
    if (error) throw error;
    return {
      data,
      errors: undefined as Array<{ message: string }> | undefined,
    };
  },

  async update({ id, ...input }: { id: string } & BannerInput) {
    const { error } = await getGen3BrowserClient()
      .from("storefront_banners")
      .update({ ...input, updatedAt: new Date().toISOString() })
      .eq("id", id)
      .select("id")
      .single();
    if (error) throw error;
    return { errors: undefined as Array<{ message: string }> | undefined };
  },

  async delete({ id }: { id: string }) {
    const { error } = await getGen3BrowserClient()
      .from("storefront_banners")
      .delete()
      .eq("id", id);
    if (error) throw error;
    return { errors: undefined as Array<{ message: string }> | undefined };
  },
};
