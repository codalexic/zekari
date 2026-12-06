"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Rail } from "@zekari/shared";
import { MOCK_CHAIN } from "@/lib/api";
import { formatLari } from "@/lib/format";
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

  return (
    <header className="relative z-30 shrink-0 border-b border-line bg-surface px-3 py-2.5 sm:px-5">
      <div className="mx-auto flex max-w-[1640px] flex-wrap items-center justify-between gap-3">
        {/* Logo + Nav */}
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-3">
            <div className="grid size-9 shrink-0 place-items-center rounded-md bg-blush text-brand-ink">
              <ZekariMark size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-medium leading-none text-ink">
                  {lang === "ka" ? "ზეკარი" : "Zekari"}
                </h1>
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-display text-[10px] font-bold ${
                    MOCK_CHAIN ? "border-ink/15 bg-recess text-ink" : "border-ink bg-ink text-inverse"
                  }`}
                  title={MOCK_CHAIN ? t.topBar.devnetMockTooltip : t.topBar.solanaDevnetTooltip}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-md ${
                      MOCK_CHAIN ? "bg-ink" : "bg-secondary"
                    }`}
                  />
                  {MOCK_CHAIN ? t.topBar.devnetMock : t.topBar.solanaDevnet}
                </span>
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 text-[11px] font-semibold text-secondary md:flex">
            <Link
              href="/verify"
              className="rounded-lg px-2 py-1 transition hover:bg-ink/5 hover:text-ink"
            >
              {t.nav.verify}
            </Link>
            <Link
              href="/redteam"
              className="rounded-lg px-2 py-1 transition hover:bg-ink/5 hover:text-ink"
            >
              {t.nav.redteam}
            </Link>
            <Link
              href="/disputes"
              className="rounded-lg px-2 py-1 transition hover:bg-ink/5 hover:text-ink"
            >
              {t.nav.disputes}
            </Link>
          </nav>
        </div>

        {/* Right indicators & actions */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {remaining !== undefined && (
            <span className="rounded-full border border-line bg-recess px-2.5 py-1 font-medium tabular-nums text-ink lg:hidden">
              {formatLari(remaining)} <span className="text-secondary">{t.mandateCard.remaining}</span>
            </span>
          )}
          <button
            type="button"
            onClick={onTogglePause}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-line-strong px-2.5 font-medium hover:bg-recess"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={paused ? "M5 3.5 12 8l-7 4.5z" : "M6 3.5v9m4-9v9"} />
            </svg>
            {paused ? t.workspace.resume : t.workspace.pause}
          </button>
          {/* Rail indicator */}
          <div
            className="hidden items-center gap-1 rounded-md border border-ink/15 bg-surface p-0.5 text-[11px] 2xl:flex"
            aria-label={t.topBar.railsAria}
          >
            <span
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-0.5 font-medium transition ${
                activeRail === "solana-escrow" ? "bg-ink text-inverse" : "text-secondary"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-md ${
                  activeRail === "solana-escrow" ? "bg-secondary" : "bg-secondary/70"
                }`}
              />
              Solana Escrow
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-0.5 font-medium transition ${
                activeRail === "tbc-sandbox" ? "bg-ink text-inverse" : "text-secondary"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-md ${
                  activeRail === "tbc-sandbox" ? "bg-warning" : "bg-ink/30"
                }`}
              />
              TBC Rail
            </span>
          </div>

          {/* Language toggle (Georgian-first / English) */}
          <div
            className="inline-flex items-center rounded-md border border-ink/20 bg-surface p-0.5 text-[11px] font-bold"
            role="group"
            aria-label="Language"
          >
            <button
              type="button"
              onClick={() => setLang("ka")}
              className={`rounded-md px-2 py-0.5 transition ${
                lang === "ka" ? "bg-ink text-inverse" : "text-muted hover:text-ink"
              }`}
            >
              ქარ
            </button>
            <button
              type="button"
              onClick={() => setLang("en")}
              className={`rounded-md px-2 py-0.5 transition ${
                lang === "en" ? "bg-ink text-inverse" : "text-muted hover:text-ink"
              }`}
            >
              EN
            </button>
          </div>

          {/* Orders drawer trigger */}
          <button
            type="button"
            onClick={onOpenOrders}
            className="inline-flex items-center gap-1.5 rounded-md border border-ink/20 bg-surface px-3 py-1 text-[11px] font-semibold text-ink transition hover:border-ink hover:bg-recess/40"
          >
            <span>{t.topBar.orders}</span>
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-ink px-1 font-mono text-[10px] font-bold text-inverse">
              {ordersCount}
            </span>
          </button>

          {/* Demo panel trigger */}
          <button
            type="button"
            onClick={onToggleDemo}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1 text-[11px] font-semibold transition ${
              demoOpen
                ? "border-ink bg-ink text-inverse"
                : "border-ink/20 bg-surface text-secondary hover:border-ink"
            }`}
            title={t.topBar.demoShortcutTitle}
          >
            <kbd className="rounded bg-ink/10 px-1 font-mono text-[10px] font-bold">D</kbd>
            <span>{t.topBar.demo}</span>
          </button>

          {/* Phantom wallet connect */}
          {walletAddress ? (
            <div className="inline-flex items-center gap-1.5 rounded-md border border-ink bg-ink py-0.5 pl-2.5 pr-1 text-[11px] font-semibold text-inverse">
              <span className="h-2 w-2 rounded-md bg-secondary" />
              <span className="font-mono">{shortAddress(walletAddress)}</span>
              <button
                type="button"
                onClick={handleDisconnect}
                title={t.topBar.disconnectTitle}
                className="ml-0.5 inline-flex h-5 w-5 items-center justify-center rounded-md bg-paper/15 text-[10px] text-paper transition hover:bg-danger hover:text-on-danger"
              >
                ✕
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={connecting}
              onClick={handleConnect}
              className="inline-flex items-center gap-1.5 rounded-md border border-ink bg-ink px-3 py-1 font-display text-[11px] font-bold text-inverse transition hover:bg-ink/90 disabled:opacity-60"
              title={hasPhantom ? t.topBar.phantomTooltipInstalled : t.topBar.phantomTooltipMissing}
            >
              <span className="h-1.5 w-1.5 rounded-md bg-recess" />
              <span>{connecting ? t.topBar.connecting : t.topBar.connectPhantom}</span>
            </button>
          )}
        </div>
      </div>

      {walletError && (
        <div className="mx-auto mt-2 flex max-w-[1640px] items-center justify-between gap-2 rounded-xl border border-warning bg-warning/15 px-3 py-1.5 text-[11px] text-ink">
          <span>
            {walletError}{" "}
            <a
              href="https://phantom.app/"
              target="_blank"
              rel="noreferrer"
              className="font-semibold underline"
            >
              phantom.app ↗
            </a>
          </span>
          <button
            type="button"
            onClick={() => setWalletError(null)}
            className="font-bold text-secondary hover:text-ink"
          >
            ✕
          </button>
        </div>
      )}
    </header>
  );
}
