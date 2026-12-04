import { useState } from "react";
import { RefreshControl, Text, useWindowDimensions, View } from "react-native";
import { feature } from "../../features/common";
import { router } from "expo-router";
import { useResource } from "../../lib/resources";
import { Material } from "../../lib/client";
import { SearchField } from "../../components/SearchField";
import {
  Button,
  Empty,
  Failure,
  FormScrollView,
  Heading,
  Loading,
  Page,
  Row,
  Section,
  openFeature,
  useUiTheme,
} from "../../ui";
export default function Materials() {
  const { C, s } = useUiTheme();
  const { width, fontScale } = useWindowDimensions();
  const [search, setSearch] = useState("");
  const materials = useResource<Material[]>("/api/reading/materials");
  const notes = useResource<{
    notebooks: { id: string; name: string; record_count: number }[];
  }>("/api/notebooks");
  const keyword = search.trim().toLocaleLowerCase();
  const library = materials.data || [];
  const matches = keyword
    ? library.filter((item) =>
        [item.title, item.filename].some((text) =>
          text?.toLocaleLowerCase().includes(keyword),
        ),
      )
    : library;
  const wideActions = width >= 390 && fontScale <= 1.2;
  return (
    <Page scroll={false}>
      <FormScrollView
        contentContainerStyle={s.pageBody}
        refreshControl={
          <RefreshControl
            refreshing={
              (materials.loading && !!materials.data) ||
              (notes.loading && !!notes.data)
            }
            onRefresh={() => {
              void Promise.all([materials.reload(), notes.reload()]);
            }}
            tintColor={C.teal}
            colors={[C.teal]}
          />
        }
      >
        <Heading title="学习资料" />
        <View
          style={{ flexDirection: wideActions ? "row" : "column", gap: 12 }}
        >
          <View style={wideActions ? { flex: 1 } : undefined}>
            <Button
              title="添加资料"
              icon="add-circle-outline"
              onPress={() => router.push("/add-material")}
            />
          </View>
          <View style={wideActions ? { flex: 1 } : undefined}>
            <Button
              title="待接收资料"
              icon="download-outline"
              secondary
              onPress={() => router.push("/share-inbox")}
            />
          </View>
        </View>
        <Section
          title="教材与阅读"
          action="阅读空间"
          onPress={() => openFeature("/learning/reading", "阅读空间")}
        />
        {materials.error ? (
          <Failure message={materials.error} retry={materials.reload} />
        ) : materials.loading && !materials.data ? (
          <Loading />
        ) : !library.length ? (
          <Empty
            title="把教材带进来"
            detail="添加学校正在学的 PDF 或文档，学习时就有了依据。"
          />
        ) : (
          <>
            <View style={{ gap: 8, marginBottom: 14 }}>
              <SearchField
                label="搜索教材"
                placeholder="输入标题或文件名"
                value={search}
                onChange={setSearch}
              />
              <Text accessibilityLiveRegion="polite" style={s.muted}>
                {keyword
                  ? `找到 ${matches.length} 份资料`
                  : `共 ${library.length} 份资料`}
              </Text>
            </View>
            {!matches.length && (
              <Empty
                title="没有匹配的教材"
                detail="换个关键词，或清空搜索查看全部。"
                icon="search-outline"
              />
            )}
            {matches.map((m) => (
              <Row
                key={m.material_id}
                title={m.title || m.filename}
                detail={`${m.unit_count || 0} ${m.unit === "page" ? "页" : "个内容单元"} · ${Math.max(1, Math.round(m.byte_size / 1024))} KB`}
                onPress={() =>
                  feature("reading", "", { material: m.material_id })
                }
              />
            ))}
          </>
        )}
        <Section
          title="笔记与收藏"
          action="查看全部"
          onPress={() => openFeature("/notebooks", "笔记与收藏")}
        />
        {notes.error ? (
          <Failure message={notes.error} retry={notes.reload} />
        ) : notes.loading && !notes.data ? (
          <Loading />
        ) : !notes.data?.notebooks.length ? (
          <Text style={s.muted}>这里还没有笔记。</Text>
        ) : (
          notes.data?.notebooks.map((n) => (
            <Row
              key={n.id}
              icon="bookmark-outline"
              title={n.name}
              detail={`${n.record_count} 条记录`}
              onPress={() => feature("notebooks", n.id)}
            />
          ))
        )}
      </FormScrollView>
    </Page>
  );
}
