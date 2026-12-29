export const RETURN_POLICY = {
  STANDARD: "STANDARD",
  NOT_RETURNABLE: "NOT_RETURNABLE",
} as const;

export type ReturnPolicy = (typeof RETURN_POLICY)[keyof typeof RETURN_POLICY];
