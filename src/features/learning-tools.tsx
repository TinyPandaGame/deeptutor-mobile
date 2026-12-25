import { router, type Href } from "expo-router";
import { View, useWindowDimensions } from "react-native";
import { SideDrawer } from "../components/SideDrawer";
import { nativeDestination } from "../lib/native-routes";
import { Row, Section, type IconName } from "../ui";

type Tool = {
  title: string;
  detail?: string;
  icon: IconName;
  destination: Href;
};

const coreTools: { title: string; items: Tool[] } = {
  title: "快速开始",
  items: [
    { title: "每日一课", icon: "sunny-outline", destination: { pathname: "/feature", params: { area: "daily" } } },
    { title: "聊天与提问", icon: "chatbubbles-outline", destination: "/chat/new" },
    { title: "拍照提问", icon: "camera-outline", destination: "/capture" },
    { title: "错题本", icon: "book-outline", destination: "/(tabs)/mistakes" },
  ],
};

const toolGroups: { title: string; items: Tool[] }[] = [
  {
    title: "阅读与资料",
    items: [
      { title: "阅读与教材", detail: "阅读、PDF、划线与讲解", icon: "book-outline", destination: nativeDestination("/learning/reading") },
      { title: "知识库", detail: "导入资料，基于教材问答", icon: "library-outline", destination: nativeDestination("/knowledge-bases") },
      { title: "学习书籍", detail: "生成并学习主题书籍", icon: "albums-outline", destination: nativeDestination("/learning/books") },
      { title: "笔记与收藏", detail: "整理重要内容", icon: "bookmark-outline", destination: nativeDestination("/notebooks") },
    ],
  },
  {
    title: "练习与创作",
    items: [
      { title: "精通学习", detail: "循序渐进学习一个主题", icon: "school-outline", destination: nativeDestination("/learning/mastery") },
      { title: "练习与出题", detail: "按知识点练习、批改与复习", icon: "create-outline", destination: nativeDestination("/learning/practice") },
      { title: "协作写作", detail: "一起写作与修改", icon: "document-text-outline", destination: nativeDestination("/co-writer") },
    ],
  },
  {
    title: "计划与探索",
    items: [
      { title: "学习日历", detail: "查看日程与任务", icon: "calendar-outline", destination: nativeDestination("/calendar") },
      { title: "学习伙伴", detail: "与不同学习伙伴交流", icon: "people-outline", destination: nativeDestination("/partners") },
      { title: "学习记忆", detail: "查看已保存的学习记忆", icon: "time-outline", destination: nativeDestination("/memory") },
      { title: "探索学习", detail: "研究、可视化与更多学习方式", icon: "compass-outline", destination: nativeDestination("/") },
    ],
  },
];

export function LearningTools({
  showCoreTools = false,
  navigate = (destination) => router.push(destination),
}: {
  showCoreTools?: boolean;
  navigate?: (destination: Href) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const columns = showCoreTools && width / Math.max(1, fontScale) >= 740;
  const groups = showCoreTools ? [coreTools, ...toolGroups] : toolGroups;
  return (
    <View style={columns ? { flexDirection: "row", flexWrap: "wrap", columnGap: 20 } : undefined}>
      {groups.map(({ title, items }) => (
        <View key={title} style={columns ? { flexBasis: "47%", flexGrow: 1, minWidth: 0 } : undefined}>
          <Section title={title} />
          {items.map((item) => (
            <Row
              key={item.title}
              title={item.title}
              detail={item.detail}
              icon={item.icon}
              onPress={() => navigate(item.destination)}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

export function LearningToolsDrawer({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <SideDrawer visible={visible} title="学习工具" onClose={onClose}>
      {(dismiss) => <LearningTools navigate={(destination) => dismiss(() => router.push(destination))} />}
    </SideDrawer>
  );
}
