import { useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { useUiTheme, Icon, type IconName } from "../ui";
import type { UiPalette } from "../lib/ui-theme";

export type ComposerTool = {
  key: string;
  title: string;
  icon: IconName;
  onPress: () => void;
  disabled?: boolean;
};

export function ChatComposer({ text, onChangeText, onSend, editable, sendDisabled, toolsDisabled,
  keyboardVisible, tools, modelLabel }: {
  text: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  editable: boolean;
  sendDisabled: boolean;
  toolsDisabled: boolean;
  keyboardVisible: boolean;
  tools: ComposerTool[];
  modelLabel: string;
}) {
  const { C, comic } = useUiTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const styles = useMemo(() => composerStyles(C, comic), [C, comic]);
  const input = useRef<TextInput>(null);
  const [expanded, setExpanded] = useState(false);
  const [focused, setFocused] = useState(false);
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const showingTools = expanded && !toolsDisabled;
  const usableWidth = (measuredWidth || width) / Math.max(1, fontScale);
  const labelledSend = usableWidth >= 400;
  const toolWidth = usableWidth >= 540 ? "33.333%" : usableWidth >= 286 ? "50%" : "100%";
  useEffect(() => {
    if (!showingTools) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => { setExpanded(false); return true; });
    return () => subscription.remove();
  }, [showingTools]);
  const toggleTools = () => {
    if (toolsDisabled) return;
    if (expanded) {
      setExpanded(false);
      input.current?.focus();
    } else {
      input.current?.blur();
      Keyboard.dismiss();
      setExpanded(true);
    }
  };
  const choose = (tool: ComposerTool) => {
    if (toolsDisabled || tool.disabled) return;
    setExpanded(false);
    input.current?.blur();
    Keyboard.dismiss();
    tool.onPress();
  };
  return <View style={styles.composer} onLayout={event => setMeasuredWidth(event.nativeEvent.layout.width)}>
    <View style={[styles.bar, focused && editable && styles.focusedBar]}>
      <Pressable accessibilityRole="button" accessibilityLabel={showingTools ? "收起更多功能" : "更多功能"}
        accessibilityState={{ expanded: showingTools, disabled: toolsDisabled }} disabled={toolsDisabled}
        onPress={toggleTools} style={({ pressed }) => [
          styles.more, (showingTools || pressed) && styles.moreActive, toolsDisabled && styles.disabled,
        ]}>
        <Icon name={showingTools ? "close-outline" : "add-outline"} size={24} />
      </Pressable>
      <TextInput
        ref={input}
        accessibilityLabel="输入问题"
        placeholder="把问题告诉我…"
        placeholderTextColor={C.muted}
        value={text}
        onChangeText={onChangeText}
        onFocus={() => { setFocused(true); setExpanded(false); }}
        onBlur={() => setFocused(false)}
        editable={editable}
        multiline
        underlineColorAndroid="transparent"
        style={styles.input}
      />
      {text.trim() ? <Pressable accessibilityRole="button" accessibilityLabel="发送问题"
        accessibilityState={{ disabled: sendDisabled }} disabled={sendDisabled}
        onPress={() => { if (!sendDisabled) { setExpanded(false); onSend(); } }}
        style={({ pressed }) => [
          styles.sendSlot, labelledSend && styles.labelledSend, styles.send, pressed && styles.sendPressed,
          sendDisabled && styles.disabled,
        ]}>
        {labelledSend ? <Text style={styles.sendText}>发送</Text> : <Icon name="arrow-up" size={23} color={C.white} />}
      </Pressable> : <View accessible={false} pointerEvents="none" style={[styles.sendSlot, labelledSend && styles.labelledSend]} />}
    </View>
    {showingTools && !keyboardVisible && <ScrollView keyboardShouldPersistTaps="handled"
      style={[styles.panel, { maxHeight: Math.min(264, Math.max(100, height * 0.34)) }]}
      contentContainerStyle={styles.panelContent}>
      <View style={styles.grid}>
        {tools.map(tool => <View key={tool.key} style={[styles.toolSlot, { width: toolWidth }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={tool.title}
            disabled={tool.disabled} accessibilityState={{ disabled: !!tool.disabled }}
            onPress={() => choose(tool)} style={({ pressed }) => [
              styles.tool, pressed && styles.moreActive, tool.disabled && styles.disabled,
            ]}>
            <View style={styles.toolIcon}><Icon name={tool.icon} size={21} /></View>
            <Text style={styles.toolText}>{tool.title}</Text>
          </Pressable>
        </View>)}
      </View>
      <Text style={styles.model}>当前模型：{modelLabel}</Text>
    </ScrollView>}
  </View>;
}

function composerStyles(C: UiPalette, comic: boolean) {
  return StyleSheet.create({
    composer: { gap: 8, width: "100%", maxWidth: 780, alignSelf: "center" },
    bar: { flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 4, borderRadius: 19,
      borderWidth: comic ? 2 : 1, borderColor: comic ? C.line : C.muted, backgroundColor: C.white },
    focusedBar: { borderColor: C.teal, backgroundColor: C.focus },
    input: { flex: 1, minWidth: 0, minHeight: 48, maxHeight: 128, color: C.ink,
      fontSize: 16, lineHeight: 24, paddingHorizontal: 1, paddingVertical: 12, textAlignVertical: "top" },
    more: { width: 48, height: 48, borderRadius: 14, backgroundColor: C.bg,
      alignItems: "center", justifyContent: "center" },
    moreActive: { backgroundColor: C.pale },
    sendSlot: { width: 48, height: 48 },
    labelledSend: { width: 66 },
    send: { borderRadius: 14,
      backgroundColor: C.teal, alignItems: "center", justifyContent: "center" },
    sendPressed: { backgroundColor: C.ink },
    sendText: { color: C.white, fontSize: 15, fontWeight: "700" },
    disabled: { opacity: 0.5 },
    panel: { backgroundColor: C.white, borderRadius: 17, borderWidth: comic ? 2 : 1, borderColor: C.line },
    panelContent: { padding: 10 },
    grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -4 },
    toolSlot: { paddingHorizontal: 4, paddingBottom: 8 },
    tool: { minHeight: 48, flexDirection: "row", gap: 8, alignItems: "center", padding: 6,
      borderRadius: 12, backgroundColor: C.bg },
    toolIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: C.white,
      alignItems: "center", justifyContent: "center" },
    toolText: { flexShrink: 1, color: C.ink, fontSize: 14, fontWeight: "600", lineHeight: 20 },
    model: { color: C.muted, fontSize: 13, lineHeight: 20, paddingTop: 8,
      borderTopWidth: 1, borderTopColor: C.line },
  });
}
