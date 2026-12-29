export const orderEmailJa = {
  PROCESSING: {
    subject: "ご注文の準備を始めました — {siteName}",
    body: `<p>こんにちは。ご注文 <strong>{orderNumber}</strong> の準備を始めました。</p>{itemsTable}<p>発送したら、またご連絡します。</p><p>— {siteName}</p>`,
  },
  SHIPPED: {
    subject: "ご注文を送り出しました — {siteName}",
    body: `<p>こんにちは。ご注文 <strong>{orderNumber}</strong> は配送中です。</p>{itemsTable}{trackingBlock}<p>— {siteName}</p>`,
  },
  PARTIALLY_SHIPPED: {
    subject: "ご注文の一部を送り出しました — {siteName}",
    body: `<p>こんにちは。ご注文 <strong>{orderNumber}</strong> の一部は配送中です。</p>{itemsTable}{trackingBlock}<p>— {siteName}</p>`,
  },
  DELIVERED: {
    subject: "ご注文が届きました — {siteName}",
    body: `<p>こんにちは。ご注文 <strong>{orderNumber}</strong> は到着済みです。</p>{itemsTable}<p>ご注文ありがとうございました。</p><p>— {siteName}</p>`,
  },
  CANCELLED: {
    subject: "ご注文を閉じました — {siteName}",
    body: `<p>こんにちは。ご注文 <strong>{orderNumber}</strong> は取り消しました。</p>{itemsTable}<p>質問があれば、このメールに返信するかサポートへご連絡ください。</p><p>— {siteName}</p>`,
  },
} as const;
