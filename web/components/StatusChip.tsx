import type { AuditEntry } from "@zekari/shared";
import { useLang } from "@/lib/lang";

type Decision = AuditEntry["decision"];

const styles = {
  allow: "bg-approved-tint text-approved",
  block: "bg-danger-tint text-danger",
  approval: "bg-warning-tint text-warning",
  info: "bg-recess text-secondary",
} satisfies Record<Decision, string>;

export function StatusChip({ decision }: { decision: Decision }) {
  const { lang, t } = useLang();

  return (
    <span lang={lang} className={'inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ' + styles[decision]}>
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        {decision === "allow" && <>
          <circle cx="8" cy="8" r="7" fill="currentColor" />
          <path d="m4.5 8 2.3 2.3L11.5 5.6" stroke="rgb(var(--approved-tint))" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </>}
        {decision === "block" && <>
          <rect x="1" y="1" width="14" height="14" rx="2" fill="currentColor" />
          <path d="m5 5 6 6m0-6-6 6" stroke="rgb(var(--danger-tint))" strokeWidth="1.4" strokeLinecap="round" />
        </>}
        {decision === "approval" && <>
          <circle cx="8" cy="8" r="6.3" stroke="currentColor" strokeWidth="1.4" />
          <path d="M6.4 5.5v5m3.2-5v5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </>}
        {decision === "info" && (
          <path d="M8 7.2v4M8 4.7h.01M14.5 8a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        )}
      </svg>
      {t.decisions[decision]}
    </span>
  );
}
