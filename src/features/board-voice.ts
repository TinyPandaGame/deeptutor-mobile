import { useCallback, useEffect, useMemo, useRef } from "react";
import { useAudioPlayer } from "expo-audio";
import { File } from "expo-file-system";
import { SpeechRequest } from "../lib/speech";
import type { TutorClient } from "../lib/client";
import { temporaryBytes } from "../lib/temporary-files";

export type BoardEvent = {
  type: string;
  id?: number;
  message?: string;
  frames?: unknown;
};
export function useBoardVoice(
  api: TutorClient | null | undefined,
  post: (event: BoardEvent) => void,
) {
  const voice = useMemo(() => (api ? new SpeechRequest(api) : null), [api]);
  const player = useAudioPlayer(null, { updateInterval: 100 });
  const epoch = useRef(0);
  const cleanup = useRef<() => void>(() => {});
  const stop = useCallback(() => {
    epoch.current++;
    voice?.cancel();
    cleanup.current();
    cleanup.current = () => {};
  }, [voice]);
  useEffect(() => stop, [stop]);
  const speak = async (id: number, text: string) => {
    stop();
    const run = epoch.current;
    const fail = (message: string) => {
      if (run !== epoch.current) return;
      stop();
      post({ type: "voiceError", id, message });
    };
    try {
      if (!api || !voice || !text.trim() || text.length > 700) throw Error();
      const clip = await voice.generate(text);
      if (run !== epoch.current || !clip) return;
      api.assertOpen();
      const file = new File(
        temporaryBytes(api, clip.bytes, "board." + clip.extension),
      );
      let started = false;
      const guard = setTimeout(() => fail("朗读未完成，可以手动翻步"), 90000);
      const listener = player.addListener("playbackStatusUpdate", (status) => {
        if (epoch.current !== run) return;
        if (status.playing && !started) {
          started = true;
          post({ type: "playing", id });
        }
        if (status.didJustFinish && started) {
          stop();
          post({ type: "ended", id });
        } else if (status.playbackState === "error")
          fail("无法播放，请检查语音服务");
      });
      cleanup.current = () => {
        clearTimeout(guard);
        listener.remove();
        try {
          player.pause();
          player.replace(null);
        } catch {}
        try {
          if (file.exists) file.delete();
        } catch {}
      };
      player.replace({ uri: file.uri });
      player.play();
    } catch {
      fail("暂时无法朗读，请检查服务端语音设置");
    }
  };
  return { speak, stop };
}
