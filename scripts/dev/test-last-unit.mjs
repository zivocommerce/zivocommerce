// Local Docker only. Create one disposable SKU and remove its test orders.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const { project } = JSON.parse(readFileSync("amplify.local.json", "utf8"));
assert.match(project.name, /^zivocommerce-[a-z0-9]+$/);
const id = randomUUID();
async function query(sql) {
  const { stdout } = await promisify(execFile)("docker", [
    "exec",
    "amplify_" + project.name,
    "psql",
    "-XqAt",
    "-v",
    "ON_ERROR_STOP=1",
    "-U",
    "amplify_admin",
    "-d",
    "amplify",
    "-c",
    sql,
  ]);
  return stdout.trim();
}
const emails = Array.from(
  { length: 8 },
  (_, i) => "'" + i + "-" + id + "@example.test'",
);
await query(`insert into catalog_products(slug,name,fulfillment_type,is_published) values ('${id}','{"en":"Concurrency test"}','DIGITAL',true);
insert into catalog_variants(id,product_slug,sku,price,stock) values ('${id}','${id}','${id}',10,1)`);
try {
  const results = await Promise.allSettled(
    emails.map((email) =>
      query(`begin;
    select checkout_guest_cart(gen_random_uuid(),${email},jsonb_build_object('${id}',1),pay_method=>'mock')->>'orderId';
    select pg_sleep(0.8);commit;`),
    ),
  );
  for (const result of results)
    if (result.status === "rejected")
      assert.match(result.reason.stderr, /Cart contains an unavailable item/);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(
    await query(
      `select stock,(select count(*) from commerce_order_items where variant_id='${id}') from catalog_variants where id='${id}'`,
    ),
    "0|1",
  );
  console.log("PASS: 8 guest checkouts, 1 order, 7 unavailable, stock 0");
} finally {
  await query(`delete from commerce_order_items where variant_id='${id}' and order_id in (select id from commerce_orders where guest_email in (${emails.join(",")}));
    delete from commerce_orders where guest_email in (${emails.join(",")});
    delete from catalog_variants where id='${id}';
    delete from catalog_products where slug='${id}'`);
}
