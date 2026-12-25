import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LearningToolsDrawer } from "../../features/learning-tools";
import type { Material, Session, Stats } from "../../lib/client";
import { compactConversationTitle } from "../../lib/conversation";
import { useResource } from "../../lib/resources";
import { Button, Empty, Failure, Heading, Icon, Page, Row, Section, useUiTheme } from "../../ui";

export default function Home() {
  const { C, s } = useUiTheme();
  const [toolsOpen, setToolsOpen] = useState(false);
  const { width, fontScale } = useWindowDimensions();
  const { left, right } = useSafeAreaInsets();
  const usableWidth = (width - left - right - 40) / Math.max(1, fontScale);
  const twoColumns = usableWidth >= 640;
  const stackActions = usableWidth < 365;
  const stackMetrics = usableWidth < 330;
  const stats = useResource<Stats>("/api/question-notebook/stats");
  const sessions = useResource<{ sessions: Session[] }>("/api/sessions?limit=5");
  const materials = useResource<Material[]>("/api/reading/materials");
  const unresolved = stats.data?.unresolved ?? 0;
  const metrics = [
    { count: stats.data?.wrong, title: "错题", route: "/(tabs)/mistakes", detail: unresolved > 0 ? `${unresolved} 道待复习` : "" },
    { count: materials.data?.length, title: "教材资料", route: "/(tabs)/materials", detail: "" },
    { count: stats.data?.bookmarked, title: "重点收藏", route: "/(tabs)/mistakes", detail: "" },
  ] as const;

  return (
    <Page>
      <Heading
        title="我的学习"
        right={<Button title="学习工具" icon="grid-outline" secondary expanded={toolsOpen} onPress={() => setToolsOpen(true)} />}
      />
      <View style={[s.hero, styles.hero]}>
        <Text accessibilityRole="header" style={[styles.heroTitle, { color: C.white }]}>
          今天想学懂什么？
        </Text>
        <View style={[styles.heroActions, !stackActions && styles.horizontal]}>
          <View style={!stackActions && styles.action}>
            <Button
              title="文字提问"
              icon="chatbubble-ellipses-outline"
              secondary
              onPress={() => router.push("/chat/new")}
            />
          </View>
          <View style={!stackActions && styles.action}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="拍照提问"
              onPress={() => router.push("/capture")}
              style={({ pressed }) => [
                styles.photoAction,
                { borderColor: C.heroDetail, opacity: pressed ? 0.78 : 1 },
              ]}
            >
              <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Icon name="camera-outline" size={20} color={C.white} />
              </View>
              <Text style={s.buttonText}>拍照提问</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <View style={styles.ongoing}>
        <Row
          title="每日一课"
          detail="小学数学 · 跟课本学或沿知识链探索"
          icon="sunny-outline"
          onPress={() => router.push({ pathname: "/feature", params: { area: "daily" } })}
        />
        <Row
          title="进行中"
          detail="查看进度、继续答题或停止任务"
          icon="time-outline"
          onPress={() => router.push("/ongoing")}
        />
      </View>

      <View style={twoColumns && styles.columns}>
        <View style={twoColumns && styles.column}>
          <Section title="我的积累" />
          <View style={[s.card, styles.metrics, !stackMetrics && styles.horizontal]}>
            {metrics.map((metric) => (
              <Pressable
                key={metric.title}
                accessibilityRole="button"
                accessibilityLabel={[metric.title, metric.count, metric.detail].filter(value => value !== undefined && value !== "").join("，")}
                onPress={() => router.push(metric.route)}
                style={({ pressed }) => [
                  styles.metric,
                  stackMetrics ? styles.metricRow : styles.metricColumn,
                  { backgroundColor: pressed ? C.pale : "transparent" },
                ]}
              >
                <Text style={[styles.count, { color: C.ink }]}>{metric.count ?? "—"}</Text>
                <View style={styles.metricLabel}>
                  <Text style={[s.label, !stackMetrics && styles.centered]}>{metric.title}</Text>
                  {metric.detail ? (
                    <Text style={[s.muted, !stackMetrics && styles.centered]}>{metric.detail}</Text>
                  ) : null}
                </View>
              </Pressable>
            ))}
          </View>
          {stats.error ? <Failure message={stats.error} retry={() => void stats.reload()} /> : null}
        </View>
        <View style={twoColumns && styles.column}>
          <Section title="最近对话" action="全部对话" onPress={() => router.push("/history")} />
          {sessions.error ? (
            <Failure message={sessions.error} retry={() => void sessions.reload()} />
          ) : sessions.loading && !sessions.data ? (
            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel="正在加载对话"
              style={[s.card, styles.loading]}
            >
              <ActivityIndicator color={C.teal} />
              <Text style={s.muted}>正在加载对话…</Text>
            </View>
          ) : sessions.data?.sessions.length === 0 ? (
            <Empty
              title="还没有对话"
              detail="在这里继续之前的提问。"
              icon="chatbubble-ellipses-outline"
            />
          ) : (
            sessions.data?.sessions.map((item) => (
              <Row
                key={item.id}
                title={compactConversationTitle(item.title)}
                detail={`${item.message_count || 0} 条消息`}
                icon="chatbubble-ellipses-outline"
                onPress={() => router.push({ pathname: "/chat/[id]", params: { id: item.id } })}
              />
            ))
          )}
        </View>
      </View>
      <LearningToolsDrawer visible={toolsOpen} onClose={() => setToolsOpen(false)} />
    </Page>
  );
}

const styles = StyleSheet.create({
  hero: { gap: 16 },
  heroTitle: { fontSize: 27, lineHeight: 36, fontWeight: "800" },
  heroActions: { gap: 12 },
  horizontal: { flexDirection: "row" },
  action: { flexGrow: 1, flexBasis: 0, minWidth: 0 },
  photoAction: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 15,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  ongoing: { marginTop: 16 },
  columns: { flexDirection: "row", alignItems: "flex-start", gap: 20 },
  column: { flex: 1, minWidth: 0 },
  metrics: { padding: 6, gap: 8 },
  metric: { minHeight: 52, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 10, gap: 6 },
  metricColumn: { flex: 1, minWidth: 0, alignItems: "center" },
  metricRow: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", gap: 12 },
  metricLabel: { flexShrink: 1, gap: 2 },
  centered: { textAlign: "center" },
  count: { fontSize: 25, lineHeight: 30, fontWeight: "800", fontVariant: ["tabular-nums"] },
  loading: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 60 },
});
