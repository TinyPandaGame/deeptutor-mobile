import { streamText, type TutorClient, type TurnEvent } from "./client.ts";
import type { JudgeSocket } from "./quiz-judge.ts";
type TeacherResult = { response: string; session: string; turn: string };
export type TeacherSocket = (
  url: string,
  headers: Record<string, string>,
) => JudgeSocket;
export function runTeacherTurn(
  api: TutorClient,
  command: { client_submission_id: string },
  createSocket: TeacherSocket,
  signal: AbortSignal,
  timeoutMs: number,
  onSession: (id: string) => void,
  kind: "photo" | "board",
): Promise<TeacherResult> {
  const board = kind === "board";
  const cancelled = board
    ? "已停止讲解，笔迹还在。"
    : "已停止识别，照片和已填内容仍保留。";
  return new Promise((resolve, reject) => {
    let socket: JudgeSocket | undefined, unsubscribe: (() => void) | undefined;
    let finished = false,
      response = "",
      session = "",
      turn = "",
      lastSeq = 0;
    const finish = (error?: Error, value?: TeacherResult) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      unsubscribe?.();
      signal.removeEventListener("abort", abort);
      if (socket) {
        socket.onclose = null;
        socket.close();
      }
      if (error) reject(error);
      else resolve(value!);
    };
    const stop = (message: string) => {
      // Closing a socket alone does not stop an upstream turn.
      if (turn && socket)
        try {
          socket.send(
            JSON.stringify({
              type: "cancel_turn",
              protocol_version: "2.0",
              turn_id: turn,
              command_id: `cancel_${command.client_submission_id}`,
            }),
          );
        } catch {}
      finish(Error(message));
    };
    const abort = () => stop(cancelled);
    const timer = setTimeout(
      () =>
        stop(
          board
            ? "讲解超时，笔迹还在。请检查网络或换个模型。"
            : "识别超时，照片仍保留。可以查看识别记录，或更换模型后重试。",
        ),
      timeoutMs,
    );
    try {
      api.assertOpen();
      if (signal.aborted) throw Error(cancelled);
      signal.addEventListener("abort", abort, { once: true });
      const transport = api.socketOptions();
      socket = createSocket(transport.url, transport.headers);
      unsubscribe = api.onClose(abort);
      socket.onopen = () => {
        try {
          api.assertOpen();
          if (signal.aborted) throw Error(cancelled);
          socket?.send(JSON.stringify(command));
        } catch (e) {
          finish(e as Error);
        }
      };
      socket.onmessage = (e) => {
        if (finished) return;
        try {
          api.assertOpen();
          if (signal.aborted) throw Error(cancelled);
          const event = JSON.parse(String(e.data)) as TurnEvent;
          if (event.seq && event.seq <= lastSeq) return;
          if (event.seq) lastSeq = event.seq;
          if (event.session_id && event.session_id !== session) {
            session = event.session_id;
            onSession(session);
          }
          if (event.turn_id) turn = event.turn_id;
          if (event.type === "content" || event.type === "result") {
            response = streamText(event, response);
            if (response.length > 60000)
              stop(
                board
                  ? "讲解太长，请缩小选区再问。"
                  : "识别内容过长，请裁剪到一道题后重试。",
              );
          } else if (event.type === "done") {
            finish(undefined, { response, session, turn });
          } else if (
            event.type === "error" ||
            event.type === "protocol_error"
          ) {
            finish(
              Error(
                board
                  ? "服务未完成讲解。请检查模型设置，或只发送文字。"
                  : "学习服务未完成识别。请检查识图模型与 API Key 后重试；照片仍保留。",
              ),
            );
          } else if (event.type === "wait_for_input") {
            stop(
              board
                ? "请补充题目条件或重新框选。"
                : "需要更清晰或更完整的题目照片，请重新裁剪后识别。",
            );
          }
        } catch (e) {
          stop(board ? "讲解数据异常，请重试。" : (e as Error).message);
        }
      };
      socket.onerror = socket.onclose = () =>
        finish(
          Error(
            board
              ? "连接中断，笔迹还在。请稍后重试。"
              : "识别连接中断，照片仍保留。请查看识别记录后重试。",
          ),
        );
    } catch (e) {
      finish(e as Error);
    }
  });
}
