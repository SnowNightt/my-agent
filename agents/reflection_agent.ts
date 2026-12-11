import { Agent } from "../core/agent.js";

type ReflectionPromptKey = "task" | "content" | "last_attempt" | "feedback";

/** 为第 7.4.3 节的 Reflection 循环提供模板替换和反馈判断。 */
export abstract class ReflectionAgent extends Agent {
  protected formatPrompt(
    template: string,
    values: Partial<Record<ReflectionPromptKey, string>>,
  ): string {
    return template.replace(
      /\{(task|content|last_attempt|feedback)\}/g,
      (match, key: ReflectionPromptKey) => values[key] ?? match,
    );
  }

  protected isReflectionComplete(feedback: string): boolean {
    return /^无需改进[。.!！]?$/.test(feedback.trim());
  }
}
