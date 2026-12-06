import { CATEGORIES, PORTS, SHOPS } from "@zekari/shared";

export default function HomePage() {
  const mockChain = process.env.NEXT_PUBLIC_MOCK_CHAIN !== "false";
  const gatewayUrl = process.env.NEXT_PUBLIC_GATEWAY_URL || `http://localhost:${PORTS.gateway}`;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-ink/15 bg-paper px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-ink font-display text-sm font-bold text-lime">
              Z
            </span>
            <div>
              <h1 className="font-display text-lg font-bold leading-none tracking-tight">Zekari</h1>
              <p className="text-xs text-ink/60">სავაჭრო აგენტი · Zekari Shield</p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium">
            <span className="rounded-full border border-ink/15 bg-lime px-2.5 py-1 text-ink">
              {mockChain ? "MOCK CHAIN" : "SOLANA DEVNET"}
            </span>
            <span className="hidden rounded-full border border-ink/15 bg-white px-2.5 py-1 text-ink/70 sm:inline">
              Gateway: {gatewayUrl}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-12 sm:p-6">
        <section className="flex flex-col rounded-xl border border-ink/15 bg-white/80 p-4 lg:col-span-3">
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-ink/70">მანდატი</h2>
          <p className="mt-2 text-sm text-ink/65">
            აქ გამოჩნდება მანდატის ფორმა და ბიუჯეტის ბარათი ({SHOPS.join(", ")} · {CATEGORIES.length} კატეგორია).
          </p>
        </section>

        <section className="flex flex-col rounded-xl border border-ink/15 bg-white/80 p-4 lg:col-span-5">
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-ink/70">აგენტის ჩატი</h2>
          <p className="mt-2 text-sm text-ink/65">
            აქ გამოჩნდება ქართული ჩატი, ცოცხალი გეგმა და პროდუქტების ბარათები.
          </p>
        </section>

        <section className="flex flex-col rounded-xl border border-ink/15 bg-white/80 p-4 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-ink/70">Zekari Shield</h2>
            <div className="flex items-center gap-1.5 text-[11px] font-medium">
              <span className="h-2 w-2 rounded-full bg-lime-strong" title="Allow" />
              <span className="h-2 w-2 rounded-full bg-warning" title="Approval" />
              <span className="h-2 w-2 rounded-full bg-danger" title="Block" />
            </div>
          </div>
          <p className="mt-2 text-sm text-ink/65">აუდიტის ცოცხალი ნაკადი (/audit/stream).</p>
        </section>
      </main>
    </div>
  );
}
