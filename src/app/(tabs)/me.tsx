import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { router } from "expo-router";
import { useAuth } from "../../lib/auth";
import { APP_RELEASE } from "../../lib/app-release";
import { feature } from "../../features/common";
import { SideDrawer } from "../../components/SideDrawer";
import { ThemeChoices } from "../../components/ThemeChoices";
import {
  Button,
  useUiTheme,
  Heading,
  Icon,
  Page,
  Row,
  Section,
} from "../../ui";
export default function Me() {
  const { C, s } = useUiTheme();
  const { api, user, logout, config, editConnections } = useAuth();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const anonymous = api?.mode === "anonymous";
  const serviceKind = config?.kind === "computer" ? "我的电脑" : "我的服务器";
  const service = config ? `${serviceKind} · ${config.origin}` : undefined;
  const logoutTitle = anonymous ? "断开服务连接" : "退出当前账号";

  function confirmLogout() {
    Alert.alert(
      `${logoutTitle}？`,
      anonymous
        ? "稍后可在连接页面重新连接此服务。"
        : "会清除此设备保存的登录信息。学习资料仍保存在服务端。",
      [
        { text: "取消", style: "cancel" },
        {
          text: anonymous ? "断开" : "退出",
          style: "destructive",
          onPress: () => {
            setBusy(true);
            void logout().catch(() => {
              setBusy(false);
              Alert.alert(anonymous ? "暂未断开" : "暂未退出", "请重试。");
            });
          },
        },
      ],
    );
  }

  return (
    <>
      <Page>
        <Heading
          title="我的"
          right={
            <Button
              title="设置"
              icon="settings-outline"
              secondary
              expanded={settingsOpen}
              onPress={() => setSettingsOpen(true)}
            />
          }
        />
        <View
          style={[
            s.card,
            {
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              padding: 16,
            },
          ]}
        >
          <View style={s.smallDisc}>
            <Icon
              name={anonymous ? "laptop-outline" : "person-outline"}
              color={C.teal}
              size={24}
            />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <Text style={s.h2}>
              {anonymous ? "单用户学习空间" : user?.username || "我的账号"}
            </Text>
            <Text style={s.muted}>
              {anonymous ? "免登录 · 已连接" : "已登录"}
            </Text>
            {service && (
              <Text numberOfLines={2} style={s.muted}>
                {service}
              </Text>
            )}
          </View>
        </View>
        <Section title="学习记录" />
        <Row
          title="历史对话"
          icon="chatbubbles-outline"
          onPress={() => router.push("/history")}
        />
        <Row
          title="学习记忆"
          detail="回顾学过的内容与学习偏好"
          icon="sparkles-outline"
          onPress={() => feature("memory")}
        />
        <Row
          title="学习工作区"
          icon="layers-outline"
          onPress={() => feature("workspaces")}
        />
      </Page>
      <SideDrawer
        visible={settingsOpen}
        title="设置"
        onClose={() => setSettingsOpen(false)}
      >
        {(dismiss) => (
          <>
            <ThemeChoices singleColumn />
            <Row
              title="阅读显示"
              detail="调整讲解字号与行间距"
              icon="text-outline"
              onPress={() => dismiss(() => feature("display"))}
            />
            <Section title="服务连接" />
            <Row
              title="管理服务连接"
              detail={service}
              icon="server-outline"
              onPress={() => dismiss(editConnections)}
            />
            <Row
              title="模型与密钥"
              detail="切换默认模型、配置服务商和 API Key"
              icon="hardware-chip-outline"
              onPress={() => dismiss(() => router.push("/models"))}
            />
            <Section title="登录与隐私" />
            <Row
              title="账号与学习资料"
              detail="查看资料、修改密码"
              icon="person-outline"
              onPress={() => dismiss(() => feature("profile"))}
            />
            <View style={{ gap: 12, marginTop: 4 }}>
              <Text style={s.muted}>
                {anonymous
                  ? "此服务未启用账号认证。"
                  : "此设备会记住当前登录。换人使用时请先退出。"}
              </Text>
              <Button
                title={logoutTitle}
                danger
                icon="log-out-outline"
                busy={busy}
                onPress={() => dismiss(confirmLogout)}
              />
            </View>
            <Section title="关于应用" />
            <Row
              title="应用更新"
              detail="查看新版本与更新说明"
              icon="cloud-download-outline"
              onPress={() => dismiss(() => router.push("/updates"))}
            />
            <Text style={[s.muted, { textAlign: "center", marginTop: 16 }]}>
              DeepTutor 移动版 · {APP_RELEASE || "未标记版本"}
            </Text>
          </>
        )}
      </SideDrawer>
    </>
  );
}
