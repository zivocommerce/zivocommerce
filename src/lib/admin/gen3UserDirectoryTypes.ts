export const GEN3_USER_PAGE_SIZE = 25;

export const GROUP_ROLES = {
  Users: "customer",
  Affiliates: "affiliate",
  Admins: "admin",
} as const;
export type UserGroup = keyof typeof GROUP_ROLES;
export type DirectoryAction =
  | "enable"
  | "disable"
  | "delete"
  | (typeof GROUP_ROLES)[UserGroup];
export type ReferralStats = {
  referredSignups: number;
  activeReferrers: number;
  referredToday: number;
};
export type ReferredUser = {
  profileOwner: string;
  email: string;
  createdAt: string;
};
export type DirectoryDetails = {
  isSelf: boolean;
  referralCode: string;
  referredBy: string | null;
  referrerCode: string | null;
  referredUsers: ReferredUser[];
  userGroup: UserGroup;
};
export type Gen3DirectoryUser = ReferredUser &
  DirectoryDetails & {
    userName: string | null;
    isEnabled: boolean;
    emailVerified: boolean | null;
  };
