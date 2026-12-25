import { useState } from "react";
import { Text, View } from "react-native";
import { SideDrawer } from "../components/SideDrawer";
import { books, chains, grades, skills } from "../lib/daily-curriculum";
import {
  onChain,
  subject,
  status,
  matchedBook,
  type DailyState,
  type Route,
} from "../lib/daily-session";
import { useResource } from "../lib/resources";
import { Button, Row, Section, useUiTheme } from "../ui";
import { Chips, feature, ResourceState } from "./common";

type Material = {
  material_id: string;
  title: string;
  filename: string;
  status?: string;
  revision?: number;
  unit_count: number;
};
type Topic = {
  path_id: string;
  name: string;
  next?: { knowledge_point_name?: string };
};
type Props = {
  state: DailyState;
  grade: number;
  open: boolean;
  close: () => void;
  select: (route: Route) => void;
  editGrade: () => void;
  canEdit: boolean;
};
export const locationLabel = (route: Route) => {
  if (route.mode === "chain")
    return chains[route.chain].title + " · " + skills[subject(route)];
  const b = books.find((item) => item.id === route.book)!;
  const [page, title] = b.chapters[route.index];
  return (
    grades[b.grade - 1] +
    "年级" +
    b.volume +
    " · " +
    title +
    " · 第 " +
    page +
    " 页"
  );
};

export function DailyRoute(props: Props) {
  return (
    <SideDrawer title="学习路线" visible={props.open} onClose={props.close}>
      {(dismiss) => <Options {...props} dismiss={dismiss} />}
    </SideDrawer>
  );
}
function Options({
  state,
  grade,
  select,
  dismiss,
  editGrade,
  canEdit,
}: Props & { dismiss: (after?: () => void) => void }) {
  const { s } = useUiTheme();
  const current = state.route;
  const [mode, setMode] = useState(current.mode);
  const [bookId, setBook] = useState(
    matchedBook(state)?.book || books.find((b) => b.grade === grade)?.id || "",
  );
  const [strand, setStrand] = useState(state.chain.chain);
  const [sources, setSources] = useState(false);
  const book = books.find((b) => b.id === bookId);
  const library = useResource<{ materials: Material[] }>(
    sources && mode === "book" ? "/api/reading/library/materials" : null,
  );
  const mastery = useResource<{ topics: Topic[] }>(
    sources && mode === "chain" ? "/api/mastery-paths/topics" : null,
  );
  const rows: Route[] =
    mode === "book"
      ? book?.chapters.map((_, index) => ({
          mode: "book",
          book: book.id,
          index,
        })) || []
      : chains[strand].nodes.map((_, index) => ({
          mode: "chain",
          chain: strand,
          index,
        }));
  const here =
    mode === "book" ? matchedBook(state) : onChain(subject(current), strand);
  const choose = (r: Route) => dismiss(() => select(r));
  return (
    <View style={{ gap: 8 }}>
      <Row
        title={
          grades[grade - 1] +
          "年级 · " +
          (canEdit ? "修改学习资料" : "调整本机年级")
        }
        icon="person-outline"
        onPress={() => dismiss(editGrade)}
      />
      <Chips
        value={mode}
        items={[
          { value: "book", label: "跟课本学" },
          { value: "chain", label: "沿知识链" },
        ]}
        onChange={(v) => {
          setMode(v === "book" ? "book" : "chain");
          setSources(false);
        }}
      />
      {mode === "book" ? (
        <>
          <Text style={s.label}>人教版数学 · 选册不修改年级</Text>
          <Chips
            value={bookId}
            onChange={setBook}
            items={books.map((b) => ({
              value: b.id,
              label: grades[b.grade - 1] + b.volume[0],
            }))}
          />
          <Text style={s.muted}>
            {book
              ? "按书上印刷页码编排，选一个单元开始配套练习。"
              : "内置二、四年级上下册，也可以打开自己的教材。"}
          </Text>
        </>
      ) : (
        <>
          <Text style={s.label}>选一条知识链</Text>
          <Chips
            value={String(strand)}
            items={chains.map((c, i) => ({ value: String(i), label: c.title }))}
            onChange={(v) => setStrand(Number(v))}
          />
          <Text style={s.muted}>
            从基础到应用，点任意一环开始。两条路线共享同一知识点的学习记录。
          </Text>
        </>
      )}
      <Button
        compact
        secondary
        title={mode === "book" ? "我的教材资料" : "我的精通学习目标"}
        icon={mode === "book" ? "book-outline" : "school-outline"}
        expanded={sources}
        onPress={() => setSources(!sources)}
      />
      {sources && mode === "book" ? (
        <>
          <ResourceState resource={library} />
          {library.data?.materials
            ?.filter((m) => !m.status || m.status === "ready")
            .map((m) => (
              <Row
                key={m.material_id}
                title={m.title || m.filename}
                detail="从上次阅读的位置继续"
                onPress={() =>
                  dismiss(() =>
                    feature("reading", "", { material: m.material_id }),
                  )
                }
              />
            ))}
          <Button
            title="管理教材与阅读进度"
            secondary
            compact
            onPress={() => dismiss(() => feature("reading"))}
          />
        </>
      ) : null}
      {sources && mode === "chain" ? (
        <>
          <ResourceState resource={mastery} />
          {mastery.data?.topics?.map((t) => (
            <Row
              key={t.path_id}
              title={t.name}
              detail={t.next?.knowledge_point_name || "查看学习地图"}
              onPress={() => dismiss(() => feature("mastery", t.path_id))}
            />
          ))}
          <Button
            title="管理学习目标"
            secondary
            compact
            onPress={() => dismiss(() => feature("mastery"))}
          />
        </>
      ) : null}
      {rows.length ? (
        <Section title={mode === "book" ? "课本目录" : "知识点"} />
      ) : null}
      {rows.map((r, i) => {
        const id = subject(r),
          chapter = mode === "book" ? book?.chapters[i] : undefined;
        const selected =
          here &&
          id === subject(current) &&
          here.index === i &&
          (here.mode === "book" ? here.book === bookId : here.chain === strand);
        const outcome = status(state.work[id]) || state.evidence[id]?.outcome;
        const detail = [
          chapter
            ? "第 " + chapter[0] + " 页 · " + skills[id]
            : "第 " + (i + 1) + " 环",
          outcome,
        ]
          .filter(Boolean)
          .join(" · ");
        return (
          <Row
            key={i}
            title={chapter?.[1] || skills[id]}
            icon={selected ? "checkmark-circle" : "ellipse-outline"}
            detail={detail}
            suffix={
              selected
                ? current.mode === mode
                  ? "当前"
                  : "同一知识点"
                : undefined
            }
            onPress={() => choose(r)}
          />
        );
      })}
    </View>
  );
}
