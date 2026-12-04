import { LearningTools } from "../features/learning-tools";
import { Heading, Page } from "../ui";

export default function Modules() {
  return (
    <Page>
      <Heading title="全部功能" back />
      <LearningTools showCoreTools />
    </Page>
  );
}
