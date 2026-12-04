import type { TurnEvent } from "./client";

type Data = Record<string, unknown>;
type ResolveContentPath = (value: string) => string;
export type PresentedPage = { path: string; title: string };

function object(value: unknown): Data {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Data : {};
}

function previewPath(value: unknown, contentPath: ResolveContentPath): string {
  if (typeof value !== "string" || !/^(?:\/(?!\/)|https?:\/\/)/i.test(value) || /[#\\\r\n\t]/.test(value))
    return "";
  // URL parsing removes literal and escaped dot segments. Validate the wire path first.
  const rawPath = value.replace(/^https?:\/\/[^/?]+/i, "").split("?", 1)[0];
  if (rawPath.split("/").some(segment => /^(?:\.|%2e){1,2}$/i.test(segment))) return "";
  try {
    const path = contentPath(value);
    return /^\/api\/knowledge-bases\/[A-Za-z0-9_%.-]+\/source-page\?.+$/.test(path) ? path : "";
  } catch {
    return "";
  }
}

function addRows(pages: Map<string, PresentedPage>, rows: unknown, contentPath: ResolveContentPath) {
  if (!Array.isArray(rows)) return;
  for (const value of rows) {
    const row = object(value);
    if ((row.presentation !== "teaching" && row.presentation !== "reveal") || typeof row.title !== "string")
      continue;
    const path = previewPath(row.preview_url, contentPath);
    if (path && !pages.has(path)) pages.set(path, { path, title: row.title || "教材原页" });
  }
}

export function toolPresentedPages(event: TurnEvent, contentPath: ResolveContentPath): PresentedPage[] {
  if (event.type !== "tool_result" && event.type !== "result") return [];
  const outer = object(event.metadata);
  const tool = object(outer.tool_metadata);
  const pages = new Map<string, PresentedPage>();
  addRows(pages, tool.presented_sources, contentPath);
  addRows(pages, outer.presented_sources, contentPath);
  const images = [object(tool.visualization), object(outer.visualization)];
  if (event.type === "result") images.push(outer);
  for (const image of images) {
    const path = previewPath(image.image_url, contentPath);
    if (path && !pages.has(path))
      pages.set(path, { path, title: typeof image.title === "string" && image.title || "教材原页" });
  }
  return [...pages.values()];
}

export function streamPresentedPages(event: TurnEvent & { source?: string }, contentPath: ResolveContentPath): PresentedPage[] {
  if (event.type !== "sources" || (event.source && event.source !== "chat" && event.source !== "mastery_path"))
    return [];
  const pages = new Map<string, PresentedPage>();
  addRows(pages, object(event.metadata).sources, contentPath);
  return [...pages.values()];
}

export function withoutPresentedImage(value: unknown, pages: readonly PresentedPage[], contentPath: ResolveContentPath): unknown {
  if (!pages.length) return value;
  const payload = object(value);
  const path = previewPath(payload.image_url, contentPath);
  if (!path || !pages.some(page => page.path === path)) return value;
  const rest = { ...payload };
  delete rest.image_url;
  return Object.entries(rest).some(([key, item]) => item !== undefined && key !== "title" && key !== "render_type")
    ? rest : undefined;
}
