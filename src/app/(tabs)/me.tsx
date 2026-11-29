import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { router } from "expo-router";
import { useAuth } from "../../lib/auth";
import { APP_RELEASE } from "../../lib/app-release";
import { feature } from "../../features/common";
import { ThemeChoices } from "../../components/ThemeChoices";
import {
  Button,
  useUiTheme,
  Heading,
  Page,
  Row,
  Section,
} from "../../ui";
export default function Me() {
  const { C, s } = useUiTheme();
  const { api, user, logout, config, editConnections } = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <Page>
      <Heading title="我的" sub="记录我的学习与进步" />
      <View
        style={[
          s.card,
          { flexDirection: "row", alignItems: "center", gap: 16 },
        ]}
      >
        <View style={s.iconDisc}>
          <Text style={{ fontSize: 29, color: C.teal, fontWeight: "700" }}>
            我
          </Text>
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={s.h1}>我的账号</Text>
          <Text style={s.muted}>{api?.mode === "anonymous" ? "单用户免登录空间" : `登录账号：${user?.username}`}</Text>
        </View>
        <Text style={s.tag}>{api?.mode === "anonymous" ? "已连接" : "已登录"}</Text>
      </View>
      <ThemeChoices />
      <Section title="学习记录" />
      <Row
        title="全部功能"
        detail="问答、阅读、出题、研究与更多"
        icon="grid-outline"
        onPress={() => router.push("/modules")}
      />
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
      <Section title="服务连接" />
      <Row title="模型与密钥" detail="切换默认模型、配置服务商和 API Key" icon="hardware-chip-outline" onPress={() => router.push('/models')} />
      <Row title={config?.kind === "computer" ? "我的电脑" : "我的服务器"} detail={config?.origin} icon="server-outline" onPress={editConnections} />
      <Button title="管理或更换服务" secondary onPress={editConnections} />
      <Section title="登录与隐私" />
      <Row title="账号与学习资料" detail="查看资料、修改密码" icon="person-outline" onPress={() => feature("profile")} />
      <Row title="阅读显示" detail="调整讲解字号与行间距" icon="text-outline" onPress={() => feature("display")} />
      <View style={[s.card, { gap: 10 }]}>
        <Text style={s.rowTitle}>{api?.mode === "anonymous" ? "此服务未启用账号认证" : "已安全记住登录"}</Text>
        <Text style={s.muted}>
          再次打开会自动恢复。资料和错题归当前账号保存，换人使用时请先退出。
        </Text>
      </View>
      <View style={{ marginTop: 20 }}>
        <Button
          title="退出当前账号"
          secondary
          busy={busy}
          onPress={() =>
            Alert.alert(
              "退出当前账号？",
              "会清除此设备保存的登录信息，服务器上的资料保持不变。",
              [
                { text: "取消", style: "cancel" },
                {
                  text: "退出",
                  style: "destructive",
                  onPress: () => {
                    setBusy(true);
                    void logout().catch(() => {
                      setBusy(false);
                      Alert.alert("暂未退出", "请重试。");
                    });
                  },
                },
              ],
            )
          }
        />
      </View>
      <Section title="关于应用" />
      <Row title="应用更新" detail="查看新版本与更新说明" icon="cloud-download-outline" onPress={() => router.push("/updates")} />
      <Text style={[s.muted, { textAlign: "center", marginTop: 25 }]}>
        DeepTutor 移动版 · {APP_RELEASE || "未标记版本"}
      </Text>
    </Page>
  );
}
