import { Text, View } from "react-native";
import type { TurnEvent } from "../lib/client";
import { useAuth } from "../lib/auth";
import { dialogueParts } from "../lib/conversation";
import { streamPresentedPages, toolPresentedPages, withoutPresentedImage } from "../lib/presented-sources";
import { useUiTheme } from "../ui";
import { Prose } from "./common";
import { Content, object, string, type Data } from "./content";
import { PresentedSourcePages } from "./presented-sources";

function displayBody(content: string, events: TurnEvent[]) {
  const result = [...events].reverse().find(event => event.type === "result");
  const code = string(object(result?.metadata?.code).content);
  // Standalone visualization code is already represented by the result.
  return code && content.trim().startsWith("```") && content.includes(code) ? "" : content;
}

const noEvents: TurnEvent[] = [];

export function ChatReply({ role, content, events = noEvents, streaming, traceOpen, onAnswer, onBoard }: {
  role: string;
  content: string;
  events?: TurnEvent[];
  streaming: boolean;
  traceOpen: boolean;
  onBoard?: (question:Data)=>void;
  onAnswer: (question: Data, answer: string, mastery: boolean) => Promise<void>;
}) {
  const { C, s } = useUiTheme();
  const { api } = useAuth();
  const contentPath = (value: string) => {
    if (!api) throw Error("学习服务未连接。");
    return api.contentPath(value);
  };
  const pageGroups = api ? events.map(event => event.type === "sources"
    ? streamPresentedPages(event, contentPath) : toolPresentedPages(event, contentPath)) : [];
  const resultPaths = new Set(pageGroups.flatMap((group, index) =>
    events[index].type === "sources" ? [] : group.map(page => page.path)));
  const seen = new Set<string>();
  const pages = pageGroups.map((group, index) => group.filter(page => {
    // Some live turns also announce the same pages in a separate sources event.
    if (seen.has(page.path) || (events[index].type === "sources" && resultPaths.has(page.path))) return false;
    seen.add(page.path);
    return true;
  }));
  const parts = role === "user" ? [] : dialogueParts(displayBody(content, events), events,
    (_event, index) => !!pages[index]?.length);
  const inline = new Set(parts.flatMap(part => part.role === "tool" ? [part.index] : []));

  return <>
    {role === "user" ? <Prose text={content} /> : <>
      {streaming && !parts.length && !pages.some(group => group.length) && <Prose text="正在思考…" streaming />}
      {parts.map((part, index) => part.role === "tool" ? (
        <PresentedSourcePages key={`sources-${part.index}`} pages={pages[part.index]} />
      ) : (
        <View key={`text-${index}`} style={part.role === "user" ? {
          backgroundColor: C.pale, padding: 12, borderRadius: 12, marginVertical: 10,
        } : undefined}>
          {part.role === "user" && <Text style={s.label}>我的回答</Text>}
          <Prose text={part.text} streaming={streaming} />
        </View>
      ))}
    </>}
    {events.map((event, index) => {
      const remainingPages = inline.has(index) ? [] : pages[index] || [];
      if (event.type === "sources")
        return remainingPages.length ? <PresentedSourcePages key={index} pages={remainingPages} /> : null;
      if (event.type !== "result" && event.type !== "tool_result") return null;
      const meta = object(event.metadata);
      const tool = object(meta.tool_metadata);
      const mastery = tool.mastery_question || meta.mastery_question;
      const grade = object(tool.mastery_grade || meta.mastery_grade);
      const rawPayload = mastery || tool.visualization || meta.visualization || tool.result ||
        meta.result || meta.data || (event.type === "result" ? { ...meta, response: undefined } : undefined);
      const payload = withoutPresentedImage(rawPayload, pageGroups[index] || [], contentPath);
      return (
        <View key={index}>
          {remainingPages.length > 0 && <PresentedSourcePages pages={remainingPages} />}
          {!!mastery && onBoard && !streaming && <Text accessibilityRole="button" onPress={()=>onBoard(object(mastery))}
            style={[s.label,{paddingVertical:12,color:C.teal}]}>在板书上试一试</Text>}
          {payload ? <Content value={payload} onAnswer={(q, answer) => onAnswer(q, answer, !!mastery)} /> : null}
          {Object.keys(grade).length > 0 && (
            <View style={s.notice}>
              <Text style={s.h2}>
                {grade.is_correct === true ? "理解正确" : grade.is_correct === false ? "再想一想" : "需要进一步说明"}
              </Text>
              <Prose text={grade.feedback || grade.explanation} />
            </View>
          )}
          {traceOpen && <>
            <Text style={s.muted}>{event.type === "tool_result" ? "处理结果" : "学习成果"}</Text>
            <Prose text={event.content} />
          </>}
        </View>
      );
    })}
  </>;
}
