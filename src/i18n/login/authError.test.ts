import { describe, expect, it } from "vitest";
import { authErrorText, loginCopy } from "./authError";

describe("login feedback", () => {
  const error = {
    code: "INVALID_EMAIL_OR_PASSWORD",
    status: 401,
    message: "账号或密码错误",
  };
  it.each([
    ["en", "The username or password is wrong."],
    ["cn", "用户名或密码不对。"],
    ["jp", "ユーザー名またはパスワードが違います。"],
    ["kr", "사용자 이름 또는 비밀번호가 맞지 않습니다."],
  ])("uses the page locale %s", (locale, text) => {
    expect(authErrorText(locale, error, true)).toBe(text);
  });
  it("distinguishes throttling and service errors from bad credentials", () => {
    expect(authErrorText("en", { status: 429 }, true)).toBe(
      "Too many wrong password tries.",
    );
    expect(authErrorText("en", { status: 503 }, true)).toBe(
      "That did not work. Try again.",
    );
  });
});

it.each(["en", "cn", "jp", "kr"])(
  "shows verification guidance for an unverified sign-in in %s",
  (locale) => {
    const copy = loginCopy(locale);
    expect(copy["SendVerifyAgain"]).toBeTruthy();
    expect(copy["VerifyInboxHint"]).toBeTruthy();
    expect(
      authErrorText(locale, { code: "EMAIL_NOT_VERIFIED", status: 403 }, true),
    ).toBe(copy["ConfirmMailFirst"]);
  },
);

it.each(["en", "cn", "jp", "kr"])(
  "distinguishes disabled accounts in %s",
  (locale) => {
    const copy = loginCopy(locale);
    for (const code of ["BANNED_USER", "user_banned"]) {
      expect(authErrorText(locale, { code, status: 403 }, true)).toBe(
        copy["AccountIsClosed"],
      );
    }
    expect(authErrorText(locale, { status: 403 }, true)).not.toBe(
      copy["AccountIsClosed"],
    );
    expect(copy["ClosedAccountHelp"]).toBeTruthy();
    expect(copy["ConfirmYourMail"]).toBeTruthy();
    expect(copy["SecsLeft"]).toContain("{n}");
  },
);
