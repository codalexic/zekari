"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MOCK_CHAIN } from "@/lib/api";
import { WorkspaceIcon } from "./WorkspaceIcon";
import { ZekariMark } from "./ZekariMark";
import { useLang } from "@/lib/lang";
import { workspaceViews, type WorkspaceView } from "@/lib/workspace-view";
import {
  connectPhantom,
  disconnectPhantom,
  getPhantomProvider,
  shortAddress,
  type PhantomPublicKey,
} from "@/lib/phantom";

const viewIcons = { shop: "search", approvals: "approval", orders: "receipts", limits: "slider" } as const;

export function TopBar({
  view,
  onNavigate,
  pendingCount,
  paused,
  onTogglePause,
  walletAddress,
  onWalletChange,
  demoOpen,
  onToggleDemo,
}: {
  view: WorkspaceView;
  onNavigate: (view: WorkspaceView) => void;
  pendingCount: number;
  paused: boolean;
  onTogglePause: () => void;
  walletAddress: string | null;
  onWalletChange: (address: string | null) => void;
  demoOpen: boolean;
  onToggleDemo: () => void;
}) {
  const { lang, setLang, t } = useLang();
  const [connecting, setConnecting] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDetailsElement>(null);
  const opticRef = useRef<HTMLSpanElement>(null);
  const previousView = useRef(view);

  useEffect(() => {
    const previous = previousView.current;
    previousView.current = view;
    const optic = opticRef.current;
    if (previous === view || !optic || typeof optic.animate !== "function" ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const distance = Math.abs(workspaceViews.indexOf(previous) - workspaceViews.indexOf(view));
    const currentShape = window.getComputedStyle(optic).transform;
    optic.getAnimations().forEach((animation) => animation.cancel());
    optic.animate([
      { transform: currentShape, offset: 0 },
      { transform: "scale(" + (1.105 + distance * .027) + ", .91)", offset: .24 },
      { transform: "scale(.978, 1.027)", offset: .68 },
      { transform: "scale(1, 1)", offset: 1 },
    ], { duration: 455, easing: "cubic-bezier(.22,.72,.25,1)" });
  }, [view]);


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
      setWalletError(t.topBar.phantomMissing);
      return;
    }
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
  const environment = MOCK_CHAIN ? t.topBar.devnetMock : t.topBar.solanaDevnet;
  const walletAction = walletAddress ? shortAddress(walletAddress) : connecting ? t.topBar.connecting : t.topBar.connectPhantom;

  return (
    <header className="studio-mast">
      <button type="button" className="studio-brand" onClick={() => onNavigate("shop")}>
        <span className="studio-brand-mark"><ZekariMark size={27} /></span>
        <span>
          <strong>{lang === "ka" ? "ზეკარი" : "Zekari"}</strong>
          <span className="studio-environment">{environment}</span>
        </span>
      </button>

      <nav aria-label={t.workspace.navigation} className="studio-dock" data-view={view}>
        <span className="studio-dock-lens" aria-hidden="true">
          <span className="studio-dock-optic" ref={opticRef} />
        </span>
        {workspaceViews.map((key) => (
          <button
            key={key}
            type="button"
            className="studio-dock-item"
            aria-current={view === key ? "page" : undefined}
            aria-controls={"view-" + key}
            onClick={() => onNavigate(key)}
          >
            <WorkspaceIcon name={viewIcons[key]} size={19} />
            <span>{t.studio[key]}</span>
            {key === "approvals" && pendingCount > 0 && <span className="studio-dock-count">{pendingCount}</span>}
          </button>
        ))}
      </nav>

      <div className="studio-tools">
        {!MOCK_CHAIN && walletAddress && (
          <button type="button" className="ui-button ui-quiet hidden sm:inline-flex" onClick={handleDisconnect} aria-label={t.topBar.disconnectTitle}>
            <span className="font-mono text-xs">{shortAddress(walletAddress)}</span>
          </button>
        )}
        <details className="studio-menu workspace-menu" ref={menuRef} onKeyDown={(event) => {
          if (event.key === "Escape" && menuRef.current?.open) {
            event.stopPropagation();
            closeMenu();
          }
        }}>
          <summary className="studio-menu-trigger" aria-label={t.workspace.more}>
            <WorkspaceIcon name="more" size={22} />
          </summary>
          <div className="studio-menu-sheet">
            {navLinks.map(({ href, label }) => (
              <Link key={href} href={href} className="studio-menu-row" onClick={closeMenu}>
                {label}
                <WorkspaceIcon name="arrow" size={14} />
              </Link>
            ))}
            <button type="button" className="studio-menu-row" onClick={() => { closeMenu(); onTogglePause(); }}>
              {paused ? t.workspace.resume : t.workspace.pause}
              <WorkspaceIcon name={paused ? "play" : "pause"} size={16} />
            </button>
            <button type="button" className="studio-menu-row" disabled={connecting} onClick={() => { closeMenu(); void (walletAddress ? handleDisconnect() : handleConnect()); }}
              aria-label={walletAddress ? t.topBar.disconnectTitle : undefined}>
              {walletAction}
            </button>
            <button type="button" className="studio-menu-row" aria-pressed={demoOpen} onClick={() => { closeMenu(); onToggleDemo(); }}>
              {t.topBar.demo}
            </button>
            <div className="studio-language">
              <span>{t.workspace.language}</span>
              <div role="group" aria-label={t.workspace.language}>
                {(["ka", "en"] as const).map((choice) => (
                  <button key={choice} type="button" lang={choice} aria-pressed={lang === choice}
                    aria-label={choice === "ka" ? "ქართული" : "English"} onClick={() => setLang(choice)}>
                    {choice === "ka" ? "ქარ" : "EN"}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </details>
      </div>

      {walletError && (
        <div className="studio-wallet-notice" role="status">
          <span>{walletError} <a href="https://phantom.app/" target="_blank" rel="noreferrer">Phantom ↗</a></span>
          <button type="button" className="ui-button ui-quiet" aria-label={t.drawer.close} onClick={() => setWalletError(null)}>
            <WorkspaceIcon name="close" size={18} />
          </button>
        </div>
      )}
    </header>
  );
}
