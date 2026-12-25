import assert from "node:assert/strict";
import test from "node:test";
import {
  boardFrames,
  readQuestion,
  boardCommand,
  teachBoard,
  type BoardQuestion,
} from "../src/lib/board-tutor.ts";
import { connection } from "../src/lib/connection.ts";
import { TutorClient } from "../src/lib/client.ts";
import type { JudgeSocket } from "../src/lib/quiz-judge.ts";

const choice = { profile_id: "teacher", model_id: "math" };
const request: BoardQuestion = {
  goal: "check",
  ask: "这步对吗",
  image: "/9j/dGVzdA==",
  includeTopic: false,
  context: "",
};
const reply = JSON.stringify({
  steps: [
    {
      write: "先看份数",
      say: "这个长方形分成几份？",
      draw: { kind: "fraction", a: 2, b: 5 },
    },
    { write: "两份", say: "数一下涂色的部分。" },
  ],
});
test("a board request only includes the confirmed selection, explicit prompt and workspace", () => {
  const cmd = boardCommand(
    { ...request, extra: "other data" } as BoardQuestion,
    "excluded private topic",
    4,
    choice,
    "math",
  );
  assert.equal(cmd.workspace_id, "math");
  assert.equal(cmd.protocol_version, "2.0");
  assert.equal(cmd.attachments.length, 1);
  assert.equal(cmd.attachments[0].base64, request.image);
  assert.doesNotMatch(
    JSON.stringify(cmd),
    /excluded private|other data|session_id|mastery_answer/,
  );
  assert.match(cmd.content, /这步对吗/);
  const txt = boardCommand(
    { ...request, image: undefined, includeTopic: true, context: "第一步" },
    "题目三",
    2,
    choice,
    "",
  );
  assert.match(txt.content, /题目三/);
  assert.match(txt.content, /第一步/);
  assert.deepEqual(txt.attachments, []);
  assert.ok(!("workspace_id" in txt));
  for (const bad of [
    { image: "http://x" },
    { goal: "__proto__" },
    { image: "/9j/" + "a".repeat(2000001) },
    { ask: "a".repeat(401) },
    { context: 5 },
    { image: undefined, ask: "" },
  ])
    assert.throws(() => readQuestion({ ...request, ...bad }));
});
test("model can specify bounded geometry and plain writing only", () => {
  const frames = boardFrames("```json\n" + reply + "\n```");
  assert.equal(frames.length, 2);
  assert.equal(frames[0].svg.match(/<rect/g)?.length, 5);
  const shape = (kind: string, a: number, b: number) =>
    boardFrames(
      JSON.stringify({
        steps: [
          {
            write: "</text><script>attack()</script>",
            say: "解释",
            draw: { kind, a, b },
          },
        ],
      }),
    )[0].svg;
  assert.doesNotMatch(shape("rect", 1, 2), /<script|<rect/);
  assert.doesNotMatch(shape("array", 99999, 2), /<circle/);
  assert.match(shape("angle", 90, 0), /90°/);
  assert.equal(shape("array", 2, 4).match(/<circle/g)?.length, 8);
  assert.equal(shape("bars", 2, 3).match(/<rect/g)?.length, 2);
  for (const text of [
    "{}",
    "null",
    "{",
    "<html>",
    JSON.stringify({ steps: Array(7).fill({ write: "x", say: "y" }) }),
    JSON.stringify({ steps: [{ write: "x".repeat(55), say: "x" }] }),
  ])
    assert.throws(() => boardFrames(text));
});
function fixture(vision = true) {
  const api = new TutorClient(
    connection("https://fixture.example.com", "server"),
    null,
    async (url, init) => {
      if (String(url).endsWith("/api/auth/status"))
        return Response.json({
          enabled: true,
          authenticated: true,
          user_id: "user",
        });
      assert.equal(
        new Headers(init?.headers).get("X-DeepTutor-Workspace"),
        "class-2",
      );
      return Response.json({
        active: choice,
        options: [{ ...choice, model: "test", supports_vision: vision }],
      });
    },
  );
  api.user = { user_id: "user", username: "user", role: "user" };
  api.token = "not-a-real-token";
  api.workspaceId = "class-2";
  const sent: Record<string, unknown>[] = [];
  let closes = 0;
  const ws: JudgeSocket = {
    onmessage: null,
    onopen: null,
    onclose: null,
    onerror: null,
    send(data) {
      sent.push(JSON.parse(data));
    },
    close() {
      closes++;
    },
  };
  const ctl = new AbortController();
  const run = (q = request) =>
    teachBoard(api, q, "题目", 2, null, () => ws, ctl.signal);
  const emit = (v: object) => ws.onmessage?.({ data: JSON.stringify(v) });
  return { ws, api, ctl, sent, run, emit, closed: () => closes };
}
test("board accepts streamed and final-only turns; text mode does not require vision", async () => {
  for (const streamed of [true, false]) {
    const x = fixture(streamed);
    const task = x.run(streamed ? request : { ...request, image: undefined });
    await new Promise((resolve) => setImmediate(resolve));
    x.ws.onopen?.();
    assert.equal(x.sent[0].workspace_id, "class-2");
    if (streamed) {
      x.emit({ type: "content", seq: 1, content: reply.slice(0, 23) });
      x.emit({ type: "content", seq: 1, content: "duplicate" });
      x.emit({ type: "content", seq: 2, content: reply.slice(23) });
    } else x.emit({ type: "result", metadata: { response: reply } });
    x.emit({ type: "done" });
    assert.equal((await task).length, 2);
    assert.equal(x.closed(), 1);
  }
  const plain = fixture(false);
  await assert.rejects(plain.run(), /不能看图/);
  assert.equal(plain.ws.onopen, null);
});
test("cancels active turns on dismiss or account loss, and does not show provider error details", async () => {
  for (const kind of ["cancel", "logout", "error"]) {
    const x = fixture(),
      task = x.run();
    await new Promise((resolve) => setImmediate(resolve));
    x.ws.onopen?.();
    x.emit({ type: "session", session_id: "s", turn_id: "t" });
    if (kind === "cancel") x.ctl.abort();
    if (kind === "logout") x.api.close();
    if (kind === "error") x.emit({ type: "error", content: "private info" });
    await assert.rejects(task, (e) => !String(e).includes("private info"));
    if (kind !== "error") assert.equal(x.sent[1].type, "cancel_turn");
    assert.equal(x.closed(), 1);
  }
});
