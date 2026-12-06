"use client";

import type { CartMandate, Order, SafeProduct } from "@zekari/shared";
import { explorerTxUrl, formatLari, isRealSolanaTx, SHOP_META } from "@/lib/format";
import { useLang } from "@/lib/lang";

export function ProductCard({ product }: { product: SafeProduct }) {
  const { t } = useLang();
  const shop = SHOP_META[product.shop];
  const quarantined = product.quarantined;

  return (
    <article
      className={`overflow-hidden rounded-xl border transition-colors ${
        quarantined
          ? "border-danger/60 bg-danger/[0.04]"
          : "border-ink/15 bg-surface hover:border-ink/30"
      }`}
    >
      <div className="relative h-28 w-full overflow-hidden bg-paper">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={product.image_url}
          alt={product.name}
          className={`h-full w-full object-cover ${quarantined ? "opacity-55 grayscale" : ""}`}
          loading="lazy"
        />
        <span className="absolute left-2 top-2 rounded-md bg-ink/90 px-2 py-0.5 text-[10px] font-medium text-paper">
          {t.shops[product.shop]} · {shop.railLabel}
        </span>
        {quarantined ? (
          <span className="absolute bottom-2 left-2 right-2 rounded-md bg-danger px-2 py-1 text-center text-[11px] font-semibold text-on-danger">
            {t.product.blockedBadge}
          </span>
        ) : !product.in_stock ? (
          <span className="absolute right-2 top-2 rounded-md bg-ink px-1.5 py-0.5 text-[10px] text-inverse">
            {t.product.outOfStock}
          </span>
        ) : null}
      </div>

      <div className="p-2.5">
        <div className="flex items-start justify-between gap-2">
          <h4 className="line-clamp-2 text-xs font-semibold leading-snug text-ink">{product.name}</h4>
          <span className="shrink-0 font-display text-sm font-bold tabular-nums text-ink">
            {formatLari(product.price)}
          </span>
        </div>

        <div className="mt-1 flex items-center gap-1.5 text-[10px] text-muted">
          <span className="rounded bg-paper px-1.5 py-0.5 font-medium text-secondary">
            {t.categories[product.category]}
          </span>
          <span className="font-mono text-muted">{product.id}</span>
        </div>

        {quarantined ? (
          <p className="mt-1.5 rounded-md bg-danger/10 px-2 py-1 text-[11px] leading-snug text-danger">
            {t.product.quarantinePrefix} {product.quarantine_reason || t.product.quarantineFallback}
          </p>
        ) : (
          <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-secondary">
            {product.description}
          </p>
        )}
      </div>
    </article>
  );
}

const STATUS_BADGE: Record<string, string> = {
  created: "bg-paper text-ink border-ink/20",
  awaiting_approval: "bg-warning/20 text-ink border-warning",
  funded: "bg-recess text-ink border-ink/20",
  shipped: "bg-recess/60 text-ink border-ink/20",
  delivered: "bg-approved/40 text-ink border-ink/20",
  released: "bg-ink text-inverse border-ink",
  refunded: "bg-paper text-ink border-ink/30",
  declined: "bg-danger/15 text-danger border-danger/40",
  disputed: "bg-warning/25 text-ink border-warning",
};

export function PickCard({
  cart,
  order,
  onOpenOrder,
}: {
  cart: CartMandate;
  order?: Order;
  onOpenOrder: (orderId: string) => void;
}) {
  const { t } = useLang();
  const shop = SHOP_META[cart.shop];
  const status = order?.status ?? "created";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink/20 bg-paper/80 p-3">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-ink px-1.5 py-0.5 font-display text-[10px] font-bold text-inverse">
            {t.product.pickBadge}
          </span>
          <span className="text-xs font-semibold text-ink">{t.shops[cart.shop]}</span>
          <span className="text-[11px] text-muted">{shop.railLabel}</span>
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
              STATUS_BADGE[status] ?? STATUS_BADGE.created
            }`}
          >
            {t.orderStatus[status]}
          </span>
        </div>

        <p className="mt-1 font-mono text-[11px] text-muted">
          {t.product.orderPrefix} #{cart.order_id} · {cart.items.map((i) => `${i.sku} ×${i.qty}`).join(", ")}
        </p>
      </div>

      <div className="flex items-center gap-2">
        <span className="font-display text-base font-bold tabular-nums text-ink">
          {formatLari(cart.total)}
        </span>
        {order?.tx && isRealSolanaTx(order.tx) && (
          <a
            href={explorerTxUrl(order.tx)}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg bg-ink px-2 py-1.5 font-mono text-[10px] font-semibold text-inverse transition hover:opacity-85"
          >
            {t.product.explorerShort}
          </a>
        )}
        <button
          type="button"
          onClick={() => onOpenOrder(cart.order_id)}
          className="rounded-lg border border-ink/20 bg-surface px-2.5 py-1.5 text-xs font-medium text-ink transition hover:border-ink hover:bg-recess/40"
        >
          {t.product.details}
        </button>
      </div>
    </div>
  );
}
