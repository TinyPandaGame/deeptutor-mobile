import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AppState,
  Keyboard,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { useAuth } from "../lib/auth";
import { useResource } from "../lib/resources";
import { dailyStorage, type DailyStorage } from "../lib/daily-storage";
import {
  gradeOf,
  grades,
  localDay,
  skills,
  linkedPage,
  type LessonMaterial,
} from "../lib/daily-curriculum";
import { problem } from "../lib/daily-problems";
import {
  editWork,
  move,
  newDay,
  nextRoute,
  prerequisite,
  review,
  status,
  subject,
  submit,
  suggestion,
  swap,
  taskKey,
  validState,
  workFor,
  type DailyState,
} from "../lib/daily-session";
import {
  Button,
  Field,
  Heading,
  Icon,
  Loading,
  Page,
  Row,
  useUiTheme,
  type IconName,
} from "../ui";
import { Chips, SmallAction, feature, ask } from "./common";
import { DailyCanvas } from "./daily-canvas";
import { DailyRoute, locationLabel } from "./daily-route";
import { ReadAloud } from "./read-aloud";
import type { LearnerProfile } from "./profile";

function dayToday() {
  return localDay();
}
export function DailyLesson() {
  const { api } = useAuth();
  if (!api) return null;
  return (
    <ForAccount
      key={api.scope}
      scope={api.mode + ":" + api.scope}
      canRead={api.mode === "account" && api.user?.role === "user"}
    />
  );
}
function ForAccount({ scope, canRead }: { scope: string; canRead: boolean }) {
  const { s } = useUiTheme();
  const learner = useResource<{ learner_profile: LearnerProfile | null }>(
    canRead ? "/api/auth/profile/learner-profile" : null,
  );
  const storage = useMemo(() => dailyStorage(scope), [scope]);
  const [fallback, setFallback] = useState(() => {
    try {
      const g = Number(storage.read("grade"));
      return grades[g - 1] ? g : 0;
    } catch {
      return 0;
    }
  });
  const [choose, setChoose] = useState(false);
  const [day, setDay] = useState(dayToday);
  const [warning, setWarning] = useState("");
  useFocusEffect(
    useCallback(() => {
      setDay(dayToday());
      const sub = AppState.addEventListener("change", (v) => {
        if (v === "active") setDay(dayToday());
      });
      return () => sub.remove();
    }, []),
  );
  const profile = learner.data?.learner_profile;
  const fromAccount = gradeOf(profile?.grade_level);
  const grade = fromAccount || fallback;
  const canEdit = !!learner.data;
  const change = () => (canEdit ? feature("profile") : setChoose(true));
  if (canRead && learner.loading && !learner.data)
    return (
      <Page>
        <Heading title="每日一课" back />
        <Loading />
      </Page>
    );
  if (!grade || choose)
    return (
      <Page>
        <Heading title="每日一课" back sub="小学数学" />
        <View style={[s.card, { gap: 14 }]}>
          <Text style={s.h2}>
            {canEdit ? "补充学习资料" : "选择适合的年级"}
          </Text>
          <Text style={s.text}>
            {profile?.grade_level
              ? "档案中的年级为「" +
                profile.grade_level +
                "」，请指定练习范围。"
              : canEdit
                ? "学习档案还没有年级。填写一次，以后打开就能接着学。"
                : "可以先在本机选择年级，学习记录仅保存在这个学习空间。"}
          </Text>
          {canEdit ? (
            <Button
              title="修改学习资料"
              icon="person-outline"
              onPress={change}
            />
          ) : null}
          {learner.error ? (
            <SmallAction
              title="重新读取学习档案"
              onPress={() => void learner.reload()}
            />
          ) : null}
          <Text style={s.muted}>仅用于这台设备</Text>
          <Chips
            items={grades.map((g, i) => ({
              label: g + "年级",
              value: String(i + 1),
            }))}
            value={String(fallback)}
            onChange={(v) => {
              try {
                storage.write("grade", v);
              } catch {
                setWarning("本机年级暂时无法保存。");
              }
              setFallback(Number(v));
              setChoose(false);
            }}
          />
        </View>
      </Page>
    );
  return (
    <Classroom
      key={grade + "-" + day}
      grade={grade}
      day={day}
      storage={storage}
      profile={profile}
      warning={
        warning || (learner.error ? "学习档案暂时读不到，正在用本机年级。" : "")
      }
      canEdit={canEdit}
      editGrade={change}
    />
  );
}
function loadDay(
  storage: DailyStorage,
  key: string,
  grade: number,
  day: number,
  profile?: LearnerProfile | null,
) {
  try {
    const raw = storage.read(key);
    const prev: DailyState | undefined = raw ? JSON.parse(raw) : undefined;
    if (prev && !validState(prev)) throw Error("无效的学习进度");
    return {
      value: newDay(grade, profile?.curriculum || "", day, prev),
      writable: true,
    };
  } catch {
    return {
      value: newDay(grade, profile?.curriculum || "", day),
      writable: false,
    };
  }
}
function Classroom({
  grade,
  day,
  storage,
  profile,
  canEdit,
  editGrade,
  warning,
}: {
  grade: number;
  day: number;
  storage: DailyStorage;
  profile?: LearnerProfile | null;
  canEdit: boolean;
  editGrade: () => void;
  warning: string;
}) {
  const { api } = useAuth();
  const { s, C } = useUiTheme();
  const { width, fontScale } = useWindowDimensions();
  const key = "progress-" + grade;
  const [initial] = useState(() => loadDay(storage, key, grade, day, profile));
  const [state, set] = useState(initial.value);
  const [failed, setFailed] = useState("");
  const [drawer, setDrawer] = useState(false);
  const [summary, setSummary] = useState(false);
  const [panel, show] = useState<"read" | "solve" | null>(null);
  const [canvas, setCanvas] = useState<{
    initial: string;
    writing: boolean;
    key: string;
  } | null>(null);
  const close = useCallback(() => setDrawer(false), []);
  useEffect(() => {
    if (!initial.writable) return;
    try {
      storage.write(key, JSON.stringify(state));
    } catch {
      const timer = setTimeout(
        () => setFailed("今天的进度暂时无法保存，请检查设备存储空间。"),
        0,
      );
      return () => clearTimeout(timer);
    }
  }, [storage, key, state, initial.writable]);
  const id = subject(state.route),
    work = workFor(state),
    p = problem(id, work.seed, work.harder);
  const prior = prerequisite(state),
    next = nextRoute(state.route);
  const title = skills[id];
  const record = state.evidence[id];
  const label = locationLabel(state.route);
  const mode = state.route.mode === "chain" ? "沿知识链" : "跟课本学";
  const library = useResource<{ materials: LessonMaterial[] }>(
    state.route.mode === "book" ? "/api/reading/library/materials" : null,
  );
  const source =
    state.route.mode === "book"
      ? linkedPage(
          state.route.book,
          state.route.index,
          library.data?.materials || [],
        )
      : undefined;
  const current = state.route.mode === "book" ? "人教版数学 · " + label : label;
  const gradeText = grades[grade - 1] + "年级";
  const note =
    failed ||
    (!initial.writable
      ? "旧记录无法读取，已保留原文件。本次练习暂不保存。"
      : warning);
  const compact = width / Math.max(fontScale, 1) < 575;
  const go = (value: DailyState) => {
    Keyboard.dismiss();
    show(null);
    set(value);
    setSummary(false);
  };
  const changeQuestion = () => go(swap(state));
  const returnTo = () => {
    if (state.back) {
      const priorState = move(state, state.back);
      go(priorState);
      if (workFor(priorState).draft) show("solve");
    }
  };
  const board = (writing: boolean) => {
    Keyboard.dismiss();
    const key = "board-" + grade + "-" + taskKey(state);
    try {
      setCanvas({ writing, key, initial: storage.read(key) || "" });
    } catch {
      setFailed("上次的板书读取失败，已保留原文件。");
    }
  };
  const help = (kind: "hint" | "answer" | "parent") => {
    set((old) => {
      const w = workFor(old);
      if (w.result) return old;
      if (kind === "parent")
        return w.parent ? old : editWork(old, { parent: true });
      if (kind === "answer")
        return w.read ? old : editWork(old, { read: true });
      return w.diagram ? old : editWork(old, { diagram: true });
    });
  };
  const askTutor = () => {
    if (!api) return;
    const framing = [
      profile?.curriculum,
      profile?.reading_level,
      profile?.explanation_style,
    ]
      .filter(Boolean)
      .join("。");
    const prompt = [
      "我在学小学" +
        gradeText +
        "数学，「" +
        mode +
        "」，内容是" +
        current +
        "。",
      framing ? "我的学习偏好和教材：" + framing : "",
      "题目：" + p.text,
      work.misses && !work.result ? "我试过了，还有一步不确定。" : "",
      "请用适合我年级的说法，先给一个生活中的例子和一个小提示，等我回应。需要时再分步讲，别一开始公布答案。",
    ]
      .filter(Boolean)
      .join("\n");
    ask(api, prompt);
  };
  const controls: {
    title: string;
    icon: IconName;
    action: () => void;
    active?: boolean;
  }[] = [
    {
      title: "看讲解",
      icon: "reader-outline",
      active: panel === "read",
      action: () => {
        Keyboard.dismiss();
        if (panel !== "read" && !work.result)
          set((old) => editWork(old, { read: true }));
        show(panel === "read" ? null : "read");
      },
    },
    ...(p.diagram
      ? [
          {
            title: "看动画",
            icon: "play-circle-outline" as const,
            action: () => board(false),
          },
        ]
      : []),
    { title: "用板书", icon: "pencil-outline", action: () => board(true) },
    {
      title: work.result ? "再练一题" : "我来答",
      icon: work.result ? "refresh-outline" : "create-outline",
      active: !work.result && panel === "solve",
      action: work.result
        ? changeQuestion
        : () => show(panel === "solve" ? null : "solve"),
    },
  ];
  const heading = (
    <Heading
      title="每日一课"
      back
      right={
        <Button
          title="换路线"
          secondary
          compact
          icon="map-outline"
          expanded={drawer}
          onPress={() => setDrawer(true)}
        />
      }
    />
  );
  const routePicker = (
    <DailyRoute
      state={state}
      grade={grade}
      open={drawer}
      close={close}
      canEdit={canEdit}
      editGrade={editGrade}
      select={(r) => go(move(state, r))}
    />
  );
  if (summary) {
    const incomplete = Object.entries(state.work).filter(
      ([, w]) => !w.result && status(w),
    );
    const independent = state.history.filter(
      (h) => h.outcome === "独立完成",
    ).length;
    return (
      <Page>
        {heading}
        <View style={[s.card, { gap: 14 }]}>
          <Text style={s.h2}>今天先到这里</Text>
          <Text style={s.text}>
            {state.history.length
              ? `今天完成了 ${state.history.length} 道题，其中 ${independent} 道独立完成。`
              : incomplete.some(([, w]) => w.misses)
                ? "你尝试了题目。可以下次再来。"
                : "今天没有作答，不计对错，也不评定掌握程度。"}
          </Text>
          {state.history.map((h, i) => (
            <Text key={i} style={s.label}>
              {skills[h.skill]} · {h.outcome}
            </Text>
          ))}
          {incomplete.map(([k, w]) => (
            <Text style={s.muted} key={k}>
              {skills[k as keyof typeof skills]} · {status(w)}
            </Text>
          ))}
          <Text style={s.muted}>
            {note || "进度和板书保存在这台设备，返回首页即可休息。"}
          </Text>
          <Button
            secondary
            title="继续这一课"
            onPress={() => setSummary(false)}
          />
        </View>
        {routePicker}
      </Page>
    );
  }
  return (
    <Page>
      {heading}
      <View style={{ gap: 14 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 6,
            flexWrap: "wrap",
          }}
        >
          <Text style={s.label}>
            {gradeText}数学 · {mode}
          </Text>
          <SmallAction
            title={canEdit ? "修改学习资料" : "调整年级"}
            onPress={editGrade}
          />
        </View>
        {note ? (
          <Text accessibilityRole="alert" style={{ color: C.danger }}>
            {note}
          </Text>
        ) : null}
        {state.back ? (
          <Button
            title={"返回原题 · " + skills[subject(state.back)]}
            icon="return-up-back-outline"
            secondary
            onPress={returnTo}
          />
        ) : null}
        <View style={[s.card, { gap: 14, padding: compact ? 16 : 22 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={"选择学习内容，" + current}
            onPress={() => setDrawer(true)}
            style={{
              minHeight: 44,
              flexDirection: "row",
              gap: 8,
              alignItems: "center",
            }}
          >
            <Icon
              name={
                state.route.mode === "book"
                  ? "book-outline"
                  : "git-network-outline"
              }
            />
            <Text style={[s.link, { flex: 1, lineHeight: 21 }]}>{current}</Text>
            <Icon name="chevron-forward" size={18} />
          </Pressable>
          <Text accessibilityRole="header" style={s.h2}>
            {title}
          </Text>
          <Text
            selectable
            style={[
              s.text,
              {
                fontSize: compact ? 20 : 23,
                lineHeight: compact ? 31 : 36,
                fontWeight: "600",
              },
            ]}
          >
            {p.text}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {controls.map((c) => (
              <View
                key={c.title}
                style={{ flexGrow: 1, flexBasis: compact ? "46%" : "20%" }}
              >
                <Button
                  compact
                  icon={c.icon}
                  secondary={!c.active}
                  title={c.title}
                  onPress={c.action}
                />
              </View>
            ))}
          </View>
          {panel === "read" ? (
            <View style={[s.notice, { gap: 9, marginVertical: 0 }]}>
              {p.steps.map((line, i) => (
                <Text key={i} selectable style={s.text}>
                  {i + 1}. {line}
                </Text>
              ))}
              <ReadAloud
                conversation={"daily-" + taskKey(state)}
                text={[p.text, ...p.steps].join("\n")}
              />
            </View>
          ) : null}
          {panel === "solve" && !work.result ? (
            <View style={{ gap: 10 }}>
              {p.options ? (
                <Chips
                  items={p.options.map((x) => ({ label: x, value: x }))}
                  value={work.draft}
                  onChange={(v) =>
                    set((old) => editWork(old, { draft: v, feedback: "" }))
                  }
                />
              ) : (
                <Field
                  label={p.unit ? "你的答案（" + p.unit + "）" : "你的答案"}
                  keyboardType="decimal-pad"
                  value={work.draft}
                  placeholder="填一个数"
                  maxLength={12}
                  onChangeText={(v) =>
                    set((old) => editWork(old, { draft: v, feedback: "" }))
                  }
                  onSubmitEditing={() =>
                    set((old) => submit(old, workFor(old).draft))
                  }
                />
              )}
              {work.feedback ? (
                <Text
                  accessibilityLiveRegion="polite"
                  style={{ color: C.danger }}
                >
                  {work.feedback}
                </Text>
              ) : null}
              <Button
                title="确定"
                disabled={!work.draft.trim()}
                onPress={() => {
                  Keyboard.dismiss();
                  set((old) => submit(old, workFor(old).draft));
                }}
              />
              {work.parent ? (
                <Text style={s.muted}>已记录家长帮助</Text>
              ) : (
                <SmallAction
                  title="家长提醒过"
                  onPress={() => help("parent")}
                />
              )}
            </View>
          ) : null}
          {work.result ? (
            <Text
              accessibilityLiveRegion="polite"
              style={[s.link, { fontSize: 16 }]}
            >
              答对了 · {work.answer}
              {p.unit} · {work.result}
            </Text>
          ) : null}
          <Text style={s.muted}>{suggestion(state)}</Text>
          <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
            <SmallAction
              title="问老师"
              icon="chatbubble-ellipses-outline"
              onPress={askTutor}
            />
            {!work.result ? (
              <SmallAction
                title="换一道"
                icon="shuffle-outline"
                onPress={changeQuestion}
              />
            ) : null}
          </View>
        </View>
        {source ? (
          <Row
            title={"看课本原页 · 第 " + source.printed + " 页"}
            detail={"打开我的教材 · PDF 第 " + source.page + " 页"}
            icon="book-outline"
            onPress={() =>
              feature("reading", "", {
                material: source.id,
                page: String(source.page),
              })
            }
          />
        ) : null}
        {prior && !work.result ? (
          <Row
            title={"补一步 · " + skills[prior]}
            icon="footsteps-outline"
            detail="可以随时回到原题"
            onPress={() => go(review(state))}
          />
        ) : null}
        {next && !state.back ? (
          <Row
            title={"接着学 · " + skills[subject(next)]}
            detail={locationLabel(next)}
            icon="arrow-forward-circle-outline"
            onPress={() => go(move(state, next))}
          />
        ) : null}
        {record ? (
          <Text style={s.muted}>
            这个知识点最近一次 · {record.outcome}　
            {record.independent >= 2 ? "已跨日独立完成" : "换个时间再试试"}
          </Text>
        ) : null}
        <Button
          title="今天先到这"
          secondary
          onPress={() => {
            Keyboard.dismiss();
            setSummary(true);
          }}
        />
      </View>
      {routePicker}
      {canvas ? (
        <DailyCanvas
          grade={grade}
          key={canvas.key}
          problem={p}
          initial={canvas.initial}
          writing={canvas.writing}
          onSave={(data) => storage.write(canvas.key, data)}
          onHelp={help}
          onClose={() => setCanvas(null)}
        />
      ) : null}
    </Page>
  );
}
