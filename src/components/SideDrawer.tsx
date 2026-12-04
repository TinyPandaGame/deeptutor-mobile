import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Icon, useUiTheme } from "../ui";

type Dismiss = (afterClose?: () => void) => void;
type CloseRequest = { afterClose?: () => void };

export function SideDrawer({ visible, title, onClose, children }: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: (dismiss: Dismiss) => ReactNode;
}) {
  const { C, s, comic, reduceMotion } = useUiTheme();
  const { width } = useWindowDimensions();
  const panelWidth = Math.min(408, width * 0.9);
  const [presented, setPresented] = useState(visible);
  const [lastVisibility, setLastVisibility] = useState(visible);
  const [request, setRequest] = useState<CloseRequest | null>(null);
  const [progress] = useState(() => new Animated.Value(0));
  const closing = useRef(false);
  const pending = useRef<(() => void) | undefined>(undefined);
  if (lastVisibility !== visible) {
    setLastVisibility(visible);
    if (visible) setRequest(null);
    if (visible || reduceMotion) setPresented(visible);
  }

  const finishDismiss = useCallback(() => {
    const action = pending.current;
    pending.current = undefined;
    closing.current = false;
    action?.();
  }, []);

  useEffect(() => {
    if (visible) {
      // Reopening cancels any callback belonging to the interrupted close.
      closing.current = false;
      pending.current = undefined;
    }
  }, [visible]);

  useEffect(() => {
    if (!visible || !request || closing.current) return;
    closing.current = true;
    pending.current = request.afterClose;
    onClose();
  }, [onClose, request, visible]);

  useEffect(() => {
    if (!presented) return;
    const target = visible ? 1 : 0;
    if (reduceMotion) {
      progress.setValue(target);
      if (!visible) {
        const frame = requestAnimationFrame(() => setPresented(false));
        return () => cancelAnimationFrame(frame);
      }
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: target,
      duration: visible ? 220 : 170,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: Platform.OS !== "web",
      isInteraction: false,
    });
    animation.start(({ finished }) => {
      if (finished && !visible) setPresented(false);
    });
    return () => animation.stop();
  }, [presented, progress, reduceMotion, visible]);

  useEffect(() => {
    if (presented || visible || !closing.current || Platform.OS === "ios" || Platform.OS === "web") return;
    // Android has no Modal.onDismiss. Wait until the hidden Modal is committed
    // before allowing a menu item to open a new native window.
    const frame = requestAnimationFrame(finishDismiss);
    return () => cancelAnimationFrame(frame);
  }, [finishDismiss, presented, visible]);

  const dismiss: Dismiss = (afterClose) => {
    if (visible) setRequest(current => current ?? { afterClose });
  };
  const close = () => dismiss();
  const opacity = reduceMotion ? 0.42 : progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.42],
  });
  const translateX = reduceMotion ? 0 : progress.interpolate({
    inputRange: [0, 1],
    outputRange: [panelWidth, 0],
  });
  return (
    <Modal
      visible={presented}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      supportedOrientations={["portrait", "portrait-upside-down", "landscape"]}
      onRequestClose={close}
      onDismiss={finishDismiss}
    >
      {presented && <SafeAreaProvider>
        <View style={styles.frame}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: C.ink, opacity }]}>
            <Pressable
              accessible={false}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              onPress={close}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          <Animated.View
            accessibilityViewIsModal
            onAccessibilityEscape={close}
            style={[styles.panel, {
              width: panelWidth,
              backgroundColor: C.bg,
              borderLeftColor: C.line,
              borderLeftWidth: comic ? 2 : 1,
              transform: [{ translateX }],
            }]}
          >
            <SafeAreaView edges={["top", "bottom", "left", "right"]} style={styles.content}>
              <View style={[styles.header, { borderBottomColor: C.line }]}>
                <Text accessibilityRole="header" style={[s.h2, styles.title]}>{title}</Text>
                <Pressable
                  accessibilityLabel="关闭抽屉"
                  accessibilityRole="button"
                  onPress={close}
                  style={({ pressed }) => [s.iconButton, styles.closeButton, pressed && { backgroundColor: C.pale }]}
                >
                  <Icon name="close-outline" size={23} />
                </Pressable>
              </View>
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.children}>
                {children(dismiss)}
              </ScrollView>
            </SafeAreaView>
          </Animated.View>
        </View>
      </SafeAreaProvider>}
    </Modal>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, alignItems: "flex-end" },
  panel: { height: "100%", overflow: "hidden", borderTopLeftRadius: 22, borderBottomLeftRadius: 22 },
  content: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { flex: 1, minWidth: 0 },
  closeButton: { width: 48, height: 48 },
  children: { padding: 16, paddingBottom: 12 },
});
