import { test } from "node:test";
import assert from "node:assert/strict";
import { Script } from "node:vm";
import { dailyBoardHtml } from "../src/lib/daily-board.ts";
import { diagramFrames } from "../src/lib/daily-diagrams.ts";
import { problem } from "../src/lib/daily-problems.ts";

function load(spec, initial = "", writing = false) {
  const html = dailyBoardHtml(spec, initial, writing);
  const source = html.match(/<script nonce="dt-board">([\s\S]*)<\/script>/)[1];
  const script = new Script(source);
  return {
    script,
    html,
    config: JSON.parse(source.split("const config=")[1].split(";\n")[0]),
  };
}

function simulate(spec, initial = "", writing = false) {
  const { script } = load(spec, initial, writing);
  const nodes = new Map();
  const messages = [];
  const listeners = {};
  function get(id) {
    if (!nodes.has(id))
      nodes.set(id, {
        style: {},
        clientWidth: 320,
        value: "",
        blur() {},
        setPointerCapture() {},
        getBoundingClientRect() {
          return { left: 0, top: 0 };
        },
        toDataURL() {
          throw Error("unchecked image may not be exported");
        },
        clientHeight: 380,
        setAttribute(name, value) {
          this[name] = value;
        },
        removeAttribute(name) {
          delete this[name];
        },
        getContext() {
          return {
            setTransform() {},
            clearRect() {},
            beginPath() {},
            moveTo() {},
            lineTo() {},
            stroke() {},
            drawImage() {},
            translate() {},
            scale() {},
            fillRect() {},
          };
        },
      });
    return nodes.get(id);
  }
  script.runInNewContext({
    setTimeout: () => 0,
    clearTimeout() {},
    document: {
      getElementById: get,
      createElement: (tag) => get("temp-" + tag),
    },
    requestAnimationFrame: (cb) => {
      cb();
      return 0;
    },
    window: {
      addEventListener(type, fn) {
        listeners[type] = fn;
      },
      ReactNativeWebView: { postMessage: (s) => messages.push(JSON.parse(s)) },
    },
  });
  return {
    get,
    resize: () => listeners.resize(),
    click: (id) => get(id).onclick(),
    messages,
    receive: (data) => listeners.message({ data: JSON.stringify(data) }),
    activity: () => messages.map((m) => m.type).filter((t) => t !== "save"),
    save: () => messages.findLast((m) => m.type === "save").data,
  };
}

test("only entering the answer frame marks it viewed, and re-opening returns to the first frame", () => {
  const spec = { kind: "sum", a: 36, b: 8 };
  const stored = {
    v: 1,
    camera: [173, 139, 1.5],
    lines: [[0, 20, 20, 30, 30]],
    step: 2,
  };
  const { get, click, activity, save } = simulate(
    spec,
    JSON.stringify(stored),
    true,
  );
  assert.equal(get("figure").innerHTML, "");
  click("next");
  assert.deepEqual(activity(), []);
  click("show");
  assert.equal(get("prev").disabled, true);
  click("prev");
  click("again");
  click("next");
  assert.equal(get("next").textContent, "看答案");
  assert.deepEqual(activity(), ["hint"]);
  click("next");
  click("next");
  click("again");
  assert.equal(get("next").disabled, true);
  assert.match(get("figure").innerHTML, /28 ÷ 2 = 14/);
  assert.deepEqual(activity(), ["hint", "answer"]);
  click("prev");
  click("next");
  assert.deepEqual(activity(), ["hint", "answer", "answer"]);
  click("show");
  assert.equal(get("figure").innerHTML, "");
  assert.equal(get("figure")["aria-label"], undefined);
  click("show");
  assert.equal(get("prev").disabled, true);
  assert.deepEqual(activity(), ["hint", "answer", "answer", "hint"]);
  const saved = JSON.parse(save());
  assert.deepEqual(saved, { v: 1, camera: stored.camera, lines: stored.lines });
  const reopened = simulate(spec, save());
  assert.deepEqual(reopened.activity(), ["hint"]);
  assert.equal(reopened.get("figure").innerHTML, diagramFrames(spec)[0].svg);
  const blank = simulate(null, save());
  blank.click("show");
  blank.click("next");
  blank.click("again");
  assert.deepEqual(blank.activity(), []);
  assert.equal(blank.get("figure").innerHTML, "");
});

test("board document is self-contained and rejects unsafe or oversized saved data", () => {
  const attack = "</script><img src=x onerror=alert(1)>";
  const empty = { v: 1, camera: [250, 135, 1], lines: [] };
  const valid = {
    v: 1,
    camera: [-20, 13, 1.25],
    lines: [
      [1, 35, 40, 123, 56],
      [0, -344, 24],
    ],
  };
  for (const bad of [
    attack,
    " ".repeat(850000) + JSON.stringify(valid),
    JSON.stringify({ ...valid, camera: [0, 0, 0] }),
    JSON.stringify({ ...valid, camera: [attack, 1, 2] }),
    JSON.stringify({ ...valid, lines: [[1, 1, attack]] }),
    JSON.stringify({ ...valid, lines: [[0, 5, 900000000]] }),
    JSON.stringify({ ...valid, lines: [[0, 4]] }),
  ]) {
    const { html, config } = load({ kind: "add", a: attack, b: 4 }, bad);
    assert.deepEqual(config.state, empty);
    assert.equal(config.frames.length, 0);
    assert.match(html, /default-src 'none'/);
    assert.match(html, /connect-src 'none'/);
    assert.doesNotMatch(html, /onerror=|https?:|<iframe|<img/);
    assert.equal(html.match(/<script/g).length, 1);
  }
  const { config, html } = load(
    null,
    JSON.stringify({ ...valid, unexpected: attack }),
    true,
  );
  assert.deepEqual(config.state, valid);
  assert.equal(config.writing, true);
  assert.doesNotMatch(html, /onerror=/);
});

test("every generated diagram uses three stages and agrees with the lesson answer", () => {
  const skills = [
    "count",
    "bars",
    "add",
    "sub",
    "times",
    "tables",
    "groups",
    "meal",
    "share",
    "remain",
    "length",
    "place",
    "big",
    "angle",
    "sum",
    "grid",
    "tenths",
    "decimal",
    "transform",
    "area",
    "perimeter",
    "fraction",
  ];
  const found = new Set();
  for (const skill of skills)
    for (const harder of [false, true])
      for (let seed = 0; seed < 120; seed++) {
        const q = problem(skill, seed, harder);
        const spec = q.diagram;
        if (!spec) continue;
        found.add(spec.kind);
        const frames = diagramFrames(spec);
        assert.equal(frames.length, 3, JSON.stringify(spec));
        for (const f of frames) {
          assert.doesNotMatch(f.svg, /NaN|Infinity|undefined|<script|<image/);
          assert.ok(f.caption.length > 0);
        }
        const { a, b, kind } = spec,
          end = frames[2].svg.replace(/<[^>]*>/g, " ");
        let expected;
        switch (kind) {
          case "div":
            expected = a % b || a / b;
            break;
          case "sum":
            expected = (a - b) / 2;
            break;
          case "mul":
          case "area":
            expected = a * b;
            break;
          case "perimeter":
            expected = 2 * (a + b);
            break;
          case "decimal":
            expected = (a + b) / 10;
            break;
          case "fraction":
            expected = b === 10 ? a / 10 : a;
            break;
          case "place":
            expected = Math.floor(a / b) % 10;
            break;
          case "angle":
            expected = a < 90 ? "锐角" : a === 90 ? "直角" : "钝角";
            break;
          case "sub":
            expected = a - b;
            break;
          default:
            expected = a + b;
        }
        assert.equal(String(expected), q.answer);
        assert.ok(end.includes(q.answer), JSON.stringify({ spec, end }));
        if (kind === "div" && a % b) assert.ok(end.includes("余 " + q.answer));
        if (kind === "decimal")
          assert.ok(end.includes("= " + ((a + b) / 10).toFixed(1)));
        if (
          kind === "sum" ||
          kind === "sub" ||
          kind === "mul" ||
          kind === "add" ||
          kind === "div"
        )
          assert.ok(
            frames[0].svg.includes("?") || frames[0].svg.includes("？"),
          );
      }
  assert.equal(found.size, 13);
});

test("initial animation carries numeric-only data and unsupported parameters open a blank board", () => {
  const spec = { kind: "sum", a: 36, b: 8 };
  const start = load(spec).config;
  assert.equal(start.frames.length, 3);
  assert.doesNotMatch(start.frames[0].svg, />14<|>22<|>28</);
  assert.match(start.frames[2].svg, /28 ÷ 2 = 14/);
  for (const spec of [
    { kind: "sub", a: 6, b: 8 },
    { kind: "fraction", a: 1, b: 999999 },
    { kind: "div", a: 5, b: 0 },
    { kind: "place", a: Infinity, b: 10 },
    { kind: "add", a: 1.1, b: 1 },
  ]) {
    assert.deepEqual(diagramFrames(spec), []);
  }
});

test("selection waits for confirmation, unchecked preview stays local and cancelled teaching cannot reappear", () => {
  const x = simulate(null, "", true);
  x.click("select");
  const pen = (clientX, clientY) => ({
    button: 0,
    pointerId: 4,
    pointerType: "pen",
    clientX,
    clientY,
    type: "pointerup",
  });
  x.get("ink").onpointerdown(pen(20, 30));
  x.get("ink").onpointerup(pen(70, 100));
  assert.equal(x.get("panel").hidden, false);
  assert.equal(x.get("attach").checked, true);
  assert.equal(x.get("topic").checked, false);
  assert.equal(x.get("prior").checked, false);
  assert.equal(x.get("preview").width, 100);
  assert.equal(x.get("preview").height, 140);
  assert.deepEqual(x.activity(), []);
  x.get("question").value = "两份怎么数？";
  x.get("attach").checked = false;
  x.click("submit");
  const cmd = x.messages.at(-1);
  assert.equal(cmd.type, "ask");
  assert.deepEqual(cmd.question, {
    goal: "check",
    ask: "两份怎么数？",
    includeTopic: false,
    context: "",
  });
  x.click("dismiss");
  assert.deepEqual(x.messages.at(-1), { type: "cancel", id: cmd.id });
  x.receive({
    type: "lesson",
    id: cmd.id,
    frames: [{ svg: "late", caption: "late" }],
  });
  assert.equal(x.get("figure").innerHTML, "");
});
test("audio finishes one step at a time, stale completions are ignored and the solution requires a tap", () => {
  const x = simulate({ kind: "sum", a: 36, b: 8 });
  x.click("listen");
  const voice = x.messages.at(-1);
  assert.equal(voice.type, "speak");
  x.receive({ type: "ended", id: voice.id });
  assert.equal(x.get("next").textContent, "看答案");
  const second = x.messages.at(-1);
  assert.ok(second.id > voice.id);
  x.receive({ type: "ended", id: voice.id });
  assert.equal(x.get("listen").textContent, "停朗读");
  x.receive({ type: "ended", id: second.id });
  assert.equal(x.get("listen").textContent, "听讲解");
  assert.equal(x.activity().includes("answer"), false);
  x.click("next");
  assert.equal(x.activity().at(-1), "answer");
});
test("the teacher's board preserves original pan, ink and prior question when returning", async () => {
  const state = { v: 1, camera: [95, 98, 1.6], lines: [[0, 12, 80, 91, 21]] };
  const x = simulate(null, JSON.stringify(state), true);
  await x.click("ask");
  x.get("attach").checked = false;
  x.click("explain");
  x.click("submit");
  const cmd = x.messages.at(-1);
  x.receive({
    type: "lesson",
    id: cmd.id,
    frames: [
      { write: "one", svg: "one", caption: "one" },
      { write: "two", svg: "two", caption: "two" },
    ],
  });
  assert.equal(x.get("figure").innerHTML, "one");
  assert.equal(x.get("switch").textContent, "回原题");
  assert.deepEqual(JSON.parse(x.save()), state);
  x.click("switch");
  assert.equal(x.get("figure").innerHTML, "");
  assert.deepEqual(JSON.parse(x.save()), state);
});

function draw(board, from, to, pointerType = "touch") {
  const ink = board.get("ink");
  const at = ([clientX, clientY]) => ({
    pointerId: 1,
    pointerType,
    button: 0,
    clientX,
    clientY,
  });
  ink.onpointerdown(at(from));
  ink.onpointermove(at(to));
  ink.onpointerup({ ...at(to), type: "pointerup" });
}

test("undo stays in the main bar and restores erased strokes without opening tools", () => {
  const { html } = load(null, "", true);
  const bar = html.match(/<nav id="bar"[^>]*>([\s\S]*?)<\/nav>/)[1];
  assert.match(bar, /id="undo"/);
  assert.match(bar, /id="erase"/);
  assert.doesNotMatch(bar, /id="(?:clear|redo|line|fit)"/);
  const x = simulate(null, "", true);
  assert.equal(x.get("steps").hidden, true);
  assert.equal(x.get("undo").disabled, true);
  assert.equal(x.get("tray").hidden, true);
  x.click("tools");
  assert.equal(x.get("tools")["aria-expanded"], "true");
  x.click("adult");
  assert.equal(x.get("tray").hidden, true);
  draw(x, [10, 20], [60, 20]);
  const before = x.save();
  assert.equal(JSON.parse(before).lines[0][0], 1);
  assert.equal(x.get("undo").disabled, false);
  x.click("erase");
  assert.equal(x.get("erase").textContent, "用笔");
  draw(x, [30, 20], [30, 40]);
  assert.deepEqual(JSON.parse(x.save()).lines, []);
  x.click("undo");
  assert.equal(x.save(), before);
  assert.equal(x.get("tray").hidden, true);
  x.click("erase");
  assert.equal(x.get("adult")["aria-pressed"], "true");
  draw(x, [70, 80], [80, 90]);
  assert.equal(JSON.parse(x.save()).lines[1][0], 1);
  assert.equal(x.get("redo").disabled, true);
});

test("choosing a shape closes the tray, tapping outside doesn't draw, and clear needs two taps", () => {
  const x = simulate(null, "", true);
  x.click("tools");
  x.get("tray").onclick({ target: x.get("palette") });
  assert.equal(x.get("tray").hidden, false);
  x.get("tray").onclick({ target: x.get("tray") });
  assert.equal(x.get("tray").hidden, true);
  assert.deepEqual(x.messages, []);
  x.click("tools");
  x.click("rect");
  assert.equal(x.get("tray").hidden, true);
  assert.equal(x.get("toolName").textContent, "矩形");
  draw(x, [30, 25], [75, 120]);
  const shape = x.save();
  assert.equal(JSON.parse(shape).lines[0].length, 11);
  x.click("undo");
  assert.deepEqual(JSON.parse(x.save()).lines, []);
  x.click("tools");
  x.click("redo");
  assert.equal(x.save(), shape);
  assert.equal(x.get("tray").hidden, true);
  x.click("tools");
  x.click("clear");
  assert.equal(x.get("clear").textContent, "确认清空");
  assert.equal(x.get("tray").hidden, false);
  x.click("tools");
  x.click("tools");
  x.click("clear");
  assert.equal(x.save(), shape);
  x.click("clear");
  assert.equal(x.get("tray").hidden, true);
  assert.deepEqual(JSON.parse(x.save()).lines, []);
  x.click("undo");
  assert.equal(x.save(), shape);
});

test("diagram captions persist while changing drawing tools and pinching never commits a stroke", () => {
  const x = simulate({ kind: "sum", a: 36, b: 8 });
  const first = x.get("caption").textContent;
  x.click("tools");
  x.click("circle");
  assert.equal(x.get("caption").textContent, first);
  const point = (pointerId, clientX) => ({
    pointerId,
    clientX,
    clientY: 160,
    button: 0,
    pointerType: "touch",
  });
  const ink = x.get("ink");
  ink.onpointerdown(point(1, 120));
  ink.onpointerdown(point(2, 200));
  ink.onpointermove(point(2, 280));
  ink.onpointerup({ ...point(2, 280), type: "pointerup" });
  ink.onpointerup({ ...point(1, 120), type: "pointerup" });
  assert.equal(JSON.parse(x.save()).camera[2], 2);
  assert.deepEqual(JSON.parse(x.save()).lines, []);
  x.click("tools");
  x.click("select");
  assert.equal(x.get("tray").hidden, true);
  assert.equal(x.get("caption").textContent, first);
  x.click("erase");
  assert.equal(x.get("student")["aria-pressed"], "true");
  x.click("show");
  assert.equal(x.get("steps").hidden, true);
  assert.equal(x.get("caption").textContent, "");
  assert.equal(x.get("again").hidden, true);
});

test("long step text opens over the board and folds away on resize or exit", () => {
  const x = simulate({ kind: "sum", a: 36, b: 8 });
  const cap = x.get("caption");
  cap.scrollHeight = 126;
  cap.clientHeight = 42;
  x.resize();
  assert.equal(cap.role, "button");
  x.click("caption");
  assert.equal(x.get("reading").hidden, false);
  assert.equal(x.get("fullCaption").textContent, cap.textContent);
  assert.equal(cap["aria-expanded"], "true");
  x.click("fold");
  assert.equal(cap["aria-expanded"], "false");
  x.click("caption");
  cap.scrollHeight = 42;
  x.resize();
  assert.equal(x.get("reading").hidden, true);
  assert.equal(cap.role, undefined);
  x.click("show");
  assert.equal(x.get("fullCaption").textContent, "");
  assert.deepEqual(x.activity(), ["hint"]);
});
