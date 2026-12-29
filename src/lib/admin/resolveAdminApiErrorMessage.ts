import { useLocale, useTranslations } from "next-intl";
import { useCallback } from "react";
import {
  type AdminUiLang,
  isAdminUiLang,
  DEFAULT_ADMIN_UI_LANG,
} from "./adminUiLocale";

const STATIC_ERROR_MESSAGES: Record<AdminUiLang, Record<string, string>> = {
  zh: {
    ORDER_NOT_ARCHIVED: "永久删除前，请先把订单归档",
    ORDER_NOT_FOUND: "没有找到这张订单",
    "Order not found": "没有找到这张订单",
    MISSING_CODE_OR_EMAIL: "验证码或邮箱没有填上",
    LOAD_DAILY_STATS_FAILED: "日统计没有载入成功",
    LOAD_USERS_FAILED: "用户列表没有载入成功",
    LOAD_SESSIONS_FAILED: "访客会话没有载入成功",
    SAVE_MEMO_FAILED: "备忘没有保存成功",
    LOAD_EVENTS_FAILED: "行为明细没有载入成功",
    LOAD_BLOG_VIEWS_FAILED: "日志阅读统计没有载入成功",
    UPDATE_DAILY_STATS_FAILED: "日统计没有更新成功",
    WRITE_DAILY_STATS_FAILED: "日统计没有写入成功",
    AUTH_EXPIRED: "尚未登录，或登录已失效。请重新登录后再保存",
    NOT_ADMIN: "这个账号没有管理员权限，不能写入系统配置",
    ORDER_DELETED: "该订单已归档或删除，不能再建运单",
    ORDER_PAYMENT_NOT_PAID: "付款已取消或已退款，不能再建运单",
    PAYMENT_STATUS_LOCKED: "这个支付状态不能在后台手改",
    PAYMENT_STATUS_INVALID: "这里不能改成那个支付状态",
    ORDER_NOT_FULFILLABLE:
      "这笔订单当前不能发货（状态须为处理中、部分发货或已发货）",
    DUPLICATE_SHIPMENT_ITEM: "同一张运单里出现了重复的订单商品行",
    "Cannot reverse-reject: order already has shipments":
      "不能撤回这次拒绝：订单已经有运单",
    "Cannot reverse-reject: order is already shipped or closed":
      "不能撤回这次拒绝：订单已经发货或结束",
    "Cannot reverse-reject: referral commission already issued":
      "不能撤回这次拒绝：推荐佣金已经发出",
    "Reject reason is required for re-review reject":
      "这次复审拒绝需要填写原因",
    "Cannot confirm payment for a cancelled order": "已取消的订单不能确认付款",
    "This payment cannot be rejected in its current status":
      "这个支付状态现在不能拒绝",
  },
  en: {
    ORDER_NOT_ARCHIVED:
      "Move the order to the archive before you erase it for good",
    ORDER_NOT_FOUND: "That order is not in the list",
    "Order not found": "That order is not in the list",
    MISSING_CODE_OR_EMAIL: "The code or email is missing",
    LOAD_DAILY_STATS_FAILED: "Daily stats did not load",
    LOAD_USERS_FAILED: "The user list did not load",
    LOAD_SESSIONS_FAILED: "Visitor sessions did not load",
    SAVE_MEMO_FAILED: "The note did not save",
    LOAD_EVENTS_FAILED: "Event rows did not load",
    LOAD_BLOG_VIEWS_FAILED: "Journal view stats did not load",
    UPDATE_DAILY_STATS_FAILED: "Daily stats did not update",
    WRITE_DAILY_STATS_FAILED: "Daily stats did not write",
    AUTH_EXPIRED: "The session ended. Sign in again, then save.",
    NOT_ADMIN: "Saving system settings needs an administrator account",
    ORDER_DELETED: "This order is archived or deleted, so it cannot be shipped",
    ORDER_PAYMENT_NOT_PAID: "A cancelled or refunded payment blocks shipping",
    PAYMENT_STATUS_LOCKED: "Staff cannot edit this payment status by hand",
    PAYMENT_STATUS_INVALID: "That payment status cannot be set here",
    ORDER_NOT_FULFILLABLE:
      "Shipping is blocked unless the order is Processing, Partially shipped, or Shipped",
    DUPLICATE_SHIPMENT_ITEM:
      "The same order line appears more than once in this shipment",
    "Cannot reverse-reject: order already has shipments":
      "Cannot undo the reject: this order already has shipments",
    "Cannot reverse-reject: order is already shipped or closed":
      "Cannot undo the reject: this order is already shipped or closed",
    "Cannot reverse-reject: referral commission already issued":
      "Cannot undo the reject: referral commission is already issued",
    "Reject reason is required for re-review reject":
      "A reject reason is required for this re-review",
    "Cannot confirm payment for a cancelled order":
      "A cancelled order cannot have its payment confirmed",
    "This payment cannot be rejected in its current status":
      "This payment cannot be rejected while it is in this status",
  },
};

/** Map stable backend error codes using the current admin UI language. */
export function resolveAdminApiErrorMessage(
  codeOrMessage: string | undefined | null,
  fallback?: string,
  lang?: AdminUiLang,
): string {
  const key = codeOrMessage?.trim();
  const uiLang = lang ?? DEFAULT_ADMIN_UI_LANG;
  const catalog = STATIC_ERROR_MESSAGES[uiLang];
  const defaultFallback =
    fallback ?? (uiLang === "zh" ? "未知错误" : "Unknown error");
  if (!key) return defaultFallback;
  return catalog[key] ?? key;
}

/** Hook variant that follows the nested admin NextIntl locale. */
export function useResolveAdminApiErrorMessage() {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const lang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;

  return useCallback(
    (codeOrMessage: string | undefined | null, fallback?: string): string => {
      const key = codeOrMessage?.trim();
      const defaultFallback = fallback ?? t("common.unknownError");
      if (!key) return defaultFallback;
      const errorKey = `errors.${key}` as const;
      if (t.has(errorKey)) return t(errorKey);
      return resolveAdminApiErrorMessage(key, defaultFallback, lang);
    },
    [lang, t],
  );
}
