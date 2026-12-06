"use client";

import { useEffect, useState } from "react";
import type { Rail } from "@zekari/shared";
import { MOCK_CHAIN } from "@/lib/api";
import {
  connectPhantom,
  disconnectPhantom,
  getPhantomProvider,
  shortAddress,
  type PhantomPublicKey,
} from "@/lib/phantom";

export function TopBar({
  activeRail,
  ordersCount,
  demoOpen,
  walletAddress,
  onWalletChange,
  onOpenOrders,
  onToggleDemo,
}: {
  activeRail: Rail | null;
  ordersCount: number;
  demoOpen: boolean;
  walletAddress: string | null;
  onWalletChange: (address: string | null) => void;
  onOpenOrders: () => void;
  onToggleDemo: () => void;
}) {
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
      // Silent reconnect if already trusted
      connectPhantom(true)
        .then((addr) => onWalletChange(addr))
        .catch(() => {
          // Not trusted yet; wait for explicit user click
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
      setWalletError("Phantom გაფართოება ვერ მოიძებნა (phantom.app · Devnet)");
      return;
    }
    setHasPhantom(true);
    setConnecting(true);
    try {
      const addr = await connectPhantom(false);
      onWalletChange(addr);
    } catch (err) {
      setWalletError(err instanceof Error ? err.message : "Phantom-თან დაკავშირება ვერ მოხერხდა");
    } finally {
      setConnecting(false);
    }
  }

  async function handleDisconnect() {
    setWalletError(null);
    try {
      await disconnectPhantom();
    } catch {
      // ignore provider disconnect failure
    }
    onWalletChange(null);
  }

  return (
    <header className="sticky top-0 z-30 border-b border-ink/15 bg-paper/95 px-4 py-2.5 backdrop-blur-sm sm:px-6">
      <div className="mx-auto flex max-w-[1640px] flex-wrap items-center justify-between gap-3">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-ink text-lime shadow-sm">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path
                d="M12 2.5L4.5 5.5V11.2C4.5 16.2 7.7 20.6 12 22C16.3 20.6 19.5 16.2 19.5 11.2V5.5L12 2.5Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M8.5 8.8H15.5L8.8 15.2H15.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-base font-bold leading-none tracking-tight text-ink">
                Zekari
              </h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide ${
                  MOCK_CHAIN
                    ? "border-ink/15 bg-lime text-ink"
                    : "border-ink bg-ink text-lime"
                }`}
                title={
                  MOCK_CHAIN
                    ? "ლოკალური იმიტაცია (MOCK_CHAIN=true)"
                    : "Solana Devnet (mGEL)"
                }
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    MOCK_CHAIN ? "bg-ink" : "bg-lime-strong"
                  }`}
                />
                {MOCK_CHAIN ? "Devnet · Mock" : "Solana Devnet"}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-ink/60">
              სავაჭრო აგენტი · Zekari Shield
            </p>
          </div>
        </div>

        {/* Center/Right indicators & actions */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Rail indicator */}
          <div
            className="hidden items-center gap-1 rounded-full border border-ink/15 bg-white p-0.5 text-[11px] md:flex"
            aria-label="გადახდის რელსები"
          >
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium transition ${
                activeRail === "solana-escrow"
                  ? "bg-ink text-lime"
                  : "text-ink/70"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  activeRail === "solana-escrow" ? "bg-lime-strong" : "bg-lime-strong/70"
                }`}
              />
              Solana Escrow
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium transition ${
                activeRail === "tbc-sandbox"
                  ? "bg-ink text-lime"
                  : "text-ink/70"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  activeRail === "tbc-sandbox" ? "bg-warning" : "bg-ink/30"
                }`}
              />
              TBC Rail
            </span>
          </div>

          {/* Orders drawer trigger */}
          <button
            type="button"
            onClick={onOpenOrders}
            className="inline-flex items-center gap-1.5 rounded-full border border-ink/20 bg-white px-3 py-1 text-[11px] font-semibold text-ink transition hover:border-ink hover:bg-lime/40"
          >
            <span>შეკვეთები</span>
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-ink px-1 font-mono text-[10px] font-bold text-lime">
              {ordersCount}
            </span>
          </button>

          {/* Demo panel trigger */}
          <button
            type="button"
            onClick={onToggleDemo}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
              demoOpen
                ? "border-ink bg-ink text-lime"
                : "border-ink/20 bg-white text-ink/80 hover:border-ink"
            }`}
            title="დააჭირე D კლავიშს"
          >
            <kbd className="rounded bg-ink/10 px-1 font-mono text-[10px] font-bold">D</kbd>
            <span>დემო</span>
          </button>

          {/* Phantom wallet connect */}
          {walletAddress ? (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-ink bg-ink py-0.5 pl-2.5 pr-1 text-[11px] font-semibold text-lime">
              <span className="h-2 w-2 rounded-full bg-lime-strong" />
              <span className="font-mono">{shortAddress(walletAddress)}</span>
              <button
                type="button"
                onClick={handleDisconnect}
                title="Phantom-ის გათიშვა"
                className="ml-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-paper/15 text-[10px] text-paper transition hover:bg-danger hover:text-white"
              >
                ✕
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={connecting}
              onClick={handleConnect}
              className="inline-flex items-center gap-1.5 rounded-full border border-ink bg-ink px-3 py-1 font-display text-[11px] font-bold text-lime transition hover:bg-ink/90 disabled:opacity-60"
              title={
                hasPhantom
                  ? "დააკავშირე Phantom საფულე (Devnet)"
                  : "დააყენე Phantom გაფართოება ან გამოიყენე DEMO_OWNER"
              }
            >
              <span className="h-1.5 w-1.5 rounded-full bg-lime" />
              <span>{connecting ? "კავშირი..." : "Phantom დაკავშირება"}</span>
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
            className="font-bold text-ink/70 hover:text-ink"
          >
            ✕
          </button>
        </div>
      )}
    </header>
  );
}
