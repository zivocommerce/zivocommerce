import { useEffect, useState } from "react";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";

type Status =
  | "configuring"
  | "authenticated"
  | "unauthenticated"
  | "unavailable";
type Session = { status: Status; userId: string | null; email: string | null };

export function useGen3Session(): Session {
  const [session, setSession] = useState<Session>({
    status: "configuring",
    userId: null,
    email: null,
  });

  useEffect(() => {
    try {
      const auth = getGen3BrowserClient().auth;
      const update = (state: ReturnType<typeof auth.$store.get>) => {
        if (state.data?.session) {
          const { id, email } = state.data.session.user;
          setSession({
            status: "authenticated",
            userId: id,
            email: email ?? null,
          });
        } else if (state.error) {
          setSession({ status: "unavailable", userId: null, email: null });
        } else if (!state.isPending) {
          setSession({ status: "unauthenticated", userId: null, email: null });
        }
      };
      const unsubscribe = auth.$store.subscribe(update);
      update(auth.$store.get());
      void auth.refetch();
      return unsubscribe;
    } catch {
      setSession({ status: "unavailable", userId: null, email: null });
    }
  }, []);

  return session;
}

export function useGen3AuthStatus(): Status {
  return useGen3Session().status;
}
