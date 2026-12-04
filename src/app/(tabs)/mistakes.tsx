import { useEffect, useRef, useState } from "react";
import {
  QUESTION_PAGE_SIZE,
  questionListPath,
  documentPreview,
} from "../../lib/learning-records";
import {
  Pressable,
  RefreshControl,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import type { KeyboardAwareScrollViewRef } from "react-native-keyboard-controller";
import { router } from "expo-router";
import { useResource } from "../../lib/resources";
import { Question } from "../../lib/client";
import { Chips } from "../../features/common";
import { SearchField } from "../../components/SearchField";
import {
  useUiTheme,
  Button,
  Empty,
  Failure,
  FormScrollView,
  Heading,
  Icon,
  Loading,
  Page,
} from "../../ui";
export default function Mistakes() {
  const { C, s, reduceMotion } = useUiTheme();
  const { width, fontScale } = useWindowDimensions();
  const scroll = useRef<KeyboardAwareScrollViewRef>(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState({ search: "", filter: "all", page: 0 });
  useEffect(() => {
    if (search === query.search) return;
    const timer = setTimeout(
      () => setQuery((current) => ({ ...current, search, page: 0 })),
      300,
    );
    return () => clearTimeout(timer);
  }, [search, query.search]);
  const q = useResource<{ items: Question[]; total: number }>(
    questionListPath(query.search, query.filter, query.page),
  );
  const pending = search !== query.search;
  const items = pending ? [] : q.data?.items || [];
  const horizontalPagination = width >= 340 && fontScale <= 1.25;
  function goToPage(page: number) {
    setQuery((current) => ({ ...current, page }));
    scroll.current?.scrollTo({ y: 0, animated: !reduceMotion });
  }
  return (
    <Page scroll={false}>
      <FormScrollView
        ref={scroll}
        contentContainerStyle={s.pageBody}
        refreshControl={
          <RefreshControl
            refreshing={q.loading && !!q.data}
            onRefresh={q.reload}
            tintColor={C.teal}
            colors={[C.teal]}
          />
        }
      >
        <Heading title="错题本" />
        <View style={{ marginBottom: 18 }}>
          <Button
            title="拍照 / 相册录入错题"
            icon="camera-outline"
            onPress={() => router.push("/question/new")}
          />
        </View>
        <SearchField
          label="搜索错题"
          placeholder="输入题目关键词"
          value={search}
          onChange={(value) => {
            setSearch(value);
            if (!value)
              setQuery((current) => ({ ...current, search: "", page: 0 }));
          }}
          onSubmit={() =>
            setQuery((current) => ({ ...current, search, page: 0 }))
          }
        />
        <Chips
          value={query.filter}
          onChange={(filter) => setQuery({ search, filter, page: 0 })}
          items={[
            { value: "all", label: "全部错题" },
            { value: "todo", label: "待回顾" },
            { value: "star", label: "重点收藏" },
          ]}
        />
        {q.error && !pending ? (
          <Failure message={q.error} retry={q.reload} />
        ) : null}
        {pending || (q.loading && !q.data) ? <Loading /> : null}
        {!pending && !q.loading && !q.error && !items.length ? (
          <Empty
            title={
              search
                ? "没有匹配的错题"
                : query.filter === "all"
                  ? "还没有错题"
                  : "此筛选下暂无错题"
            }
            detail={
              search
                ? "换个关键词，或清空搜索。"
                : query.filter === "all"
                  ? "拍照或从相册上传题目开始记录。"
                  : "切换筛选查看其他记录。"
            }
            icon="book-outline"
          />
        ) : null}
        {!pending && !q.error && !!items.length && (
          <Text
            accessibilityLiveRegion="polite"
            style={[s.muted, { marginBottom: 10 }]}
          >
            共 {q.data?.total} 道错题
          </Text>
        )}
        {items.map((item) => {
          const title = documentPreview(item.question);
          const status = item.resolved ? "已回顾" : "待回顾";
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`${title}，${status}${item.bookmarked ? "，重点收藏" : ""}`}
              accessibilityHint="打开错题和讲解"
              style={({ pressed }) => [
                s.card,
                { marginBottom: 12, gap: 10, padding: 16 },
                pressed && { backgroundColor: C.focus },
              ]}
              onPress={() =>
                router.push({
                  pathname: "/question/[id]",
                  params: { id: String(item.id) },
                })
              }
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                }}
              >
                <Text style={[s.tag, { maxWidth: "100%", flexShrink: 1 }]}>
                  {item.categories?.[0]?.name || "学习错题"}
                </Text>
                <Text style={s.muted}>{status}</Text>
                {item.bookmarked && (
                  <Icon name="star" size={16} color={C.orange} />
                )}
              </View>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
              >
                <Text
                  style={[s.text, { flex: 1, minWidth: 0 }]}
                  numberOfLines={3}
                >
                  {title}
                </Text>
                <Icon name="chevron-forward" size={18} color={C.muted} />
              </View>
            </Pressable>
          );
        })}
        {!pending &&
        ((q.data?.total || 0) > QUESTION_PAGE_SIZE || query.page > 0) ? (
          <View style={{ gap: 12, paddingVertical: 18 }}>
            <Text style={s.muted}>第 {query.page + 1} 页</Text>
            <View
              style={{
                flexDirection: horizontalPagination ? "row" : "column",
                gap: 12,
              }}
            >
              <View style={horizontalPagination ? { flex: 1 } : undefined}>
                <Button
                  title="上一页"
                  secondary
                  disabled={q.loading || query.page === 0}
                  onPress={() => goToPage(Math.max(0, query.page - 1))}
                />
              </View>
              <View style={horizontalPagination ? { flex: 1 } : undefined}>
                <Button
                  title="下一页"
                  secondary
                  disabled={
                    q.loading ||
                    (query.page + 1) * QUESTION_PAGE_SIZE >=
                      (q.data?.total || 0)
                  }
                  onPress={() => goToPage(query.page + 1)}
                />
              </View>
            </View>
          </View>
        ) : null}
      </FormScrollView>
    </Page>
  );
}
