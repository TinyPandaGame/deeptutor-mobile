import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { Icon, Section, useUiTheme } from "../ui";
import { useUiThemeSettings } from "../lib/ui-theme-context";
import { UI_THEMES, type UiThemeName } from "../lib/ui-theme";

const choices = [
  { name: "classic", title: "经典", detail: "清爽青绿" },
  { name: "comic", title: "墨线漫画", detail: "暖色纸底与弹性反馈" },
] satisfies { name: UiThemeName; title: string; detail: string }[];

export function ThemeChoices({ singleColumn = false }: { singleColumn?: boolean } = {}) {
  const { C, s } = useUiTheme();
  const { name, saveError, select } = useUiThemeSettings();
  const { width, fontScale } = useWindowDimensions();
  const sideBySide = !singleColumn && width >= 660 && fontScale <= 1.35;

  return <View>
    <Section title="外观主题" />
    <View accessibilityRole="radiogroup" style={{ flexDirection: sideBySide ? "row" : "column", gap: 4 }}>
      {choices.map(choice => {
        const checked = choice.name === name;
        const palette = UI_THEMES[choice.name];
        return <Pressable
          key={choice.name}
          accessibilityRole="radio"
          accessibilityLabel={`${choice.title}，${choice.detail}`}
          aria-checked={checked}
          onPress={() => { if (!checked || saveError) select(choice.name); }}
          style={({ pressed }) => [
            s.row,
            sideBySide && { flex: 1 },
            { minHeight: 68 },
            (checked || pressed) && { backgroundColor: C.pale, borderColor: C.teal },
          ]}
        >
          <View style={{
            width: 48, height: 40, borderRadius: 10, borderWidth: choice.name === "comic" ? 2 : 1,
            borderColor: palette.line, backgroundColor: palette.bg, justifyContent: "center", alignItems: "center",
          }}>
            <View style={{
              width: 27, height: 15, borderRadius: 7, backgroundColor: palette.teal,
              ...(choice.name === "comic" && { borderColor: palette.line, borderWidth: 1, boxShadow: `2px 2px 0px ${palette.line}` }),
            }} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.rowTitle}>{choice.title}</Text>
            <Text style={s.muted}>{choice.detail}</Text>
          </View>
          <Icon name={checked ? "checkmark-circle" : "ellipse-outline"} size={20} color={checked ? C.teal : C.muted} />
        </Pressable>;
      })}
    </View>
    {!!saveError && <Text accessibilityRole="alert" style={{ color: C.danger }}>{saveError}</Text>}
  </View>;
}
