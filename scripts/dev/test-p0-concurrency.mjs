// Local Docker only. Two independent races, each with disposable test data.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const { project } = JSON.parse(readFileSync("amplify.local.json", "utf8"));
assert.match(project.name, /^zivocommerce-[a-z0-9]+$/);
async function sql(statement) {
  const { stdout } = await promisify(execFile)("docker", [
    "exec",
    "amplify_" + project.name,
    "psql",
    "-XqAt",
    "-v",
    "ON_ERROR_STOP=1",
    "-U",
    "postgres",
    "-d",
    "amplify",
    "-c",
    statement,
  ]);
  return stdout.trim();
}
async function race(coupon, payOnTime = false) {
  const key = randomUUID(),
    code = key.toUpperCase();
  const buyers = Array.from({ length: 8 }, () => randomUUID());
  const users = buyers.map((id) => "'" + id + "'").join(",");
  const variants = coupon ? buyers : [key];
  const ids = variants.map((id) => "'" + id + "'").join(",");
  const orders =
    "select id from commerce_orders where owner_id in (" + users + ")";
  await sql(`insert into auth."user"(id,name,email,"emailVerified") select x,'P0',x||'@example.test',true from unnest(array[${users}]) x;
 insert into catalog_products(slug,name,fulfillment_type,is_published) values ('${key}','{"en":"P0 race"}','DIGITAL',true);
 insert into catalog_variants(id,product_slug,sku,price,stock) select x::uuid,'${key}',x,10,1 from unnest(array[${ids}]) x;
 ${
   coupon
     ? `insert into catalog_coupons(id,code,name,type,value,audience,allowed_owners,start_date,end_date,usage_limit)
 values('${key}','${code}','{"en":"P0"}','PERCENTAGE',10,'ASSIGNED',array[${users}],now()-interval '1 day',now()+interval '1 day',1);`
     : ""
 }`);
  try {
    const results = await Promise.allSettled(
      buyers.map((buyer, i) =>
        sql(`begin;
 set local role authenticated;
 set local request.jwt.claims='{"sub":"${buyer}"}';
 select checkout_cart_with_coupon(gen_random_uuid(),jsonb_build_object('__buy_now',1,'${coupon ? buyer : key}',1),${coupon ? "'" + code + "'" : "null"},pay_method=>'mock');
 select pg_sleep(1);commit;`),
      ),
    );
    for (const result of results)
      if (result.status === "rejected")
        assert.match(
          result.reason.stderr,
          coupon ? /COUPON_EXHAUSTED/ : /Cart contains an unavailable item/,
        );
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(
      await sql(
        `select count(*),round(sum(total),2),(select sum(stock) from catalog_variants where product_slug='${key}') from commerce_orders where id in (${orders})`,
      ),
      coupon ? "1|9.00|7" : "1|10.00|0",
    );
    if (coupon)
      assert.equal(
        await sql(
          `select usage_count,(select count(*) from coupon_redemptions where coupon_id='${key}') from catalog_coupons where id='${key}'`,
        ),
        "1|1",
      );
    console.log(
      "PASS",
      coupon ? "last coupon across 8 SKUs" : "last unit",
      "8 checkouts / 1 order",
    );
    if (!payOnTime)
      await sql(
        `update commerce_orders set payment_due_at=now()-interval '1 minute' where id in (${orders})`,
      );
    const outcomes = await Promise.allSettled([
      ...buyers.map(() => sql(`select expire_pending_order((${orders}))`)),
      ...buyers.map(() =>
        sql(
          `select record_order_payment((${orders}),'mock','${key}','${key}',${coupon ? 9 : 10},'USD')`,
        ),
      ),
    ]);
    const values = outcomes.map((result) => {
      if (result.status === "rejected") throw result.reason;
      return result.value;
    });
    assert.equal(values.filter((v) => v === "t").length, payOnTime ? 0 : 1);
    assert.equal(
      values.filter(
        (v) => v === (payOnTime ? "APPLIED" : "REVIEW_ORDER_CLOSED"),
      ).length,
      8,
    );
    assert.equal(
      await sql(
        `select status,(select count(*) from payment_receipts where order_id in (${orders})),(select count(*) from payment_events where provider_event_id='${key}') from commerce_orders where id in (${orders})`,
      ),
      payOnTime ? "PAID|1|1" : "EXPIRED|1|1",
    );
    if (payOnTime) {
      assert.equal(
        await sql(`select stock from catalog_variants where id='${key}'`),
        "0",
      );
      console.log(
        "PASS 8 repeated on-time payments / 8 expiration checks / 1 receipt / no restock",
      );
      return;
    }
    assert.equal(
      await sql(
        `select count(*) from catalog_variants where product_slug='${key}' and stock=1`,
      ),
      String(variants.length),
    );
    if (coupon)
      assert.equal(
        await sql(
          `select usage_count,(select count(*) from coupon_redemptions where coupon_id='${key}') from catalog_coupons where id='${key}'`,
        ),
        "0|0",
      );
    console.log(
      "PASS 8 concurrent expirations / 8 late payments / 1 release / 1 review",
    );
  } finally {
    await sql(`delete from payment_events where provider='mock' and provider_event_id='${key}';
 delete from payment_receipts where provider='mock' and provider_payment_id='${key}';
 delete from coupon_redemptions where order_id in (${orders});
 delete from commerce_order_items where order_id in (${orders});
 delete from commerce_orders where owner_id in (${users});
 delete from catalog_coupons where id='${key}';
 delete from catalog_variants where product_slug='${key}';
 delete from catalog_products where slug='${key}';
 delete from auth."user" where id in (${users});`);
  }
}
await race(false);
await race(true);
await race(false, true);
