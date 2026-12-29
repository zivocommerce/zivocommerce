import { assignGen3ShippingTemplate } from "@/lib/shipping/gen3Shipping";

const ASSIGN_CHUNK = 25;

export async function batchAssignVariantShippingTemplate(
  variantIds: string[],
  shippingTemplateId: string | null,
): Promise<{ succeeded: number; failed: number }> {
  const unique = [...new Set(variantIds.filter(Boolean))];
  let succeeded = 0;

  for (let i = 0; i < unique.length; i += ASSIGN_CHUNK) {
    const chunk = unique.slice(i, i + ASSIGN_CHUNK);
    try {
      succeeded += await assignGen3ShippingTemplate(chunk, shippingTemplateId);
    } catch (error) {
      // The RPC rolls back the batch if a SKU becomes unavailable. Retry each
      // SKU so it does not prevent the remaining links from being saved.
      if (
        chunk.length > 1 &&
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "PT409"
      ) {
        for (const id of chunk) {
          try {
            succeeded += await assignGen3ShippingTemplate(
              [id],
              shippingTemplateId,
            );
          } catch (retryError) {
            console.error("Failed to assign a shipping template:", retryError);
          }
        }
      } else {
        console.error("Failed to batch-assign shipping templates:", error);
      }
    }
  }

  return { succeeded, failed: unique.length - succeeded };
}
