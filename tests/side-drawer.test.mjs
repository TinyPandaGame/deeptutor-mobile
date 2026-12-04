import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("../src/components/SideDrawer.tsx", import.meta.url), "utf8");
const code = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;

function setup({ platform = "android", width = 390, reduceMotion = false } = {}) {
  const slots = [], effects = [], calls = [], animations = [];
  const frames = new Map();
  let cursor = 0, changed = false, queued = [], tree, token = 0;
  const jsx = (type, props) => ({ type, props });
  const react = {
    useRef(initial) { const i = cursor++; return slots[i] ??= { current: initial }; },
    useState(initial) {
      const i = cursor++;
      if (!(i in slots)) slots[i] = typeof initial === "function" ? initial() : initial;
      return [slots[i], (value) => {
        const next = typeof value === "function" ? value(slots[i]) : value;
        if (!Object.is(slots[i], next)) { slots[i] = next; changed = true; }
      }];
    },
    useCallback(callback, dependencies) {
      const i = cursor++, previous = slots[i];
      if (previous && dependencies.every((value, j) => Object.is(value, previous.dependencies[j]))) return previous.callback;
      slots[i] = { callback, dependencies };
      return callback;
    },
    useEffect(effect, dependencies) {
      const i = cursor++, previous = effects[i];
      if (previous && dependencies.every((value, j) => Object.is(value, previous.dependencies[j]))) return;
      queued.push(() => {
        previous?.cleanup?.();
        effects[i] = { dependencies, cleanup: effect() };
      });
    },
  };
  const native = {
    ...Object.fromEntries(["View", "Modal", "ScrollView", "Text", "Pressable"].map(name => [name, name])),
    StyleSheet: { create: value => value, absoluteFill: {}, hairlineWidth: 1 },
    Platform: { OS: platform },
    useWindowDimensions: () => ({ width }),
    Easing: { out: value => value, in: value => value, cubic: 3 },
    Animated: {
      View: "Animated.View",
      Value: class {
        setValue() {}
        interpolate(config) { return config; }
      },
      timing(_, options) {
        const animation = {
          options,
          active: false,
          start(done) { this.active = true; this.done = done; animations.push(this); },
          stop() { if (this.active) { this.active = false; this.done({ finished: false }); } },
          finish() { assert.ok(this.active); this.active = false; this.done({ finished: true }); },
        };
        return animation;
      },
    },
  };
  const deps = {
    react,
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": native,
    "react-native-safe-area-context": { SafeAreaProvider: "SafeAreaProvider", SafeAreaView: "SafeAreaView" },
    "../ui": { useUiTheme: () => ({ C: {}, s: {}, comic: true, reduceMotion }), Icon: "Icon" },
  };
  const module = { exports: {} };
  vm.runInNewContext(code, {
    module, exports: module.exports,
    require(name) { assert.ok(Object.hasOwn(deps, name)); return deps[name]; },
    requestAnimationFrame(fn) { frames.set(++token, fn); return token; },
    cancelAnimationFrame(id) { frames.delete(id); },
  });
  const props = {
    title: "学习工具",
    visible: false,
    onClose() { calls.push("close"); props.visible = false; changed = true; },
    children: dismiss => jsx("Tool", { onPress: () => dismiss(() => calls.push("open tool")) }),
  };
  const flatten = node => Array.isArray(node) ? node.flatMap(flatten) :
    node && typeof node === "object" ? [node, ...flatten(node.props.children)] : [];
  const ui = {
    calls, animations, props,
    render() {
      do {
        cursor = 0; changed = false; queued = [];
        tree = flatten(module.exports.SideDrawer(props));
        if (!changed) queued.forEach(run => run());
      } while (changed);
    },
    node(type, check = () => true) { return tree.find(node => node.type === type && check(node.props)); },
    open() { props.visible = true; ui.render(); },
    finishAnimation() { animations.at(-1).finish(); ui.render(); },
    frame() {
      for (const [id, callback] of frames) { frames.delete(id); callback(); }
      ui.render();
    },
  };
  ui.render();
  return ui;
}

test("opens a bounded, scrollable side panel with a large close button and no hidden controls", () => {
  const ui = setup({ width: 1024 });
  assert.equal(ui.node("Tool"), undefined);
  ui.open();
  const panel = ui.node("Animated.View", props => props.accessibilityViewIsModal);
  assert.equal(panel.props.style[1].width, 408);
  assert.deepEqual(Array.from(ui.node("SafeAreaView").props.edges), ["top", "bottom", "left", "right"]);
  assert.ok(ui.node("ScrollView"));
  assert.equal(ui.node("Text", props => props.accessibilityRole === "header").props.children, "学习工具");
  const close = ui.node("Pressable", props => props.accessibilityLabel === "关闭抽屉");
  assert.equal(close.props.style({ pressed: false })[1].height, 48);
  assert.equal(ui.animations[0].options.toValue, 1);
  assert.equal(ui.animations[0].options.useNativeDriver, true);
  ui.finishAnimation();
  ui.node("Modal").props.onRequestClose();
  ui.render();
  ui.finishAnimation();
  assert.deepEqual(ui.calls, ["close"]);
  assert.equal(ui.node("Tool"), undefined);
});

test("iOS defers actions until native dismissal and prevents duplicate taps", () => {
  const ui = setup({ platform: "ios" });
  ui.open(); ui.finishAnimation();
  const press = ui.node("Tool").props.onPress;
  press(); press();
  ui.render(); ui.finishAnimation(); ui.frame();
  assert.deepEqual(ui.calls, ["close"]);
  const close = ui.node("Modal").props.onDismiss;
  close(); close();
  assert.deepEqual(ui.calls, ["close", "open tool"]);
});

test("Android defers actions past the hidden commit and reduced motion skips animation", () => {
  const ui = setup({ reduceMotion: true, width: 320 });
  ui.open();
  assert.equal(ui.node("Animated.View", props => props.accessibilityViewIsModal).props.style[1].width, 288);
  ui.node("Tool").props.onPress();
  ui.render();
  assert.equal(ui.node("Modal").props.visible, false);
  assert.deepEqual(ui.calls, ["close"]);
  assert.equal(ui.animations.length, 0);
  ui.frame();
  assert.deepEqual(ui.calls, ["close", "open tool"]);
  ui.open();
  ui.node("Pressable", props => props.accessibilityElementsHidden).props.onPress();
  ui.render(); ui.frame();
  assert.deepEqual(ui.calls, ["close", "open tool", "close"]);
});

test("reopening an interrupted drawer cancels the queued action", () => {
  const ui = setup({ platform: "ios" });
  ui.open(); ui.finishAnimation();
  ui.node("Tool").props.onPress();
  ui.render(); ui.open(); ui.finishAnimation();
  ui.node("Modal").props.onDismiss();
  assert.deepEqual(ui.calls, ["close"]);
  assert.ok(ui.node("Tool"));
});
