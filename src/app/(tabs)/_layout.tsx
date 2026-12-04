import { Redirect, Tabs } from "expo-router";
import { Platform, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../lib/auth";
import { useUiTheme, Icon, type IconName } from "../../ui";

const tabs = [
  { name: "index", title: "学习", icon: "leaf-outline", selectedIcon: "leaf" },
  { name: "mistakes", title: "错题", icon: "book-outline", selectedIcon: "book" },
  { name: "materials", title: "资料", icon: "folder-open-outline", selectedIcon: "folder-open" },
  { name: "me", title: "我的", icon: "person-outline", selectedIcon: "person" },
] satisfies { name: string; title: string; icon: IconName; selectedIcon: IconName }[];

export default function TabLayout() {
  const { C, comic } = useUiTheme();
  const { bottom } = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const bottomPadding = Platform.OS === "android" ? bottom + 8 : bottom;
  const tabHeight = 56 + Math.ceil(Math.max(0, fontScale - 1) * 18);
  if (!useAuth().user) return <Redirect href="/login" />;
  return (
    <Tabs
      safeAreaInsets={Platform.OS === "android" ? { bottom: bottomPadding } : undefined}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.teal,
        tabBarInactiveTintColor: C.muted,
        tabBarStyle: {
          height: tabHeight + bottomPadding,
          backgroundColor: C.white,
          borderTopColor: C.line,
          ...(comic && { borderTopWidth: 2 }),
        },
        tabBarItemStyle: styles.item,
        tabBarIconStyle: styles.iconSlot,
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
        tabBarHideOnKeyboard: true,
      }}
    >
      {tabs.map(({ name, title, icon, selectedIcon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarAccessibilityLabel: title,
            tabBarIcon: ({ color, focused }) => (
              <View
                accessible={false}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={[styles.icon, focused && { backgroundColor: C.pale }]}
              >
                <Icon name={focused ? selectedIcon : icon} color={color} size={20} />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  item: { minHeight: 48 },
  iconSlot: { width: 42, height: 26 },
  icon: {
    width: 42,
    height: 26,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
});
