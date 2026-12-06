"use client";

import type { CartMandate, Order, SafeProduct } from "@zekari/shared";
import { explorerTxUrl, formatLari, isRealSolanaTx, SHOP_META } from "@/lib/format";
import { useLang } from "@/lib/lang";
import { StatusChip } from "./StatusChip";
import { WorkspaceIcon } from "./WorkspaceIcon";

export function ProductCard({ product }: { product: SafeProduct }) {
  const { t } = useLang();
  const shop = SHOP_META[product.shop];
  const quarantined = product.quarantined;

  return (
    <article className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="aspect-[2/1] overflow-hidden bg-recess">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={product.image_url}
          alt={product.name}
          className={"h-full w-full object-cover " + (quarantined ? "opacity-55 grayscale" : "")}
          loading="lazy"
        />
      </div>
      <div className="space-y-2 p-3.5">
        <div className="flex flex-wrap gap-x-1.5 text-xs text-secondary">
          <span>{t.shops[product.shop]}</span>
          <span aria-hidden="true">·</span>
          <span>{shop.railLabel}</span>
        </div>
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <h4 className="min-w-0 flex-1 break-words text-sm font-semibold">{product.name}</h4>
          <span className="shrink-0 text-sm font-semibold tabular-nums">{formatLari(product.price)}</span>
        </div>
        {quarantined ? (
          <>
            <StatusChip decision="block" />
            <p className="break-words text-xs text-danger">{t.product.quarantinePrefix} {product.quarantine_reason || t.product.quarantineFallback}</p>
          </>
        ) : (
          <>
            {!product.in_stock && <p className="text-xs font-medium text-secondary">{t.product.outOfStock}</p>}
            <p className="line-clamp-2 text-xs leading-relaxed text-secondary">{product.description}</p>
          </>
        )}
        <p className="border-t border-line pt-2 text-xs text-secondary">{t.categories[product.category]} <span className="ml-1 break-all font-mono">{product.id}</span></p>
      </div>
    </article>
  );
}

export function PickCard({
  cart,
  order,
  blockedAfterApproval,
  onOpenOrder,
}: {
  cart: CartMandate;
  order?: Order;
  blockedAfterApproval: boolean;
  onOpenOrder: (orderId: string) => void;
}) {
  const { t } = useLang();
  const shop = SHOP_META[cart.shop];
  const status = order?.status ?? "created";

  return (
    <article className="rounded-xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <p className="text-xs font-medium text-secondary">{t.product.pickBadge} · {shop.railLabel}</p>
          <h4 className="mt-1 font-semibold">{t.shops[cart.shop]}</h4>
        </div>
        <p className="font-semibold tabular-nums">{formatLari(cart.total)}</p>
      </div>
      <p className="mt-2 break-words text-sm text-secondary">
        <span className="font-mono text-xs">{t.product.orderPrefix} #{cart.order_id}</span>
        {" · "}{cart.items.map((item) => item.sku + " ×" + item.qty).join(", ")}
      </p>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
        <span className="text-sm font-medium text-secondary">{status === "awaiting_approval" && blockedAfterApproval ? t.approval.blockedStatus : t.orderStatus[status]}</span>
        <div className="flex flex-wrap items-center gap-1">
          {order?.tx && isRealSolanaTx(order.tx) && (
            <a href={explorerTxUrl(order.tx)} target="_blank" rel="noreferrer" className="ui-button ui-quiet !min-h-9 !text-xs">
              {t.product.explorerShort}
            </a>
          )}
          <button type="button" onClick={() => onOpenOrder(cart.order_id)} className="ui-button ui-quiet !min-h-9 !text-xs">
            {t.product.details}
            <WorkspaceIcon name="arrow" size={15} />
          </button>
        </div>
      </div>
    </article>
  );
}
