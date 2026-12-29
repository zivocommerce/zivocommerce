import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import type { AddressFormValues } from "./validateAddressForm";

export type AddressValues = AddressFormValues & {
  isDefaultShipping: boolean;
  isDefaultBilling: boolean;
};
export type SavedAddress = { id: string } & Partial<{
  [Field in keyof AddressValues]: AddressValues[Field] | null;
}>;

export async function listGen3Addresses(): Promise<SavedAddress[]> {
  const { data, error } = await getGen3BrowserClient()
    .from("customer_addresses")
    .select("id,fields,is_default_shipping,is_default_billing")
    .order("created_at")
    .order("id")
    .overrideTypes<
      Array<{
        id: string;
        fields: AddressFormValues;
        is_default_shipping: boolean;
        is_default_billing: boolean;
      }>,
      { merge: false }
    >();
  if (error) throw error;
  return data.map((row) => ({
    ...row.fields,
    id: row.id,
    isDefaultShipping: row.is_default_shipping,
    isDefaultBilling: row.is_default_billing,
  }));
}

export async function saveGen3Address(
  id: string | null,
  { isDefaultShipping, isDefaultBilling, ...fields }: AddressValues,
) {
  const { data, error } = await getGen3BrowserClient().rpc(
    "save_customer_address",
    {
      target_id: id,
      address_fields: fields,
      default_shipping: isDefaultShipping,
      default_billing: isDefaultBilling,
    },
  );
  if (error) throw error;
  if (typeof data !== "string" || (id && data !== id))
    throw new Error("Invalid saved address ID");
}

export async function deleteGen3Address(id: string) {
  const { error } = await getGen3BrowserClient()
    .from("customer_addresses")
    .delete()
    .eq("id", id);
  if (error) throw error;
}
