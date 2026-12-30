import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import {
  readRuntimeSecret,
  paypalRuntimeSecrets,
  stripeRuntimeSecrets,
} from "@/lib/config/runtimeSecrets.server";

export type PaymentProviderName = "mock" | "stripe" | "paypal";

export type PaymentRuntime = {
  enabled?: boolean;
  mode?: string;
  secretKey?: string | null;
  webhookSecret?: string | null;
  clientId?: string | null;
  clientSecret?: string | null;
  webhookId?: string | null;
};

export async function readPaymentRuntime(provider: PaymentProviderName) {
  const client = createClientFromEnv({
    awsCredentialsProvider: fromNodeProviderChain(),
  });
  const { data, error } = await client.rpc("read_payment_runtime", {
    provider,
  });
  if (error) throw new Error(error.message, { cause: error });
  const runtime = (data ?? {}) as PaymentRuntime;
  if (provider === "stripe") {
    return { ...runtime, ...stripeRuntimeSecrets(runtime.mode) };
  }
  if (provider === "paypal") {
    const clientId =
      readRuntimeSecret(
        runtime.mode === "live" ? "paypalLiveClientId" : "paypalTestClientId",
      ) ?? runtime.clientId;
    return { ...runtime, clientId, ...paypalRuntimeSecrets(runtime.mode) };
  }
  return runtime;
}
