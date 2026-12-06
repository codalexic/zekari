import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { PORTS, type ToolResult } from "@zekari/shared";

export function gatewayMcpUrl(): URL {
  const base = (process.env.GATEWAY_URL || `http://localhost:${PORTS.gateway}`).replace(/\/+$/, "");
  return new URL(`${base}/mcp`);
}

export function parseMcpToolResult(res: Awaited<ReturnType<Client["callTool"]>>): ToolResult {
  const content = Array.isArray(res.content) ? res.content : [];
  const textParts = content
    .filter(
      (c): c is { type: "text"; text: string } =>
        Boolean(c) && typeof c === "object" && c.type === "text" && typeof c.text === "string",
    )
    .map((c) => c.text);
  const rawText = textParts.join("\n").trim();

  if (rawText) {
    try {
      const parsed = JSON.parse(rawText) as ToolResult;
      if (parsed && typeof parsed === "object" && typeof parsed.ok === "boolean") {
        return parsed;
      }
      return { ok: true, data: parsed };
    } catch {
      if (res.isError) {
        return { ok: false, blocked: { code: "INTERNAL_ERROR", reason: rawText } };
      }
      return { ok: true, data: rawText };
    }
  }

  if (res.isError) {
    return { ok: false, blocked: { code: "INTERNAL_ERROR", reason: "gateway tool returned an empty error" } };
  }
  return { ok: true, data: null };
}
