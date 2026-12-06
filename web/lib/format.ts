import type { BlockCode, Category, OrderStatus, Rail, Shop } from "@zekari/shared";

export function formatLari(tetri: number): string {
  const gel = tetri / 100;
  const whole = Number.isInteger(gel);
  const formatted = gel.toLocaleString("en-US", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${formatted.replace(/,/g, " ")} ₾`;
}

export function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString("ka-GE", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
}

export function formatCountdown(ms: number, lang: "ka" | "en" = "ka"): string {
  if (ms <= 0) return "00:00";
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86_400);
  const hours = Math.floor((totalSec % 86_400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (lang === "en") {
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${String(mins).padStart(2, "0")}m`;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  if (days > 0) return `${days}დ ${hours}სთ`;
  if (hours > 0) return `${hours}სთ ${String(mins).padStart(2, "0")}წთ`;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function nextFridayLocalInput(): string {
  const now = new Date();
  const day = now.getDay(); // 0 Sun .. 5 Fri .. 6 Sat
  let diff = (5 - day + 7) % 7;
  if (diff === 0 && now.getHours() >= 22) diff = 7;
  const target = new Date(now);
  target.setDate(now.getDate() + diff);
  target.setHours(23, 59, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}T${pad(target.getHours())}:${pad(target.getMinutes())}`;
}

export const CATEGORY_LABELS: Record<Category, string> = {
  electronics: "ელექტრონიკა",
  home: "სახლი",
  groceries: "სურსათი",
  clothing: "ტანსაცმელი",
  books: "წიგნები",
};

export const SHOP_META: Record<Shop, { name: string; rail: Rail; railLabel: string }> = {
  techhub: { name: "TechHub", rail: "solana-escrow", railLabel: "Solana Escrow" },
  saxli: { name: "სახლი (Saxli)", rail: "tbc-sandbox", railLabel: "TBC Sandbox" },
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  created: "შექმნილია",
  awaiting_approval: "ელოდება დადასტურებას",
  funded: "დაფინანსდა",
  shipped: "გაგზავნილია",
  delivered: "მიწოდებულია",
  released: "გადარიცხულია",
  refunded: "დაბრუნებულია",
  declined: "უარყოფილია",
  disputed: "დავის რეჟიმშია",
};

export const TOOL_LABELS: Record<string, string> = {
  get_mandate: "მანდატის შემოწმება",
  search_products: "მაღაზიებში ძებნა",
  get_product: "პროდუქტის დეტალები",
  checkout: "კალათის შექმნა (402)",
  pay: "გადახდა",
  wait_for_approval: "დადასტურების მოლოდინი",
  track_order: "შეკვეთის სტატუსი",
};

export const BLOCK_EXPLANATIONS: Record<BlockCode, { title: string; detail: string }> = {
  MERCHANT_NOT_ALLOWED: {
    title: "მაღაზია ან საფულე დაუშვებელია",
    detail: "მიმღები არ შედის მანდატით ნებადართულ მაღაზიებში.",
  },
  CATEGORY_NOT_ALLOWED: {
    title: "კატეგორია აკრძალულია",
    detail: "ეს პროდუქტი მანდატით დაშვებულ კატეგორიებში არ არის.",
  },
  OVER_LIMIT: {
    title: "ლიმიტი გადაჭარბებულია",
    detail: "თანხა აღემატება ერთჯერად ლიმიტს ან დარჩენილ ბიუჯეტს.",
  },
  NEEDS_APPROVAL: {
    title: "საჭიროებს მფლობელის დადასტურებას",
    detail: "თანხა აღემატება ავტომატური გადახდის ზღვარს.",
  },
  APPROVAL_REJECTED: {
    title: "დადასტურება უარყოფილია",
    detail: "მფლობელმა უარყო შესყიდვა ან დრო ამოიწურა.",
  },
  INJECTION_DETECTED: {
    title: "აღმოჩენილია Prompt Injection",
    detail: "Zekari Shield-მა საეჭვო ინსტრუქცია დაბლოკა და კარანტინში გადაიტანა.",
  },
  PRICE_MISMATCH: {
    title: "ფასის ან კალათის შეუსაბამობა",
    detail: "კალათის ხელმოწერა, ფასი ან ვადა არ ემთხვევა კატალოგს.",
  },
  PAYMENT_DECLINED: {
    title: "გადახდა უარყოფილია ბანკის მიერ",
    detail: "TBC გადახდა არ გავიდა და დარეზერვებული ბიუჯეტი დაბრუნდა.",
  },
  MANDATE_EXPIRED: {
    title: "მანდატს ვადა გაუვიდა",
    detail: "შესყიდვების გასაგრძელებლად ახალი მანდატია საჭირო.",
  },
  MANDATE_REVOKED: {
    title: "მანდატი გაუქმებულია",
    detail: "მფლობელმა მანდატი გააუქმა — აგენტს თანხის დახარჯვა აღარ შეუძლია.",
  },
  TIMEOUT: {
    title: "სერვისს დრო ამოეწურა",
    detail: "გარე სერვისმა დროულად არ უპასუხა.",
  },
  INTERNAL_ERROR: {
    title: "შიდა შეცდომა",
    detail: "ოპერაცია ვერ შესრულდა ტექნიკური მიზეზით.",
  },
};

const BLOCK_CODES = Object.keys(BLOCK_EXPLANATIONS) as BlockCode[];

export function findBlockCode(text?: string | null): BlockCode | null {
  if (!text) return null;
  for (const code of BLOCK_CODES) {
    if (text.includes(code)) return code;
  }
  return null;
}

export function extractTxSig(reason?: string | null): string | null {
  if (!reason) return null;
  const match = reason.match(/\btx=([A-Za-z0-9_-]+)/);
  return match ? match[1] : null;
}

export function isRealSolanaTx(tx?: string | null): boolean {
  if (!tx) return false;
  return !tx.startsWith("MOCK_") && tx.length >= 32;
}

export function explorerTxUrl(tx: string): string {
  return `https://explorer.solana.com/tx/${encodeURIComponent(tx)}?cluster=devnet`;
}

export function extractApprovalId(reason?: string | null): string | null {
  if (!reason) return null;
  const match = reason.match(/\bapproval_id=([A-Za-z0-9-]+)/);
  return match ? match[1] : null;
}
