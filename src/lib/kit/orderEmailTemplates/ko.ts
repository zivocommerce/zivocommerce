export const orderEmailKo = {
  PROCESSING: {
    subject: "주문 준비를 시작했습니다 — {siteName}",
    body: `<p>안녕하세요. 주문 <strong>{orderNumber}</strong> 준비를 시작했습니다.</p>{itemsTable}<p>보내면 다시 알려 드리겠습니다.</p><p>— {siteName}</p>`,
  },
  SHIPPED: {
    subject: "주문을 보냈습니다 — {siteName}",
    body: `<p>안녕하세요. 주문 <strong>{orderNumber}</strong>이 가는 중입니다.</p>{itemsTable}{trackingBlock}<p>— {siteName}</p>`,
  },
  PARTIALLY_SHIPPED: {
    subject: "주문 일부를 보냈습니다 — {siteName}",
    body: `<p>안녕하세요. 주문 <strong>{orderNumber}</strong>의 일부가 가는 중입니다.</p>{itemsTable}{trackingBlock}<p>— {siteName}</p>`,
  },
  DELIVERED: {
    subject: "주문이 도착했습니다 — {siteName}",
    body: `<p>안녕하세요. 주문 <strong>{orderNumber}</strong>이 도착한 것으로 표시되었습니다.</p>{itemsTable}<p>주문해 주셔서 고맙습니다.</p><p>— {siteName}</p>`,
  },
  CANCELLED: {
    subject: "주문을 닫았습니다 — {siteName}",
    body: `<p>안녕하세요. 주문 <strong>{orderNumber}</strong>을 취소했습니다.</p>{itemsTable}<p>궁금한 점이 있으면 이 메일에 답하거나 고객센터에 연락해 주세요.</p><p>— {siteName}</p>`,
  },
} as const;
