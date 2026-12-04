import assert from "node:assert/strict";
import test from "node:test";
import { TutorClient } from "../src/lib/client.ts";
import {
  streamPresentedPages,
  toolPresentedPages,
  withoutPresentedImage,
} from "../src/lib/presented-sources.ts";

const origin = "https://tutor.example.com";
const path = (page: number, region = "10%2C20%2C150%2C250") =>
  `/api/knowledge-bases/%E6%95%99%E6%9D%90/source-page?source_path=chapter.pdf&source_hash=fixture&page=${page}&region=${region}`;
const client = new TutorClient({ origin, kind: "server" });
const contentPath = (value: string) => client.contentPath(value);

test("merges official page rows with compatibility mirrors and keeps the first page title", () => {
  const firstPage = { title: "第一张教材图", presentation: "teaching", preview_url: path(1) };
  const secondPage = { title: "同页另一裁图", presentation: "reveal", preview_url: path(1, "25%2C35%2C100%2C150") };
  const thirdPage = { title: "下一页", presentation: "reveal", preview_url: path(2) };
  const mirror = { title: "重复镜像", image_url: origin + path(1) };
  const pages = toolPresentedPages({
    type: "tool_result",
    metadata: {
      tool_metadata: { presented_sources: [firstPage, secondPage], visualization: mirror },
      presented_sources: [firstPage, thirdPage],
    },
  }, contentPath);

  assert.deepEqual(pages, [firstPage, secondPage, thirdPage].map(row => ({ path: row.preview_url, title: row.title })));
  assert.equal(withoutPresentedImage(mirror, pages, contentPath), undefined);
});

test("recognizes the reported mirror-only tool and preserves non-image visualization content", () => {
  const mirror = { image_url: origin + path(1), text: "另附的讲解" };
  const pages = toolPresentedPages({
    type: "tool_result",
    metadata: { tool_metadata: { visualization: mirror } },
  }, contentPath);

  assert.deepEqual(pages, [{ path: path(1), title: "教材原页" }]);
  assert.deepEqual(withoutPresentedImage(mirror, pages, contentPath), { text: "另附的讲解" });
  assert.equal(mirror.image_url, origin + path(1));
  const unrelated = { image_url: "/api/workspace/files/diagram.png" };
  assert.equal(withoutPresentedImage(unrelated, pages, contentPath), unrelated);
});

test("publishes only explicit teaching and reveal rows on the secured source-page route", () => {
  const row = { title: "教材原页", presentation: "teaching", preview_url: path(1) };
  const urlWithCredentials = new URL(path(1), origin);
  urlWithCredentials.username = "reader";
  const rows = [
    { ...row, presentation: "inspect" },
    { ...row, title: 1 },
    { ...row, preview_url: "https://other.example.com" + path(1) },
    { ...row, preview_url: urlWithCredentials.href },
    { ...row, preview_url: "//tutor.example.com" + path(1) },
    { ...row, preview_url: "/api/workspace/files/figure.png" },
    { ...row, preview_url: "/api/knowledge-bases/book/source-page" },
    { ...row, preview_url: path(1) + "#figure" },
    { ...row, preview_url: path(1).replace("/source-page", "/source-page/extra") },
    { ...row, preview_url: origin + path(1) },
    row,
  ];
  assert.deepEqual(streamPresentedPages({ type: "sources", source: "mastery_path", metadata: { sources: rows } }, contentPath),
    [{ path: path(1), title: row.title }]);
  assert.deepEqual(streamPresentedPages({ type: "sources", source: "other", metadata: { sources: rows } }, contentPath), []);
  assert.deepEqual(toolPresentedPages({ type: "progress", metadata: { presented_sources: rows } }, contentPath), []);
});

test("renders legacy result source images without discarding the other result content", () => {
  const payload = { image_url: path(1), title: "原页", explanation: "配套讲解" };
  const pages = toolPresentedPages({ type: "result", metadata: payload }, contentPath);
  assert.deepEqual(pages, [{ path: path(1), title: "原页" }]);
  assert.deepEqual(toolPresentedPages({
    type: "result",
    metadata: { ...payload, visualization: { image_url: origin + path(1), title: "原页" } },
  }, contentPath), pages);
  assert.deepEqual(withoutPresentedImage(payload, pages, contentPath), { title: "原页", explanation: "配套讲解" });
  assert.equal(withoutPresentedImage({ image_url: path(1), title: "原页", response: undefined }, pages, contentPath), undefined);
});

test("rejects dot segments in the wire path before URL canonicalization can erase them", () => {
  const prefix = "/api/knowledge-bases/";
  const variants = [
    "/other/.." + path(1),
    path(1).replace(prefix, "/api/./knowledge-bases/"),
    path(1).replace(prefix, "/api/%2E/knowledge-bases/"),
    path(1).replace(prefix, prefix + "other/%2E%2e/"),
    origin + path(1).replace(prefix, prefix + "other/.%2e/"),
  ];
  for (const image_url of variants) {
    assert.equal(contentPath(image_url), path(1), "the generic URL resolver normalizes this path");
    const visualization = { image_url };
    const pages = toolPresentedPages({ type: "tool_result", metadata: { visualization } }, contentPath);
    assert.deepEqual(pages, []);
    assert.equal(withoutPresentedImage(visualization, pages, contentPath), visualization);
  }
});
