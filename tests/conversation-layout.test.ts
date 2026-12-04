import assert from "node:assert/strict";
import test from "node:test";
import type { TurnEvent } from "../src/lib/client.ts";
import { dialogueParts, visibleMessage, withStreamOffset } from "../src/lib/conversation.ts";

const selectImages = (event: TurnEvent) => !!event.metadata?.tool_metadata || event.type === "sources";
const call = (id: string, offset?: number): TurnEvent => ({
  type: "tool_call",
  metadata: { call_id: id, tool_call_id: `provider-${id}`, assistant_content_offset: offset },
});
const result = (id: string, offset?: number): TurnEvent => ({
  type: "tool_result",
  metadata: {
    call_id: id,
    tool_call_id: `provider-${id}`,
    assistant_content_offset: offset,
    tool_metadata: {
      presented_sources: [
        { presentation: "teaching", preview_url: "/api/knowledge-bases/course/source-page?document=sample.pdf&page=1" },
        { presentation: "teaching", preview_url: "/api/knowledge-bases/course/source-page?document=sample.pdf&page=2" },
      ],
    },
  },
});

test("historical tool results inherit their own call offsets in a long Chinese and emoji answer", () => {
  const prefix = "先看📖。\n\n";
  const explanation = "这里是对应的教材讲解。".repeat(150) + "💡\n\n";
  const ending = "最后总结。".repeat(150);
  const first = result("rag-a");
  const second = result("rag-b");
  const events = [call("rag-a", 6), call("rag-b", Array.from(prefix + explanation).length), second, first];

  assert.deepEqual(dialogueParts(prefix + explanation + ending, events, selectImages), [
    { role: "assistant", text: prefix },
    { role: "tool", event: first, index: 3 },
    { role: "assistant", text: explanation },
    { role: "tool", event: second, index: 2 },
    { role: "assistant", text: ending },
  ]);
});

test("tool calls sharing a boundary retain request order beside a recorded answer", () => {
  const first = result("a");
  const second = result("b");
  const answer = { type: "progress", metadata: { ask_user_resolved: true, assistant_content_offset: 2, answers: [{ text: "我的解法" }] } };
  const events = [call("a", 2), call("b", 2), answer, second, first];

  assert.deepEqual(dialogueParts("看📚继续解题", events, selectImages), [
    { role: "assistant", text: "看📚" },
    { role: "tool", event: first, index: 4 },
    { role: "tool", event: second, index: 3 },
    { role: "user", text: "我的解法" },
    { role: "assistant", text: "继续解题" },
  ]);
  assert.deepEqual(dialogueParts("看📚继续解题", events), [
    { role: "assistant", text: "看📚" },
    { role: "user", text: "我的解法" },
    { role: "assistant", text: "继续解题" },
  ]);
});

test("an explicit result offset takes precedence, and invalid offsets use a matching call", () => {
  const explicit = result("a", 0);
  const invalid = result("b", 99);
  const unselected = { type: "tool_result", metadata: { assistant_content_offset: 1 } };
  const events = [call("a", 1), call("b", 2), explicit, invalid, unselected];

  assert.deepEqual(dialogueParts("甲乙丙", events, selectImages), [
    { role: "tool", event: explicit, index: 2 },
    { role: "assistant", text: "甲乙" },
    { role: "tool", event: invalid, index: 3 },
    { role: "assistant", text: "丙" },
  ]);
});

test("legacy provider IDs work, while ambiguous, unpaired and cross-turn results stay in the tail", () => {
  const legacy = { type: "tool_result", metadata: { tool_call_id: "first", tool_metadata: {} } };
  const ambiguous = { type: "tool_result", metadata: { tool_call_id: "duplicate", tool_metadata: {} } };
  const events = [
    { type: "tool_call", metadata: { tool_call_id: "first", assistant_content_offset: 1 } },
    { type: "tool_call", metadata: { tool_call_id: "duplicate", assistant_content_offset: 1 } },
    { type: "tool_call", metadata: { tool_call_id: "duplicate", assistant_content_offset: 2 } },
    { ...call("rag-a", 2), turn_id: "other-turn" },
    { ...result("rag-a"), turn_id: "current-turn" },
    legacy,
    ambiguous,
    result("missing"),
    result("fraction", 1.5),
  ];

  assert.deepEqual(dialogueParts("甲乙丙", events, selectImages), [
    { role: "assistant", text: "甲" },
    { role: "tool", event: legacy, index: 5 },
    { role: "assistant", text: "乙丙" },
  ]);
});

test("live call arrival and the persisted call offset place images in the same spot", () => {
  const prefix = "翻到📖";
  const body = prefix + "，这里开始解释。";
  const firstCall = call("rag-a");
  const firstResult = result("rag-a");
  const liveCall = withStreamOffset(firstCall, prefix);
  const liveResult = withStreamOffset(firstResult, body);

  assert.equal(liveCall.receivedContentOffset, 3);
  assert.equal(liveCall.metadata, firstCall.metadata);
  assert.deepEqual(dialogueParts(body, [liveCall, liveResult], selectImages), [
    { role: "assistant", text: prefix },
    { role: "tool", event: liveResult, index: 1 },
    { role: "assistant", text: "，这里开始解释。" },
  ]);
  assert.deepEqual(dialogueParts(body, [call("rag-a", 3), firstResult], selectImages), [
    { role: "assistant", text: prefix },
    { role: "tool", event: firstResult, index: 1 },
    { role: "assistant", text: "，这里开始解释。" },
  ]);
});

test("live and persisted offsets account for the server trimming the answer prefix", () => {
  const rawPrefix = " 先看猫🐱。\n";
  const body = rawPrefix + "\n接着解释。";
  const firstResult = result("rag-a");
  const liveCall = withStreamOffset(call("rag-a"), rawPrefix);
  const stampedWhileLive = withStreamOffset(call("rag-a", 5), body);
  assert.equal(liveCall.receivedContentOffset, 6);

  const rawParts = [
    { role: "assistant", text: " 先看猫🐱。" },
    { role: "tool", event: firstResult, index: 1 },
    { role: "assistant", text: "\n\n接着解释。" },
  ];
  assert.deepEqual(dialogueParts(body, [liveCall, firstResult], selectImages), rawParts);
  assert.deepEqual(dialogueParts(body, [stampedWhileLive, firstResult], selectImages), rawParts);
  assert.deepEqual(dialogueParts(body.trim(), [call("rag-a", 5), firstResult], selectImages), [
    { role: "assistant", text: "先看猫🐱。" },
    ...rawParts.slice(1),
  ]);

  const stillEmpty = withStreamOffset(call("rag-a"), " \n");
  const leadingBody = " \n接着解释。";
  assert.equal(stillEmpty.receivedContentOffset, 0);
  const openingParts = [
    { role: "tool", event: firstResult, index: 1 },
    { role: "assistant", text: leadingBody },
  ];
  assert.deepEqual(dialogueParts(leadingBody, [stillEmpty, firstResult], selectImages), openingParts);
  assert.deepEqual(dialogueParts(leadingBody, [call("rag-a", 0), firstResult], selectImages), openingParts);
});

test("unpaired live results and sources use arrival offsets, but bare historical events stay in the tail", () => {
  const toolResult = result("unpaired");
  const sources: TurnEvent = { type: "sources", metadata: { call_id: "never-use-this-anchor" } };
  const sourceEvent = withStreamOffset(sources, "相关📙");
  const resultEvent = withStreamOffset(toolResult, "相关📙内容");
  const events = [call("never-use-this-anchor", 0), sourceEvent, resultEvent];
  assert.deepEqual(dialogueParts("相关📙内容。", events, selectImages), [
    { role: "assistant", text: "相关📙" },
    { role: "tool", event: sourceEvent, index: 1 },
    { role: "assistant", text: "内容" },
    { role: "tool", event: resultEvent, index: 2 },
    { role: "assistant", text: "。" },
  ]);
  assert.deepEqual(dialogueParts("相关📙内容。", [sources, toolResult], selectImages), [
    { role: "assistant", text: "相关📙内容。" },
  ]);
});

test("an assistant message with only sources is kept visible", () => {
  const message = {
    role: "assistant",
    content: "",
    events: [{ type: "sources", metadata: { sources: [{ preview_url: "/api/source-page" }] } }],
  };
  assert.equal(visibleMessage(message), true);
  assert.equal(visibleMessage({ ...message, events: [{ type: "sources", metadata: { sources: [] } }] }), false);
});
