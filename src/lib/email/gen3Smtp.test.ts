import { beforeEach, describe, expect, it, vi } from "vitest";
import { createGen3SmtpTransport } from "./gen3Smtp.server";

const { lookup, createTransport } = vi.hoisted(() => ({
  lookup: vi.fn(),
  createTransport: vi.fn(),
}));
vi.mock("node:dns/promises", () => ({ lookup }));
vi.mock("nodemailer", () => ({ createTransport }));

const config = {
  "email.smtpHost": "smtp.example.org",
  "email.smtpPort": "587",
  "email.smtpUsername": "sender@example.org",
  "email.smtpPassword": "fixture",
};

describe("Gen 3 SMTP transport", () => {
  beforeEach(() => vi.resetAllMocks());

  it("requires TLS and connects to the validated address", async () => {
    lookup.mockResolvedValue({ address: "8.8.8.8", family: 4 });
    await createGen3SmtpTransport(config);
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: "8.8.8.8",
        port: 587,
        requireTLS: true,
        tls: { servername: "smtp.example.org" },
      }),
    );
  });

  it("blocks private address resolution before creating the transport", async () => {
    lookup.mockResolvedValue({ address: "169.254.169.254", family: 4 });
    await expect(createGen3SmtpTransport(config)).rejects.toThrow(
      "public address",
    );
    expect(createTransport).not.toHaveBeenCalled();
  });
});
