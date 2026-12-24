import type { MessageId, Session, SessionMessage } from "./client";
export type SourceContext = { parent_session_id: string; source_message_id: number | string | null; quoted_message_id: number | string | null };
export function tutorSource(preferences: Record<string, unknown> = {}): SourceContext | null {
  const parent = preferences.parent_session_id;
  if (typeof parent !== "string" || !parent) return null;
  const id = (value: unknown) => value !== "" && (typeof value === "string" || typeof value === "number") ? value : null;
  return { parent_session_id: parent, source_message_id: null, quoted_message_id: id(preferences.tutor_source_message_id) };
}
export function threadSource(parent: Session, quotedId: string | number | null): SourceContext {
  const messages = visibleBranch(parent.messages || [], branchSelection(parent.preferences?.selected_branches)).filter(m => m.role !== "system");
  if (quotedId !== null && !messages.some(m => String(m.id) === String(quotedId))) throw new Error("原消息已变化，请重新选择来源。");
  return { parent_session_id: parent.id, source_message_id: messages.at(-1)?.id ?? null, quoted_message_id: quotedId };
}
export function pageHasFlashcards(blocks: unknown): boolean {
  if (!Array.isArray(blocks)) return false;
  return blocks.some(block => block && typeof block === "object" && ((block.type === "learning" && block.props?.kind === "flashcards") || pageHasFlashcards(block.children)));
}
export type BranchSelection = Record<string, MessageId>;
export type BranchMessage = Pick<SessionMessage, "id" | "role" | "parent_message_id"> & { pending?: boolean };
function persistedId(id: unknown): id is MessageId {
  return typeof id === "string" ? id.trim().length > 0 : typeof id === "number" && Number.isSafeInteger(id) && id > 0;
}
export function branchSelection(value: unknown): BranchSelection {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([, id]) => persistedId(id)));
}
function parentKey(message: BranchMessage) {
  return message.parent_message_id == null ? null : String(message.parent_message_id);
}
export function branchSiblings<T extends BranchMessage>(messages: T[], message: T): T[] {
  if (message.pending || !Object.hasOwn(message, "parent_message_id")) return [];
  return messages.filter(m => !m.pending && parentKey(m) === parentKey(message));
}
export function continuationParent(transcript: BranchMessage[]): { parent_message_id?: MessageId } {
  const tip = transcript.at(-1);
  if (!tip || tip.pending || !Object.hasOwn(tip, "parent_message_id") || !persistedId(tip.id)) return {};
  return { parent_message_id: tip.id };
}
export function savedEditBranch(messages: SessionMessage[], selection: BranchSelection, submission: string) {
  const saved = messages.find(m => m.role === "user" && m.metadata?.client_submission_id === submission);
  if (!saved || !persistedId(saved.id) || !Object.hasOwn(saved, "parent_message_id")) return selection;
  const key = String(parentKey(saved));
  return selection[key] === saved.id ? selection : { ...selection, [key]: saved.id };
}

// Both upstream clients prefer the longest continuation by default. Walk the
// tree iteratively, so a long transcript cannot exhaust the JS call stack.
function branchDepths<T extends BranchMessage>(children: Map<string | null, T[]>, root: string | null) {
  const depth = new Map<string, number>();
  const order = [...(children.get(root) ?? [])];
  for (const row of order) {
    const id = String(row.id);
    if (depth.has(id)) continue;
    depth.set(id, 1);
    for (const child of children.get(id) ?? []) order.push(child);
  }
  for (const row of order.reverse()) {
    const key = parentKey(row);
    if (key !== null) depth.set(key, Math.max(depth.get(key) ?? 0, (depth.get(String(row.id)) ?? 0) + 1));
  }
  return depth;
}
export function visibleBranch<T extends BranchMessage>(messages: T[], selected: BranchSelection = {}): T[] {
  if (!messages.some(m => Object.hasOwn(m, "parent_message_id"))) return messages;
  const children = new Map<string | null, T[]>(), pending: T[] = [];
  for (const m of messages) {
    if (m.pending) { pending.push(m); continue; }
    const key = parentKey(m);
    if (!children.has(key)) children.set(key, []);
    children.get(key)!.push(m);
  }
  const result: T[] = [];
  const seen = new Set<string>();
  const ids = new Set(messages.filter(m => !m.pending).map(m => String(m.id)));
  const root = children.has(null) ? null : [...children.keys()].find(k => k !== null && !ids.has(k));
  let parent: string | null = root ?? children.keys().next().value ?? null;
  const depth = branchDepths(children, parent);
  while (true) {
    const siblings: T[] = children.get(parent) ?? [];
    if (!siblings.length) break;
    const choice: MessageId | undefined = selected[String(parent)];
    const next: T = siblings.find(m => choice != null && String(m.id) === String(choice))
      ?? siblings.reduce((a, b) => (depth.get(String(a.id)) ?? 0) > (depth.get(String(b.id)) ?? 0) ? a : b);
    if (seen.has(String(next.id))) break;
    result.push(next); parent = String(next.id); seen.add(parent);
  }
  const edit = pending.find(m => m.role === "user" && Object.hasOwn(m, "parent_message_id"));
  if (edit) {
    const ancestor = result.findIndex(m => String(m.id) === parentKey(edit));
    if (ancestor >= 0 || parentKey(edit) === null) result.length = ancestor + 1;
  }
  return [...result, ...pending];
}
