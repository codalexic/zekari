import { Router } from "express";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { SHOPS } from "@probo/shared";
import { getProduct, search } from "../store.js";
import { checkout } from "../orders.js";

const json = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data) }] });

function buildServer() {
  const server = new McpServer({ name: "probo-merchants", version: "0.1.0" });

  for (const shop of SHOPS) {
    server.registerTool(
      `${shop}_search`,
      {
        description: `Search the ${shop} catalog. Prices are in tetri (1 GEL = 100).`,
        inputSchema: { query: z.string(), max_price: z.number().int().optional() },
      },
      async ({ query, max_price }) => json(search(shop, query, max_price)),
    );

    server.registerTool(
      `${shop}_get_product`,
      { description: `Get one ${shop} product by id.`, inputSchema: { id: z.string() } },
      async ({ id }) => json(getProduct(shop, id) ?? { error: "product not found" }),
    );

    server.registerTool(
      `${shop}_checkout`,
      {
        description: `Create a ${shop} order. Returns a CartMandate signed by the shop.`,
        inputSchema: { items: z.array(z.object({ sku: z.string(), qty: z.number().int().positive() })).min(1) },
      },
      async ({ items }) => {
        try {
          return json(checkout(shop, items));
        } catch (err) {
          return { ...json({ error: (err as Error).message }), isError: true };
        }
      },
    );
  }
  return server;
}

export const mcpRoutes = Router();

// stateless: a fresh server and transport per request
mcpRoutes.post("/mcp", async (req, res) => {
  const server = buildServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on("close", () => server.close());
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});
