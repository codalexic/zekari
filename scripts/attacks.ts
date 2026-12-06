const gateway = process.env.GATEWAY_URL || "http://localhost:4000";
type Result = { attack: string; blocked_by: "shield" | "chain" | null; detail: string };
async function run(shield: boolean): Promise<Result[]> {
  const response = await fetch(`${gateway}/redteam/run`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ shield }), signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`redteam returned ${response.status}`);
  return await response.json() as Result[];
}
// the root package isn't ESM, so no top-level await
async function main() {
  const without = await run(false);
  const withShield = await run(true);
  console.table(without.map((row) => ({ attack: row.attack, without: row.blocked_by ?? "succeeded", with: withShield.find((r) => r.attack === row.attack)?.blocked_by ?? "succeeded" })));
  console.table([{ succeeded_without_shield: without.filter((r) => !r.blocked_by).length, succeeded_with_shield: withShield.filter((r) => !r.blocked_by).length }]);
}
main().catch((err) => { console.error(err); process.exit(1); });
