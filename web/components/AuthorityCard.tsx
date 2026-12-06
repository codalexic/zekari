import { useId } from "react";
import type { Mandate } from "@zekari/shared";
import { formatLari } from "@/lib/format";
import { useLang } from "@/lib/lang";
import { WorkspaceIcon } from "./WorkspaceIcon";

export function AuthorityCard({
  mandate, state, onOpen,
}: {
  mandate: Mandate | null;
  state: "ready" | "loading" | "unavailable";
  onOpen: () => void;
}) {
  const { t } = useLang();
  const id = useId();
  const active = Boolean(mandate && !mandate.revoked && Date.parse(mandate.expires_at) > Date.now());
  const percent = mandate?.max_total ? Math.min(100, Math.max(0, mandate.remaining / mandate.max_total * 100)) : 0;

  return (
    <section className="authority-card" data-authorized={active || undefined} aria-label={t.studio.limitTitle}>
      <svg className="authority-lens" viewBox="0 0 244 232" fill="none" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={id + "-body"} x1="53" x2="172" y1="18" y2="217" gradientUnits="userSpaceOnUse">
            <stop stopColor="#dae7dd" stopOpacity=".92" />
            <stop offset=".31" stopColor="#718e7e" stopOpacity=".72" />
            <stop offset=".61" stopColor="#263c32" stopOpacity=".55" />
            <stop offset="1" stopColor="#a8b9a9" stopOpacity=".65" />
          </linearGradient>
          <linearGradient id={id + "-edge"} x1="55" x2="171" y1="21" y2="207" gradientUnits="userSpaceOnUse">
            <stop stopColor="#fbf6f0" stopOpacity=".96" />
            <stop offset=".32" stopColor="#b7cbba" stopOpacity=".7" />
            <stop offset=".57" stopColor="#729689" stopOpacity=".16" />
            <stop offset="1" stopColor="#efd9df" stopOpacity=".82" />
          </linearGradient>
          <linearGradient id={id + "-through"} x1="6" x2="238" y1="132" y2="89" gradientUnits="userSpaceOnUse">
            <stop stopColor="#c6d6ca" stopOpacity="0" />
            <stop offset=".44" stopColor="#d5e6d6" stopOpacity=".62" />
            <stop offset="1" stopColor="#ebced8" stopOpacity=".12" />
          </linearGradient>
        </defs>
        <path d="M18 132H57c17 0 26-22 43-22h53c19 0 29-17 49-17h37" stroke={"url(#" + id + "-through)"} strokeWidth="1.2" />
        <path d="M51 150V80c0-34 19-51 44-51 20 0 28 13 37 13 11 0 11-9 25-9 27 0 44 22 44 52v64c0 34-20 53-47 53-14 0-19-10-33-10-14 0-24 10-39 10-23 0-31-19-31-52Z" fill="#182c24" stroke="#95b0a0" strokeOpacity=".44" strokeWidth="1.2" />
        <path d="M42 146V74c0-34 20-53 45-53 20 0 28 13 38 13 10 0 12-9 26-9 26 0 43 22 43 51v68c0 33-20 53-46 53-14 0-20-11-34-11s-23 11-39 11c-23 0-33-20-33-51Z" fill={"url(#" + id + "-body)"} stroke={"url(#" + id + "-edge)"} strokeWidth="1.6" />
        <path d="M49 78c0-32 18-50 40-50 20 0 29 13 39 13" stroke="#f8f7ee" strokeOpacity=".74" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M187 128v15c0 28-16 46-37 46-12 0-18-9-31-9" stroke="#f6dbe3" strokeOpacity=".52" strokeWidth="2" strokeLinecap="round" />
        <path d="M43 132h14c14 0 23-16 39-16h49c19 0 26-20 48-20" stroke="#e3eee0" strokeOpacity=".55" strokeWidth="1.45" />
        <path d="M43 135h13c14 0 23-16 39-16h49c19 0 26-20 49-20" stroke="#161f1a" strokeOpacity=".26" strokeWidth="1.3" />
        <path d="M63 156c14 0 20-36 30-36 9 0 12 22 22 22h8c9 0 14-13 21-13 9 0 13 27 23 27" stroke="#edf1e7" strokeOpacity=".87" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M63 173h104" stroke="#e3ede0" strokeOpacity=".62" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
      <div className="authority-body">
        <p className="authority-label">{t.studio.remaining}</p>
        {active && mandate ? (
          <>
            <p className="authority-amount">{formatLari(mandate.remaining)}</p>
            <div className="authority-meter" role="meter" aria-label={t.studio.remaining}
              aria-valuemin={0} aria-valuemax={Math.max(1, mandate.max_total)} aria-valuenow={Math.max(0, Math.min(mandate.max_total, mandate.remaining))}
              aria-valuetext={formatLari(mandate.remaining)}>
              <span style={{ width: percent + "%" }} />
            </div>
          </>
        ) : <p className="authority-state">{state === "unavailable" ? t.studio.limitsUnavailable : state === "loading" ? t.workspace.loadingMandate : mandate?.revoked ? t.mandateCard.statusRevoked : mandate ? t.mandateCard.statusExpired : t.studio.setLimits}</p>}
        <button type="button" className="authority-link" onClick={onOpen}>
          {active ? t.studio.viewLimits : t.studio.limits}
          <WorkspaceIcon name="arrow" size={16} />
        </button>
      </div>
    </section>
  );
}
