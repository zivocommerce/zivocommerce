import { localBackend } from "../src/lib/jobs/client";
import { prepareMailer, runEmail } from "../src/lib/jobs/email";
import { runStats, storeZone } from "../src/lib/jobs/stats";
import { getZonedDayRange } from "../src/lib/kit/siteTimezone";
import { mailpitPort } from "./mailpit";
import { execFileSync, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createInterface } from "node:readline";
import { once } from "node:events";

const { project, local } = JSON.parse(
  readFileSync("amplify.local.json", "utf8"),
);
assert.match(project.name, /^zivocommerce-[a-z0-9]+$/);
const container = "amplify_" + project.name;
const port = execFileSync("docker", ["port", container, "8443/tcp"], {
  encoding: "utf8",
});
assert.ok(port.includes(":" + new URL(local.endpoint).port + "\n"));
function sql(input: string) {
  return execFileSync(
    "docker",
    [
      "exec",
      "-i",
      container,
      "psql",
      "-XqAt",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      "amplify_admin",
      "-d",
      "amplify",
    ],
    { input, encoding: "utf8" },
  ).trim();
}
async function testExpiration() {
  assert.equal(
    sql(
      "select count(*) from public.order_email_jobs where state='QUEUED'",
    ),
    "0",
    "Stop email producers and use an empty local queue",
  );
  const id = randomUUID();
  const name = '{"en":"Expiry fixture"}';
  assert.equal(
    sql(
      "select count(*) from commerce_orders where status='PENDING_PAYMENT' and payment_due_at<=now()+interval '2 minutes'",
    ),
    "0",
    "Use a quiet local backend with no other due orders",
  );
  sql(`begin;
insert into catalog_products(slug,name) values ('${id}','${name}');
insert into catalog_variants(id,product_slug,sku,price,stock) values ('${id}','${id}','${id}',10,5);
insert into catalog_coupons(id,code,name,type,value,audience,start_date,end_date,usage_limit) values ('${id}',upper('${id}'),'${name}','PERCENTAGE',10,'PUBLIC',now()-interval '1 day',now()+interval '1 day',1);
insert into commerce_orders(id,idempotency_key,currency,total,payment_due_at) values ('${id}','${id}','USD',18,now()-interval '1 minute');
insert into commerce_order_items(order_id,variant_id,product_slug,product_name,sku,attributes,quantity,unit_price) values ('${id}','${id}','${id}','${name}','${id}','{}',2,10);
update catalog_variants set stock=stock-2 where id='${id}';
insert into public.coupon_redemptions(order_id,coupon_id,owner_id,first_order) values ('${id}','${id}','${id}',false);
update catalog_coupons set usage_count=1 where id='${id}';
commit;`);
  try {
    const state = () =>
      sql(
        `select status,expired_at is not null,stock,usage_count,(select count(*) from public.coupon_redemptions where order_id='${id}') from commerce_orders join catalog_variants using(id) join catalog_coupons using(id) where id='${id}'`,
      );
    assert.equal(state(), "PENDING_PAYMENT|f|3|1|1");
    const child = spawn(
      process.execPath,
      ["--import", "tsx", "scripts/jobs.ts", "dev"],
      { stdio: ["ignore", "pipe", "inherit"] },
    );
    const exit = once(child, "exit");
    try {
      const lines = createInterface({ input: child.stdout });
      const timeout = setTimeout(() => child.kill("SIGTERM"), 15000);
      try {
        let expired = 0;
        for await (const line of lines) {
          const result = JSON.parse(line);
          if (result.job === "expire-orders") {
            expired = result.expired;
            break;
          }
        }
        assert.equal(expired, 1);
      } finally {
        clearTimeout(timeout);
        lines.close();
      }
    } finally {
      child.kill("SIGTERM");
      await exit;
    }
    assert.equal(state(), "EXPIRED|t|5|0|0");
    const replay = execFileSync(
      "npm",
      ["run", "--silent", "jobs:expire-orders"],
      { encoding: "utf8" },
    );
    assert.equal(JSON.parse(replay).expired, 0);
    assert.equal(sql(`select public.expire_pending_order('${id}')`), "f");
    assert.equal(state(), "EXPIRED|t|5|0|0");
    console.log(
      "PASS: scheduler, stock 3 -> 5, coupon 1 -> 0, redemption removed, manual and RPC replays unchanged",
    );
  } finally {
    sql(`begin;
delete from public.coupon_redemptions where order_id='${id}';
delete from commerce_order_items where order_id='${id}';
delete from commerce_orders where id='${id}';
delete from catalog_coupons where id='${id}';
delete from catalog_variants where id='${id}';
delete from catalog_products where slug='${id}';
commit;`);
  }
}

async function testStats() {
  const client = localBackend(local.endpoint);
  const zone = await storeZone(client);
  const date = "2001-02-03";
  const { startIso, endIso } = getZonedDayRange(date, zone);
  const id = randomUUID();
  assert.equal(
    sql(
      `select count(*) from visitor_events where occurred_at>='${startIso}' and occurred_at<'${endIso}';select count(*) from promotion_daily_stats where stat_date='${date}'`,
    ),
    "0\n0",
  );
  sql(`begin;
 insert into visitor_sessions(visitor_id) values ('${id}');
 insert into visitor_events(visitor_id,event_type,occurred_at,path) select '${id}','PAGE_VIEW','${startIso}','/en' from generate_series(1,501);
 insert into visitor_events(visitor_id,event_type,occurred_at,path) values ('${id}','PAGE_VIEW','${endIso}','/en');
 commit;`);
  try {
    for (let i = 0; i < 2; i++) {
      const result = await runStats(client, zone, new Date(), date);
      assert.equal(result.eventCount, 501);
      assert.equal(
        sql(
          `select page_views from promotion_daily_stats where stat_key='${date}#OVERALL#ALL'`,
        ),
        "501",
      );
    }
    assert.equal(
      sql(
        "select has_function_privilege('anon','public.job_visitor_page(timestamptz,timestamptz,timestamptz,uuid)','execute')",
      ),
      "f",
    );
    console.log(
      "PASS: 501 events, exclusive midnight boundary, atomic replay, anonymous access denied",
    );
  } finally {
    sql(
      `begin;delete from visitor_sessions where visitor_id='${id}';delete from promotion_daily_stats where stat_date='${date}';commit;`,
    );
  }
}
async function testEmail() {
  const client = localBackend(local.endpoint);
  const id = randomUUID();
  const mailer = await prepareMailer(client, {
    localPort: mailpitPort(project.name),
  });
  // Exercise the database claim inside a rollback-only transaction. No address leaves SQL.
  if (sql('select exists(select 1 from auth."user")') === "t") {
    assert.equal(
      sql(`begin;
      insert into public.storefront_config(key,value)
        values ('email.orderStatus.enabled','true'),('email.orderStatus.statuses','["PROCESSING"]')
        on conflict(key) do update set value=excluded.value;
      insert into commerce_orders(id,idempotency_key,currency) values ('${id}','${id}','USD');
      insert into customer_notifications(id,order_id,event,owner_id)
        select '${id}','${id}','PAID',id from auth."user" limit 1;

      select public.has_pending_gen3_order_email();
      select public.claim_gen3_order_email()->>'id' = '${id}';
      select not public.has_pending_gen3_order_email();
      select public.claim_gen3_order_email() is null;
      rollback;`),
      "t\nt\nt\nt",
    );
    console.log(
      "PASS: queue eligibility, database claim once, duplicate claim empty, transaction rolled back",
    );
  } else console.log("SKIP: database claim requires a local auth fixture");
  // Use a synthetic claim so no customer accounts or real queue rows are needed.
  let available = true;
  const fixture = Object.assign(Object.create(client), {
    from: client.from.bind(client),
    rpc: async (name: string) => {
      assert.equal(name, "claim_gen3_order_email");
      const data = available
        ? {
            id,
            orderId: id,
            email: "orders@example.test",
            status: "PROCESSING",
            language: "en",
          }
        : null;
      available = false;
      return { data, error: null };
    },
  });
  try {
    assert.equal((await runEmail(fixture, mailer)).sent, 1);
    assert.equal((await runEmail(fixture, mailer)).sent, 0);
    assert.equal(
      sql(`select status from admin_outbound_email where id='${id}'`),
      "SENT",
    );
    console.log(
      "PASS: synthetic queue claim, Mailpit delivery, outbound log, idle replay",
    );
  } finally {
    sql(`delete from admin_outbound_email where id='${id}'`);
  }
}
async function main() {
  await testExpiration();
  await testStats();
  await testEmail();
}
void main();
