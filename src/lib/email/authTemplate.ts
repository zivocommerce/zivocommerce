import { getSiteDisplayName, type SiteSettings } from "@/config/siteSettings";
import type { KnownLocale } from "@/lib/kit/localeConfig";

export type AuthFlow = "verification" | "resetPassword";

const messages = {
  en: {
    section: "Account mail",
    backup: "The button did not open?",
    copy: "Use this other link",
    verification: [
      "Confirm your email",
      "Hello from {store}. Open the button below to confirm this email and finish the account.",
      "Confirm email",
      "If you did not create this account, you can leave this email unused.",
    ],
    resetPassword: [
      "Choose a new password",
      "A password reset was asked for {store}. Use the button below to set a new password.",
      "Set a new password",
      "If you did not ask for this, leave this email unused. The current password stays the same.",
    ],
  },
  cn: {
    section: "账户邮件",
    backup: "按钮没有打开？",
    copy: "改用这个链接",
    verification: [
      "请确认邮箱",
      "你好，这里是 {store}。点下面的按钮确认这个邮箱，完成开户。",
      "确认这个邮箱",
      "如果不是你开的账户，这封邮件可以不用管。",
    ],
    resetPassword: [
      "设置新密码",
      "有人申请重设 {store} 的密码。请用下面的按钮设置新密码。",
      "填写新密码",
      "如果不是你申请的，这封邮件可以不用管。原来的密码仍然可用。",
    ],
  },
  jp: {
    section: "アカウントの案内",
    backup: "ボタンが開かないとき",
    copy: "こちらのリンクを使う",
    verification: [
      "メールを確認してください",
      "{store} です。下のボタンからこのメールを確認し、登録を終えてください。",
      "このメールを確認",
      "登録した覚えがなければ、このメールは使わなくて大丈夫です。",
    ],
    resetPassword: [
      "新しいパスワードを決める",
      "{store} のパスワード再設定の依頼がありました。下のボタンから新しいパスワードを決めてください。",
      "新しいパスワードを入れる",
      "依頼した覚えがなければ、このメールは使わなくて大丈夫です。今のパスワードはそのままです。",
    ],
  },
  kr: {
    section: "계정 메일",
    backup: "버튼이 열리지 않나요?",
    copy: "이 링크로 열기",
    verification: [
      "이메일을 확인해 주세요",
      "{store}입니다. 아래 버튼으로 이 이메일을 확인하고 가입을 마치세요.",
      "이 이메일 확인",
      "직접 가입하지 않았다면 이 메일은 쓰지 않아도 됩니다.",
    ],
    resetPassword: [
      "새 비밀번호 정하기",
      "{store} 비밀번호를 다시 정해 달라는 요청이 있습니다. 아래 버튼으로 새 비밀번호를 정하세요.",
      "새 비밀번호 입력",
      "직접 요청하지 않았다면 이 메일은 쓰지 않아도 됩니다. 지금 비밀번호는 그대로입니다.",
    ],
  },
};

export function renderAuthTemplate(
  settings: SiteSettings,
  locale: KnownLocale,
  flow: AuthFlow,
  preview = false,
) {
  const m = messages[locale];
  const [title, intro, action, notice] = m[flow];
  const name = getSiteDisplayName(settings, locale)
    .replace(/[\u0000-\u001f\u007f{}\u2028\u2029]/g, " ")
    .trim();
  const brand = name
    ? name
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
    : "{{appName}}";
  const link = preview
    ? "https://example.invalid/" + flow
    : flow === "verification"
      ? "{{confirmationUrl}}"
      : "{{resetUrl}}";
  const lang = { en: "en", cn: "zh-CN", jp: "ja", kr: "ko" }[locale];
  const text = intro.replace("{store}", () => brand);
  return `${preview ? "" : "{{!subject: " + (name || "{{appName}}") + " · " + title + "}}\n"}<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${brand} · ${title}</title>
<style>
@media only screen and (max-width:520px) {
  .frame {padding:16px 8px!important}
  .inner {padding-left:22px!important;padding-right:22px!important}
  h1 {font-size:26px!important}
  .brand {font-size:20px!important;letter-spacing:2px!important}
}
</style>
</head>
<body style="margin:0;background:#f1eee8;font-family:Arial,'PingFang SC','Microsoft YaHei',sans-serif;color:#2f3a42">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${text}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f1eee8" style="background-color:#f1eee8;table-layout:fixed">
<tr><td align="center" class="frame" style="padding:44px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:560px;background-color:#ffffff;border:1px solid #e6e1d8;box-shadow:0 6px 20px rgba(47,58,66,0.05);table-layout:fixed;border-radius:6px;overflow:hidden">
<tr><td class="inner" bgcolor="#ffffff" style="background-color:#ffffff;padding:25px 40px;border-top:4px solid #384650;border-bottom:1px solid #e6e1d8">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td class="brand" style="font:600 22px Arial,sans-serif;color:#2f3a42;letter-spacing:2px;overflow-wrap:anywhere">${brand}</td>
<td align="right" style="color:#696561;font-size:12px;letter-spacing:1px;white-space:nowrap">${m.section}</td>
</tr></table>
</td></tr>
<tr><td class="inner" style="padding:36px 40px 30px">
<h1 style="font-size:31px;line-height:1.35;letter-spacing:-0.4px;color:#384650;margin:0 0 14px">${title}</h1>
<p style="font-size:16px;line-height:1.8;color:#47535c;margin:0 0 26px">${text}</p>
<table role="presentation" cellspacing="0" cellpadding="0"><tr><td bgcolor="#4b5a65" style="background-color:#4b5a65;border-radius:3px;mso-padding-alt:15px 25px">
<a href="${link}" style="display:inline-block;padding:15px 25px;color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none">${action}&nbsp; &rarr;</a>
</td></tr></table>
<p style="margin:30px 0 0;padding-top:21px;border-top:1px solid #e6e1d8;color:#606970;font-size:14px;line-height:1.7">${m.backup} <a href="${link}" style="color:#4b5a65;text-decoration:underline;font-weight:bold">${m.copy}</a></p>
</td></tr>
<tr><td bgcolor="#faf9f7" class="inner" style="background-color:#faf9f7;padding:19px 40px;border-top:1px solid #e6e1d8;border-radius:0 0 6px 6px;color:#625f5a;font-size:13px;line-height:1.7">${notice}</td></tr>
</table>
</td></tr></table>
</body></html>
`;
}
