type AddressLike = {
  country?: string | null;
  province?: string | null;
  city?: string | null;
  district?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  postalCode?: string | null;
};

/** Human-readable address lines for cards and summaries. */
export function formatAddressDisplay(
  address: AddressLike,
  countryName: string,
) {
  const street = [address.addressLine1, address.addressLine2]
    .filter(Boolean)
    .join(", ");

  const locality = [address.district, address.city, address.province]
    .filter(Boolean)
    .join(", ");

  const countryLine = [countryName, address.postalCode]
    .filter(Boolean)
    .join(" · ");

  return {
    street,
    locality,
    countryLine,
  };
}
