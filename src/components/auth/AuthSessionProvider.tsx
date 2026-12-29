"use client";

import { createContext, useContext } from "react";
import { useGen3Session } from "@/hooks/useGen3AuthStatus";

export type AuthStatus = "configuring" | "authenticated" | "unauthenticated";

export type AuthUser = { username: string; userId: string };

export type AuthSession = {
  authStatus: AuthStatus;
  user: AuthUser | null;
};

const AuthSessionContext = createContext<AuthSession | null>(null);

export default function AuthSessionProvider({
  children,
}: {
  children: React.ReactNode;
  enabled?: boolean;
}) {
  const session = useGen3Session();
  const value: AuthSession = {
    authStatus:
      session.status === "authenticated"
        ? "authenticated"
        : session.status === "configuring"
          ? "configuring"
          : "unauthenticated",
    user: session.userId
      ? { username: session.userId, userId: session.userId }
      : null,
  };
  return (
    <AuthSessionContext.Provider value={value}>
      {children}
    </AuthSessionContext.Provider>
  );
}

export function useAuthSession(): AuthSession {
  const session = useContext(AuthSessionContext);
  if (!session) {
    throw new Error(
      "`useAuthSession` must be used inside `AuthSessionProvider`.",
    );
  }
  return session;
}
