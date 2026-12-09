import { Agent } from "../core/agent.js";

/** 为第 7.4.2 节的 ReAct 循环提供输出解析。 */
export abstract class ReActAgent extends Agent {
  protected parseOutput(text: string): [string | undefined, string | undefined] {
    const thought = text.match(/Thought: (.*)/)?.[1].trim();
    const action = text.match(/Action: (.*)/)?.[1].trim();
    return [thought, action];
  }

  protected parseAction(text: string): [string, string] | undefined {
    const match = text.match(/^(\w+)\[(.*)\]/);
    return match ? [match[1], match[2]] : undefined;
  }

  protected parseActionInput(text: string): string {
    return this.parseAction(text)?.[1] ?? "";
  }
}
