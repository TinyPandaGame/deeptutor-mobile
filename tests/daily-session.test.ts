import assert from "node:assert/strict";
import { test } from "node:test";
import {
  gradeOf,
  skills,
  books,
  chains,
  foundations,
  localDay,
  bookFor,
  linkedPage,
  type Skill,
} from "../src/lib/daily-curriculum.ts";
import { problem } from "../src/lib/daily-problems.ts";
import {
  newDay,
  move,
  onChain,
  editWork,
  review,
  subject,
  submit,
  status,
  nextRoute,
  matchedBook,
  validState,
  workFor,
  swap,
  taskKey,
  sameAnswer,
  type DailyState,
} from "../src/lib/daily-session.ts";
const day = localDay(new Date(2026, 9, 20, 19));
const base = () => newDay(4, "人教版数学上册", day);
test("only an unambiguous edition offers a direct printed-page jump", () => {
  const m = {
    material_id: "test",
    filename: "四年级数学人教版上册.pdf",
    unit_count: 128,
    byte_size: 20975313,
    status: "ready",
  };
  assert.deepEqual(linkedPage("4a", 4, [m]), {
    id: "test",
    page: 64,
    printed: 58,
  });
  assert.equal(linkedPage("4a", 0, [m, m]), undefined);
  assert.equal(linkedPage("2b", 0, [m]), undefined);
  assert.equal(linkedPage("4a", 0, [{ ...m, byte_size: 1 }]), undefined);
  assert.equal(
    linkedPage("4a", 0, [{ ...m, status: "processing" }]),
    undefined,
  );
  assert.equal(
    linkedPage("4a", 7, [{ ...m, byte_size: undefined }])?.page,
    108,
  );
  assert.equal(
    linkedPage("4b", 10, [{ ...m, unit_count: 124, byte_size: 20312836 }])
      ?.page,
    109,
  );
});
function answer(s: DailyState) {
  const w = workFor(s);
  return problem(subject(s.route), w.seed, w.harder).answer;
}

test("learner grades, school terms, missing learner info and edition mismatches", () => {
  assert.equal(gradeOf("小学二年级"), 2);
  assert.equal(gradeOf("四年级（上）"), 4);
  assert.equal(gradeOf(" 4 年级"), 4);
  assert.equal(gradeOf("Grade 3"), 3);
  assert.equal(gradeOf("小六"), 6);
  assert.equal(gradeOf("初中一年级"), 0);
  assert.equal(gradeOf("12"), 0);
  assert.equal(gradeOf(), 0);
  assert.equal(bookFor(2, "人教版下册", 10)?.id, "2b");
  assert.equal(bookFor(4, "", 3)?.id, "4b");
  assert.equal(bookFor(4, "", 9)?.id, "4a");
  assert.equal(newDay(3, "", day).route.mode, "chain");
  assert.equal(newDay(4, "北师大版", day).route.mode, "chain");
  assert.equal(localDay(new Date(2026, 9, 21, 0, 1)) - day, 1);
});

test("four books, 35 printed start pages, all skills reachable and dependency paths terminate", () => {
  assert.deepEqual(
    books.map((b) => b.chapters.map((x) => x[0])),
    [
      [1, 10, 30, 49, 55, 68, 73, 91],
      [1, 10, 24, 40, 63, 83, 87],
      [1, 24, 28, 39, 58, 70, 88, 102, 108],
      [2, 13, 17, 32, 57, 69, 79, 87, 97, 99, 103],
    ],
  );
  for (const b of books)
    for (const [i, chapter] of b.chapters.entries()) {
      const route = { mode: "book" as const, book: b.id, index: i };
      const current = move(base(), route);
      assert.equal(subject(current.route), chapter[2]);
      const chain = move(current, onChain(chapter[2]));
      assert.equal(taskKey(chain), taskKey(current));
      assert.deepEqual(matchedBook(chain), route);
      if (i + 1 < b.chapters.length)
        assert.equal(nextRoute(route)?.index, i + 1);
    }
  assert.deepEqual(nextRoute({ mode: "book", book: "2a", index: 7 }), {
    mode: "book",
    book: "2b",
    index: 0,
  });
  assert.equal(nextRoute({ mode: "book", book: "4b", index: 10 }), undefined);
  for (const id of Object.keys(skills) as Skill[]) {
    assert.equal(subject(onChain(id)), id);
    const used = new Set();
    let pre: Skill | undefined = id;
    while (pre) {
      assert.ok(!used.has(pre));
      used.add(pre);
      pre = foundations[pre];
    }
  }
  assert.equal(chains.length, 7);
});

test("all generated lessons have a solvable alternative, stable question ids and valid explanations", () => {
  for (const id of Object.keys(skills) as Skill[]) {
    for (let n = 0; n < 120; n++) {
      const item = problem(id, n, n % 2 === 0);
      assert.ok(item.steps.length >= 2);
      assert.doesNotMatch(JSON.stringify(item), /NaN|undefined|Infinity/);
      assert.ok(sameAnswer(item, item.answer));
      if (item.options) assert.ok(item.options.includes(item.answer));
      const start = move(newDay(2, "", day + n), onChain(id)),
        different = swap(start);
      assert.notEqual(taskKey(start), taskKey(different));
      assert.notEqual(
        problem(id, workFor(start).seed).text,
        problem(id, workFor(different).seed).text,
      );
    }
  }
});
test("optional viewing and changing routes do not grant mastery, solution, help and independent evidence differ", () => {
  const s = move(base(), onChain("sum"));
  const read = editWork(s, { read: true });
  assert.equal(status(workFor(read)), "看过讲解");
  assert.deepEqual(read.evidence, {});
  assert.equal(
    submit(read, answer(read)).evidence.sum?.outcome,
    "看过答案后完成",
  );
  for (const tag of [{ diagram: true }, { parent: true }, { review: true }]) {
    assert.equal(
      submit(editWork(s, tag), answer(s)).evidence.sum?.outcome,
      "提示后完成",
    );
  }
  const done = submit(s, answer(s));
  assert.equal(done.evidence.sum?.outcome, "独立完成");
  assert.strictEqual(submit(done, "0"), done);
  assert.equal(status(workFor(swap(read))), "");
  assert.equal(
    submit(submit(s, "0"), answer(s)).evidence.sum?.outcome,
    "订正后完成",
  );
  assert.equal(workFor(submit(s, "")).misses, 0);
  assert.equal(workFor(submit(s, "0x13")).misses, 0);
  assert.ok(
    sameAnswer(problem("decimal", 2), problem("decimal", 2).answer + "0"),
  );
  assert.ok(sameAnswer(problem("count", 0), "０９"));
});

test("reversible prerequisite detour preserves draft, board key and both route histories", () => {
  const raw = move(base(), { mode: "book", book: "4a", index: 4 });
  const s = editWork(raw, { draft: "21" });
  const pre = review(s);
  assert.equal(subject(pre.route), "share");
  const skipped = move(pre, pre.back!);
  assert.equal(workFor(skipped).draft, "21");
  assert.equal(taskKey(skipped), taskKey(raw));
  assert.equal(submit(skipped, answer(s)).evidence.sum?.outcome, "独立完成");
  const tried = submit(pre, answer(pre));
  const back = move(tried, tried.back!);
  assert.equal(submit(back, answer(back)).evidence.sum?.outcome, "提示后完成");
  assert.equal(back.evidence.share?.outcome, "独立完成");
  assert.equal(taskKey(back), taskKey(raw));
  assert.ok(validState(JSON.parse(JSON.stringify(back))));
  assert.ok(
    !validState({ ...s, route: { mode: "chain", chain: 9, index: 1 } }),
  );
});
test("next day adapts, same day reopens, one day cannot produce a multi-day streak", () => {
  const s = base();
  const done = submit(s, answer(s));
  const same = swap(done),
    twice = submit(same, answer(same));
  assert.equal(twice.evidence.big?.independent, 1);
  assert.equal(newDay(4, "", day, twice), twice);
  assert.equal(subject(newDay(4, "", day + 1, twice).route), "hundred");
  const help = submit(editWork(s, { diagram: true }), answer(s));
  assert.equal(subject(newDay(4, "", day + 1, help).route), "big");
  const follow = newDay(4, "", day + 1, move(twice, onChain("big")));
  const retry = move(follow, onChain("big"));
  const result = submit(retry, answer(retry));
  assert.equal(result.evidence.big?.independent, 2);
  assert.ok(workFor(swap(result)).harder);
  const due = newDay(4, "", day + 9, result);
  assert.equal(subject(due.route), "big");
});
