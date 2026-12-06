import { Router } from "express";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { Shop } from "@zekari/shared";
import * as tools from "../tools.js";

const reply = (result: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(result) }] });

function buildServer() {
  const server = new McpServer({ name: "zekari-shield", version: "0.1.0" });

  server.registerTool(
    "search_products",
    {
      description: "Search both shops. Prices are in tetri (1 GEL = 100).",
      inputSchema: { query: z.string(), max_price: z.number().int().optional() },
    },
    async (input) => reply(await tools.searchProducts(input)),
  );

  server.registerTool(
    "get_product",
    { description: "Get one product from a shop.", inputSchema: { shop: Shop, id: z.string() } },
    async (input) => reply(await tools.getProduct(input)),
  );

  server.registerTool(
    "checkout",
    {
      description: "Create an order at one shop. Returns a CartMandate signed by the shop, checked by Zekari Shield.",
      inputSchema: { shop: Shop, items: z.array(z.object({ sku: z.string(), qty: z.number().int().positive() })).min(1) },
    },
    async (input) => reply(await tools.checkout(input)),
  );

  server.registerTool(
    "get_mandate",
    { description: "The owner's signed limits: budget, spent, remaining, shops, categories, approval threshold, expiry. Amounts in tetri plus *_text in lari.", inputSchema: {} },
    async () => reply(await tools.getMandate()),
  );

  server.registerTool(
    "pay",
    {
      description:
        "Pay for an order created by checkout. Above the approval threshold returns NEEDS_APPROVAL with approval_id; then call wait_for_approval.",
      inputSchema: { order_id: z.string(), pay_to: z.string().optional() },
    },
    async (input) => reply(await tools.pay(input)),
  );

  server.registerTool(
    "wait_for_approval",
    {
      description: "Wait up to 45 s for the owner to approve. Returns status pending if they haven't decided yet: call it again.",
      inputSchema: { approval_id: z.string() },
    },
    async (input) => reply(await tools.waitForApproval(input)),
  );

  server.registerTool(
    "track_order",
    { description: "Order status and escrow state.", inputSchema: { order_id: z.string() } },
    async (input) => reply(await tools.trackOrder(input)),
  );

  return server;
}

export const mcpRoutes = Router();

mcpRoutes.post("/mcp", async (req, res) => {
  const server = buildServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on("close", () => server.close());
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});
