"use client";

import { useEffect, useRef, useState } from "react";
import type { EscrowState, Order, RefundVerdict } from "@zekari/shared";
import { getEscrow, requestManualRefund, requestPhotoRefund } from "@/lib/api";
import {
  CATEGORY_LABELS,
  explorerTxUrl,
  formatCountdown,
  formatLari,
  isRealSolanaTx,
  ORDER_STATUS_LABELS,
  SHOP_META,
} from "@/lib/format";

const REFUND_WINDOW_MS = 120_000;

type SupportedMediaType = "image/jpeg" | "image/png" | "image/webp";

type SelectedPhoto = {
  name: string;
  previewUrl: string;
  base64: string;
  mediaType: SupportedMediaType;
  sizeBytes: number;
};

const DEMO_PHOTOS: { label: string; path: string; name: string }[] = [
  { label: "დემო: დაზიანებული ლეპტოპი", path: "/demo/damaged-laptop.jpg", name: "damaged-laptop.jpg" },
  { label: "დემო: დაუზიანებელი ლეპტოპი", path: "/demo/ok-laptop.jpg", name: "ok-laptop.jpg" },
];

const TIMELINE_STEPS = [
  { key: "funded", label: "დაფინანსდა", sub: "თანხა დაბლოკილია ესქროუში" },
  { key: "shipped", label: "გაგზავნილია", sub: "კურიერმა ჩაიბარა შეკვეთა" },
  { key: "delivered", label: "მიწოდებულია", sub: "დაიწყო დაბრუნების 120 წმ ფანჯარა" },
  { key: "final", label: "დასრულება", sub: "გადარიცხვა მაღაზიაზე ან დაბრუნება" },
] as const;

function stepState(order: Order, key: (typeof TIMELINE_STEPS)[number]["key"]): "done" | "current" | "todo" {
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
      else reject(new Error("ფაილის წაკითხვა ვერ მოხერხდა"));
    };
    reader.onerror = () => reject(new Error("ფაილის წაკითხვა ვერ მოხერხდა"));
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
          setEscrowError(err instanceof Error ? err.message : "ესქროუს სტატუსის მიღება ვერ მოხერხდა");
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

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setRefundError(null);
    setRefundMessage(null);

    const mediaType = normalizeMediaType(file.type);
    if (!mediaType) {
      setRefundError("მხარდაჭერილია მხოლოდ JPEG, PNG ან WebP ფოტო.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setRefundError("ფოტოს ზომა არ უნდა აღემატებოდეს 8 MB-ს.");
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
    } catch (err) {
      setRefundError(err instanceof Error ? err.message : "ფოტოს ჩატვირთვა ვერ მოხერხდა");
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
      if (!res.ok) throw new Error(`დემო ფოტო ვერ ჩაიტვირთა (${res.status})`);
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
    } catch (err) {
      setRefundError(err instanceof Error ? err.message : "დემო ფოტოს ჩატვირთვა ვერ მოხერხდა");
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
          ? "AI არბიტრმა დაზიანება დაადასტურა — თანხა დაბრუნდა მანდატის საცავში და ბიუჯეტი აღდგა."
          : nextStatus === "disputed"
            ? "შეკვეთა გადავიდა დავის რეჟიმში ადამიანის განხილვისთვის."
            : `შეკვეთის სტატუსი განახლდა: ${ORDER_STATUS_LABELS[nextStatus] || nextStatus}`,
      );
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 400) {
        setRefundError(
          "ფოტოს AI შეფასება gateway-ზე ჯერ არ არის ჩართული (#39). გამოიყენე ქვედა ღილაკი „ხელით დაზიანებულად მონიშვნა“.",
        );
      } else {
        setRefundError(err instanceof Error ? err.message : "ფოტოს შემოწმება ვერ შესრულდა");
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
          ? "თანხა დაბრუნდა მანდატის საცავში და ბიუჯეტი აღდგა (ხელით მონიშვნა)."
          : `შეკვეთა გადავიდა სტატუსზე: ${ORDER_STATUS_LABELS[nextStatus] || nextStatus}`,
      );
    } catch (err) {
      setRefundError(err instanceof Error ? err.message : "დაბრუნება ვერ შესრულდა");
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
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/45 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-md flex-col border-l border-ink/20 bg-paper shadow-2xl">
        <div className="flex items-center justify-between border-b border-ink/15 bg-white px-5 py-3.5">
          <div>
            <h2 className="font-display text-base font-bold text-ink">შეკვეთები და ესქროუ</h2>
            <p className="text-[11px] text-ink/55">მიწოდების სტატუსი და დაბრუნების ფანჯარა</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-ink/15 bg-paper px-2.5 py-1 text-xs font-semibold text-ink hover:border-ink"
          >
            დახურვა ✕
          </button>
        </div>

        {orders.length > 1 && (
          <div className="flex gap-1.5 overflow-x-auto border-b border-ink/10 bg-white/70 px-4 py-2">
            {orders.map((o) => (
              <button
                key={o.order_id}
                type="button"
                onClick={() => onSelectOrder(o.order_id)}
                className={`shrink-0 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                  selected?.order_id === o.order_id
                    ? "border-ink bg-ink text-lime"
                    : "border-ink/15 bg-paper text-ink/70 hover:border-ink/40"
                }`}
              >
                #{o.order_id} · {formatLari(o.total)}
              </button>
            ))}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5">
          {!selected ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <p className="font-display text-sm font-semibold text-ink/75">
                შეკვეთები ჯერ არ არის
              </p>
              <p className="mt-1 max-w-xs text-xs text-ink/50">
                როგორც კი აგენტი შექმნის კალათას და გადაიხდის, შეკვეთის სტატუსი აქ გამოჩნდება.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border border-ink/15 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] text-ink/50">
                      შეკვეთა #{selected.order_id}
                    </span>
                    <h3 className="font-display text-base font-bold text-ink">
                      {SHOP_META[selected.shop].name}
                    </h3>
                    <p className="text-[11px] text-ink/60">
                      {SHOP_META[selected.shop].railLabel} · {CATEGORY_LABELS[selected.category]}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="block font-display text-xl font-bold tabular-nums text-ink">
                      {formatLari(selected.total)}
                    </span>
                    <span className="mt-1 inline-block rounded-full bg-lime px-2 py-0.5 text-[10px] font-bold text-ink">
                      {ORDER_STATUS_LABELS[selected.status]}
                    </span>
                  </div>
                </div>

                {selected.items.length > 0 && (
                  <div className="mt-3 border-t border-ink/10 pt-2.5 text-xs">
                    {selected.items.map((item) => (
                      <div key={item.sku} className="flex items-center justify-between py-0.5">
                        <span className="font-mono text-ink/75">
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
                  <span className="text-ink/55">
                    ესქროუ:{" "}
                    <strong className="font-mono text-ink">
                      {escrowLoading ? "იტვირთება..." : escrow ? escrow.state : "—"}
                    </strong>
                  </span>
                  {selected.tx &&
                    (isRealSolanaTx(selected.tx) ? (
                      <a
                        href={explorerTxUrl(selected.tx)}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded bg-ink px-2 py-0.5 font-mono text-[10px] text-lime hover:opacity-85"
                      >
                        Solana Explorer ↗
                      </a>
                    ) : (
                      <span className="rounded bg-paper px-2 py-0.5 font-mono text-[10px] text-ink/65">
                        {selected.tx}
                      </span>
                    ))}
                </div>

                {selected.payment_mandate && (
                  <div className="mt-2 flex items-center justify-between rounded-lg bg-paper px-2.5 py-1.5 text-[11px] text-ink/75">
                    <span>PaymentMandate</span>
                    <span className="font-semibold text-ink">
                      {selected.payment_mandate.human_approved
                        ? "მფლობელის თანხმობით"
                        : "აგენტის ავტო-გადახდა"}
                    </span>
                  </div>
                )}

                {escrowError && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-danger/35 bg-danger/10 px-2.5 py-1.5 text-[11px] text-danger">
                    <span>{escrowError}</span>
                    <button
                      type="button"
                      onClick={() => setEscrowNonce((n) => n + 1)}
                      className="shrink-0 rounded border border-danger/40 bg-white px-2 py-0.5 font-semibold text-danger hover:bg-danger hover:text-white"
                    >
                      თავიდან
                    </button>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-ink/15 bg-white p-4">
                <h4 className="mb-3 font-display text-xs font-bold uppercase tracking-wide text-ink/70">
                  ესქროუს ეტაპები
                </h4>
                <ol className="space-y-3">
                  {TIMELINE_STEPS.map((step) => {
                    const state = stepState(selected, step.key);
                    const finalLabel =
                      step.key === "final"
                        ? selected.status === "refunded"
                          ? "დაბრუნებულია (Refunded)"
                          : selected.status === "released"
                            ? "გადარიცხულია (Released)"
                            : selected.status === "disputed"
                              ? "დავის რეჟიმშია (Disputed)"
                              : step.label
                        : step.label;
                    return (
                      <li key={step.key} className="flex items-start gap-3">
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${
                            state === "done"
                              ? "border-ink bg-ink text-lime"
                              : state === "current"
                                ? "border-ink bg-lime text-ink"
                                : "border-ink/20 bg-paper text-ink/35"
                          }`}
                        >
                          {state === "done" ? "✓" : state === "current" ? "•" : ""}
                        </span>
                        <div>
                          <p
                            className={`text-xs font-semibold ${
                              state === "todo" ? "text-ink/45" : "text-ink"
                            }`}
                          >
                            {finalLabel}
                          </p>
                          <p className="text-[11px] text-ink/55">{step.sub}</p>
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
                      ? "border-ink bg-lime/30"
                      : "border-warning bg-warning/15"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-xs font-bold uppercase tracking-wide text-ink">
                      AI არბიტრის ვერდიქტი
                    </h4>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        activeVerdict.damaged
                          ? "bg-danger text-white"
                          : "bg-ink text-lime"
                      }`}
                    >
                      {activeVerdict.damaged ? "დაზიანებულია" : "დაზიანება არ ჩანს"}
                    </span>
                  </div>

                  <div className="mt-2.5">
                    <div className="flex items-center justify-between text-[11px] font-medium text-ink/75">
                      <span>სანდოობა (ავტო-დაბრუნების ზღვარი ≥ 85%)</span>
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
                        style={{ width: `${Math.min(100, Math.round(activeVerdict.confidence * 100))}%` }}
                      />
                    </div>
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-ink/85">
                    {activeVerdict.reason}
                  </p>
                </div>
              )}

              {selected.status === "delivered" && (
                <div className="space-y-3 rounded-2xl border-2 border-ink bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-sm font-bold text-ink">
                      პრობლემის შეტყობინება
                    </h4>
                    {windowLeftMs !== null && (
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${
                          windowLeftMs > 0 ? "bg-lime text-ink" : "bg-danger/15 text-danger"
                        }`}
                      >
                        {windowLeftMs > 0 ? formatCountdown(windowLeftMs) : "ფანჯარა დაიხურა"}
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-ink/65">
                    ატვირთე მიწოდებული ნივთის ფოტო: Sonnet Vision შეადარებს კატალოგის სურათს და 85%+ სანდოობისას ავტომატურად დააბრუნებს თანხას.
                  </p>

                  <div className="space-y-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      className="block w-full cursor-pointer rounded-xl border border-dashed border-ink/30 bg-paper px-3 py-2 text-xs text-ink file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-ink file:px-3 file:py-1.5 file:font-display file:text-xs file:font-bold file:text-lime hover:border-ink"
                    />

                    <div className="grid grid-cols-2 gap-1.5">
                      {DEMO_PHOTOS.map((item) => (
                        <button
                          key={item.path}
                          type="button"
                          disabled={photoLoading || refundLoading !== null}
                          onClick={() => handleLoadDemoPhoto(item.path, item.name)}
                          className="rounded-lg border border-ink/15 bg-paper px-2 py-1.5 text-[11px] font-medium text-ink transition hover:border-ink hover:bg-lime/40 disabled:opacity-50"
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {photoLoading && (
                    <div className="h-32 animate-pulse rounded-xl bg-paper" />
                  )}

                  {photo && !photoLoading && (
                    <div className="overflow-hidden rounded-xl border border-ink/15 bg-paper">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.previewUrl}
                        alt={photo.name}
                        className="h-40 w-full object-cover"
                      />
                      <div className="flex items-center justify-between px-3 py-1.5 text-[11px] text-ink/65">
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
                    className="w-full rounded-xl bg-ink px-4 py-2.5 font-display text-xs font-bold text-lime transition hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {refundLoading === "photo"
                      ? "AI არბიტრი ამოწმებს ფოტოს..."
                      : "ფოტოს გაგზავნა და შეფასება"}
                  </button>

                  <div className="border-t border-ink/10 pt-2.5">
                    <button
                      type="button"
                      disabled={refundLoading !== null}
                      onClick={handleReportDamagedManual}
                      className="w-full rounded-xl border border-danger/50 bg-white px-4 py-2 font-display text-xs font-bold text-danger transition hover:bg-danger hover:text-white disabled:opacity-50"
                    >
                      {refundLoading === "manual"
                        ? "დამუშავება..."
                        : "ხელით დაზიანებულად მონიშვნა (Fallback)"}
                    </button>
                  </div>
                </div>
              )}

              {refundMessage && (
                <div className="rounded-xl border border-ink/20 bg-lime/45 px-3.5 py-2.5 text-xs font-semibold text-ink">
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
    </div>
  );
}
