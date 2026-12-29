export type ShippingBreakdownGroup = {
  templateId: string;
  originLabel: string;
  templateName: string;
  optionName: string;
  optionIndex: number;
  fee: number;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value === "string") {
    try {
      return asRecord(JSON.parse(value) as unknown);
    } catch {
      return null;
    }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function parseShippingBreakdown(raw: unknown): ShippingBreakdownGroup[] {
  const value = asRecord(raw);
  if (!value || !Array.isArray(value.groups)) return [];

  const groups: ShippingBreakdownGroup[] = [];
  for (const row of value.groups) {
    const item = asRecord(row);
    if (!item) continue;
    const fee = Number(item.fee);
    if (!Number.isFinite(fee)) continue;
    const templateName = String(item.templateName ?? "").trim();
    const originLabel = String(item.originLabel ?? templateName).trim();
    if (!originLabel && !templateName) continue;
    const optionIndex = Number(item.optionIndex);
    groups.push({
      templateId: String(item.templateId ?? ""),
      originLabel: originLabel || templateName,
      templateName: templateName || originLabel,
      optionName: String(item.optionName ?? ""),
      optionIndex:
        Number.isInteger(optionIndex) && optionIndex >= 0 ? optionIndex : 0,
      fee,
    });
  }
  return groups;
}
