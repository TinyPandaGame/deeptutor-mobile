import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import * as curriculum from "../src/lib/daily-curriculum.ts";
import * as session from "../src/lib/daily-session.ts";
import * as problems from "../src/lib/daily-problems.ts";

function load(file, deps) {
  const source = readFileSync(
    new URL("../src/" + file, import.meta.url),
    "utf8",
  );
  const output = ts.transpileModule(source, {
    fileName: file,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const exports = {};
  vm.runInNewContext(output, {
    exports,
    require: (k) => {
      if (!(k in deps)) throw Error(k);
      return deps[k];
    },
    setTimeout,
    clearTimeout,
  });
  return exports;
}
function files() {
  const data = new Map();
  class Directory {
    constructor(...parts) {
      this.path = parts.join("/");
    }
    create() {}
  }
  class File {
    constructor(dir, name) {
      this.dir = dir;
      this.name = name;
    }
    get id() {
      return this.dir.path + "/" + this.name;
    }
    get exists() {
      return data.has(this.id);
    }
    textSync() {
      assert.ok(this.exists);
      return data.get(this.id);
    }
    write(s) {
      data.set(this.id, s);
    }
    delete() {
      data.delete(this.id);
    }
    rename(name) {
      const value = this.textSync();
      this.delete();
      this.name = name;
      assert.equal(this.exists, false);
      this.write(value);
    }
  }
  const mod = load("lib/daily-storage.ts", {
    "expo-file-system": { Directory, File, Paths: { document: "test" } },
  });
  return { data, mod };
}
test("lesson data is isolated per server, user and workspace, never shared with anonymous spaces", () => {
  const {
    data,
    mod: { dailyStorage },
  } = files();
  const owners = [
    "account:one/alex:w",
    "account:one/b:w",
    "account:one/alex:z",
    "account:two/alex:w",
    "anonymous:one/alex:w",
  ];
  owners.forEach((scope, i) => {
    const store = dailyStorage(scope);
    assert.equal(store.read("progress-2"), null);
    store.write("progress-2", String(i));
    store.write("board-2-sub-9-9-0", "drawing" + i);
    store.write("progress-2", String(i + 1));
    assert.throws(() => store.write("../bad", ""));
  });
  owners.forEach((scope, i) => {
    const store = dailyStorage(scope);
    assert.equal(store.read("progress-2"), String(i + 1));
    assert.equal(store.read("board-2-sub-9-9-0"), "drawing" + i);
  });
  const original = [...data.keys()].find((k) => k.endsWith("/progress-2.json"));
  const owner = JSON.parse(data.get(original)).owner;
  data.delete(original);
  assert.equal(dailyStorage(owner).read("progress-2"), "0");
  data.set(original, JSON.stringify({ owner: "other", value: "foreign" }));
  assert.throws(() => dailyStorage(owner).read("progress-2"));
  assert.throws(() => dailyStorage(owner).write("progress-2", "oops"));
});

const jsx = (type, props) => ({ type, props });
function nodes(el) {
  if (Array.isArray(el)) return el.flatMap(nodes);
  return el?.props
    ? [el, ...nodes(el.props.children), ...nodes(el.props.right)]
    : [];
}
function screen(grade = "小学四年级", mode = "account") {
  const { mod } = files(),
    calls = [],
    requests = [],
    states = [];
  let cursor = 0,
    root;
  const value = grade
    ? {
        grade_level: grade,
        curriculum: "人教版上册",
        reading_level: "可以独立阅读",
      }
    : null;
  const api = {
    mode,
    scope: "fixture-a",
    user: { role: mode === "account" ? "user" : "admin" },
  };
  const { DailyLesson } = load("features/daily-lesson.tsx", {
    react: {
      useState(initial) {
        const i = cursor++;
        if (!(i in states))
          states[i] = typeof initial === "function" ? initial() : initial;
        return [
          states[i],
          (v) => {
            states[i] = typeof v === "function" ? v(states[i]) : v;
          },
        ];
      },
      useMemo: (f) => f(),
      useCallback: (f) => f,
      useEffect: (f) => f(),
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      Keyboard: { dismiss() {} },
      Text: "Text",
      View: "View",
      Pressable: "Pressable",
      useWindowDimensions: () => ({ width: 390, fontScale: 1 }),
    },
    "expo-router": { useFocusEffect: () => {} },
    "../lib/auth": { useAuth: () => ({ api }) },
    "../lib/resources": {
      useResource: (path) => {
        if (path) requests.push(path);
        return {
          data: !path
            ? null
            : path.includes("learner-profile")
              ? { learner_profile: value }
              : { materials: [] },
          loading: false,
        };
      },
    },
    "../lib/daily-curriculum": curriculum,
    "../lib/daily-session": session,
    "../lib/daily-problems": problems,
    "../lib/daily-storage": mod,
    "../ui": {
      Button: "Button",
      Field: "Field",
      Heading: "Heading",
      Icon: "Icon",
      Loading: "Loading",
      Page: "Page",
      Row: "Row",
      useUiTheme: () => ({ C: {}, s: {} }),
    },
    "./common": {
      feature: (...arg) => calls.push(arg),
      ask: (_, text) => calls.push(["ask", text]),
      Chips: "Chips",
      SmallAction: "Button",
    },
    "./daily-canvas": { DailyCanvas: "Canvas" },
    "./daily-route": {
      DailyRoute: "Picker",
      locationLabel: (r) => curriculum.skills[session.subject(r)],
    },
    "./read-aloud": { ReadAloud: "Audio" },
  });
  function render() {
    cursor = 0;
    root = DailyLesson();
    while (typeof root.type === "function") root = root.type(root.props);
    return nodes(root);
  }
  const find = (type) => render().find((x) => x.type === type)?.props;
  function tap(title) {
    const item = render().find((x) => x.props.title === title);
    assert.ok(item, title);
    item.props.onPress();
  }
  return { render, tap, find, calls, requests };
}
test("classroom reads the learner once per focus, displays the right grade and never mandates an activity", () => {
  const { find, requests, tap, calls } = screen();
  assert.equal(find("Picker").grade, 4);
  assert.equal(find("Picker").state.route.book, "4a");
  assert.ok(requests.includes("/api/auth/profile/learner-profile"));
  assert.equal(find("Canvas"), undefined);
  assert.equal(find("Field"), undefined);
  tap("修改学习资料");
  assert.equal(calls[0][0], "profile");
  tap("看讲解");
  tap("今天先到这");
  assert.equal(find("Picker").state.history.length, 0);
  tap("继续这一课");
  tap("问老师");
  assert.match(calls[1][1], /小学四年级/);
  assert.match(calls[1][1], /可以独立阅读/);
  assert.equal(find("Picker").state.evidence.big, undefined);
});
test("missing profile and anonymous access allow a local grade without a server mutation", () => {
  for (const mode of ["anonymous", "account"]) {
    const { find, calls, requests } = screen("", mode);
    assert.ok(find("Chips"));
    find("Chips").onChange("2");
    assert.equal(find("Picker").state.route.book, "2a");
    if (mode === "anonymous")
      assert.ok(!requests.includes("/api/auth/profile/learner-profile"));
    assert.equal(calls.length, 0);
  }
});
test("board, prerequisite, draft and answer callbacks stay with the selected question", () => {
  const { tap, find } = screen();
  find("Picker").select(session.onChain("sum"));
  tap("我来答");
  find("Field").onChangeText("12");
  tap("用板书");
  assert.equal(find("Canvas").writing, true);
  find("Canvas").onSave("saved drawing");
  find("Canvas").onClose();
  tap("补一步 · 平均分");
  tap("用板书");
  assert.equal(find("Canvas").initial, "");
  find("Canvas").onClose();
  tap("返回原题 · 和差问题");
  assert.equal(find("Field").value, "12");
  tap("看动画");
  assert.equal(find("Canvas").initial, "saved drawing");
  assert.equal(find("Canvas").writing, false);
  find("Canvas").onHelp("hint");
  find("Canvas").onClose();
  const s = find("Picker").state;
  find("Field").onChangeText(
    problems.problem("sum", session.workFor(s).seed).answer,
  );
  tap("确定");
  assert.equal(find("Picker").state.evidence.sum.outcome, "提示后完成");
  tap("再练一题");
  tap("用板书");
  assert.equal(find("Canvas").initial, "");
});
