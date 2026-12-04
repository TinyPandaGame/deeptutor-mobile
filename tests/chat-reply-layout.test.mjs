import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { streamText, TutorClient } from "../src/lib/client.ts";
import * as conversation from "../src/lib/conversation.ts";
import * as presentedSources from "../src/lib/presented-sources.ts";

const api = new TutorClient({ origin: "https://tutor.example.com", kind: "server" });
const axes = "/api/knowledge-bases/math/source-page?source_path=book.pdf&source_hash=0123&page=2";
const slope = "/api/knowledge-bases/math/source-page?source_path=book.pdf&source_hash=0123&page=3";
const pageRow = (preview_url, title) => ({ preview_url, title, presentation: "teaching" });
const frames = (events, props = {}) => render({
  role: "assistant", content: "", events, streaming: false, traceOpen: false, onAnswer: async () => {}, ...props,
});

// Inspect the actual reply component's native element order without mounting a device.
const jsx = (type, props) => ({ type, props });
const dependencies = {
  "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "Fragment" },
  "react-native": { View: "View", Text: "Text" },
  "../lib/auth": { useAuth: () => ({ api }) },
  "../lib/conversation": conversation,
  "../lib/presented-sources": presentedSources,
  "../ui": { useUiTheme: () => ({ C: {}, s: {} }) },
  "./common": { Prose: "Prose" },
  "./content": {
    Content: "Content",
    object: value => value && typeof value === "object" && !Array.isArray(value) ? value : {},
    string: value => typeof value === "string" ? value : "",
  },
  "./presented-sources": { PresentedSourcePages: "Pages" },
};
const source = readFileSync(new URL("../src/features/chat-reply.tsx", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
});
const mod = { exports: {} };
vm.runInNewContext(outputText, { module: mod, exports: mod.exports, require(name) {
  assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency ${name}`);
  return dependencies[name];
} });
const flatten = node => Array.isArray(node) ? Array.from(node).flatMap(flatten)
  : node && typeof node === "object" ? [node, ...flatten(node.props?.children)] : [];
function render(props) {
  return flatten(mod.exports.ChatReply(props)).filter(node => ["Prose", "Content", "Pages"].includes(node.type));
}
function visible(nodes) {
  return nodes.flatMap(node => node.type === "Pages" ? Array.from(node.props.pages, page => page.path)
    : node.type === "Prose" ? [node.props.text] : [node.props.value]);
}

const text = content => ({ type: "content", content, turn_id: "turn-fixture" });
const identity = id => ({ call_id: `trace-${id}`, tool_call_id: `provider-${id}`, tool_name: "rag" });
const call = id => ({ type: "tool_call", turn_id: "turn-fixture", metadata: identity(id) });
const result = (id, page, mirror = false) => ({
  type: "tool_result",
  turn_id: "turn-fixture",
  metadata: { ...identity(id), tool_metadata: {
    presented_sources: [page],
    ...(mirror ? { visualization: { image_url: `https://tutor.example.com${page.preview_url}`, title: page.title } } : {}),
  } },
});

test("live and saved replies interleave both textbook pages in call order with Chinese and emoji", () => {
  const before = "坐标轴有两个方向。📘\n\n";
  const between = "再看斜率的变化。🧮\n\n";
  const after = "所以它表示纵坐标随横坐标变化的快慢。".repeat(32);
  const first = pageRow(axes, "坐标轴");
  const second = pageRow(slope, "斜率");
  const firstCall = call("a"), secondCall = call("b");
  const firstResult = result("a", first, true), secondResult = result("b", second);
  const sources = { type: "sources", source: "mastery_path", metadata: { sources: [first, second] } };
  const quiz = { question_id: "q1", question: "试着说出斜率的意义。", options: ["甲", "乙"] };
  const quizEvent = { type: "tool_result", metadata: { tool_metadata: { mastery_question: quiz } } };
  let content = "", live = [];
  const consume = event => {
    if (event.type !== "content") live = [...live, conversation.withStreamOffset(event, content)];
    content = streamText(event, content);
    return frames(live, { content, streaming: true });
  };
  for (const event of [text(before), firstCall, text(between), secondCall, text(after)]) consume(event);
  const beforePage = before.trimEnd();
  const betweenPages = before.slice(beforePage.length) + between.trimEnd();
  const afterPages = between.slice(between.trimEnd().length) + after;
  assert.deepEqual(visible(consume(secondResult)), [(before + between).trimEnd(), slope, afterPages]);
  assert.deepEqual(visible(consume(firstResult)), [beforePage, axes, betweenPages, slope, afterPages]);
  consume(sources);
  const active = consume(quizEvent);
  const expected = [beforePage, axes, betweenPages, slope, afterPages, quiz];
  assert.deepEqual(visible(active), expected);

  const at = (event, beforeCall) => ({ ...event, metadata: {
    ...event.metadata, assistant_content_offset: Array.from(beforeCall.trim()).length,
  } });
  // The completed session endpoint returns calls with their persisted offset,
  // no local arrival offset, and no plain sources event in its preview.
  const saved = [at(firstCall, before), at(secondCall, before + between), secondResult, firstResult, quizEvent];
  assert.deepEqual(visible(frames(saved, { content })), expected);
  const answered = [];
  const reopened = frames(JSON.parse(JSON.stringify(saved)), {
    content, onAnswer: async (...args) => answered.push(args),
  });
  assert.deepEqual(visible(reopened), expected);
  return reopened.at(-1).props.onAnswer(quiz, "我选甲").then(() => {
    assert.deepEqual(answered, [[quiz, "我选甲", true]]);
  });
});

test("old saved images fall back after the text and before later cards, keeping the learner answer in order", () => {
  const before = "读到这里 📚";
  const after = "请再想一步。";
  const quiz = { question_id: "q2", question: "哪条线更陡？" };
  const events = [
    { type: "progress", metadata: {
      ask_user_resolved: true, assistant_content_offset: Array.from(before).length,
      answers: [{ text: "第二条更陡。" }],
    } },
    result("missing", pageRow(axes, "旧教材"), true),
    { type: "tool_result", metadata: { tool_metadata: { mastery_question: quiz } } },
  ];
  assert.deepEqual(visible(frames(events, { content: before + after })),
    [before, "第二条更陡。", after, axes, quiz]);
});

test("a sources-only live event uses its arrival boundary and unrelated visualizations keep the existing renderer", () => {
  const before = "先对照原页。";
  const after = "接着看例题。";
  const event = { type: "sources", source: "chat", metadata: { sources: [pageRow(axes, "例题")] } };
  const chart = { image_url: "/api/files/chart.png", title: "生成的图表" };
  const events = [conversation.withStreamOffset(event, before), { type: "tool_result", metadata: { visualization: chart } }];
  assert.deepEqual(visible(frames(events, { content: before + after, streaming: true })),
    [before, axes, after, chart]);
});
