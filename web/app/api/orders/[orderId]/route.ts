import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Order } from "@zekari/shared";
import { gatewayMcpUrl, parseMcpToolResult } from "@/lib/gateway-mcp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: { orderId: string } }) {
  if (!/^\d{1,20}$/.test(params.orderId)) {
    return Response.json({ error: "order_not_found" }, { status: 404 });
  }

  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(20_000)]);
  const client = new Client({ name: "zekari-receipts", version: "1.0.0" });
  try {
    await client.connect(new StreamableHTTPClientTransport(gatewayMcpUrl(), {
      fetch: (input, init) => fetch(input, {
        ...init,
        signal: init?.signal ? AbortSignal.any([init.signal, signal]) : signal,
        cache: "no-store",
      }),
    }));
    const result = parseMcpToolResult(await client.callTool(
      { name: "track_order", arguments: { order_id: params.orderId } },
      undefined,
      { signal },
    ));

    if (!result.ok && result.blocked.reason === "unknown order_id") {
      return Response.json({ error: "order_not_found" }, { status: 404 });
    }
    if (!result.ok || !result.data || (result.data as Order).order_id !== params.orderId) {
      return Response.json({ error: "order_unavailable" }, { status: 503 });
    }
    return Response.json(result.data, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ error: "order_unavailable" }, { status: 503 });
  } finally {
    await client.close().catch(() => undefined);
  }
}
