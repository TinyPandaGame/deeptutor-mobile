import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type TextInputProps,
  type ColorValue,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  KeyboardAwareScrollView,
  type KeyboardAwareScrollViewProps,
  type KeyboardAwareScrollViewRef,
} from "react-native-keyboard-controller";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { nativeDestination } from "./lib/native-routes";
import { UI_THEMES, type UiThemeName } from "./lib/ui-theme";
import { useUiThemeSettings } from "./lib/ui-theme-context";

export function useUiTheme() {
  const { name, reduceMotion } = useUiThemeSettings();
  return { C: UI_THEMES[name], s: stylesByTheme[name], comic: name === "comic", reduceMotion };
}

export type IconName = React.ComponentProps<typeof Ionicons>["name"];
export const Icon = ({
  name,
  size = 22,
  color,
}: {
  name: IconName;
  size?: number;
  color?: ColorValue;
}) => {
  const { C } = useUiTheme();
  return <Ionicons name={name} size={size} color={color ?? C.teal} />;
};
export function Button({
  title,
  onPress,
  secondary = false,
  disabled = false,
  icon,
  busy = false,
  compact = false,
  danger = false,
  expanded,
}: {
  title: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
  icon?: IconName;
  busy?: boolean;
  compact?: boolean;
  danger?: boolean;
  expanded?: boolean;
}) {
  const { C, s, comic, reduceMotion } = useUiTheme();
  const foreground = danger ? C.danger : secondary ? C.teal : C.white;
  const animate = comic && !reduceMotion;
  const [squash] = useState(() => new Animated.Value(0));
  const [impact] = useState(() => new Animated.Value(0));
  useEffect(() => () => {
    squash.setValue(0);
    impact.setValue(0);
  }, [animate, squash, impact]);
  const animationOptions = { isInteraction: false, useNativeDriver: Platform.OS !== "web" };
  function activate() {
    if (animate) {
      impact.setValue(1);
      Animated.timing(impact, { ...animationOptions, toValue: 0, duration: 230 }).start();
    }
    onPress();
  }
  const content = <>
    {busy ? (
      <ActivityIndicator color={foreground} />
    ) : icon ? (
      <Icon name={icon} size={compact ? 18 : 20} color={foreground} />
    ) : null}
    <Text style={[s.buttonText, { color: foreground }, compact && { fontSize: 14, lineHeight: 20 }]}>
      {title}
    </Text>
  </>;
  const flashColor = secondary || danger ? foreground : C.impact;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || busy, busy }}
      aria-expanded={expanded}
      disabled={disabled || busy}
      onPress={activate}
      onPressIn={animate ? () => Animated.timing(squash, { ...animationOptions, toValue: 1, duration: 85 }).start() : undefined}
      onPressOut={animate ? () => Animated.spring(squash, { ...animationOptions, toValue: 0, stiffness: 330, damping: 15 }).start() : undefined}
      style={({ pressed }) => [
        s.button,
        secondary && s.secondary,
        compact && s.compactButton,
        danger && { backgroundColor: C.dangerPale, borderColor: C.dangerBorder },
        (disabled || busy) && { opacity: 0.55 },
        pressed && { opacity: comic ? 0.86 : 0.78 },
        pressed && !comic && !reduceMotion && { transform: [{ scale: 0.98 }] },
      ]}
    >
      {animate ? (
        <Animated.View style={[s.buttonContent, { transform: [
          { scaleX: squash.interpolate({ inputRange: [0, 1], outputRange: [1, 1.055] }) },
          { scaleY: squash.interpolate({ inputRange: [0, 1], outputRange: [1, 0.86] }) },
        ] }]}>{content}</Animated.View>
      ) : content}
      {animate && !compact && (
        <Animated.View pointerEvents="none" accessible={false} style={[s.impact, {
          opacity: impact,
          transform: [{ translateX: impact.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
        }]}>
          <View style={[s.impactStroke, { width: 8, backgroundColor: flashColor, transform: [{ rotate: "-25deg" }] }]} />
          <View style={[s.impactStroke, { width: 11, backgroundColor: flashColor }]} />
          <View style={[s.impactStroke, { width: 7, backgroundColor: flashColor, transform: [{ rotate: "24deg" }] }]} />
        </Animated.View>
      )}
    </Pressable>
  );
}
// Follow the focused caret, including multiline edits and switching fields while
// the keyboard is already open. The offset is breathing room, not keyboard height.
export function FormScrollView(props: KeyboardAwareScrollViewProps & { ref?: React.Ref<KeyboardAwareScrollViewRef> }) {
  return (
    <KeyboardAwareScrollView
      bottomOffset={20}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      {...props}
    />
  );
}
export function Page({
  children,
  scroll = true,
}: {
  children: React.ReactNode;
  scroll?: boolean;
}) {
  const { s } = useUiTheme();
  return (
    <SafeAreaView edges={["top", "left", "right", "bottom"]} style={s.page}>
      {scroll ? (
        <FormScrollView contentContainerStyle={s.pageBody}>
          {children}
        </FormScrollView>
      ) : (
        children
      )}
    </SafeAreaView>
  );
}
export function Heading({
  title,
  sub,
  back = false,
  right,
  compact = false,
  titleLines,
}: {
  title: string;
  sub?: string;
  back?: boolean;
  right?: React.ReactNode;
  compact?: boolean;
  titleLines?: number;
}) {
  const { s } = useUiTheme();
  const { width, fontScale } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const [actionsWidth, setActionsWidth] = useState(0);
  const availableWidth = measuredWidth || width - 44;
  // Form actions move below the title on a phone. Chat's single menu icon can
  // stay beside it; the full title wraps instead of being cut to 12 characters.
  const titleSpace = availableWidth - actionsWidth - (back ? 64 : 10);
  const stackActions = !!right && !compact && titleSpace < Math.min(220, title.length * 25) * fontScale;
  return (
    <View onLayout={e => setMeasuredWidth(e.nativeEvent.layout.width)} style={[s.heading, compact && { paddingTop: 10, paddingBottom: 12 }, stackActions && { flexWrap: "wrap" }]}>
      {back && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="返回"
          style={s.iconButton}
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/(tabs)")
          }
        >
          <Icon name="chevron-back" />
        </Pressable>
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text accessibilityRole="header" numberOfLines={titleLines} style={[s.h1, compact && { fontSize: 21, lineHeight: 29 }]}>{title}</Text>
        {sub && <Text style={s.sub}>{sub}</Text>}
      </View>
      {right ? <View style={stackActions ? s.headingActions : { flexShrink: 0, maxWidth: "100%" }}>
        <View onLayout={e => setActionsWidth(e.nativeEvent.layout.width)} style={{ alignSelf: "flex-end", maxWidth: "100%" }}>{right}</View>
      </View> : null}
    </View>
  );
}
export function Section({
  title,
  action,
  onPress,
}: {
  title: string;
  action?: string;
  onPress?: () => void;
}) {
  const { s } = useUiTheme();
  return (
    <View style={s.section}>
      <Text style={[s.h2, { flex: 1, minWidth: 0 }]}>{title}</Text>
      {action && (
        <Button title={action} compact secondary onPress={() => onPress?.()} />
      )}
    </View>
  );
}
export function Empty({
  title,
  detail,
  icon = "leaf-outline",
}: {
  title: string;
  detail: string;
  icon?: IconName;
}) {
  const { s } = useUiTheme();
  return (
    <View style={s.empty}>
      <View style={s.iconDisc}>
        <Icon name={icon} size={32} />
      </View>
      <Text style={s.h2}>{title}</Text>
      <Text style={[s.muted, { textAlign: "center", lineHeight: 23 }]}>
        {detail}
      </Text>
    </View>
  );
}
export function Failure({
  message,
  retry,
}: {
  message: string;
  retry: () => void;
}) {
  const { C, s } = useUiTheme();
  return (
    <View style={s.notice}>
      <Text style={{ color: C.danger, lineHeight: 22 }}>{message}</Text>
      <View style={{ alignSelf: "flex-start", marginTop: 12 }}><Button title="重新尝试" icon="refresh-outline" compact secondary onPress={retry} /></View>
    </View>
  );
}
export function Loading() {
  const { C, s } = useUiTheme();
  return (
    <View style={{ padding: 35 }}>
      <ActivityIndicator color={C.teal} />
      <Text style={[s.muted, { textAlign: "center", marginTop: 10 }]}>
        正在读取学习资料…
      </Text>
    </View>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const { C, s } = useUiTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={C.placeholder}
        {...props}
        onFocus={e => { setFocused(true); props.onFocus?.(e); }}
        onBlur={e => { setFocused(false); props.onBlur?.(e); }}
        style={[
          s.input,
          props.multiline && { minHeight: 110, textAlignVertical: "top" },
          props.style,
          focused && { borderColor: C.teal, backgroundColor: C.focus },
        ]}
      />
    </View>
  );
}
export function Row({
  title,
  detail,
  icon = "document-text-outline",
  onPress,
  suffix,
}: {
  title: string;
  detail?: string;
  icon?: IconName;
  onPress: () => void;
  suffix?: string;
}) {
  const { C, s } = useUiTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [s.row, pressed && { backgroundColor: C.pale }]}
    >
      <View style={s.smallDisc}>
        <Icon name={icon} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
        <Text style={s.rowTitle} numberOfLines={2}>
          {title}
        </Text>
        {detail && (
          <Text style={s.muted} numberOfLines={2}>
            {detail}
          </Text>
        )}
      </View>
      {suffix && <Text style={[s.tag, { maxWidth: "28%", flexShrink: 1 }]}>{suffix}</Text>}
      <Icon name="chevron-forward" size={17} color={C.muted} />
    </Pressable>
  );
}
export function openFeature(path: string, _title?: string) {
  router.push(nativeDestination(path));
}
function createStyles(name: UiThemeName) {
  const C = UI_THEMES[name];
  const comic = name === "comic";
  const borderWidth = comic ? 2 : 1;
  const inkShadow = comic ? { boxShadow: `3px 3px 0px ${C.line}` } : undefined;
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: C.bg },
    pageBody: {
      paddingHorizontal: 20,
      paddingBottom: 30,
      width: "100%",
      maxWidth: comic ? 820 : 760,
      alignSelf: "center",
    },
    heading: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingTop: 18,
      paddingBottom: 24,
    },
    headingActions: { width: "100%", alignItems: "flex-end", paddingTop: 4 },
    h1: { fontSize: 25, lineHeight: 34, fontWeight: comic ? "900" : "700", color: C.ink },
    h2: { fontSize: 18, fontWeight: comic ? "800" : "700", color: C.ink },
    sub: { marginTop: 5, fontSize: 13, color: C.muted, lineHeight: 20 },
    section: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 26,
      marginBottom: 12,
      gap: 12,
    },
    link: { color: C.teal, fontWeight: "600", fontSize: 14 },
    muted: { color: C.muted, fontSize: 13, lineHeight: 20 },
    text: { color: C.ink, fontSize: 16, lineHeight: 27 },
    card: {
      backgroundColor: C.white,
      borderRadius: 22,
      padding: 20,
      borderWidth,
      borderColor: C.line,
      ...inkShadow,
    },
    hero: { backgroundColor: C.teal, borderRadius: 26, padding: 24, gap: 12,
      ...(comic && { borderWidth, borderColor: C.line, boxShadow: `4px 5px 0px ${C.line}` }),
    },
    button: {
      minHeight: 50,
      borderRadius: 15,
      paddingHorizontal: 19,
      paddingVertical: 13,
      backgroundColor: C.teal,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 8,
      maxWidth: "100%",
      borderWidth,
      borderColor: comic ? C.line : "transparent",
      ...inkShadow,
    },
    buttonContent: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, flexShrink: 1 },
    buttonText: { fontSize: 16, lineHeight: 23, fontWeight: "600", color: C.white, flexShrink: 1, textAlign: "center" },
    secondary: { backgroundColor: C.pale, borderColor: C.secondaryBorder },
    impact: { position: "absolute", top: 8, right: 3, alignItems: "flex-end", gap: 3 },
    impactStroke: { height: 2, borderRadius: 1 },
    compactButton: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 14 },
    label: { fontSize: 14, color: C.ink, fontWeight: "600" },
    input: {
      borderRadius: 14,
      backgroundColor: C.white,
      borderWidth,
      borderColor: C.line,
      paddingHorizontal: 16,
      paddingVertical: 14,
      fontSize: 16,
      color: C.ink,
      minHeight: 52,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 16,
      borderRadius: 18,
      backgroundColor: C.white,
      borderWidth,
      borderColor: C.line,
      marginBottom: 10,
      ...inkShadow,
    },
    rowTitle: { fontSize: 15, lineHeight: 23, color: C.ink, fontWeight: "600" },
    iconDisc: {
      width: 68,
      height: 68,
      borderRadius: 23,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: C.pale,
    },
    smallDisc: {
      width: 44,
      height: 44,
      borderRadius: 15,
      backgroundColor: C.pale,
      alignItems: "center",
      justifyContent: "center",
    },
    iconButton: {
      width: 44,
      height: 44,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: C.white,
      borderWidth,
      borderColor: C.line,
      flexShrink: 0,
    },
    empty: {
      paddingVertical: 38,
      paddingHorizontal: 22,
      gap: 16,
      alignItems: "center",
    },
    notice: {
      padding: 16,
      backgroundColor: C.notice,
      borderRadius: 15,
      marginVertical: 12,
    },
    tag: {
      backgroundColor: C.pale,
      color: C.teal,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 8,
      overflow: "hidden",
      fontSize: 12,
    },
  });
}

const stylesByTheme = { classic: createStyles("classic"), comic: createStyles("comic") };
