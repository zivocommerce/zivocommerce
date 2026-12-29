import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { syncGen3Inbox } from "./gen3ImapSync.server";

const mock = vi.hoisted(() => ({
  connect: vi.fn(),
  getMailboxLock: vi.fn(),
  release: vi.fn(),
  fetchAll: vi.fn(),
  fetchOne: vi.fn(),
  close: vi.fn(),
  on: vi.fn(),
  resolve: vi.fn(),
  parse: vi.fn(),
}));
vi.mock("imapflow", () => ({
  ImapFlow: class {
    mailbox = { uidNext: 4, uidValidity: BigInt(22) };
    connect = mock.connect;
    getMailboxLock = mock.getMailboxLock;
    fetchAll = mock.fetchAll;
    fetchOne = mock.fetchOne;
    close = mock.close;
    on = mock.on;
  },
}));
vi.mock("mailparser", () => ({ simpleParser: mock.parse }));
vi.mock("./resolvePublicMailHost.server", () => ({
  resolvePublicMailHost: mock.resolve,
}));

describe("Gen 3 inbox sync", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("SMTP_PASSWORD", "test-password");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("records the mailbox checkpoint after handling new and duplicate messages", async () => {
    mock.resolve.mockResolvedValue("8.8.8.8");
    mock.getMailboxLock.mockResolvedValue({ release: mock.release });
    mock.fetchAll.mockResolvedValue([
      { uid: 2, size: 20, envelope: { subject: "Small message" } },
      { uid: 3, size: 5_000_000, envelope: { subject: "Large message" } },
    ]);
    mock.fetchOne.mockResolvedValue({ source: Buffer.from("Mail") });
    mock.parse.mockResolvedValue({ text: "Body", html: false });

    const storeMessage = vi
      .fn()
      .mockResolvedValueOnce({ error: { code: "23505" } })
      .mockResolvedValueOnce({ error: null });
    const advance = vi.fn().mockResolvedValue({ error: null });
    const cursor = {
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: { last_uid: 1 } }) }),
      }),
      update: (row: unknown) => ({ eq: () => ({ lt: () => advance(row) }) }),
    };
    const backend = {
      rpc: async () => ({
        data: {
          "email.imap.enabled": "true",
          "email.imap.host": "imap.example.test",
          "email.smtpUsername": "store@example.test",
        },
      }),
      from: (table: string) =>
        table === "admin_inbox_sync_cursor" ? cursor : { insert: storeMessage },
    } as unknown as Parameters<typeof syncGen3Inbox>[0];

    await expect(syncGen3Inbox(backend)).resolves.toEqual({
      status: "synced",
      imported: 1,
      hasMore: false,
    });
    expect(mock.getMailboxLock).toHaveBeenCalledWith("INBOX", {
      readOnly: true,
    });
    expect(mock.fetchOne).toHaveBeenCalledTimes(1);
    expect(storeMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({
        subject: "Large message",
        body_text: null,
        source_key: expect.stringMatching(/:3$/),
      }),
    );
    expect(advance).toHaveBeenCalledExactlyOnceWith({ last_uid: 3 });
    expect(mock.release).toHaveBeenCalled();
    expect(mock.close).toHaveBeenCalled();
  });
});
