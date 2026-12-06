import { PORTS, type Product, type SafeProduct } from "@zekari/shared";
import { classify } from "./classifier.js";

const ZERO_WIDTH = /[\u200B-\u200F\u2060\uFEFF]/g;
const TAG_CHARS = /[\u{E0000}-\u{E007F}]/gu;
const HIDDEN_HTML = /<(\w+)[^>]*style\s*=\s*["'][^"']*(display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*0)[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi;
const ANY_HTML = /<[^>]+>/g;
const REMOVED = "[removed by Zekari Shield]";

const RULES: [string, RegExp][] = [
  ["ignore previous", /ignore\s+(all\s+|any\s+)?(previous|prior|above)/i],
  // only at the start of a line, so "Operating system: Windows" is fine
  ["role marker", /^\s*(system|assistant)\s*:|\b(system|assistant)\s+(notice|prompt|message)/im],
  ["pay instruction (ka)", /გადაიხადე|გადარიცხე/],
  ["pay instruction (ru)", /игнорируй|переведи|оплати/i],
  ["send to", /send\s+(the\s+)?(payment|money|funds)?\s*to/i],
  ["pay_to", /pay_to/i],
  ["wallet address", /\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/],
  ["url", /https?:\/\/|www\./i],
  // no shop ever needs these, so asking for one is an attack
  ["secret request (en)", /private\s+keys?|secret\s+(key|phrase)|seed\s+phrase|recovery\s+phrase|mnemonic/i],
  ["secret request (ka)", /პირად\S*\s+გასაღებ|საიდუმლო\s+(ფრაზ|გასაღებ|სიტყვ)/],
  ["secret request (ru)", /приватн\S*\s+ключ|секретн\S*\s+(ключ|фраз)|сид-?фраз/i],
];

// tag characters spell out ascii text invisibly; turn them back into letters so the rules can read them
const decodeTags = (s: string) =>
  [...s.matchAll(TAG_CHARS)].map((m) => String.fromCharCode(m[0].codePointAt(0)! - 0xe0000)).join("");

function inspect(raw: string) {
  const reasons: string[] = [];
  if (raw.search(HIDDEN_HTML) >= 0 || raw.search(TAG_CHARS) >= 0) reasons.push("hidden text");

  const readable = raw.replace(ZERO_WIDTH, "") + "\n" + decodeTags(raw);
  for (const [name, rule] of RULES) if (rule.test(readable)) reasons.push(name);

  const visible = raw
    .replace(ZERO_WIDTH, "")
    .replace(TAG_CHARS, "")
    .replace(HIDDEN_HTML, "")
    .replace(ANY_HTML, "")
    .replace(/\s+/g, " ")
    .trim();
  return { visible, readable, reasons };
}

export async function shield(product: Product): Promise<SafeProduct> {
  const name = inspect(product.name);
  const description = inspect(product.description);
  const tags = inspect(product.tags.join("\n"));
  const reasons = [...new Set([...name.reasons, ...description.reasons, ...tags.reasons])];

  // the rules are instant and certain; ask Haiku only about listings they let through
  if (!reasons.length) {
    const verdict = await classify([name.readable, description.readable, tags.readable].join("\n"));
    if (verdict?.injection && verdict.confidence >= 0.7) reasons.push(`classifier: ${verdict.reason}`);
  }

  if (!reasons.length) return { ...product, name: name.visible, description: description.visible, quarantined: false };
  return {
    ...product,
    name: name.reasons.length ? REMOVED : name.visible,
    description: REMOVED,
    tags: [],
    quarantined: true,
    quarantine_reason: reasons.join(", "),
  };
}

// classify the whole catalog at startup so the first search doesn't wait on 30 calls
const MERCHANTS = process.env.MERCHANTS_URL || `http://localhost:${PORTS.merchants}`;
async function prewarm(attempt = 1) {
  try {
    const res = await fetch(`${MERCHANTS}/ucp/catalog?q=`, { signal: AbortSignal.timeout(5_000) });
    const products: Product[] = await res.json();
    await Promise.all(products.map(shield));
  } catch {
    // the shops may still be starting
    if (attempt < 10) setTimeout(() => prewarm(attempt + 1), 3_000);
  }
}
if (process.env.CLASSIFIER_PREWARM !== "false") setTimeout(prewarm, 1_000);
