"use client";

import Link from "next/link";
import { useLang } from "@/lib/lang";
import { ZekariMark } from "./ZekariMark";

type RouteKey = "shop" | "verify" | "redteam" | "disputes";

const NAV_ITEMS: { key: RouteKey; href: string }[] = [
  { key: "shop", href: "/" },
  { key: "verify", href: "/verify" },
  { key: "redteam", href: "/redteam" },
  { key: "disputes", href: "/disputes" },
];

export function SubpageHeader({ active }: { active: Exclude<RouteKey, "shop"> }) {
  const { lang, setLang, t } = useLang();

  return (
    <header className="border-b border-line bg-surface px-3 py-2.5 sm:px-5">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="grid size-8 shrink-0 place-items-center rounded-md bg-blush text-brand-ink">
              <ZekariMark size={20} />
            </div>
            <span className="text-base font-medium leading-none text-ink">
              {lang === "ka" ? "ზეკარი" : "Zekari"}
            </span>
          </Link>

          <nav aria-label="Zekari" className="flex flex-wrap items-center gap-1 text-xs font-semibold">
            {NAV_ITEMS.map((item) => {
              const isActive = item.key === active;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`rounded-md px-2.5 py-1 transition ${
                    isActive
                      ? "bg-recess text-ink"
                      : "text-secondary hover:bg-ink/5 hover:text-ink"
                  }`}
                >
                  {t.nav[item.key]}
                </Link>
              );
            })}
          </nav>
        </div>

        <div
          className="inline-flex items-center rounded-md border border-ink/20 bg-surface p-0.5 text-[11px] font-bold"
          role="group"
          aria-label={t.workspace.language}
        >
          <button
            type="button"
            lang="ka"
            aria-label="ქართული"
            aria-pressed={lang === "ka"}
            onClick={() => setLang("ka")}
            className={`rounded-md min-h-9 min-w-10 px-2 transition ${
              lang === "ka" ? "bg-ink text-inverse" : "text-muted hover:text-ink"
            }`}
          >
            ქარ
          </button>
          <button
            type="button"
            lang="en"
            aria-label="English"
            aria-pressed={lang === "en"}
            onClick={() => setLang("en")}
            className={`rounded-md min-h-9 min-w-10 px-2 transition ${
              lang === "en" ? "bg-ink text-inverse" : "text-muted hover:text-ink"
            }`}
          >
            EN
          </button>
        </div>
      </div>
    </header>
  );
}
