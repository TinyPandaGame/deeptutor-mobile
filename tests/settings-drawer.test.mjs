import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const { outputText } = ts.transpileModule(
  readFileSync(new URL("../src/app/(tabs)/me.tsx", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } },
);
const jsx = (type, props) => ({ type, props });
function nodes(value) {
  if (Array.isArray(value)) return value.flatMap(nodes);
  return value?.props ? [value, ...nodes(value.props.children), ...nodes(value.props.right)] : [];
}

function host(mode = "account") {
  const state = [], actions = [], alerts = [];
  let cursor = 0;
  let afterClose;
  const dependencies = {
    react: { useState(initial) {
      const index = cursor++;
      if (!(index in state)) state[index] = initial;
      return [state[index], value => { state[index] = value; }];
    } },
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "Fragment" },
    "react-native": { Alert: { alert: (...args) => alerts.push(args) }, Text: "Text", View: "View" },
    "expo-router": { router: { push: path => actions.push(path) } },
    "../../lib/auth": { useAuth: () => ({
      api: { mode }, user: { username: "示例账号" }, config: { kind: "server", origin: "https://school.example.com" },
      logout: async () => { actions.push("logout"); }, editConnections: () => actions.push("connections"),
    }) },
    "../../lib/app-release": { APP_RELEASE: "0.4.8" },
    "../../features/common": { feature: name => actions.push(name) },
    "../../components/SideDrawer": { SideDrawer: "SideDrawer" },
    "../../components/ThemeChoices": { ThemeChoices: "ThemeChoices" },
    "../../ui": {
      useUiTheme: () => ({ C: {}, s: {} }), Button: "Button", Heading: "Heading", Icon: "Icon",
      Page: "Page", Row: "Row", Section: "Section",
    },
  };
  const module = { exports: {} };
  vm.runInNewContext(outputText, { module, exports: module.exports, require(name) {
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency ${name}`);
    return dependencies[name];
  } });
  const find = (list, title) => list.find(node => node.props.title === title && ["Button", "Row"].includes(node.type));
  const render = () => {
    cursor = 0;
    const page = nodes(module.exports.default());
    const drawer = page.find(node => node.type === "SideDrawer").props;
    const contents = drawer.visible ? nodes(drawer.children(next => {
      afterClose = next;
      drawer.onClose();
    })) : [];
    return { page, contents, open: drawer.visible };
  };
  return {
    actions, alerts, find, render,
    open() { find(render().page, "设置").props.onPress(); return render().contents; },
    finishDismissal() { const next = afterClose; afterClose = undefined; next?.(); },
  };
}

test("settings stay in their drawer and actions wait until it closes", () => {
  const ui = host();
  const { page, contents, open } = ui.render();
  assert.equal(open, false);
  assert.equal(contents.length, 0);
  for (const title of ["历史对话", "学习记忆", "学习工作区"]) assert.ok(ui.find(page, title));
  assert.equal(ui.find(page, "模型与密钥"), undefined);
  assert.equal(ui.open().find(node => node.type === "ThemeChoices").props.singleColumn, true);

  for (const [title, action] of [
    ["阅读显示", "display"], ["管理服务连接", "connections"],
    ["模型与密钥", "/models"], ["账号与学习资料", "profile"], ["应用更新", "/updates"],
  ]) {
    const before = ui.actions.length;
    ui.find(ui.open(), title).props.onPress();
    assert.equal(ui.render().open, false);
    assert.equal(ui.actions.length, before);
    ui.finishDismissal();
    assert.equal(ui.actions.at(-1), action);
  }
});

test("leaving the account or anonymous service confirms after the drawer closes", () => {
  for (const [mode, title, confirm] of [
    ["account", "退出当前账号", "退出"], ["anonymous", "断开服务连接", "断开"],
  ]) {
    const ui = host(mode);
    ui.find(ui.open(), title).props.onPress();
    assert.equal(ui.render().open, false);
    assert.deepEqual(ui.alerts, []);
    ui.finishDismissal();
    const [heading, , buttons] = ui.alerts[0];
    assert.equal(heading, `${title}？`);
    assert.equal(buttons[0].text, "取消");
    assert.deepEqual(ui.actions, []);
    assert.equal(buttons[1].text, confirm);
    buttons[1].onPress();
    assert.deepEqual(ui.actions, ["logout"]);
  }
});
