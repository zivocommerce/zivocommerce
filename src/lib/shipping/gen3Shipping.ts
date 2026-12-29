import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";

type JSONValue =
  | null
  | string
  | number
  | boolean
  | JSONValue[]
  | { [key: string]: JSONValue };

export type ShippingTemplate = {
  id: string;
  name: string;
  description: string | null;
  type: string;
  config: Record<string, JSONValue>;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};
export type ShippingVariant = {
  id: string;
  sku: string;
  productSlug: string;
  stock: number;
  attributes: unknown;
  isActive: boolean;
  shippingTemplateId: string | null;
};

const TEMPLATE_FIELDS =
  "id,name,description,type,config,isActive:is_active,createdAt:created_at,updatedAt:updated_at";
const VARIANT_FIELDS =
  "id,sku,productSlug:product_slug,stock,attributes,isActive:is_active,shippingTemplateId:shipping_template_id";
const PAGE_SIZE = 100;

function client() {
  return getGen3BrowserClient();
}

export async function listGen3ShippingTemplates() {
  const templates: ShippingTemplate[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await client()
      .from("shipping_templates")
      .select(TEMPLATE_FIELDS)
      .order("name")
      .order("id")
      .range(offset, offset + PAGE_SIZE - 1)
      .overrideTypes<ShippingTemplate[], { merge: false }>();
    if (error) throw error;
    templates.push(...data);
    if (data.length < PAGE_SIZE) return templates;
  }
}

export async function getGen3ShippingTemplate(id: string) {
  const { data, error } = await client()
    .from("shipping_templates")
    .select(TEMPLATE_FIELDS)
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<ShippingTemplate | null, { merge: false }>();
  if (error) throw error;
  return data;
}

export async function saveGen3ShippingTemplate(
  input: {
    name: string;
    description?: string;
    type: string;
    config: Record<string, unknown>;
    isActive: boolean;
  },
  id?: string,
) {
  const row = {
    name: input.name,
    description: input.description ?? null,
    type: input.type,
    config: input.config,
    is_active: input.isActive,
    updated_at: new Date().toISOString(),
  };
  const table = client().from("shipping_templates");
  const query = id ? table.update(row).eq("id", id) : table.insert(row);
  const { data, error } = await query
    .select("id")
    .single()
    .overrideTypes<{ id: string }, { merge: false }>();
  if (error) throw error;
  return data.id;
}

export async function deleteGen3ShippingTemplate(id: string) {
  const { error } = await client()
    .from("shipping_templates")
    .delete()
    .eq("id", id)
    .select("id")
    .single();
  if (error) throw error;
}

export async function readGen3ShippingSettings() {
  const { data, error } = await client()
    .from("shipping_settings")
    .select("shipping_enabled,pickup_enabled,allowed_countries")
    .eq("id", true)
    .single()
    .overrideTypes<
      {
        shipping_enabled: boolean;
        pickup_enabled: boolean;
        allowed_countries: string[] | null;
      },
      { merge: false }
    >();
  if (error) throw error;
  return data;
}

export async function updateGen3ShippingSettings(patch: {
  shipping_enabled?: boolean;
  pickup_enabled?: boolean;
  allowed_countries?: string[] | null;
}) {
  const { error } = await client()
    .from("shipping_settings")
    .update(patch)
    .eq("id", true)
    .select("id")
    .single();
  if (error) throw error;
}

export async function listGen3ShippingVariants(
  templateId?: string,
  includeInactive = false,
) {
  const variants: ShippingVariant[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const query = client()
      .from("catalog_variants")
      .select(VARIANT_FIELDS)
      .order("id")
      .range(offset, offset + PAGE_SIZE - 1);
    if (templateId) query.eq("shipping_template_id", templateId);
    else if (!includeInactive) query.eq("is_active", true);
    const { data, error } = await query.overrideTypes<
      ShippingVariant[],
      { merge: false }
    >();
    if (error) throw error;
    variants.push(...data);
    if (data.length < PAGE_SIZE) return variants;
  }
}

export async function assignGen3ShippingTemplate(
  ids: string[],
  templateId: string | null,
  previousId?: string,
) {
  const { data, error } = await client().rpc("assign_shipping_template", {
    variant_ids: ids,
    template_id: templateId,
    previous_template_id: previousId ?? null,
  });
  if (error) throw error;
  if (typeof data !== "number")
    throw new Error("Invalid shipping assignment response");
  return data;
}
