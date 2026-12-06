"use client";

import { useState } from "react";
import { CATEGORIES, SHOPS, type Category, type Mandate, type MandateParams, type Shop } from "@zekari/shared";
import { nextFridayLocalInput, SHOP_META } from "@/lib/format";
import { useLang } from "@/lib/lang";

export function MandateForm({
  initialMandate,
  onCancel,
  onSubmit,
  submitting,
  error,
}: {
  initialMandate?: Mandate;
  onCancel?: () => void;
  onSubmit: (params: MandateParams) => Promise<void>;
  submitting: boolean;
  error: string | null;
}) {
  const { t } = useLang();
  // a new mandate starts from the demo values (PLAN §6): 2000 ₾ budget and per order, approval above 1500 ₾
  const [maxTotalGel, setMaxTotalGel] = useState(initialMandate ? String(initialMandate.max_total / 100) : "2000");
  const [maxPerTxGel, setMaxPerTxGel] = useState(initialMandate ? String(initialMandate.max_per_tx / 100) : "2000");
  const [thresholdGel, setThresholdGel] = useState(initialMandate ? String(initialMandate.approval_threshold / 100) : "1500");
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
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  }

  function toggleShop(shop: Shop) {
    setShops((prev) =>
      prev.includes(shop) ? prev.filter((s) => s !== shop) : [...prev, shop],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);

    const maxTotal = Math.round(Number(maxTotalGel) * 100);
    const maxPerTx = Math.round(Number(maxPerTxGel) * 100);
    const threshold = Math.round(Number(thresholdGel) * 100);
    const expiresDate = new Date(expiresLocal);

    if (!Number.isSafeInteger(maxTotal) || maxTotal <= 0) {
      setLocalError(t.mandateForm.errBudget);
      return;
    }
    if (!Number.isSafeInteger(maxPerTx) || maxPerTx <= 0) {
      setLocalError(t.mandateForm.errPerTx);
      return;
    }
    if (maxPerTx > maxTotal) {
      setLocalError(t.mandateForm.errPerTxOverBudget);
      return;
    }
    if (!thresholdGel.trim() || !Number.isSafeInteger(threshold) || threshold < 0) {
      setLocalError(t.mandateForm.errThreshold);
      return;
    }
    if (threshold > maxPerTx) {
      setLocalError(t.mandateForm.errThresholdOverPerTx);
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

    await onSubmit({
      max_total: maxTotal,
      max_per_tx: maxPerTx,
      approval_threshold: threshold,
      categories,
      shops,
      expires_at: expiresDate.toISOString(),
      task: task.trim(),
    });
  }

  const displayError = localError || error;

  return (
    <form onSubmit={handleSubmit} aria-busy={submitting} className="limits-surface limits-form">
      <div>
        <h2 className="text-card-title font-medium">{initialMandate ? t.workspace.editMandate : t.mandateForm.title}</h2>
        {initialMandate && <p className="mt-1 text-sm text-secondary">{t.workspace.editHint}</p>}
      </div>
      <fieldset disabled={submitting} className="min-w-0">
        <div className="limits-money-fields">
          <label>
            <span>{t.mandateForm.budgetLabel}</span>
            <input type="number" required min={0.01} step="0.01" inputMode="decimal"
              value={maxTotalGel} onChange={(event) => setMaxTotalGel(event.target.value)} />
          </label>
          <label>
            <span>{t.mandateForm.perTxLabel}</span>
            <input type="number" required min={0.01} step="0.01" inputMode="decimal"
              value={maxPerTxGel} onChange={(event) => setMaxPerTxGel(event.target.value)} />
          </label>
          <label>
            <span>{t.mandateForm.thresholdLabel}</span>
            <input type="number" required min={0} step="0.01" inputMode="decimal"
              value={thresholdGel} onChange={(event) => setThresholdGel(event.target.value)} />
          </label>
        </div>
        <p className="text-sm text-secondary">{t.mandateForm.thresholdHint}</p>
        <div className="limits-choices">
          <fieldset>
            <legend>{t.mandateForm.categoriesLabel}</legend>
            <div className="limits-choice-wrap">
              {CATEGORIES.map((category) => (
                <label key={category} className="limits-choice">
                  <input type="checkbox" checked={categories.includes(category)} onChange={() => toggleCategory(category)} />
                  <span>{t.categories[category]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>{t.mandateForm.shopsLabel}</legend>
            <div className="limits-choice-wrap">
              {SHOPS.map((shop) => (
                <label key={shop} className="limits-choice">
                  <input type="checkbox" checked={shops.includes(shop)} onChange={() => toggleShop(shop)} />
                  <span>{t.shops[shop]}<small>{SHOP_META[shop].railLabel}</small></span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="limits-scheduling">
          <label>
            <span>{t.mandateForm.expiryLabel}</span>
            <input type="datetime-local" required value={expiresLocal} onChange={(event) => setExpiresLocal(event.target.value)} />
          </label>
          <label>
            <span>{t.mandateForm.intentLabel}</span>
            <textarea rows={2} value={task} onChange={(event) => setTask(event.target.value)} />
          </label>
        </div>
      </fieldset>
      {displayError && <p role="alert" className="studio-message">{displayError}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        {onCancel && <button type="button" disabled={submitting} onClick={onCancel} className="studio-secondary">{t.workspace.cancelEdit}</button>}
        <button type="submit" disabled={submitting} className="studio-primary">{submitting ? t.mandateForm.signing : t.mandateForm.signButton}</button>
      </div>
    </form>
  );
}
