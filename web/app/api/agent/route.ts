import Anthropic from "@anthropic-ai/sdk";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { PORTS, type AgentEvent, type ToolResult } from "@zekari/shared";
import { AGENT_SYSTEM_PROMPT } from "./prompt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MODEL = "claude-sonnet-5-5";
const MAX_TOKENS = 16_000;
const MAX_TOOL_CALLS = 15;
const MAX_TURNS = 25;
const LLM_TURN_TIMEOUT_MS = Number(process.env.AGENT_LLM_TIMEOUT_MS || 90_000);
const MCP_CONNECT_TIMEOUT_MS = 10_000;
const MCP_TOOL_TIMEOUT_MS = 60_000; // wait_for_approval long-polls up to 45s

// Compatible with AgentEvent while letting the browser persist exact Anthropic history (including thinking blocks).
type AgentStreamEvent =
  | AgentEvent
  | { type: "done"; messages?: Anthropic.MessageParam[] };

type PlanStep = { label: string; done: boolean };

const UPDATE_PLAN_TOOL: Anthropic.Tool = {
  name: "update_plan",
  description:
    "Update the live step-by-step shopping plan shown to the user in Georgian. Call at the start and after each step.",
  input_schema: {
    type: "object",
    properties: {
      steps: {
        type: "array",
        items: {
          type: "object",
          properties: {
            label: { type: "string", description: "Short Georgian step description" },
            done: { type: "boolean", description: "Whether the step is completed" },
          },
          required: ["label", "done"],
        },
        minItems: 1,
      },
    },
    required: ["steps"],
  },
};

function gatewayMcpUrl(): URL {
  const base = (process.env.GATEWAY_URL || `http://localhost:${PORTS.gateway}`).replace(/\/+$/, "");
  return new URL(`${base}/mcp`);
}

function parsePlanSteps(input: unknown): PlanStep[] {
  if (!input || typeof input !== "object") return [];
  const raw = (input as { steps?: unknown }).steps;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (s): s is { label: string; done: boolean } =>
        Boolean(s) &&
        typeof s === "object" &&
        typeof (s as { label?: unknown }).label === "string" &&
        typeof (s as { done?: unknown }).done === "boolean",
    )
    .map((s) => ({ label: s.label.trim(), done: s.done }))
    .filter((s) => s.label.length > 0);
}

function toAnthropicTool(tool: {
  name: string;
  description?: string;
  inputSchema: Record<string, unknown>;
}): Anthropic.Tool {
  const schema = tool.inputSchema ?? {};
  return {
    name: tool.name,
    description: tool.description ?? "",
    input_schema: {
      type: "object",
      properties:
        schema.properties && typeof schema.properties === "object"
          ? (schema.properties as Record<string, unknown>)
          : {},
      ...(Array.isArray(schema.required) ? { required: schema.required as string[] } : {}),
    },
  };
}

function isTimeoutError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return (
    err.name === "TimeoutError" ||
    err.name === "APIConnectionTimeoutError" ||
    /timed?\s*out/i.test(err.message)
  );
}

function parseMcpToolResult(res: Awaited<ReturnType<Client["callTool"]>>): ToolResult {
  const content = Array.isArray(res.content) ? res.content : [];
  const textParts = content
    .filter((c): c is { type: "text"; text: string } => c && typeof c === "object" && c.type === "text" && typeof c.text === "string")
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

function normalizeIncomingMessages(body: unknown): Anthropic.MessageParam[] | null {
  if (!body || typeof body !== "object") return null;
  const record = body as { messages?: unknown; message?: unknown; prompt?: unknown };

  if (Array.isArray(record.messages) && record.messages.length > 0) {
    const valid = record.messages.every(
      (m) =>
        m &&
        typeof m === "object" &&
        ((m as { role?: unknown }).role === "user" || (m as { role?: unknown }).role === "assistant") &&
        (typeof (m as { content?: unknown }).content === "string" ||
          Array.isArray((m as { content?: unknown }).content)),
    );
    if (valid) return record.messages as Anthropic.MessageParam[];
    return null;
  }

  const single =
    typeof record.message === "string"
      ? record.message.trim()
      : typeof record.prompt === "string"
        ? record.prompt.trim()
        : "";
  if (single) {
    return [{ role: "user", content: single }];
  }

  return null;
}

function formatErrorMessage(err: unknown): string {
  if (isTimeoutError(err)) {
    return "აგენტის პასუხს დრო ამოეწურა (timeout). გთხოვთ სცადოთ თავიდან.";
  }
  if (err instanceof Anthropic.AuthenticationError) {
    return "ANTHROPIC_API_KEY არასწორია ან არ არის გააქტიურებული.";
  }
  if (err instanceof Anthropic.RateLimitError) {
    return "Anthropic API-ის ლიმიტი დროებით გადატვირთულია. სცადეთ რამდენიმე წამში.";
  }
  if (err instanceof Anthropic.APIConnectionError) {
    return "Anthropic სერვერთან დაკავშირება ვერ მოხერხდა. შეამოწმეთ ინტერნეტ-კავშირი და სცადეთ თავიდან.";
  }
  if (err instanceof Anthropic.APIError) {
    if (err.status && err.status >= 500) {
      return `Anthropic სერვერი დროებით გადატვირთულია (HTTP ${err.status}). სცადეთ რამდენიმე წამში.`;
    }
    return `მოდელის შეცდომა (${err.status ?? "API"}): ${err.message}`;
  }
  if (err instanceof Error) {
    return `შეცდომა აგენტის მუშაობისას: ${err.message}`;
  }
  return "უცნობი შეცდომა აგენტის მუშაობისას.";
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const initialMessages = normalizeIncomingMessages(body);
  if (!initialMessages) {
    return Response.json(
      { error: "Provide a non-empty `messages` array or a `message` string." },
      { status: 400 },
    );
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;

      const enqueueRaw = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      const send = (event: AgentStreamEvent) => {
        enqueueRaw(`data: ${JSON.stringify(event)}\n\n`);
      };

      const ping = setInterval(() => enqueueRaw(": ping\n\n"), 15_000);
      let mcp: Client | null = null;

      try {
        const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
        if (!apiKey) {
          send({
            type: "error",
            message:
              "ANTHROPIC_API_KEY არ არის შევსებული (.env ფაილში). დაამატეთ გასაღები და გადატვირთეთ სერვერი.",
          });
          return;
        }

        // Connect MCP client to Zekari Shield gateway
        const client = new Client({ name: "zekari-web-agent", version: "0.1.0" });
        const transport = new StreamableHTTPClientTransport(gatewayMcpUrl());
        try {
          await client.connect(transport, { timeout: MCP_CONNECT_TIMEOUT_MS, signal: request.signal });
          mcp = client;
        } catch (err) {
          const detail = err instanceof Error ? err.message : String(err);
          send({
            type: "error",
            message: `Zekari Shield gateway-თან დაკავშირება ვერ მოხერხდა (${detail}). გადაამოწმეთ, რომ gateway ჩართულია.`,
          });
          return;
        }

        let listed: Awaited<ReturnType<Client["listTools"]>>;
        try {
          listed = await mcp.listTools(undefined, {
            timeout: MCP_CONNECT_TIMEOUT_MS,
            signal: request.signal,
          });
        } catch (err) {
          const detail = err instanceof Error ? err.message : String(err);
          send({
            type: "error",
            message: `Zekari Shield-ის ინსტრუმენტების სიის მიღება ვერ მოხერხდა (${detail}). სცადეთ თავიდან.`,
          });
          return;
        }
        const gatewayTools = listed.tools.map((t) =>
          toAnthropicTool({
            name: t.name,
            description: t.description,
            inputSchema: t.inputSchema as Record<string, unknown>,
          }),
        );
        const tools: Anthropic.Tool[] = [UPDATE_PLAN_TOOL, ...gatewayTools];

        const anthropic = new Anthropic({
          apiKey,
          timeout: LLM_TURN_TIMEOUT_MS,
          maxRetries: 1,
        });

        const conversation: Anthropic.MessageParam[] = [...initialMessages];
        let mcpCalls = 0;

        for (let turn = 0; turn < MAX_TURNS; turn++) {
          if (request.signal.aborted) break;

          const turnSignal = AbortSignal.any([request.signal, AbortSignal.timeout(LLM_TURN_TIMEOUT_MS)]);
          const messageStream = anthropic.messages.stream(
            {
              model: MODEL,
              max_tokens: MAX_TOKENS,
              output_config: { effort: "medium" },
              system: [
                {
                  type: "text",
                  text: AGENT_SYSTEM_PROMPT,
                  cache_control: { type: "ephemeral" },
                },
              ],
              tools,
              messages: conversation,
            },
            { signal: turnSignal },
          );

          for await (const event of messageStream) {
            if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
              send({ type: "text", delta: event.delta.text });
            }
          }

          const finalMessage = await messageStream.finalMessage();

          if (finalMessage.stop_reason === "refusal") {
            send({
              type: "error",
              message: "აგენტმა ამ მოთხოვნის შესრულებაზე უარი თქვა. სცადეთ მოთხოვნის შეცვლა.",
            });
            return;
          }

          if (finalMessage.stop_reason === "pause_turn") {
            send({
              type: "error",
              message: "აგენტის პასუხი შეჩერდა შუა ეტაპზე. გთხოვთ სცადოთ თავიდან.",
            });
            return;
          }

          if (
            finalMessage.stop_reason === "max_tokens" ||
            finalMessage.stop_reason === "model_context_window_exceeded"
          ) {
            send({
              type: "error",
              message: "პასუხმა მაქსიმალურ სიგრძეს მიაღწია. გთხოვთ დააზუსტოთ მოთხოვნა.",
            });
            return;
          }

          // Pass assistant content back unchanged (thinking blocks included)
          conversation.push({ role: "assistant", content: finalMessage.content });

          const toolUseBlocks = finalMessage.content.filter(
            (b): b is Anthropic.ToolUseBlock => b.type === "tool_use",
          );

          if (finalMessage.stop_reason !== "tool_use" || toolUseBlocks.length === 0) {
            send({ type: "done", messages: conversation });
            return;
          }

          const toolResults: Anthropic.ToolResultBlockParam[] = [];
          let hitCap = false;

          for (const block of toolUseBlocks) {
            if (block.name === UPDATE_PLAN_TOOL.name) {
              const steps = parsePlanSteps(block.input);
              if (steps.length > 0) {
                send({ type: "plan", steps });
              }
              toolResults.push({
                type: "tool_result",
                tool_use_id: block.id,
                content: JSON.stringify({ ok: true }),
              });
              continue;
            }

            if (mcpCalls >= MAX_TOOL_CALLS) {
              hitCap = true;
              toolResults.push({
                type: "tool_result",
                tool_use_id: block.id,
                content: JSON.stringify({
                  ok: false,
                  blocked: { code: "INTERNAL_ERROR", reason: `tool call cap (${MAX_TOOL_CALLS}) reached` },
                }),
                is_error: true,
              });
              continue;
            }

            mcpCalls += 1;
            send({ type: "tool_call", id: block.id, name: block.name, input: block.input });

            let result: ToolResult;
            try {
              const args =
                block.input && typeof block.input === "object"
                  ? (block.input as Record<string, unknown>)
                  : {};
              const mcpRes = await mcp.callTool(
                { name: block.name, arguments: args },
                undefined,
                { timeout: MCP_TOOL_TIMEOUT_MS, signal: request.signal },
              );
              result = parseMcpToolResult(mcpRes);
            } catch (err) {
              const timeout = isTimeoutError(err);
              const reason = err instanceof Error ? err.message : String(err);
              result = {
                ok: false,
                blocked: { code: timeout ? "TIMEOUT" : "INTERNAL_ERROR", reason },
              };
            }

            send({ type: "tool_result", id: block.id, result });
            toolResults.push({
              type: "tool_result",
              tool_use_id: block.id,
              content: JSON.stringify(result),
            });
          }

          // Send all tool results of this turn back in a single user message
          conversation.push({ role: "user", content: toolResults });

          if (hitCap) {
            const capMessage =
              "\n\nინსტრუმენტების გამოძახების ლიმიტი (15) ამოიწურა. შეგიძლიათ გააგრძელოთ ახალი შეტყობინებით.";
            send({ type: "text", delta: capMessage });
            conversation.push({
              role: "assistant",
              content: [{ type: "text", text: capMessage.trim() }],
            });
            send({ type: "done", messages: conversation });
            return;
          }
        }

        const turnCapMessage =
          "\n\nაგენტმა მაქსიმალურ ნაბიჯებს მიაღწია. შეგიძლიათ გააგრძელოთ ახალი შეტყობინებით.";
        send({ type: "text", delta: turnCapMessage });
        conversation.push({
          role: "assistant",
          content: [{ type: "text", text: turnCapMessage.trim() }],
        });
        send({ type: "done", messages: conversation });
      } catch (err) {
        if (!request.signal.aborted) {
          send({ type: "error", message: formatErrorMessage(err) });
        }
      } finally {
        clearInterval(ping);
        if (mcp) {
          await mcp.close().catch(() => {});
        }
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // stream already closed
          }
        }
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
