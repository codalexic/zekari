"use client";

import { useState } from "react";
import { CATEGORIES, SHOPS, type Category, type Mandate, type MandateParams, type Shop } from "@zekari/shared";
import { nextFridayLocalInput, SHOP_META } from "@/lib/format";
import { useLang } from "@/lib/lang";
import { shortAddress } from "@/lib/phantom";

export function MandateForm({
  walletAddress,
  initialMandate,
  onCancel,
  onSubmit,
  submitting,
  error,
}: {
  walletAddress: string | null;
  initialMandate?: Mandate;
  onCancel?: () => void;
  onSubmit: (params: MandateParams, signWithPhantom: boolean) => Promise<void>;
  submitting: boolean;
  error: string | null;
}) {
  const { t } = useLang();
  const [maxTotalGel, setMaxTotalGel] = useState(String((initialMandate?.max_total ?? 200000) / 100));
  const [maxPerTxGel, setMaxPerTxGel] = useState(String((initialMandate?.max_per_tx ?? 200000) / 100));
  const [thresholdGel, setThresholdGel] = useState(String((initialMandate?.approval_threshold ?? 150000) / 100));
  const [categories, setCategories] = useState<Category[]>(initialMandate?.categories ?? ["electronics"]);
  const [shops, setShops] = useState<Shop[]>(initialMandate?.shops ?? ["techhub", "saxli"]);
  const [expiresLocal, setExpiresLocal] = useState(() => {
    const expires = initialMandate ? new Date(initialMandate.expires_at) : null;
    if (!expires || expires.getTime() <= Date.now()) return nextFridayLocalInput();
    return new Date(expires.getTime() - expires.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  });
  const [task, setTask] = useState(initialMandate?.task ?? t.mandateForm.defaultIntent);
  const [localError, setLocalError] = useState<string | null>(null);

  function toggleCategory(cat: Category) {
    setCategories((prev) =>
      prev.includes(cat) ? (prev.length > 1 ? prev.filter((c) => c !== cat) : prev) : [...prev, cat],
    );
  }

  function toggleShop(shop: Shop) {
    setShops((prev) =>
      prev.includes(shop) ? (prev.length > 1 ? prev.filter((s) => s !== shop) : prev) : [...prev, shop],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);

    const maxTotal = Math.round(Number(maxTotalGel) * 100);
    const maxPerTx = Math.round(Number(maxPerTxGel) * 100);
    const threshold = Math.round(Number(thresholdGel) * 100);
    const expiresDate = new Date(expiresLocal);

    if (!Number.isFinite(maxTotal) || maxTotal <= 0) {
      setLocalError(t.mandateForm.errBudget);
      return;
    }
    if (!Number.isFinite(maxPerTx) || maxPerTx <= 0) {
      setLocalError(t.mandateForm.errPerTx);
      return;
    }
    if (!Number.isFinite(threshold) || threshold < 0) {
      setLocalError(t.mandateForm.errThreshold);
      return;
    }
    if (Number.isNaN(expiresDate.getTime()) || expiresDate.getTime() <= Date.now()) {
      setLocalError(t.mandateForm.errExpiry);
      return;
    }
    if (categories.length === 0 || shops.length === 0) {
      setLocalError(t.mandateForm.errSelection);
      return;
    }

    await onSubmit(
      {
        max_total: maxTotal,
        max_per_tx: maxPerTx,
        approval_threshold: threshold,
        categories,
        shops,
        expires_at: expiresDate.toISOString(),
        task: task.trim() || t.mandateForm.defaultIntent,
      },
      Boolean(walletAddress),
    );
  }

  const displayError = localError || error;

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      <div>
        <h3 className="font-display text-panel-title font-medium text-ink">{initialMandate ? t.workspace.editMandate : t.mandateForm.title}</h3>
        <p className="mt-0.5 text-xs text-muted">{initialMandate ? t.workspace.editHint : t.mandateForm.subtitle}</p>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <label className="block">
          <span className="text-[11px] font-semibold text-secondary">{t.mandateForm.budgetLabel}</span>
          <input
            type="number"
            min={0.01}
            step="0.01"
            value={maxTotalGel}
            onChange={(e) => setMaxTotalGel(e.target.value)}
            className="mt-1 w-full rounded-md border border-line-strong bg-recess px-3 py-2 font-display text-sm font-medium tabular-nums text-ink focus:border-ink focus:bg-surface"
          />
        </label>

        <label className="block">
          <span className="text-[11px] font-semibold text-secondary">{t.mandateForm.perTxLabel}</span>
          <input
            type="number"
            min={0.01}
            step="0.01"
            value={maxPerTxGel}
            onChange={(e) => setMaxPerTxGel(e.target.value)}
            className="mt-1 w-full rounded-md border border-line-strong bg-recess px-3 py-2 font-display text-sm font-medium tabular-nums text-ink focus:border-ink focus:bg-surface"
          />
        </label>
      </div>

      <label className="block">
        <span className="text-[11px] font-semibold text-secondary">{t.mandateForm.thresholdLabel}</span>
        <input
          type="number"
          min={0}
          step="0.01"
          value={thresholdGel}
          onChange={(e) => setThresholdGel(e.target.value)}
          className="mt-1 w-full rounded-md border border-line-strong bg-recess px-3 py-2 font-display text-sm font-medium tabular-nums text-ink focus:border-ink focus:bg-surface"
        />
        <span className="mt-1 block text-[10px] text-muted">{t.mandateForm.thresholdHint}</span>
      </label>

      <div>
        <span className="text-[11px] font-semibold text-secondary">{t.mandateForm.categoriesLabel}</span>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => {
            const active = categories.includes(cat);
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => toggleCategory(cat)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "border-ink bg-ink text-inverse"
                    : "border-ink/15 bg-paper text-secondary hover:border-ink/40"
                }`}
              >
                {t.categories[cat]}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <span className="text-[11px] font-semibold text-secondary">{t.mandateForm.shopsLabel}</span>
        <div className="mt-1.5 grid grid-cols-1 gap-1.5">
          {SHOPS.map((shop) => {
            const active = shops.includes(shop);
            const meta = SHOP_META[shop];
            return (
              <button
                key={shop}
                type="button"
                aria-pressed={active}
                onClick={() => toggleShop(shop)}
                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                  active
                    ? "border-ink bg-recess/45 text-ink"
                    : "border-ink/15 bg-paper text-muted hover:border-ink/40"
                }`}
              >
                <span className="font-semibold">{t.shops[shop]}</span>
                <span className="font-mono text-[10px] text-secondary">{meta.railLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      <label className="block">
        <span className="text-[11px] font-semibold text-secondary">{t.mandateForm.expiryLabel}</span>
        <input
          type="datetime-local"
          value={expiresLocal}
          onChange={(e) => setExpiresLocal(e.target.value)}
          className="mt-1 w-full rounded-md border border-line-strong bg-recess px-3 py-2 text-xs text-ink focus:border-ink focus:bg-surface"
        />
      </label>

      <label className="block">
        <span className="text-[11px] font-semibold text-secondary">{t.mandateForm.intentLabel}</span>
        <textarea
          rows={2}
          value={task}
          onChange={(e) => setTask(e.target.value)}
          className="mt-1 w-full resize-none rounded-md border border-line-strong bg-recess px-3 py-2 text-xs text-ink focus:border-ink focus:bg-surface"
        />
      </label>

      {displayError && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
          {displayError}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-md bg-ink px-4 py-2.5 font-display text-sm font-bold text-inverse transition hover:bg-ink/90 disabled:opacity-50"
      >
        {submitting
          ? t.mandateForm.signing
          : walletAddress
            ? t.mandateForm.signPhantomButton(shortAddress(walletAddress))
            : t.mandateForm.signButton}
      </button>
      {onCancel && (
        <button type="button" onClick={onCancel} className="w-full rounded-md border border-line-strong px-3 py-2 text-sm font-medium hover:bg-recess">
          {t.workspace.cancelEdit}
        </button>
      )}
    </form>
  );
}
