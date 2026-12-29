import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";

export type ReferralAccount = {
  code: string | null;
  currency: string;
  available: number;
  pending: number;
  lifetime: number;
  transactions: Array<{
    id: string;
    orderId: string;
    amount: number;
    currency: string;
    createdAt: string;
  }>;
  payouts: Array<{
    id: string;
    amount: number;
    currency: string;
    method: string;
    details: Record<string, string>;
    status: string;
    note: string | null;
    rejectReason: string | null;
    createdAt: string;
  }>;
};

export async function loadMyReferralAccount() {
  const code = await getGen3BrowserClient().rpc("ensure_my_referral_code");
  if (code.error) throw new Error(code.error.message, { cause: code.error });
  const account = await getGen3BrowserClient().rpc("my_referral_account");
  if (account.error)
    throw new Error(account.error.message, { cause: account.error });
  return account.data as ReferralAccount;
}

export async function requestReferralPayout(
  amount: number,
  method: string,
  details: Record<string, string>,
) {
  const { error } = await getGen3BrowserClient().rpc(
    "request_referral_payout",
    {
      payout_amount: amount,
      payout_method: method,
      payout_details: details,
    },
  );
  if (error) throw new Error(error.message, { cause: error });
}

export type ReferralAdmin = {
  balances: Array<{
    userId: string;
    currency: string;
    available: number;
    pending: number;
    lifetime: number;
  }>;
  transactions: Array<{
    id: string;
    orderId: string;
    referrerId: string;
    buyerId: string | null;
    amount: number;
    orderTotal: number;
    currency: string;
    createdAt: string;
  }>;
  payouts: Array<{
    id: string;
    ownerId: string;
    amount: number;
    currency: string;
    method: string;
    details: Record<string, string>;
    status: string;
    note: string | null;
    rejectReason: string | null;
    createdAt: string;
  }>;
};

export async function loadReferralAdmin() {
  const { data, error } = await getGen3BrowserClient().rpc(
    "list_referral_admin",
  );
  if (error) throw new Error(error.message, { cause: error });
  return data as ReferralAdmin;
}

export async function updateReferralPayout(
  id: string,
  status: "PAID" | "REJECTED",
  note?: string,
) {
  const { error } = await getGen3BrowserClient().rpc("update_referral_payout", {
    target_id: id,
    next_status: status,
    payout_note: note ?? null,
  });
  if (error) throw new Error(error.message, { cause: error });
}
