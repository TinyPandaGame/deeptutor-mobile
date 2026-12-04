import type { TurnEvent } from "./client";
export function visibleMessage(message: { role: string; content: string; events?: TurnEvent[]; attachments?: unknown[] }, active = false) {
  return message.role !== "assistant" || active || !!message.content.trim() || !!message.attachments?.length ||
    !!message.events?.some(e =>
      (["result", "tool_result"].includes(e.type) && e.metadata && Object.keys(e.metadata).length > 0) ||
      (e.type === "sources" && Array.isArray(e.metadata?.sources) && e.metadata.sources.length > 0),
    );
}
export function cancelledTurn(event: TurnEvent) {
  return event.type === "error" && /^Turn cancel(?:l)?ed\.?$/i.test(event.content?.trim() || "");
}
export function conversationTitle(title:string){return /^(New conversation|New chat|New reading conversation)$/i.test(title)?"学习对话":title||"学习对话";}
// Display only: never write this shortened label back to a session or rename form.
export function compactConversationTitle(title: string, limit = 16) {
  const full = conversationTitle(title.replace(/\s+/g, " ").trim());
  const characters = Array.from(full);
  return characters.length > limit ? characters.slice(0, limit - 1).join("") + "…" : full;
}
type TextPart = { role: "assistant" | "user"; text: string };
type ToolPart = { role: "tool"; event: TurnEvent; index: number };
type InlineToolResult = (event: TurnEvent, index: number) => boolean;
type ToolCall = { offset?: number; index: number; trace?: string };
type ReceivedTurnEvent = TurnEvent & { receivedContentOffset?: number };
const offsetEventTypes = new Set(["tool_call", "tool_result", "result", "sources"]);

function contentOffset(value: unknown) {
  const number = typeof value === "string" && /^\d+$/.test(value.trim()) ? Number(value) : value;
  return typeof number === "number" && Number.isSafeInteger(number) && number >= 0 ? number : undefined;
}

export function withStreamOffset(event: TurnEvent, response: string): ReceivedTurnEvent {
  if (!offsetEventTypes.has(event.type) && !event.metadata?.ask_user_resolved) return event;
  return { ...event, receivedContentOffset: Array.from(response.trimEnd()).length };
}

function eventId(value: unknown) {
  return typeof value === "string" && value ? value : undefined;
}

function scopedId(event: TurnEvent, id: string | undefined) {
  return id ? JSON.stringify([event.turn_id || "", id]) : undefined;
}

function recordCall(calls: Map<string, ToolCall | null>, key: string | undefined, call: ToolCall) {
  if (key) calls.set(key, calls.has(key) ? null : call);
}

export function dialogueParts(content: string, events?: ReceivedTurnEvent[]): TextPart[];
export function dialogueParts(
  content: string, events: ReceivedTurnEvent[] | undefined, inlineToolResult: InlineToolResult,
): (TextPart | ToolPart)[];
export function dialogueParts(content: string, events: ReceivedTurnEvent[] = [], inlineToolResult?: InlineToolResult) {
  // DeepTutor records Python string lengths. Map those code-point boundaries
  // onto the JavaScript string before slicing, so an emoji stays intact.
  const characters = /[\uD800-\uDBFF][\uDC00-\uDFFF]/.test(content) ? Array.from(content) : undefined;
  const length = characters?.length ?? content.length;
  // The server measures a trimmed prefix. The live body may still have its leading whitespace.
  const leadingWhitespace = content.length - content.trimStart().length;
  const slices = (start: number, end: number) => characters
    ? characters.slice(start, end).join("")
    : content.slice(start, end);

  const traceCalls = new Map<string, ToolCall | null>();
  const providerCalls = new Map<string, ToolCall | null>();
  const insertions: { offset: number; order: number; part: TextPart | ToolPart }[] = [];
  let lastReplyOffset = 0;

  events.forEach((event, index) => {
    const meta = event.metadata;
    const serverOffset = contentOffset(meta?.assistant_content_offset);
    const offset = serverOffset ? serverOffset + leadingWhitespace : serverOffset;
    const arrival = contentOffset(event.receivedContentOffset);
    if (meta?.ask_user_resolved) {
      lastReplyOffset = Math.max(lastReplyOffset, Math.min(length, offset ?? arrival ?? lastReplyOffset));
      const answers = Array.isArray(meta.answers) ? meta.answers : [];
      const reply = answers.map(a => a && typeof a === "object" && "text" in a ? String(a.text) : "")
        .filter(Boolean).join("\n");
      const text = reply || (typeof meta.reply_preview === "string" ? meta.reply_preview : "");
      if (text) insertions.push({ offset: lastReplyOffset, order: index, part: { role: "user", text } });
    }

    if (!inlineToolResult || !offsetEventTypes.has(event.type)) return;
    const ownOffset = offset !== undefined && offset <= length ? offset : undefined;
    const arrivalOffset = arrival !== undefined && arrival <= length ? arrival : undefined;
    const trace = eventId(meta?.call_id) ?? eventId(meta?.trace_id);
    const traceKey = scopedId(event, trace);
    const providerKey = scopedId(event, eventId(meta?.tool_call_id));
    if (event.type === "tool_call") {
      const call = { offset: ownOffset ?? arrivalOffset, index, trace };
      recordCall(traceCalls, traceKey, call);
      recordCall(providerCalls, providerKey, call);
      return;
    }
    if (!inlineToolResult(event, index)) return;

    const traceCall = event.type !== "sources" && traceKey ? traceCalls.get(traceKey) : undefined;
    const providerCall = event.type !== "sources" && providerKey ? providerCalls.get(providerKey) : undefined;
    const call = traceCall === undefined && (!trace || !providerCall?.trace || trace === providerCall.trace)
      ? providerCall
      : traceCall;
    const boundary = ownOffset ?? call?.offset ?? arrivalOffset;
    // Leave unanchored results for the caller's existing end-of-message list.
    if (boundary !== undefined && boundary <= length) {
      insertions.push({
        offset: boundary,
        order: ownOffset === undefined && call?.offset !== undefined ? call.index : index,
        part: { role: "tool", event, index },
      });
    }
  });

  insertions.sort((a, b) => a.offset - b.offset || a.order - b.order);
  const parts: (TextPart | ToolPart)[] = [];
  let offset = 0;
  for (const insertion of insertions) {
    if (insertion.offset > offset) parts.push({ role: "assistant", text: slices(offset, insertion.offset) });
    parts.push(insertion.part);
    offset = insertion.offset;
  }
  if (offset < length) parts.push({ role: "assistant", text: slices(offset, length) });
  return parts;
}
