import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import type { ShippingTemplate } from "./gen3Shipping";

export type VariantShippingTemplate = Pick<
  ShippingTemplate,
  "id" | "name" | "type" | "config" | "isActive"
>;

export type VariantShippingLookup = {
  template: VariantShippingTemplate | null;
  shippingTemplateId?: string | null;
};

type VariantWithTemplate = {
  id: string;
  shipping_template_id: string | null;
  template: VariantShippingTemplate | null;
};

export async function fetchShippingTemplatesForVariants(
  variantIds: Array<string | null | undefined>,
): Promise<Map<string, VariantShippingLookup>> {
  const ids = [
    ...new Set(variantIds.filter((id): id is string => Boolean(id))),
  ];
  const lookups = new Map<string, VariantShippingLookup>(
    ids.map((id) => [id, { template: null, shippingTemplateId: null }]),
  );
  for (let offset = 0; offset < ids.length; offset += 50) {
    const { data, error } = await getGen3BrowserClient()
      .from("catalog_variants")
      .select(
        "id,shipping_template_id,template:shipping_templates(id,name,type,config,isActive:is_active)",
      )
      .in("id", ids.slice(offset, offset + 50))
      .overrideTypes<VariantWithTemplate[], { merge: false }>();
    if (error) throw error;
    for (const row of data) {
      lookups.set(row.id, {
        template: row.template?.isActive ? row.template : null,
        shippingTemplateId: row.shipping_template_id,
      });
    }
  }
  return lookups;
}

export async function fetchVariantShippingTemplate(
  variantId: string,
): Promise<VariantShippingLookup> {
  const lookups = await fetchShippingTemplatesForVariants([variantId]);
  return lookups.get(variantId) ?? { template: null, shippingTemplateId: null };
}
