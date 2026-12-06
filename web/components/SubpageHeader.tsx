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
    <header className="utility-mast">
      <Link href="/" className="studio-brand">
        <span className="studio-brand-mark"><ZekariMark size={25} /></span>
        <strong>{lang === "ka" ? "ზეკარი" : "Zekari"}</strong>
      </Link>
      <nav aria-label={t.workspace.navigation} className="utility-links">
        {NAV_ITEMS.map((item) => (
          <Link key={item.key} href={item.href} aria-current={item.key === active ? "page" : undefined}>
            {t.nav[item.key]}
          </Link>
        ))}
      </nav>
      <div className="studio-language !border-0 !p-0">
        <div role="group" aria-label={t.workspace.language}>
          {(["ka", "en"] as const).map((choice) => (
            <button key={choice} type="button" lang={choice} aria-label={choice === "ka" ? "ქართული" : "English"}
              aria-pressed={lang === choice} onClick={() => setLang(choice)}>{choice === "ka" ? "ქარ" : "EN"}</button>
          ))}
        </div>
      </div>
    </header>
  );
}
