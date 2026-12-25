import {
  bookFor,
  books,
  chains,
  chainIndex,
  foundations,
  skills,
  starts,
  type Skill,
} from "./daily-curriculum.ts";
import { problem, type Problem } from "./daily-problems.ts";

export type Route =
  | { mode: "book"; book: string; index: number }
  | { mode: "chain"; chain: number; index: number };
export type Outcome =
  "独立完成" | "订正后完成" | "提示后完成" | "看过答案后完成";
export type Work = {
  seed: number;
  harder: boolean;
  draft: string;
  misses: number;
  answer?: string;
  result?: Outcome;
  read?: boolean;
  diagram?: boolean;
  parent?: boolean;
  review?: boolean;
  feedback?: string;
};
export type Evidence = {
  independent: number;
  last: number;
  due: number;
  outcome: Outcome;
  attempted: number;
};
export type DailyState = {
  day: number;
  route: Route;
  book: Extract<Route, { mode: "book" }> | null;
  chain: Extract<Route, { mode: "chain" }>;
  back?: Route;
  evidence: Partial<Record<Skill, Evidence>>;
  work: Partial<Record<Skill, Work>>;
  history: { skill: Skill; outcome: Outcome }[];
};

export function subject(r: Route): Skill {
  const id =
    r.mode === "book"
      ? books.find((b) => b.id === r.book)?.chapters[r.index]?.[2]
      : chains[r.chain]?.nodes[r.index];
  if (!id) throw Error("学习位置无效");
  return id;
}
export function onChain(
  skill: Skill,
  preferred?: number,
): Extract<Route, { mode: "chain" }> {
  const chain =
    preferred !== undefined && chains[preferred]?.nodes.includes(skill)
      ? preferred
      : chainIndex(skill);
  return { mode: "chain", chain, index: chains[chain].nodes.indexOf(skill) };
}
export function move(state: DailyState, route: Route): DailyState {
  const id = subject(route);
  return {
    ...state,
    route,
    back: undefined,
    book: route.mode === "book" ? route : state.book,
    chain: route.mode === "chain" ? route : onChain(id, state.chain.chain),
  };
}
export function matchedBook(s: DailyState) {
  const id = subject(s.route);
  if (s.book && subject(s.book) === id) return s.book;
  const book = books.find((b) => b.chapters.some((c) => c[2] === id));
  return book
    ? {
        mode: "book" as const,
        book: book.id,
        index: book.chapters.findIndex((c) => c[2] === id),
      }
    : s.book;
}
export function nextRoute(r: Route): Route | undefined {
  if (r.mode === "chain") {
    if (r.index + 1 < chains[r.chain].nodes.length)
      return { ...r, index: r.index + 1 };
  } else {
    const bi = books.findIndex((b) => b.id === r.book);
    if (r.index + 1 < books[bi].chapters.length)
      return { ...r, index: r.index + 1 };
    if (books[bi + 1]?.grade === books[bi].grade)
      return { ...r, book: books[bi + 1].id, index: 0 };
  }
}
export function newDay(
  grade: number,
  curriculum: string,
  day: number,
  prev?: DailyState,
): DailyState {
  if (prev && prev.day === day) return prev;
  const book = bookFor(
    grade,
    curriculum,
    new Date(day * 86400000).getUTCMonth() + 1,
  );
  const chain = onChain(starts[grade] || "count");
  const first = book
    ? { mode: "book" as const, book: book.id, index: 0 }
    : null;
  const initial: DailyState = {
    day,
    chain,
    book: first,
    route: chain,
    evidence: prev?.evidence || {},
    work: {},
    history: [],
  };
  if (!prev) return move(initial, first || chain);
  const base = prev.back || prev.route;
  const old = prev.evidence[subject(base)];
  const s = { ...initial, book: prev.book, chain: prev.chain };
  function start(route: Route) {
    const next = move(s, route),
      id = subject(route);
    const previous = prev?.work[id];
    if (!previous) return next;
    const w = workFor(next);
    return problem(id, previous.seed, previous.harder).text ===
      problem(id, w.seed, w.harder).text
      ? swap(next)
      : next;
  }
  if (base.mode === "chain") {
    const due = chains[base.chain].nodes
      .filter((id) => (s.evidence[id]?.due ?? Infinity) <= day)
      .sort((a, b) => s.evidence[a]!.due - s.evidence[b]!.due);
    if (due.length) return start(onChain(due[0], base.chain));
  }
  const learned = old?.outcome === "独立完成" && old.last === prev.day;
  return start(learned ? nextRoute(base) || base : base);
}
export function prerequisite(s: DailyState): Skill | undefined {
  if (s.back) return;
  const id = subject(s.route),
    work = s.work[id];
  if (
    id === "sum" &&
    work?.misses &&
    Number(work.draft) ===
      Number(problem(id, work.seed, work.harder).answer) * 2
  )
    return "share";
  return foundations[id];
}
export function review(s: DailyState): DailyState {
  const id = prerequisite(s);
  if (!id) return s;
  return { ...move(s, onChain(id, s.chain.chain)), back: s.route };
}
export function workFor(s: DailyState, id = subject(s.route)): Work {
  return (
    s.work[id] || {
      seed: s.day,
      harder: (s.evidence[id]?.independent || 0) >= 2,
      draft: "",
      misses: 0,
    }
  );
}
export function taskKey(s: DailyState) {
  const id = subject(s.route),
    w = workFor(s);
  return [id, s.day, w.seed, Number(w.harder)].join("-");
}
export function editWork(s: DailyState, change: Partial<Work>): DailyState {
  const id = subject(s.route),
    work = { ...s.work, [id]: { ...workFor(s), ...change } };
  // Visiting a supporting topic alone doesn't count as help.
  if (
    s.back &&
    (change.diagram ||
      change.parent ||
      change.read ||
      change.result ||
      change.misses)
  ) {
    const original = subject(s.back),
      w = workFor(s, original);
    if (!w.result) work[original] = { ...w, review: true };
  }
  return { ...s, work };
}
export function swap(s: DailyState): DailyState {
  const id = subject(s.route),
    w = workFor(s);
  const old = problem(id, w.seed, w.harder).text,
    harder = (s.evidence[id]?.independent || 0) >= 2;
  let seed = w.seed + 1;
  while (seed < w.seed + 10 && problem(id, seed, harder).text === old) seed++;
  return {
    ...s,
    work: { ...s.work, [id]: { seed, harder, draft: "", misses: 0 } },
  };
}
export function sameAnswer(p: Problem, value: string) {
  const answer = value.trim().normalize("NFKC");
  if (p.options) return answer === p.answer;
  return (
    /^\d{1,9}(?:\.\d{1,5})?$/.test(answer) &&
    Number(answer) === Number(p.answer)
  );
}
export function submit(s: DailyState, input: string) {
  const id = subject(s.route),
    w = workFor(s);
  if (w.result) return s;
  const p = problem(id, w.seed, w.harder),
    answer = input.trim().normalize("NFKC");
  if (
    p.options
      ? !p.options.includes(answer)
      : !/^\d{1,9}(?:\.\d{1,5})?$/.test(answer)
  )
    return editWork(s, { feedback: "请先填一个有效的答案。" });
  if (!sameAnswer(p, answer)) {
    const feedback =
      id === "sum" && Number(answer) === Number(p.answer) * 2
        ? "这是两份合起来的数量。弟弟占几份？"
        : "再想一想。可以自己重算，也可以先看讲解。";
    return editWork(s, { misses: w.misses + 1, draft: answer, feedback });
  }
  const result: Outcome = w.read
    ? "看过答案后完成"
    : w.diagram || w.parent || w.review
      ? "提示后完成"
      : w.misses
        ? "订正后完成"
        : "独立完成";
  const previous = s.evidence[id];
  // A streak needs observations on different days. Repeating today cannot inflate it.
  const independent =
    result === "独立完成"
      ? (previous?.independent || 0) +
        (previous?.last === s.day && previous.outcome === result ? 0 : 1)
      : 0;
  const due = s.day + (independent >= 2 ? 7 : independent ? 3 : 1);
  return {
    ...editWork(s, { result, answer, draft: answer, feedback: "" }),
    history: [...s.history, { skill: id, outcome: result }].slice(-60),
    evidence: {
      ...s.evidence,
      [id]: {
        last: s.day,
        due,
        independent,
        outcome: result,
        attempted: (previous?.attempted || 0) + 1,
      },
    },
  };
}
export function status(w?: Work) {
  return (
    w?.result ||
    (w?.read
      ? "看过讲解"
      : w?.parent
        ? "家长帮助"
        : w?.diagram
          ? "看过图解"
          : w?.misses
            ? "尝试过"
            : "")
  );
}
export function suggestion(s: DailyState) {
  const id = subject(s.route),
    w = workFor(s),
    ev = s.evidence[id],
    base = prerequisite(s);
  if (s.back) return "随时可以回到刚才那道题。";
  if (w.result === "独立完成")
    return "自己做对了。可以换题试试，也可以往后学。";
  if (w.misses || w.result || w.read || w.diagram || w.parent)
    return base && w.misses
      ? "卡住了？可以先看看「" + skills[base] + "」。"
      : "想知道自己学会了吗？换个数字自己试试。";
  if (ev?.outcome && ev.outcome !== "独立完成")
    return "上次这一步需要再想想，今天换道题试一试。";
  if (ev && ev.due <= s.day) return "到了复习的日子，试试还记得怎么做吗？";
  return "可以直接回答，也可以挑一种喜欢的方式学。";
}
export function validState(v: DailyState) {
  try {
    if (
      !v ||
      !Number.isInteger(v.day) ||
      !v.evidence ||
      !v.work ||
      !Array.isArray(v.history)
    )
      return false;
    for (const route of [
      v.route,
      v.chain,
      ...(v.book ? [v.book] : []),
      ...(v.back ? [v.back] : []),
    ]) {
      if (
        !["chain", "book"].includes(route.mode) ||
        !Number.isInteger(route.index) ||
        !subject(route)
      )
        return false;
    }
    return Object.entries(v.work).every(
      ([id, w]) =>
        Object.hasOwn(skills, id) &&
        w &&
        Number.isSafeInteger(w.seed) &&
        typeof w.draft === "string" &&
        typeof w.harder === "boolean" &&
        Number.isInteger(w.misses),
    );
  } catch {
    return false;
  }
}
