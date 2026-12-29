export const orderEmailZh = {
  PROCESSING: {
    subject: "我们开始处理这张订单 — {siteName}",
    body: `<p>你好，订单 <strong>{orderNumber}</strong> 已经开始处理。</p>{itemsTable}<p>发出后我们会再写信告诉你。</p><p>— {siteName}</p>`,
  },
  SHIPPED: {
    subject: "这张订单已经发出 — {siteName}",
    body: `<p>你好，订单 <strong>{orderNumber}</strong> 已经在路上。</p>{itemsTable}{trackingBlock}<p>— {siteName}</p>`,
  },
  PARTIALLY_SHIPPED: {
    subject: "这张订单有一部分已经发出 — {siteName}",
    body: `<p>你好，订单 <strong>{orderNumber}</strong> 里有一部分已经在路上。</p>{itemsTable}{trackingBlock}<p>— {siteName}</p>`,
  },
  DELIVERED: {
    subject: "这张订单已经送到 — {siteName}",
    body: `<p>你好，订单 <strong>{orderNumber}</strong> 已记为送到。</p>{itemsTable}<p>谢谢你在这里下单。</p><p>— {siteName}</p>`,
  },
  CANCELLED: {
    subject: "这张订单已经关闭 — {siteName}",
    body: `<p>你好，订单 <strong>{orderNumber}</strong> 已经取消。</p>{itemsTable}<p>如有问题，可以回复这封邮件，或联系客服。</p><p>— {siteName}</p>`,
  },
} as const;
