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
    <article className="studio-product">
      <div className="studio-product-media">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={product.image_url} alt="" className={quarantined ? "opacity-55 grayscale" : ""} loading="lazy" />
      </div>
      <div className="studio-product-body">
        <p className="studio-product-shop">{t.shops[product.shop]} · {shop.railLabel}</p>
        <h3>{product.name}</h3>
        <p className="studio-product-price">{formatLari(product.price)}</p>
        {quarantined ? (
          <>
            <StatusChip decision="block" />
            <p className="break-words text-xs text-danger">{product.quarantine_reason || t.product.quarantineFallback}</p>
          </>
        ) : (
          <>
            {!product.in_stock && <p className="text-xs text-secondary">{t.product.outOfStock}</p>}
            {product.description && <p className="line-clamp-2 text-xs leading-relaxed text-secondary">{product.description}</p>}
          </>
        )}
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
    <article className="studio-cart">
      <div className="studio-cart-information">
        <p>{t.shops[cart.shop]} · {shop.railLabel}</p>
        <h3>{cart.items.map((item) => item.sku + " × " + item.qty).join(", ")}</h3>
        <span>{status === "awaiting_approval" && blockedAfterApproval ? t.approval.blockedStatus : t.orderStatus[status]}</span>
      </div>
      <div className="studio-cart-actions">
        <strong>{formatLari(cart.total)}</strong>
        <div className="flex flex-wrap justify-end gap-1">
          {order?.tx && isRealSolanaTx(order.tx) && (
            <a href={explorerTxUrl(order.tx)} target="_blank" rel="noreferrer" className="ui-button ui-quiet !min-h-9 !text-xs">
              {t.product.explorerShort}
            </a>
          )}
          <button type="button" onClick={() => onOpenOrder(cart.order_id)} className="studio-secondary">
            {t.studio.orderDecision}<WorkspaceIcon name="arrow" size={15} />
          </button>
        </div>
      </div>
    </article>
  );
}
