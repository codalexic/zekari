import type { Shop } from "@zekari/shared";

const NAMES: Record<Shop, string> = { techhub: "TechHub", saxli: "Saxli" };

const SAMPLE = `id,name,description,price,category,in_stock,tags,image_url
th-mouse-11,მაუსი Logitech M185,უსადენო მაუსი,3900,electronics,true,mouse;wireless;logitech,`;

// one self-contained page: no build step, served by the shop itself
export const page = (shop: Shop, products: number) => `<!doctype html>
<html lang="ka"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${NAMES[shop]} · მაღაზიის პანელი</title>
<style>
  body { font: 14px/1.45 system-ui, sans-serif; margin: 0; background: #f5f5ef; color: #0c0d0b; }
  main { max-width: 960px; margin: 0 auto; padding: 24px; }
  h1 { font-size: 20px; margin: 0 0 4px; } h2 { font-size: 15px; margin: 28px 0 8px; }
  .muted { color: #6b6b63; }
  table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #e2e2d9; }
  th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #ecece4; vertical-align: top; }
  th { font-weight: 600; font-size: 12px; color: #6b6b63; }
  td.num { font-variant-numeric: tabular-nums; text-align: right; }
  .pill { display: inline-block; padding: 1px 8px; border-radius: 99px; font-size: 12px; background: #ecece4; }
  .ok { background: #dcefdc; } .warn { background: #f6e7c8; } .bad { background: #f5d5d0; }
  textarea { width: 100%; min-height: 120px; font: 12px ui-monospace, monospace; box-sizing: border-box; padding: 8px; border: 1px solid #d6d6cc; }
  button { padding: 8px 14px; border: 0; background: #0c0d0b; color: #fff; cursor: pointer; }
  button:focus-visible { outline: 2px solid #4a6cf7; outline-offset: 2px; }
  pre { white-space: pre-wrap; background: #fff; border: 1px solid #e2e2d9; padding: 8px; }
</style></head>
<body><main>
  <h1>${NAMES[shop]}</h1>
  <div class="muted">მაღაზიის პანელი · კატალოგში <span id="count">${products}</span> პროდუქტი</div>

  <h2>შეკვეთები</h2>
  <table><thead><tr><th>შეკვეთა</th><th>პროდუქტი</th><th>რეილი</th><th>escrow</th><th>კურიერი</th><th class="num">თანხა</th></tr></thead>
  <tbody id="orders"><tr><td colspan="6" class="muted">იტვირთება…</td></tr></tbody></table>

  <h2>კატალოგის ატვირთვა (CSV)</h2>
  <p class="muted">სვეტები: id, name, description, price (თეთრი), category, in_stock, tags (; გამოყოფით), image_url. ატვირთული პროდუქტი მაშინვე ჩანს ძიებაში და Zekari Shield-ს გადის.</p>
  <input type="file" id="file" accept=".csv,text/csv" aria-label="CSV ფაილი">
  <textarea id="csv" aria-label="CSV ტექსტი">${SAMPLE}</textarea>
  <p><button id="upload">ატვირთვა</button></p>
  <pre id="result" hidden></pre>
</main>
<script>
const shop = ${JSON.stringify(shop)};
const gel = (t) => (t / 100).toFixed(2) + " ₾";
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const tone = { Funded: "warn", RailRecorded: "warn", Delivered: "warn", Disputed: "bad", Released: "ok", Refunded: "bad", RailVoided: "bad" };
async function load() {
  const rows = await fetch("/merchant/" + shop + "/orders").then((r) => r.json()).catch(() => null);
  const body = document.getElementById("orders");
  if (!rows) return;
  body.innerHTML = rows.length ? rows.map((o) => "<tr><td>" + esc(o.order_id) + (o.confirmed ? "" : ' <span class="pill">გადაუხდელი</span>') + "</td><td>" +
    o.items.map((i) => esc(i.qty + " × " + i.sku)).join("<br>") + "</td><td>" + esc(o.rail) + "</td><td>" +
    (o.escrow ? '<span class="pill ' + (tone[o.escrow.state] || "") + '">' + esc(o.escrow.state) + "</span>" : '<span class="muted">—</span>') + "</td><td>" +
    esc(o.courier || "—") + '</td><td class="num">' + gel(o.total) + "</td></tr>").join("")
    : '<tr><td colspan="6" class="muted">ჯერ შეკვეთა არ არის</td></tr>';
}
document.getElementById("file").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  if (f) document.getElementById("csv").value = await f.text();
});
document.getElementById("upload").addEventListener("click", async () => {
  const out = document.getElementById("result");
  const r = await fetch("/merchant/" + shop + "/catalog", { method: "POST", headers: { "content-type": "text/csv" }, body: document.getElementById("csv").value });
  const j = await r.json();
  out.hidden = false;
  out.textContent = "დაემატა: " + j.added + ", განახლდა: " + j.updated + (j.errors.length ? "\\n" + j.errors.join("\\n") : "");
  if (r.ok) document.getElementById("count").textContent = Number(document.getElementById("count").textContent) + j.added;
});
load();
setInterval(load, 3000);
</script>
</body></html>`;
