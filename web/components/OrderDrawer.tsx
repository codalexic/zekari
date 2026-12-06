"use client";

import { useEffect, useRef, useState } from "react";
import type { EscrowState, Order, RefundVerdict } from "@zekari/shared";
import { getEscrow, requestManualRefund, requestPhotoRefund } from "@/lib/api";
import { explorerTxUrl, formatCountdown, formatLari, isRealSolanaTx, SHOP_META } from "@/lib/format";
import { useLang } from "@/lib/lang";
import { WorkspaceIcon } from "./WorkspaceIcon";

const REFUND_WINDOW_MS = 120_000;

type SupportedMediaType = "image/jpeg" | "image/png" | "image/webp";

type SelectedPhoto = {
  name: string;
  previewUrl: string;
  base64: string;
  mediaType: SupportedMediaType;
  sizeBytes: number;
};

type TimelineKey = "funded" | "shipped" | "delivered" | "final";

function stepState(order: Order, key: TimelineKey): "done" | "current" | "todo" {
  const rank: Record<Order["status"], number> = {
    created: 0,
    awaiting_approval: 0,
    declined: -1,
    funded: 1,
    shipped: 2,
    delivered: 3,
    released: 4,
    refunded: 4,
    disputed: 4,
  };
  const r = rank[order.status];
  if (r < 0) return "todo";
  if (key === "funded") return r > 1 ? "done" : r === 1 ? "current" : "todo";
  if (key === "shipped") return r > 2 ? "done" : r === 2 ? "current" : "todo";
  if (key === "delivered") return r > 3 ? "done" : r === 3 ? "current" : "todo";
  return r >= 4 ? "done" : "todo";
}

function normalizeMediaType(mime: string): SupportedMediaType | null {
  if (mime === "image/jpeg" || mime === "image/jpg") return "image/jpeg";
  if (mime === "image/png") return "image/png";
  if (mime === "image/webp") return "image/webp";
  return null;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("read failed"));
    };
    reader.onerror = () => reject(new Error("read failed"));
    reader.readAsDataURL(blob);
  });
}

function extractBase64(dataUrl: string): string {
  const idx = dataUrl.indexOf(",");
  return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
}

export function OrderDrawer({
  open,
  orders,
  selectedOrderId,
  onSelectOrder,
  onClose,
  onOrderUpdated,
}: {
  open: boolean;
  orders: Order[];
  selectedOrderId: string | null;
  onSelectOrder: (orderId: string) => void;
  onClose: () => void;
  onOrderUpdated: (orderId: string, patch: Partial<Order>) => void;
}) {
  const { lang, t } = useLang();
  const [now, setNow] = useState(() => Date.now());
  const [escrow, setEscrow] = useState<{ state: EscrowState; amount: number } | null>(null);
  const [escrowLoading, setEscrowLoading] = useState(false);
  const [escrowError, setEscrowError] = useState<string | null>(null);
  const [escrowNonce, setEscrowNonce] = useState(0);

  const [photo, setPhoto] = useState<SelectedPhoto | null>(null);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [refundLoading, setRefundLoading] = useState<"photo" | "manual" | null>(null);
  const [refundMessage, setRefundMessage] = useState<string | null>(null);
  const [refundError, setRefundError] = useState<string | null>(null);
  const [verdictsByOrder, setVerdictsByOrder] = useState<Record<string, RefundVerdict>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    const trigger = document.activeElement;
    dialog.showModal();

    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [open]);

  const selected =
    orders.find((o) => o.order_id === selectedOrderId) ?? (orders.length > 0 ? orders[orders.length - 1] : null);

  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [open]);

  useEffect(() => {
    setPhoto(null);
    setRefundMessage(null);
    setRefundError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, [selected?.order_id]);

  useEffect(() => {
    if (!open || !selected) {
      setEscrow(null);
      setEscrowError(null);
      return;
    }
    let cancelled = false;
    setEscrowLoading(true);
    setEscrowError(null);
    getEscrow(selected.order_id)
      .then((res) => {
        if (!cancelled) setEscrow(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setEscrow(null);
          setEscrowError(err instanceof Error ? err.message : "escrow error");
        }
      })
      .finally(() => {
        if (!cancelled) setEscrowLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, selected?.order_id, selected?.status, escrowNonce]);

  if (!open) return null;

  const timelineSteps: { key: TimelineKey; label: string; sub: string }[] = [
    { key: "funded", label: t.drawer.steps.fundedTitle, sub: t.drawer.steps.fundedSub },
    { key: "shipped", label: t.drawer.steps.shippedTitle, sub: t.drawer.steps.shippedSub },
    { key: "delivered", label: t.drawer.steps.deliveredTitle, sub: t.drawer.steps.deliveredSub },
    { key: "final", label: t.drawer.steps.finalTitle, sub: t.drawer.steps.finalSub },
  ];

  const demoPhotos = [
    { label: t.drawer.demoDamaged, path: "/demo/damaged-laptop.jpg", name: "damaged-laptop.jpg" },
    { label: t.drawer.demoOk, path: "/demo/ok-laptop.jpg", name: "ok-laptop.jpg" },
  ];

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setRefundError(null);
    setRefundMessage(null);

    const mediaType = normalizeMediaType(file.type);
    if (!mediaType) {
      setRefundError(t.drawer.errMediaType);
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setRefundError(t.drawer.errFileSize);
      return;
    }

    setPhotoLoading(true);
    try {
      const dataUrl = await blobToDataUrl(file);
      setPhoto({
        name: file.name,
        previewUrl: dataUrl,
        base64: extractBase64(dataUrl),
        mediaType,
        sizeBytes: file.size,
      });
    } catch {
      setRefundError(t.drawer.errPhotoRead);
    } finally {
      setPhotoLoading(false);
    }
  }

  async function handleLoadDemoPhoto(path: string, name: string) {
    setPhotoLoading(true);
    setRefundError(null);
    setRefundMessage(null);
    try {
      const res = await fetch(path, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const mediaType = normalizeMediaType(blob.type) ?? "image/jpeg";
      const dataUrl = await blobToDataUrl(blob);
      setPhoto({
        name,
        previewUrl: dataUrl,
        base64: extractBase64(dataUrl),
        mediaType,
        sizeBytes: blob.size,
      });
    } catch {
      setRefundError(t.drawer.errPhotoRead);
    } finally {
      setPhotoLoading(false);
    }
  }

  async function handlePhotoRefund() {
    if (!selected || !photo) return;
    setRefundLoading("photo");
    setRefundError(null);
    setRefundMessage(null);
    try {
      const res = await requestPhotoRefund({
        order_id: selected.order_id,
        photo_base64: photo.base64,
        media_type: photo.mediaType,
      });
      if (res.verdict) {
        setVerdictsByOrder((prev) => ({ ...prev, [selected.order_id]: res.verdict! }));
      }
      const nextStatus = res.status || "disputed";
      onOrderUpdated(selected.order_id, { status: nextStatus, ...(res.tx ? { tx: res.tx } : {}) });
      setRefundMessage(
        nextStatus === "refunded"
          ? t.drawer.msgPhotoRefunded
          : nextStatus === "disputed"
            ? t.drawer.msgPhotoDisputed
            : t.drawer.msgStatusUpdated(t.orderStatus[nextStatus] || nextStatus),
      );
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 400) {
        setRefundError(t.drawer.errPhotoVision400);
      } else {
        setRefundError(err instanceof Error ? err.message : t.drawer.errPhotoRead);
      }
    } finally {
      setRefundLoading(null);
    }
  }

  async function handleReportDamagedManual() {
    if (!selected) return;
    setRefundLoading("manual");
    setRefundError(null);
    setRefundMessage(null);
    try {
      const res = await requestManualRefund(selected.order_id);
      const nextStatus = res.status || "refunded";
      onOrderUpdated(selected.order_id, { status: nextStatus, ...(res.tx ? { tx: res.tx } : {}) });
      setRefundMessage(
        nextStatus === "refunded"
          ? t.drawer.msgManualRefunded
          : t.drawer.msgStatusUpdated(t.orderStatus[nextStatus] || nextStatus),
      );
    } catch (err) {
      setRefundError(err instanceof Error ? err.message : t.drawer.errPhotoRead);
    } finally {
      setRefundLoading(null);
    }
  }

  const windowLeftMs =
    selected?.status === "delivered" && selected.delivered_at
      ? Date.parse(selected.delivered_at) + REFUND_WINDOW_MS - now
      : null;

  const activeVerdict = selected ? verdictsByOrder[selected.order_id] : undefined;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="order-drawer-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="order-drawer fixed inset-y-0 left-auto right-0 m-0 h-full max-h-dvh w-full max-w-lg overflow-hidden border-l border-line bg-surface p-0 text-ink shadow-xl"
    >
      <div className="flex h-full min-h-0 flex-col">
        <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <div>
            <h2 id="order-drawer-title" className="text-panel-title font-medium">{t.drawer.title}</h2>
            <p className="mt-1 text-sm text-secondary">{t.drawer.subtitle}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t.drawer.close} className="ui-button ui-quiet !p-2">
            <WorkspaceIcon name="close" />
          </button>
        </header>

        {orders.length > 1 && (
          <div className="flex gap-1.5 overflow-x-auto border-b border-ink/10 bg-surface/70 px-4 py-2">
            {orders.map((o) => (
              <button
                key={o.order_id}
                type="button"
                onClick={() => onSelectOrder(o.order_id)}
                className={`shrink-0 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                  selected?.order_id === o.order_id
                    ? "border-ink bg-ink text-inverse"
                    : "border-ink/15 bg-paper text-secondary hover:border-ink/40"
                }`}
              >
                #{o.order_id} · {formatLari(o.total)}
              </button>
            ))}
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
          {!selected ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <p className="text-card-title font-medium">{t.drawer.emptyTitle}</p>
              <p className="mt-2 max-w-xs text-sm text-secondary">{t.drawer.emptyDesc}</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border border-ink/15 bg-surface p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] text-muted">
                      {t.drawer.orderPrefix} #{selected.order_id}
                    </span>
                    <h3 className="font-display text-base font-bold text-ink">
                      {t.shops[selected.shop]}
                    </h3>
                    <p className="text-[11px] text-muted">
                      {SHOP_META[selected.shop].railLabel} · {t.categories[selected.category]}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="block font-display text-xl font-bold tabular-nums text-ink">
                      {formatLari(selected.total)}
                    </span>
                    <span className="mt-1 inline-block rounded-full bg-recess px-2 py-0.5 text-[10px] font-bold text-ink">
                      {t.orderStatus[selected.status]}
                    </span>
                  </div>
                </div>

                {selected.items.length > 0 && (
                  <div className="mt-3 border-t border-ink/10 pt-2.5 text-xs">
                    {selected.items.map((item) => (
                      <div key={item.sku} className="flex items-center justify-between py-0.5">
                        <span className="font-mono text-secondary">
                          {item.sku} ×{item.qty}
                        </span>
                        <span className="font-display font-semibold tabular-nums text-ink">
                          {formatLari(item.unit_price * item.qty)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-2.5 text-[11px]">
                  <span className="text-muted">
                    {t.drawer.escrowLabel}{" "}
                    <strong className="font-mono text-ink">
                      {escrowLoading ? t.drawer.loading : escrow ? escrow.state : "—"}
                    </strong>
                  </span>
                  {selected.tx &&
                    (isRealSolanaTx(selected.tx) ? (
                      <a
                        href={explorerTxUrl(selected.tx)}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded bg-ink px-2 py-0.5 font-mono text-[10px] text-inverse hover:opacity-85"
                      >
                        Solana Explorer ↗
                      </a>
                    ) : (
                      <span className="rounded bg-paper px-2 py-0.5 font-mono text-[10px] text-secondary">
                        {selected.tx}
                      </span>
                    ))}
                </div>

                {selected.payment_mandate && (
                  <div className="mt-2 flex items-center justify-between rounded-lg bg-paper px-2.5 py-1.5 text-[11px] text-secondary">
                    <span>{t.drawer.paymentMandate}</span>
                    <span className="font-semibold text-ink">
                      {selected.payment_mandate.human_approved
                        ? t.drawer.humanApproved
                        : t.drawer.agentAuto}
                    </span>
                  </div>
                )}

                {escrowError && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-danger/35 bg-danger/10 px-2.5 py-1.5 text-[11px] text-danger">
                    <span>{escrowError}</span>
                    <button
                      type="button"
                      onClick={() => setEscrowNonce((n) => n + 1)}
                      className="shrink-0 rounded border border-danger/40 bg-surface px-2 py-0.5 font-semibold text-danger hover:bg-danger hover:text-on-danger"
                    >
                      {t.drawer.retry}
                    </button>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-ink/15 bg-surface p-4">
                <h4 className="mb-3 font-display text-xs font-bold text-secondary">
                  {t.drawer.timelineTitle}
                </h4>
                <ol className="space-y-3">
                  {timelineSteps.map((step) => {
                    const state = stepState(selected, step.key);
                    const finalLabel =
                      step.key === "final"
                        ? selected.status === "refunded"
                          ? t.drawer.steps.refundedFinal
                          : selected.status === "released"
                            ? t.drawer.steps.releasedFinal
                            : selected.status === "disputed"
                              ? t.drawer.steps.disputedFinal
                              : step.label
                        : step.label;
                    return (
                      <li key={step.key} className="flex items-start gap-3">
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${
                            state === "done"
                              ? "border-ink bg-ink text-inverse"
                              : state === "current"
                                ? "border-ink bg-recess text-ink"
                                : "border-ink/20 bg-paper text-ink/35"
                          }`}
                        >
                          {state === "done" ? "✓" : state === "current" ? "•" : ""}
                        </span>
                        <div>
                          <p
                            className={`text-xs font-semibold ${
                              state === "todo" ? "text-muted" : "text-ink"
                            }`}
                          >
                            {finalLabel}
                          </p>
                          <p className="text-[11px] text-muted">{step.sub}</p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>

              {activeVerdict && (
                <div
                  className={`rounded-2xl border-2 p-4 ${
                    activeVerdict.damaged
                      ? "border-ink bg-recess/30"
                      : "border-warning bg-warning/15"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-xs font-bold text-ink">
                      {t.drawer.verdictTitle}
                    </h4>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        activeVerdict.damaged ? "bg-danger text-on-danger" : "bg-ink text-inverse"
                      }`}
                    >
                      {activeVerdict.damaged ? t.drawer.verdictDamaged : t.drawer.verdictIntact}
                    </span>
                  </div>

                  <div className="mt-2.5">
                    <div className="flex items-center justify-between text-[11px] font-medium text-secondary">
                      <span>{t.drawer.confidenceLabel}</span>
                      <span className="font-display font-bold tabular-nums text-ink">
                        {Math.round(activeVerdict.confidence * 100)}%
                      </span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-ink/15">
                      <div
                        className={`h-full rounded-full ${
                          activeVerdict.damaged && activeVerdict.confidence >= 0.85
                            ? "bg-ink"
                            : "bg-warning"
                        }`}
                        style={{
                          width: `${Math.min(100, Math.round(activeVerdict.confidence * 100))}%`,
                        }}
                      />
                    </div>
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-secondary">
                    {activeVerdict.reason}
                  </p>
                </div>
              )}

              {selected.status === "delivered" && (
                <div className="space-y-3 rounded-2xl border-2 border-ink bg-surface p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-sm font-bold text-ink">
                      {t.drawer.reportTitle}
                    </h4>
                    {windowLeftMs !== null && (
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${
                          windowLeftMs > 0 ? "bg-recess text-ink" : "bg-danger/15 text-danger"
                        }`}
                      >
                        {windowLeftMs > 0 ? formatCountdown(windowLeftMs, lang) : t.drawer.windowClosed}
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-secondary">{t.drawer.reportDesc}</p>

                  <div className="space-y-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      className="block w-full cursor-pointer rounded-md border border-dashed border-ink/30 bg-paper px-3 py-2 text-xs text-ink file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-ink file:px-3 file:py-1.5 file:font-display file:text-xs file:font-bold file:text-inverse hover:border-ink"
                    />

                    <div className="grid grid-cols-2 gap-1.5">
                      {demoPhotos.map((item) => (
                        <button
                          key={item.path}
                          type="button"
                          disabled={photoLoading || refundLoading !== null}
                          onClick={() => handleLoadDemoPhoto(item.path, item.name)}
                          className="rounded-lg border border-ink/15 bg-paper px-2 py-1.5 text-[11px] font-medium text-ink transition hover:border-ink hover:bg-recess/40 disabled:opacity-50"
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {photoLoading && <div className="h-32 animate-pulse rounded-xl bg-paper" />}

                  {photo && !photoLoading && (
                    <div className="overflow-hidden rounded-xl border border-ink/15 bg-paper">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.previewUrl}
                        alt={photo.name}
                        className="h-40 w-full object-cover"
                      />
                      <div className="flex items-center justify-between px-3 py-1.5 text-[11px] text-secondary">
                        <span className="truncate font-mono">{photo.name}</span>
                        <span className="shrink-0 font-mono">
                          {Math.max(1, Math.round(photo.sizeBytes / 1024))} KB
                        </span>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={!photo || refundLoading !== null}
                    onClick={handlePhotoRefund}
                    className="w-full rounded-md bg-ink px-4 py-2.5 font-display text-xs font-bold text-inverse transition hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {refundLoading === "photo" ? t.drawer.checkingPhoto : t.drawer.submitPhoto}
                  </button>

                  <div className="border-t border-ink/10 pt-2.5">
                    <button
                      type="button"
                      disabled={refundLoading !== null}
                      onClick={handleReportDamagedManual}
                      className="w-full rounded-md border border-danger/50 bg-surface px-4 py-2 font-display text-xs font-bold text-danger transition hover:bg-danger hover:text-on-danger disabled:opacity-50"
                    >
                      {refundLoading === "manual" ? t.drawer.processing : t.drawer.manualFallback}
                    </button>
                  </div>
                </div>
              )}

              {refundMessage && (
                <div className="rounded-xl border border-ink/20 bg-recess/45 px-3.5 py-2.5 text-xs font-semibold text-ink">
                  {refundMessage}
                </div>
              )}

              {refundError && (
                <div className="rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-xs font-medium text-danger">
                  {refundError}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
