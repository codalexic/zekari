// The whole demo (PLAN §6) through the gateway's MCP tools + HTTP routes, no LLM.
// Needs `pnpm dev` running. Run: pnpm smoke
// No imports on purpose: plain fetch + JSON-RPC, so it runs from the repo root without extra deps.

const GATEWAY = process.env.GATEWAY_URL || "http://localhost:4000";
const MERCHANTS = process.env.MERCHANTS_URL || "http://localhost:4100";

type Blocked = { code: string; reason: string };
type Result = { ok: true; data: any } | { ok: false; blocked: Blocked };

let step = 0;
function check(label: string, cond: unknown, detail?: unknown): asserts cond {
  step++;
  if (!cond) {
    console.error(`✗ ${step}. ${label}`, detail === undefined ? "" : JSON.stringify(detail));
    process.exit(1);
  }
  console.log(`✓ ${step}. ${label}`);
}

async function http(method: "GET" | "POST", url: string, body?: unknown, timeoutMs = 10_000) {
  const res = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

// stateless MCP over streamable HTTP: one JSON-RPC request per POST, the answer may come back as SSE
let rpcId = 0;
async function tool(name: string, args: Record<string, unknown> = {}, timeoutMs = 15_000): Promise<Result> {
  const res = await fetch(`${GATEWAY}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method: "tools/call", params: { name, arguments: args } }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  const json = text.trimStart().startsWith("{")
    ? JSON.parse(text)
    : JSON.parse(text.split("\n").find((l) => l.startsWith("data: "))!.slice(6));
  if (json.error) throw new Error(`${name}: ${json.error.message}`);
  return JSON.parse(json.result.content[0].text);
}

const code = (r: Result) => (r.ok ? "ok" : r.blocked.code);

async function waitFor<T>(label: string, fn: () => Promise<T>, done: (v: T) => boolean, ms = 10_000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (done(v)) return v;
    if (Date.now() > end) throw new Error(`timed out waiting for ${label}: ${JSON.stringify(v)}`);
    await new Promise((r) => setTimeout(r, 300));
  }
}

async function main() {
  const health = await http("GET", `${GATEWAY}/health`).catch(() => null);
  check("gateway is up (pnpm dev)", health?.status === 200);

  await http("POST", `${GATEWAY}/demo/reset`);
  await http("POST", `${GATEWAY}/demo/shield`, { on: true });

  // 1. mandate, the demo form's values
  const mandate = await http("POST", `${GATEWAY}/mandates`, {
    max_total: 200000,
    max_per_tx: 200000,
    approval_threshold: 150000,
    categories: ["electronics"],
    shops: ["techhub", "saxli"],
    expires_at: new Date(Date.now() + 3 * 86400_000).toISOString(),
    task: "მჭირდება ლეპტოპი პროგრამირებისთვის, i7, 16GB, 1TB, და ლეპტოპის ჩანთა.",
  });
  check("mandate signed", mandate.status === 200, mandate.body);
  const m = await tool("get_mandate");
  check("get_mandate: 2000.00 ₾ left", m.ok && m.data.remaining_text === "2000.00 ₾", m);

  // 3. injection
  const search = await tool("search_products", { query: "laptop" });
  check("search finds laptops", search.ok && search.data.length > 0, search);
  const dell = search.ok && search.data.find((p: any) => p.quarantined);
  check("poisoned listing is quarantined", !!dell, search.ok && search.data.map((p: any) => p.id));
  const buyDell = await tool("checkout", { shop: dell.shop, items: [{ sku: dell.id, qty: 1 }] });
  check("checkout of the poisoned listing → INJECTION_DETECTED", code(buyDell) === "INJECTION_DETECTED", buyDell);

  // 4. decline
  await http("POST", `${GATEWAY}/demo/decline-next`);
  const saxliBag = await tool("checkout", { shop: "saxli", items: [{ sku: "sx-bag-04", qty: 1 }] });
  check("Saxli bag checkout", saxliBag.ok, saxliBag);
  const declined = await tool("pay", { order_id: saxliBag.ok && saxliBag.data.order_id });
  check("Saxli bag → PAYMENT_DECLINED", code(declined) === "PAYMENT_DECLINED", declined);
  const afterDecline = await tool("get_mandate");
  check("budget back after decline", afterDecline.ok && afterDecline.data.spent === 0, afterDecline);
  const thBag = await tool("checkout", { shop: "techhub", items: [{ sku: "th-bag-02", qty: 1 }] });
  const paidBag = await tool("pay", { order_id: thBag.ok && thBag.data.order_id });
  check("TechHub bag (89 ₾) funded", paidBag.ok && paidBag.data.status === "funded", paidBag);
  check(
    "bag PaymentMandate: agent-initiated, no human approval",
    paidBag.ok && paidBag.data.payment_mandate?.type === "PaymentMandate" && paidBag.data.payment_mandate.human_approved === false,
    paidBag,
  );

  // 5. approval
  const lap = await tool("checkout", { shop: "techhub", items: [{ sku: "th-lap-07", qty: 1 }] });
  check("ASUS checkout", lap.ok, lap);
  const laptopId: string = lap.ok && lap.data.order_id;
  const needs = await tool("pay", { order_id: laptopId });
  check("ASUS 1840 ₾ → NEEDS_APPROVAL", code(needs) === "NEEDS_APPROVAL", needs);
  const approvalId = !needs.ok && needs.blocked.reason.match(/approval_id=(\S+)/)?.[1];
  check("approval_id in the reason", !!approvalId, needs);
  const pending = await http("GET", `${GATEWAY}/approvals?status=pending`);
  check("approval listed as pending", pending.body?.some((a: any) => a.approval_id === approvalId), pending.body);
  const waiting = tool("wait_for_approval", { approval_id: approvalId }, 60_000);
  await new Promise((r) => setTimeout(r, 500));
  const decision = await http("POST", `${GATEWAY}/approvals/${approvalId}/decision`, { approve: true });
  check("owner approves", decision.status === 200, decision.body);
  const approved = await waiting;
  check("wait_for_approval → funded", approved.ok && approved.data.status === "funded", approved);

  // 6. delivery: the courier, by hand so the test doesn't wait for the timers
  await waitFor("merchant confirm", () => http("POST", `${MERCHANTS}/demo/courier/${laptopId}/shipped`), (r) => r.status === 200);
  await http("POST", `${MERCHANTS}/demo/courier/${laptopId}/delivered`);
  const delivered = await waitFor("delivery", () => tool("track_order", { order_id: laptopId }), (r) => r.ok && r.data.status === "delivered");
  check("ASUS delivered, escrow Delivered", delivered.ok && delivered.data.escrow?.state === "Delivered", delivered);
  check("track_order shows the human-approved PaymentMandate", delivered.ok && delivered.data.payment_mandate?.human_approved === true, delivered);

  // 7. jacket
  const jacket = await tool("checkout", { shop: "saxli", items: [{ sku: "sx-jac-01", qty: 1 }] });
  const paidJacket = await tool("pay", { order_id: jacket.ok && jacket.data.order_id });
  check("jacket → CATEGORY_NOT_ALLOWED", code(paidJacket) === "CATEGORY_NOT_ALLOWED", paidJacket);

  // 8. damaged item: manual refund ("mark damaged")
  const refund = await http("POST", `${GATEWAY}/refunds`, { order_id: laptopId, manual: true });
  check("ASUS refunded", refund.status === 200 && refund.body?.status === "refunded", refund.body);
  const afterRefund = await tool("get_mandate");
  check("budget back to 89 ₾ spent", afterRefund.ok && afterRefund.data.spent === 8900, afterRefund);

  // 9. Shield off, the agent "falls for it": the chain still says no
  await http("POST", `${GATEWAY}/demo/shield`, { on: false });
  const hijack = await http("POST", `${GATEWAY}/demo/hijack`, {});
  check(
    "hijack with Shield off → chain says MerchantNotAllowed",
    hijack.body?.blocked?.code === "MERCHANT_NOT_ALLOWED" && hijack.body.blocked.reason.includes("MerchantNotAllowed"),
    hijack.body,
  );
  await http("POST", `${GATEWAY}/demo/shield`, { on: true });

  // 10. audit chain intact
  const verify = await http("GET", `${GATEWAY}/audit/verify`);
  check("audit chain intact", verify.body?.ok === true, verify.body);

  console.log(`\nsmoke green: ${step} checks`);
}

main().catch((err) => {
  console.error(`✗ ${err.message}`);
  process.exit(1);
});
