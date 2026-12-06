import { existsSync } from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI, type Interactions } from "@google/genai";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { PORTS, type AgentEvent, type ToolResult } from "@zekari/shared";
import { AGENT_SYSTEM_PROMPT } from "./prompt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ANTHROPIC_MODEL = "claude-sonnet-5-5";
const GEMINI_FALLBACK_MODELS = [
  ...(process.env.GEMINI_MODEL?.trim() ? [process.env.GEMINI_MODEL.trim()] : []),
  "gemini-3.5-flash-lite",
  "gemini-4-hydrogen",
  "gemini-3.1-flash-lite",
].filter((m, idx, arr) => arr.indexOf(m) === idx);
const MAX_TOKENS = 16_000;
const MAX_TOOL_CALLS = 15;
const MAX_TURNS = 25;
const LLM_TURN_TIMEOUT_MS = Number(process.env.AGENT_LLM_TIMEOUT_MS || 90_000);
const MCP_CONNECT_TIMEOUT_MS = 10_000;
const MCP_TOOL_TIMEOUT_MS = 60_000; // wait_for_approval long-polls up to 45s

// Compatible with AgentEvent while letting the browser persist exact history (including thinking blocks).
type AgentStreamEvent =
  | AgentEvent
  | { type: "done"; messages?: Anthropic.MessageParam[] };

type PlanStep = { label: string; done: boolean };

const UPDATE_PLAN_SCHEMA = {
  type: "object" as const,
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
};

const UPDATE_PLAN_TOOL: Anthropic.Tool = {
  name: "update_plan",
  description:
    "Update the live step-by-step shopping plan shown to the user in Georgian. Call at the start and after each step.",
  input_schema: UPDATE_PLAN_SCHEMA,
};

function reloadRootEnvIfMissingKeys() {
  if (
    process.env.ANTHROPIC_API_KEY?.trim() ||
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_API_KEY?.trim()
  ) {
    return;
  }
  const candidates = [
    path.resolve(process.cwd(), "../.env"),
    path.resolve(process.cwd(), ".env"),
  ];
  for (const file of candidates) {
    if (existsSync(file)) {
      try {
        process.loadEnvFile(file);
      } catch {
        // ignore parse errors
      }
    }
  }
}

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

function toGeminiTool(tool: Anthropic.Tool): Interactions.Tool {
  return {
    type: "function",
    name: tool.name,
    description: tool.description ?? "",
    parameters: tool.input_schema as Record<string, unknown>,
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

function extractPlainText(content: Anthropic.MessageParam["content"]): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  const parts: string[] = [];
  for (const block of content) {
    if (block && typeof block === "object" && "type" in block && block.type === "text" && "text" in block) {
      if (typeof block.text === "string" && block.text.trim()) {
        parts.push(block.text);
      }
    }
  }
  return parts.join("\n").trim();
}

function toGeminiInitialInput(messages: Anthropic.MessageParam[]): Interactions.Step[] | string {
  const steps: Interactions.Step[] = [];
  for (const msg of messages) {
    const text = extractPlainText(msg.content);
    if (!text) continue;
    if (msg.role === "user") {
      steps.push({ type: "user_input", content: [{ type: "text", text }] });
    } else {
      steps.push({ type: "model_output", content: [{ type: "text", text }] });
    }
  }
  if (steps.length === 1 && steps[0].type === "user_input") {
    const first = steps[0].content?.[0];
    if (first && first.type === "text" && first.text) return first.text;
  }
  return steps;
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
    if (/api.?key|401|403|permission/i.test(err.message)) {
      return `API გასაღების შეცდომა: ${err.message}`;
    }
    if (/429|quota|rate.?limit/i.test(err.message)) {
      return "მოდელის API ლიმიტი დროებით გადატვირთულია. სცადეთ რამდენიმე წამში.";
    }
    return `შეცდომა აგენტის მუშაობისას: ${err.message}`;
  }
  return "უცნობი შეცდომა აგენტის მუშაობისას.";
}

async function callMcpTool(
  mcp: Client,
  name: string,
  input: unknown,
  signal: AbortSignal,
): Promise<ToolResult> {
  try {
    const args = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
    const mcpRes = await mcp.callTool(
      { name, arguments: args },
      undefined,
      { timeout: MCP_TOOL_TIMEOUT_MS, signal },
    );
    return parseMcpToolResult(mcpRes);
  } catch (err) {
    const timeout = isTimeoutError(err);
    const reason = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      blocked: { code: timeout ? "TIMEOUT" : "INTERNAL_ERROR", reason },
    };
  }
}

async function runAnthropicLoop(args: {
  apiKey: string;
  mcp: Client;
  tools: Anthropic.Tool[];
  initialMessages: Anthropic.MessageParam[];
  signal: AbortSignal;
  send: (event: AgentStreamEvent) => void;
}) {
  const { apiKey, mcp, tools, initialMessages, signal, send } = args;
  const anthropic = new Anthropic({
    apiKey,
    timeout: LLM_TURN_TIMEOUT_MS,
    maxRetries: 1,
  });

  const conversation: Anthropic.MessageParam[] = [...initialMessages];
  let mcpCalls = 0;

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    if (signal.aborted) return;

    const turnSignal = AbortSignal.any([signal, AbortSignal.timeout(LLM_TURN_TIMEOUT_MS)]);
    const messageStream = anthropic.messages.stream(
      {
        model: ANTHROPIC_MODEL,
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
        if (steps.length > 0) send({ type: "plan", steps });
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
      const result = await callMcpTool(mcp, block.name, block.input, signal);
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
}

type PendingGeminiCall = {
  id: string;
  name: string;
  initialArgs: Record<string, unknown>;
  argChunks: string;
};

async function runGeminiLoop(args: {
  apiKey: string;
  mcp: Client;
  tools: Anthropic.Tool[];
  initialMessages: Anthropic.MessageParam[];
  signal: AbortSignal;
  send: (event: AgentStreamEvent) => void;
}) {
  const { apiKey, mcp, tools, initialMessages, signal, send } = args;
  const genai = new GoogleGenAI({ apiKey });
  const geminiTools = tools.map(toGeminiTool);
  const conversation: Anthropic.MessageParam[] = [...initialMessages];

  let previousInteractionId: string | undefined;
  let nextInput: Interactions.Step[] | string = toGeminiInitialInput(initialMessages);
  let accumulatedAssistantText = "";
  let mcpCalls = 0;
  let activeModelIndex = 0;

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    if (signal.aborted) return;

    const turnSignal = AbortSignal.any([signal, AbortSignal.timeout(LLM_TURN_TIMEOUT_MS)]);
    let stream: Awaited<ReturnType<typeof genai.interactions.create>> | null = null;
    let lastCreateErr: unknown = null;

    // On first turn (or retryable 503/429/404), fall back cleanly across current Gemini models
    for (let idx = activeModelIndex; idx < GEMINI_FALLBACK_MODELS.length; idx++) {
      const candidateModel = GEMINI_FALLBACK_MODELS[idx];
      try {
        stream = await genai.interactions.create(
          {
            model: candidateModel,
            system_instruction: AGENT_SYSTEM_PROMPT,
            tools: geminiTools,
            input: nextInput,
            ...(previousInteractionId && idx === activeModelIndex
              ? { previous_interaction_id: previousInteractionId }
              : {}),
            stream: true,
          },
          {
            timeout_ms: LLM_TURN_TIMEOUT_MS,
            fetchOptions: { signal: turnSignal },
          },
        );
        activeModelIndex = idx;
        lastCreateErr = null;
        break;
      } catch (err) {
        lastCreateErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        const retryableModelErr = /\b(404|429|503)\b|high demand|quota|no longer available/i.test(msg);
        if (!retryableModelErr || idx === GEMINI_FALLBACK_MODELS.length - 1) {
          throw err;
        }
        // Reset interaction chain when switching models on the initial turn
        if (turn === 0) {
          previousInteractionId = undefined;
          nextInput = toGeminiInitialInput(initialMessages);
        }
      }
    }

    if (!stream) {
      throw lastCreateErr ?? new Error("Gemini interaction stream failed to start");
    }

    let interactionId = previousInteractionId;
    let finalStatus: string | undefined;
    const pendingCalls = new Map<number, PendingGeminiCall>();
    let streamedTextThisTurn = false;

    for await (const event of stream) {
      if (event.event_type === "interaction.created") {
        if (event.interaction?.id) interactionId = event.interaction.id;
      } else if (event.event_type === "step.start") {
        if (event.step.type === "function_call") {
          pendingCalls.set(event.index, {
            id: event.step.id,
            name: event.step.name,
            initialArgs:
              event.step.arguments && typeof event.step.arguments === "object"
                ? event.step.arguments
                : {},
            argChunks: "",
          });
        }
      } else if (event.event_type === "step.delta") {
        if (event.delta.type === "text" && event.delta.text) {
          if (accumulatedAssistantText && !streamedTextThisTurn && !accumulatedAssistantText.endsWith("\n")) {
            send({ type: "text", delta: "\n\n" });
            accumulatedAssistantText += "\n\n";
          }
          streamedTextThisTurn = true;
          accumulatedAssistantText += event.delta.text;
          send({ type: "text", delta: event.delta.text });
        } else if (event.delta.type === "arguments_delta" && event.delta.arguments) {
          const call = pendingCalls.get(event.index);
          if (call) call.argChunks += event.delta.arguments;
        }
      } else if (event.event_type === "interaction.completed") {
        if (event.interaction?.id) interactionId = event.interaction.id;
        finalStatus = event.interaction?.status;
      } else if (event.event_type === "error") {
        const msg = event.error?.message || "Gemini stream error";
        throw new Error(msg);
      }
    }

    if (finalStatus === "failed" || finalStatus === "cancelled") {
      send({
        type: "error",
        message: "აგენტმა ამ მოთხოვნის შესრულებაზე უარი თქვა ან შეწყდა. სცადეთ თავიდან.",
      });
      return;
    }

    if (finalStatus === "incomplete" || finalStatus === "budget_exceeded") {
      send({
        type: "error",
        message: "პასუხმა მაქსიმალურ სიგრძეს მიაღწია. გთხოვთ დააზუსტოთ მოთხოვნა.",
      });
      return;
    }

    const calls = [...pendingCalls.entries()]
      .sort(([a], [b]) => a - b)
      .map(([, call]) => call);

    if (calls.length === 0) {
      if (accumulatedAssistantText.trim()) {
        conversation.push({
          role: "assistant",
          content: [{ type: "text", text: accumulatedAssistantText.trim() }],
        });
      }
      send({ type: "done", messages: conversation });
      return;
    }

    const functionResults: Interactions.Step[] = [];
    let hitCap = false;

    for (const call of calls) {
      let parsedInput: Record<string, unknown> = call.initialArgs;
      if (call.argChunks.trim()) {
        try {
          const decoded = JSON.parse(call.argChunks) as unknown;
          if (decoded && typeof decoded === "object" && !Array.isArray(decoded)) {
            parsedInput = decoded as Record<string, unknown>;
          }
        } catch {
          // fall back to initialArgs
        }
      }

      if (call.name === UPDATE_PLAN_TOOL.name) {
        const steps = parsePlanSteps(parsedInput);
        if (steps.length > 0) send({ type: "plan", steps });
        functionResults.push({
          type: "function_result",
          call_id: call.id,
          name: call.name,
          result: [{ type: "text", text: JSON.stringify({ ok: true }) }],
        });
        continue;
      }

      if (mcpCalls >= MAX_TOOL_CALLS) {
        hitCap = true;
        functionResults.push({
          type: "function_result",
          call_id: call.id,
          name: call.name,
          is_error: true,
          result: [
            {
              type: "text",
              text: JSON.stringify({
                ok: false,
                blocked: { code: "INTERNAL_ERROR", reason: `tool call cap (${MAX_TOOL_CALLS}) reached` },
              }),
            },
          ],
        });
        continue;
      }

      mcpCalls += 1;
      send({ type: "tool_call", id: call.id, name: call.name, input: parsedInput });
      const result = await callMcpTool(mcp, call.name, parsedInput, signal);
      send({ type: "tool_result", id: call.id, result });
      functionResults.push({
        type: "function_result",
        call_id: call.id,
        name: call.name,
        result: [{ type: "text", text: JSON.stringify(result) }],
      });
    }

    if (hitCap) {
      const capMessage =
        "\n\nინსტრუმენტების გამოძახების ლიმიტი (15) ამოიწურა. შეგიძლიათ გააგრძელოთ ახალი შეტყობინებით.";
      send({ type: "text", delta: capMessage });
      accumulatedAssistantText += capMessage;
      conversation.push({
        role: "assistant",
        content: [{ type: "text", text: accumulatedAssistantText.trim() }],
      });
      send({ type: "done", messages: conversation });
      return;
    }

    previousInteractionId = interactionId;
    nextInput = functionResults;
  }

  const turnCapMessage =
    "\n\nაგენტმა მაქსიმალურ ნაბიჯებს მიაღწია. შეგიძლიათ გააგრძელოთ ახალი შეტყობინებით.";
  send({ type: "text", delta: turnCapMessage });
  accumulatedAssistantText += turnCapMessage;
  conversation.push({
    role: "assistant",
    content: [{ type: "text", text: accumulatedAssistantText.trim() }],
  });
  send({ type: "done", messages: conversation });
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
        reloadRootEnvIfMissingKeys();
        const anthropicKey = process.env.ANTHROPIC_API_KEY?.trim();
        const geminiKey = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();

        if (!anthropicKey && !geminiKey) {
          send({
            type: "error",
            message:
              "ANTHROPIC_API_KEY ან GEMINI_API_KEY არ არის შევსებული (.env ფაილში). დაამატეთ გასაღები და სცადეთ თავიდან.",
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

        if (anthropicKey) {
          await runAnthropicLoop({
            apiKey: anthropicKey,
            mcp,
            tools,
            initialMessages,
            signal: request.signal,
            send,
          });
        } else {
          await runGeminiLoop({
            apiKey: geminiKey!,
            mcp,
            tools,
            initialMessages,
            signal: request.signal,
            send,
          });
        }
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
