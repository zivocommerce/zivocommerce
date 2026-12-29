import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";

const STORAGE_KEY = "admin_login_audit_v3";

/** One write shared by the load, focus, and visibility checks. */
let recording: Promise<void> | null = null;

export function clearAdminLoginAuditFlag(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

function claimLoginAudit(userId: string): boolean {
  try {
    if (sessionStorage.getItem(STORAGE_KEY) === userId) return false;
    sessionStorage.setItem(STORAGE_KEY, userId);
    return true;
  } catch {
    return false;
  }
}

function releaseLoginAudit(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

async function writeAdminLoginAudit(userId: string): Promise<void> {
  if (!claimLoginAudit(userId)) return;

  try {
    const { error } = await getGen3BrowserClient().rpc(
      "record_gen3_admin_login",
      {
        agent: window.navigator.userAgent,
      },
    );
    if (error) {
      releaseLoginAudit();
      console.warn("Failed to record admin login", error.message);
    }
  } catch (error) {
    releaseLoginAudit();
    console.warn("Failed to record admin login", error);
  }
}

export function recordAdminLoginOnce(userId: string): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (recording) return recording;
  recording = writeAdminLoginAudit(userId).finally(() => {
    recording = null;
  });
  return recording;
}
