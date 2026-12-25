import { Button, useUiTheme } from "../ui";
import { useState, useRef, useCallback, useEffect } from "react";
import { AppState, Modal, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { dailyBoardHtml } from "../lib/daily-board";
import type { Problem } from "../lib/daily-problems";
import { readQuestion, teachBoard } from "../lib/board-tutor";
import { useBoardVoice, type BoardEvent } from "./board-voice";
import { ModelPicker } from "./model-picker";
import { useAuth } from "../lib/auth";
import type { ModelSelection } from "../lib/models";
import type { JudgeSocket } from "../lib/quiz-judge";
const NativeSocket = WebSocket as unknown as {
  new (
    url: string,
    protocols: null,
    options: { headers: Record<string, string> },
  ): JudgeSocket;
};

export function DailyCanvas({
  problem,
  grade,
  photo,
  defaultModel,
  initial,
  writing,
  onClose,
  onSave,
  onHelp,
}: {
  problem: Pick<Problem, "text" | "diagram">;
  grade?: number;
  photo?: string;
  defaultModel?: ModelSelection | null;
  initial: string;
  writing: boolean;
  onClose: () => void;
  onSave: (state: string) => void;
  onHelp: (type: "hint" | "parent" | "answer") => void;
}) {
  const { C, s } = useUiTheme();
  const { api } = useAuth();
  const web = useRef<WebView>(null);
  const post = useCallback(
    (event: BoardEvent) => web.current?.postMessage(JSON.stringify(event)),
    [],
  );
  const { stop, speak } = useBoardVoice(api, post);
  const request = useRef<{ id: number; controller: AbortController } | null>(
    null,
  );
  const [picker, setPicker] = useState(false);
  const [choice, setChoice] = useState<ModelSelection | null>(
    defaultModel || null,
  );
  const cancel = useCallback(() => {
    const current = request.current;
    request.current = null;
    current?.controller.abort();
  }, []);
  useEffect(() => {
    const unsubscribe = api?.onClose(() => {
      cancel();
      stop();
      onClose();
    });
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        stop();
        post({ type: "muted" });
        if (request.current) {
          post({
            type: "failed",
            id: request.current.id,
            message: "讲解已暂停，回到画布后可重新提问。",
          });
          cancel();
        }
      }
    });
    return () => {
      unsubscribe?.();
      sub.remove();
    };
  }, [api, cancel, stop, post, onClose]);
  useEffect(() => cancel, [api, cancel]);
  async function ask(id: number, raw: unknown) {
    cancel();
    const controller = new AbortController();
    request.current = { id, controller };
    try {
      if (!api) throw Error("请先连接学习服务。");
      const question = readQuestion(raw);
      const frames = await teachBoard(
        api,
        question,
        problem.text,
        grade,
        choice,
        (url, headers) => new NativeSocket(url, null, { headers }),
        controller.signal,
      );
      if (!controller.signal.aborted) post({ type: "lesson", id, frames });
    } catch (e) {
      if (!controller.signal.aborted)
        post({
          type: "failed",
          id,
          message:
            e instanceof Error ? e.message.slice(0, 130) : "请稍后重试。",
        });
    } finally {
      if (request.current?.controller === controller) request.current = null;
    }
  }
  // Keep the document stable across rotation, state updates and pinch gestures.
  const [source] = useState(() => ({
    html: dailyBoardHtml(problem.diagram, initial, writing, photo),
    baseUrl: "about:blank",
  }));
  const [notice, setNotice] = useState("");
  const [full, setFull] = useState(false);
  return (
    <Modal
      visible
      animationType="fade"
      onRequestClose={onClose}
      supportedOrientations={["portrait", "landscape"]}
    >
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.white }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              paddingHorizontal: 12,
              paddingVertical: 6,
            }}
          >
            <Text
              accessibilityRole="button"
              accessibilityLabel={problem.text + "，展开或收起题目"}
              onPress={() => setFull(!full)}
              numberOfLines={full ? 6 : 2}
              style={[s.label, { flex: 1, lineHeight: 21 }]}
            >
              {problem.text}
            </Text>
            <Button title="收起" secondary compact onPress={onClose} />
          </View>
          {notice ? (
            <Text
              accessibilityRole="alert"
              style={{ color: C.danger, padding: 6 }}
            >
              {notice}
            </Text>
          ) : null}
          {picker && (
            <ModelPicker
              title="板书老师"
              sub="要看懂笔迹或照片，请选支持图片的模型"
              value={choice}
              onClose={() => setPicker(false)}
              onChange={(value) => {
                setChoice(value);
                post({ type: "modelChanged" });
              }}
            />
          )}
          <WebView
            ref={web}
            source={source}
            style={{ flex: 1 }}
            originWhitelist={["about:blank"]}
            onShouldStartLoadWithRequest={(r) => r.url === "about:blank"}
            scrollEnabled={false}
            overScrollMode="never"
            bounces={false}
            sharedCookiesEnabled={false}
            thirdPartyCookiesEnabled={false}
            allowFileAccess={false}
            allowFileAccessFromFileURLs={false}
            allowUniversalAccessFromFileURLs={false}
            setSupportMultipleWindows={false}
            javaScriptCanOpenWindowsAutomatically={false}
            mixedContentMode="never"
            domStorageEnabled={false}
            setBuiltInZoomControls={false}
            onError={() => setNotice("板书打开失败，请收起后重试。")}
            onMessage={(e) => {
              const raw = e.nativeEvent.data;
              if (raw.length > 2030000) return;
              try {
                const msg = JSON.parse(raw);
                if (msg.type === "model") return setPicker(true);
                if (msg.type === "silence") return stop();
                if (msg.type === "cancel" && msg.id === request.current?.id)
                  return cancel();
                if (Number.isSafeInteger(msg.id) && msg.id > 0) {
                  if (msg.type === "ask") return void ask(msg.id, msg.question);
                  if (msg.type === "speak" && typeof msg.text === "string")
                    return void speak(msg.id, msg.text);
                }
                if (
                  msg.type === "hint" ||
                  msg.type === "parent" ||
                  msg.type === "answer"
                )
                  onHelp(msg.type);
                else if (
                  msg.type === "save" &&
                  typeof msg.data === "string" &&
                  msg.data.length <= 850000
                ) {
                  onSave(msg.data);
                  setNotice("");
                }
              } catch {
                setNotice("笔迹暂时未能保存，请检查设备存储空间。");
              }
            }}
          />
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
