"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Rail } from "@zekari/shared";
import { MOCK_CHAIN } from "@/lib/api";
import { formatLari } from "@/lib/format";
import { WorkspaceIcon } from "./WorkspaceIcon";
import { ZekariMark } from "./ZekariMark";
import { useLang } from "@/lib/lang";
import {
  connectPhantom,
  disconnectPhantom,
  getPhantomProvider,
  shortAddress,
  type PhantomPublicKey,
} from "@/lib/phantom";

export function TopBar({
  activeRail,
  remaining,
  paused,
  onTogglePause,
  ordersCount,
  demoOpen,
  walletAddress,
  onWalletChange,
  onOpenOrders,
  onToggleDemo,
}: {
  activeRail: Rail | null;
  remaining?: number;
  paused: boolean;
  onTogglePause: () => void;
  ordersCount: number;
  demoOpen: boolean;
  walletAddress: string | null;
  onWalletChange: (address: string | null) => void;
  onOpenOrders: () => void;
  onToggleDemo: () => void;
}) {
  const { lang, setLang, t } = useLang();
  const [hasPhantom, setHasPhantom] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      const menu = menuRef.current;
      if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
    }

    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);

  function closeMenu() {
    const menu = menuRef.current;
    if (!menu?.open) return;
    menu.open = false;
    menu.querySelector("summary")?.focus();

  }

  useEffect(() => {
    const provider = getPhantomProvider();
    setHasPhantom(Boolean(provider));
    if (!provider) return;

    if (provider.isConnected && provider.publicKey) {
      onWalletChange(provider.publicKey.toBase58());
    } else {
      connectPhantom(true)
        .then((addr) => onWalletChange(addr))
        .catch(() => {
          // Wait for explicit click
        });
    }

    const handleDisconnect = () => onWalletChange(null);
    const handleAccountChanged = (nextKey: unknown) => {
      const pk = nextKey as PhantomPublicKey | null | undefined;
      onWalletChange(pk ? pk.toBase58() : null);
    };

    provider.on?.("disconnect", handleDisconnect);
    provider.on?.("accountChanged", handleAccountChanged);
    return () => {
      provider.off?.("disconnect", handleDisconnect);
      provider.off?.("accountChanged", handleAccountChanged);
      provider.removeListener?.("disconnect", handleDisconnect);
      provider.removeListener?.("accountChanged", handleAccountChanged);
    };
  }, [onWalletChange]);

  async function handleConnect() {
    setWalletError(null);
    const provider = getPhantomProvider();
    if (!provider) {
      setHasPhantom(false);
      setWalletError(t.topBar.phantomMissing);
      return;
    }
    setHasPhantom(true);
    setConnecting(true);
    try {
      const addr = await connectPhantom(false);
      onWalletChange(addr);
    } catch (err) {
      setWalletError(err instanceof Error ? err.message : t.topBar.phantomConnectFailed);
    } finally {
      setConnecting(false);
    }
  }

  async function handleDisconnect() {
    setWalletError(null);
    try {
      await disconnectPhantom();
    } catch {
      // ignore
    }
    onWalletChange(null);
  }

  const navLinks = [
    { href: "/verify", label: t.nav.verify },
    { href: "/disputes", label: t.nav.disputes },
    { href: "/redteam", label: t.nav.redteam },
  ];
  const pauseLabel = paused ? t.workspace.resume : t.workspace.pause;
  const environment = MOCK_CHAIN ? t.topBar.devnetMock : t.topBar.solanaDevnet;
  const walletAction = walletAddress ? t.topBar.disconnectTitle : connecting ? t.topBar.connecting : t.topBar.connectPhantom;

  return (
    <header className="relative z-30 shrink-0 border-b border-line bg-surface">
      <div className="mx-auto flex h-[68px] max-w-[1620px] items-center justify-between gap-3 px-[var(--workspace-gutter)]">
        <div className="flex min-w-0 items-center gap-7">
          <Link href="/" className="flex shrink-0 items-center gap-2.5 rounded-md" aria-current="page">
            <span className="grid size-9 place-items-center rounded-md bg-blush text-brand-ink">
              <ZekariMark size={24} />
            </span>
            <div>
              <h1 className="text-xl font-medium leading-none">{lang === "ka" ? "ზეკარი" : "Zekari"}</h1>
              <p className="mt-1 text-[11px] font-medium leading-none text-secondary">{environment}</p>
            </div>
          </Link>
          <nav aria-label={t.workspace.navigation} className="hidden items-center gap-1 lg:flex">
            {navLinks.slice(0, 2).map(({ href, label }) => (
              <Link key={href} href={href} className="ui-button ui-quiet">{label}</Link>
            ))}
          </nav>
        </div>

        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          {remaining !== undefined && (
            <span
              title={t.mandateCard.remaining}
              aria-label={t.mandateCard.remaining + ": " + formatLari(remaining)}
              className="max-w-[7rem] truncate rounded-full bg-recess px-2.5 py-1.5 text-xs font-medium tabular-nums sm:max-w-none lg:hidden"
            >
              {formatLari(remaining)}
            </span>
          )}
          <button
            type="button"
            onClick={onTogglePause}
            title={pauseLabel}
            aria-label={pauseLabel}
            aria-controls="workspace-gate"
            className="ui-button ui-quiet min-w-10 !p-2 sm:!px-3"
          >
            <WorkspaceIcon name={paused ? "play" : "pause"} size={18} />
            <span className="hidden sm:block">{pauseLabel}</span>
          </button>
          <button type="button" onClick={onOpenOrders} className="ui-button ui-quiet hidden lg:inline-flex">
            <WorkspaceIcon name="receipts" size={17} />
            {t.topBar.orders}
            {ordersCount > 0 && <span className="text-xs tabular-nums text-muted">{ordersCount}</span>}
          </button>
          {!MOCK_CHAIN && (
            <button
              type="button"
              disabled={connecting}
              onClick={walletAddress ? handleDisconnect : handleConnect}
              title={walletAddress ? t.topBar.disconnectTitle : hasPhantom ? t.topBar.phantomTooltipInstalled : t.topBar.phantomTooltipMissing}
              aria-label={walletAction}
              className="ui-button ui-outline hidden lg:inline-flex"
            >
              {walletAddress ? <span className="font-mono text-xs">{shortAddress(walletAddress)}</span> : walletAction}
            </button>
          )}

          <details
            ref={menuRef}
            className="workspace-menu relative"
            onKeyDown={(event) => {
              if (event.key !== "Escape" || !menuRef.current?.open) return;
              event.stopPropagation();
              closeMenu();
            }}
          >
            <summary className="ui-button ui-quiet min-w-10 cursor-pointer list-none !p-2" aria-label={t.workspace.more}>
              <WorkspaceIcon name="more" />
            </summary>
            <div className="workspace-popover absolute right-0 top-[calc(100%+0.625rem)] w-[min(19rem,calc(100vw-2.25rem))] rounded-xl border border-line bg-surface p-2">
              {activeRail && (
                <p className="px-3 pb-2 pt-1.5 text-xs leading-relaxed text-secondary">
                  {t.topBar.railsAria} · {activeRail === "solana-escrow" ? "Solana Escrow" : "TBC Sandbox"}
                </p>
              )}
              <div className="space-y-0.5 border-y border-line py-1.5">
                {navLinks.map(({ href, label }, index) => (
                  <Link key={href} href={href} onClick={closeMenu} className={"ui-button ui-quiet w-full !justify-start " + (index < 2 ? "lg:hidden" : "")}>
                    {label}
                  </Link>
                ))}
                <button
                  type="button"
                  onClick={() => { closeMenu(); onOpenOrders(); }}
                  className="ui-button ui-quiet w-full !justify-start lg:hidden"
                >
                  {t.topBar.orders}
                  {ordersCount > 0 && <span className="text-xs tabular-nums text-muted">{ordersCount}</span>}
                </button>
                <button
                  type="button"
                  disabled={connecting}
                  onClick={() => { closeMenu(); void (walletAddress ? handleDisconnect() : handleConnect()); }}
                  className={"ui-button ui-quiet w-full !justify-start " + (MOCK_CHAIN ? "" : "lg:hidden")}
                >
                  {walletAction}
                </button>
                <button
                  type="button"
                  onClick={() => { closeMenu(); onToggleDemo(); }}
                  aria-pressed={demoOpen}
                  className="ui-button ui-quiet w-full !justify-between"
                  title={t.topBar.demoShortcutTitle}
                >
                  {t.topBar.demo}
                  <kbd className="rounded border border-line px-1.5 py-0.5 text-xs">D</kbd>
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 pt-2 text-sm">
                <span>{t.workspace.language}</span>
                <div className="inline-flex gap-0.5 rounded-md bg-recess p-0.5" role="group" aria-label={t.workspace.language}>
                  {(["ka", "en"] as const).map((choice) => (
                    <button
                      key={choice}
                      type="button"
                      lang={choice}
                      aria-label={choice === "ka" ? "ქართული" : "English"}
                      aria-pressed={lang === choice}
                      onClick={() => setLang(choice)}
                      className="min-h-8 min-w-9 rounded px-2 text-xs font-semibold text-secondary transition-colors aria-pressed:bg-ink aria-pressed:text-inverse"
                    >
                      {choice === "ka" ? "ქარ" : "EN"}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </details>
        </div>
      </div>

      {walletError && (
        <div role="status" className="mx-auto flex max-w-[1620px] items-center justify-between gap-4 border-t border-line px-[var(--workspace-gutter)] py-2 text-sm text-secondary">
          <span>
            {walletError}{" "}
            <a href="https://phantom.app/" target="_blank" rel="noreferrer" className="font-medium text-ink underline underline-offset-2">
              phantom.app ↗
            </a>
          </span>
          <button type="button" onClick={() => setWalletError(null)} aria-label={t.drawer.close} className="ui-button ui-quiet !p-2">
            <WorkspaceIcon name="close" size={18} />
          </button>
        </div>
      )}
    </header>
  );
}
