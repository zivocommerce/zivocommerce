export const orderEmailEn = {
  PROCESSING: {
    subject: "We started on your order — {siteName}",
    body: `<p>Hello, order <strong>{orderNumber}</strong> is now in progress.</p>{itemsTable}<p>We will write again when it leaves the store.</p><p>— {siteName}</p>`,
  },
  SHIPPED: {
    subject: "Your order left the store — {siteName}",
    body: `<p>Hello, order <strong>{orderNumber}</strong> is on the way.</p>{itemsTable}{trackingBlock}<p>— {siteName}</p>`,
  },
  PARTIALLY_SHIPPED: {
    subject: "Part of your order left the store — {siteName}",
    body: `<p>Hello, some items from order <strong>{orderNumber}</strong> are on the way.</p>{itemsTable}{trackingBlock}<p>— {siteName}</p>`,
  },
  DELIVERED: {
    subject: "Your order arrived — {siteName}",
    body: `<p>Hello, order <strong>{orderNumber}</strong> is marked as arrived.</p>{itemsTable}<p>Thanks for ordering from us.</p><p>— {siteName}</p>`,
  },
  CANCELLED: {
    subject: "Your order was closed — {siteName}",
    body: `<p>Hello, order <strong>{orderNumber}</strong> is cancelled.</p>{itemsTable}<p>If you have a question, reply to this email or write to support.</p><p>— {siteName}</p>`,
  },
} as const;
