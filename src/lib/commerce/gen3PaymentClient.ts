import { readGuestOrderToken } from "@/lib/checkout/guestOrderAccess";

export type Gen3PaymentResponse = {
  message?: string;
  url?: string;
  id?: string;
  clientSecret?: string;
  publishableKey?: string;
  mode?: string;
  received?: boolean;
  declined?: boolean;
  closed?: boolean;
};

export function paymentOrderBody(orderId: string) {
  return {
    orderId,
    accessToken: readGuestOrderToken(orderId),
  };
}

export async function gen3PaymentRequest(
  path: string,
  body: Record<string, unknown>,
  method: "POST" | "PUT" = "POST",
  signal?: AbortSignal,
) {
  const response = await fetch(path, {
    method,
    signal,
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const payload = (await response
    .json()
    .catch(() => ({}))) as Gen3PaymentResponse;
  if (!response.ok) {
    throw new Error(payload.message || "Could not start payment.");
  }
  return payload;
}
