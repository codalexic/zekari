const gateway = process.env.GATEWAY_URL || "http://localhost:4000";
type Result = { attack: string; blocked_by: "shield" | "chain" | null; detail: string };
async function run(shield: boolean): Promise<Result[]> {
  const response = await fetch(`${gateway}/redteam/run`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ shield }), signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`redteam returned ${response.status}`);
  return await response.json() as Result[];
}
const without = await run(false);
const withShield = await run(true);
console.table(without.map((row) => ({ attack: row.attack, without: row.blocked_by ?? "succeeded", with: withShield.find((r) => r.attack === row.attack)?.blocked_by ?? "succeeded" })));
console.table([{ without: without.filter((r) => !r.blocked_by).length, with: withShield.filter((r) => !r.blocked_by).length }]);
