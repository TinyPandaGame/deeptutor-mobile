import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createContext, runInContext } from "node:vm";
import { scannedConnection } from "../src/lib/connection.ts";

const html = readFileSync(new URL("../docs/connect-qr.html", import.meta.url), "utf8");
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);

function desktopPage() {
  const kind = { value: "computer" };
  const handlers = new Map();
  const fields = new Map([
    ["connect-form", {
      elements: { namedItem: () => kind },
      addEventListener: (event, callback) => handlers.set(event, callback),
    }],
    ["address", { removeAttribute() {}, setAttribute() {}, focus() {} }],
    ["address-hint", {}],
    ["address-error", {}],
    ["result", { hidden: true }],
    ["empty", { hidden: false }],
    ["caption", {}],
    ["qr", { getContext: () => ({ fillRect() {} }) }],
  ]);
  const context = createContext({ URL, document: { getElementById: id => fields.get(id) } });
  for (const script of scripts) runInContext(script, context);
  return { fields, handlers, kind, payloadFor: runInContext("connectionQrPayload", context) };
}

test("offline desktop QR passes the address and connection type to the mobile parser", () => {
  const page = desktopPage();
  for (const [input, kind, origin] of [
    ["192.168.1.20:3782", "computer", "http://192.168.1.20:3782"],
    ["[fd00::1]:443", "computer", "http://[fd00::1]:443"],
    ["tutor.example.com", "server", "https://tutor.example.com"],
    ["https://tutor.example.com:8443/", "server", "https://tutor.example.com:8443"],
  ]) {
    const { payload } = page.payloadFor(input, kind);
    const oppositeKind = kind === "server" ? "computer" : "server";
    assert.deepEqual(scannedConnection(payload, oppositeKind), { kind, origin });
  }
});

test("desktop form hides the previous QR as soon as an address changes", () => {
  const { fields, handlers, kind } = desktopPage();
  kind.value = "server";
  fields.get("address").value = "tutor.example.com";
  const submit = () => handlers.get("submit")({ preventDefault() {} });
  submit();
  assert.equal(fields.get("result").hidden, false);
  assert.equal(fields.get("caption").textContent, "我的服务器 · https://tutor.example.com");
  fields.get("address").value = "http://tutor.example.com";
  handlers.get("input")();
  assert.equal(fields.get("result").hidden, true);
  submit();
  assert.equal(fields.get("result").hidden, true);
  assert.match(fields.get("address-error").textContent, /HTTPS/);
});

test("desktop QR rejects credentials, paths, and local-only addresses", () => {
  const page = desktopPage();
  for (const input of [
    "https://user:pass@tutor.test",
    "https://tutor.example.com/api/..",
    "https://tutor.example.com?",
    "https://tutor.example.com/#",
    "https://localhost",
    "https://127.1",
  ]) assert.throws(() => page.payloadFor(input, "server"), { name: "Error" });
  assert.throws(() => page.payloadFor("https://tutor.example.com", "other"), { name: "Error" });
});
