export const ADDRESS_FIELD_MAX = {
  firstName: 50,
  lastName: 50,
  phoneNumber: 20,
  country: 2,
  province: 80,
  city: 80,
  district: 80,
  addressLine1: 120,
  addressLine2: 120,
  postalCode: 16,
  label: 40,
} as const;

export type AddressFormValues = {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  country: string;
  province: string;
  city: string;
  district: string;
  addressLine1: string;
  addressLine2: string;
  postalCode: string;
  label: string;
};

export type AddressFormField = keyof AddressFormValues;

export type AddressFieldError = "required" | "phone" | "postal" | "tooLong";

export type AddressFieldErrors = Partial<
  Record<AddressFormField, AddressFieldError>
>;

const REQUIRED_FIELDS: AddressFormField[] = [
  "firstName",
  "lastName",
  "phoneNumber",
  "country",
  "city",
  "addressLine1",
];

export function trimAddressForm(values: AddressFormValues): AddressFormValues {
  return {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    phoneNumber: values.phoneNumber.trim(),
    country: values.country.trim(),
    province: values.province.trim(),
    city: values.city.trim(),
    district: values.district.trim(),
    addressLine1: values.addressLine1.trim(),
    addressLine2: values.addressLine2.trim(),
    postalCode: values.postalCode.trim(),
    label: values.label.trim(),
  };
}

function digitCount(value: string): number {
  return value.replace(/\D/g, "").length;
}

/** Loose international phone: 7–15 digits, optional +, spaces, dashes, dots, parens. */
export function isValidAddressPhone(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (!/^\+?[0-9\s().\-]+$/.test(trimmed)) return false;
  const digits = digitCount(trimmed);
  return digits >= 7 && digits <= 15;
}

/** Optional. When present: letters/numbers with spaces or hyphens. */
export function isValidAddressPostal(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  return /^[A-Za-z0-9][A-Za-z0-9\s-]{1,15}$/.test(trimmed);
}

export function validateAddressForm(
  values: AddressFormValues,
  options?: { allowedCountryCodes?: string[] },
): AddressFieldErrors {
  const trimmed = trimAddressForm(values);
  const errors: AddressFieldErrors = {};

  for (const field of REQUIRED_FIELDS) {
    if (!trimmed[field]) {
      errors[field] = "required";
    }
  }

  if (!errors.phoneNumber && !isValidAddressPhone(trimmed.phoneNumber)) {
    errors.phoneNumber = "phone";
  }

  if (!isValidAddressPostal(trimmed.postalCode)) {
    errors.postalCode = "postal";
  }

  const allowed = options?.allowedCountryCodes;
  if (
    trimmed.country &&
    allowed &&
    allowed.length > 0 &&
    !allowed.includes(trimmed.country)
  ) {
    errors.country = "required";
  }

  (Object.keys(ADDRESS_FIELD_MAX) as AddressFormField[]).forEach((field) => {
    if (errors[field]) return;
    const max = ADDRESS_FIELD_MAX[field];
    if (trimmed[field].length > max) {
      errors[field] = "tooLong";
    }
  });

  return errors;
}

export const EMPTY_ADDRESS_FORM: AddressFormValues = {
  firstName: "",
  lastName: "",
  phoneNumber: "",
  country: "",
  province: "",
  city: "",
  district: "",
  addressLine1: "",
  addressLine2: "",
  postalCode: "",
  label: "",
};

/** Flattened address the checkout order payload expects. */
export type CheckoutStreetAddress = {
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
};

export function addressFormToCheckoutAddress(
  values: AddressFormValues,
): CheckoutStreetAddress {
  const trimmed = trimAddressForm(values);
  const address = [trimmed.addressLine1, trimmed.addressLine2, trimmed.district]
    .filter(Boolean)
    .join(", ");
  return {
    firstName: trimmed.firstName,
    lastName: trimmed.lastName,
    phone: trimmed.phoneNumber,
    address,
    city: trimmed.city,
    state: trimmed.province,
    zipCode: trimmed.postalCode,
    country: trimmed.country,
  };
}
