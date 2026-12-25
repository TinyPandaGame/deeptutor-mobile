import { useRef, useState } from "react";
import { Alert, Keyboard } from "react-native";
import { useAuth } from "../lib/auth";
import type { ChatAttachment } from "../lib/client";
import type { ModelSelection } from "../lib/models";
import { copyQuestionImages } from "../lib/question-images";
import { DailyCanvas } from "./daily-canvas";
import { questionOptions } from "../lib/chat-study";

export function boardTopic(question: Record<string, unknown>) {
  const stem = [
    question.question,
    question.prompt,
    question.stem,
    question.text,
  ].find((x) => typeof x === "string" && x.trim());
  if (typeof stem !== "string") return "";
  const options = Object.entries(questionOptions(question.options)).map(
    ([label, text]) => label + "  " + text,
  );
  return [stem, ...options].join("\n");
}

// Chats and their attachments are deletable. Keep scratch ink only while the
// corresponding screen is open, without creating a second persistent copy.
export function useStudyBoard(defaultModel: ModelSelection | null) {
  const { api } = useAuth();
  const [board, setBoard] = useState<{
    key: string;
    initial: string;
    text: string;
    photo?: string;
    scope: string;
  } | null>(null);
  const saved = useRef(new Map<string, string>());
  const current = useRef(0);
  async function open(key: string, topic: string, attachment?: ChatAttachment) {
    if (!api) return;
    Keyboard.dismiss();
    const token = ++current.current;
    try {
      const text =
        topic.trim() ||
        (attachment
          ? "观察照片里的题目，带我一步一步思考。"
          : "写下问题，再框选想问的地方。");
      let photo: string | undefined;
      if (attachment) {
        const [source] = await copyQuestionImages(api, [attachment], "board");
        if (
          !/^image\/(jpeg|png|webp)$/.test(source.mime_type) ||
          source.base64.length > 10400000 ||
          !/^[A-Za-z0-9+/]+={0,2}$/.test(source.base64)
        )
          throw Error("图片较大或格式不支持，请裁剪后再试。");
        photo = "data:" + source.mime_type + ";base64," + source.base64;
      }
      api.assertOpen();
      if (current.current === token)
        setBoard({
          key: api.scope + ":" + key,
          initial: saved.current.get(api.scope + ":" + key) || "",
          text,
          photo,
          scope: api.scope,
        });
    } catch {
      if (current.current === token)
        Alert.alert("暂时打不开照片", "请检查连接，或裁剪照片后再试。");
    }
  }
  return {
    open,
    canvas:
      board && api?.scope === board.scope ? (
        <DailyCanvas
          key={board.key}
          defaultModel={defaultModel}
          problem={{ text: board.text, diagram: null }}
          writing
          photo={board.photo}
          initial={board.initial}
          onSave={(value) => {
            const cache = saved.current;
            cache.delete(board.key);
            cache.set(board.key, value);
            if (cache.size > 10) cache.delete(cache.keys().next().value!);
          }}
          onHelp={() => {}}
          onClose={() => setBoard(null)}
        />
      ) : null,
  };
}
