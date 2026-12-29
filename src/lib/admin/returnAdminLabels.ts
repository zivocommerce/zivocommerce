/** Admin return UI variants (labels come from admin i18n catalogs). */

export function getAdminReturnStatusLabel(status: string): string {
  return status;
}

export function getAdminReturnTypeLabel(type: string): string {
  return type;
}

export function getAdminReturnReasonLabel(reason: string): string {
  return reason;
}

const ADMIN_RETURN_STATUS_VARIANTS: Record<string, string> = {
  PENDING: "warning",
  APPROVED: "info",
  AWAITING_RETURN: "info",
  RETURN_RECEIVED: "primary",
  EXCHANGE_PROCESSING: "info",
  EXCHANGE_SHIPPED: "primary",
  COMPLETED: "success",
  REJECTED: "error",
  CANCELLED: "default",
};

export function getAdminReturnStatusVariant(status: string): string {
  return ADMIN_RETURN_STATUS_VARIANTS[status] ?? "default";
}
