import { Config } from "./config.js";
import type { HelloAgentsLLM } from "./llm.js";
import type { Message } from "./message.js";

// 7.3.3 Agent 抽象基类。abstract 对应 Python 的 ABC。
export abstract class Agent {
  name: string;
  llm: HelloAgentsLLM;
  systemPrompt: string | null;
  config: Config;

  // protected 允许子类读取历史。每个 Agent 实例都有自己的数组。
  protected readonly history: Message[] = [];

  constructor(name: string, llm: HelloAgentsLLM, systemPrompt: string | null = null, config?: Config | null) {
    this.name = name;
    this.llm = llm;
    this.systemPrompt = systemPrompt;
    // 对应 config or Config()。省略时直接使用 Config 的默认值。
    this.config = config ?? new Config();
  }

  // 子类实现 run；返回 Promise 以便等待 7.2 节的异步模型调用。
  abstract run(inputText: string, options?: Record<string, unknown>): Promise<string>;

  addMessage(message: Message): void {
    this.history.push(message);
  }

  clearHistory(): void {
    this.history.length = 0;
  }

  // 获取历史记录
  getHistory(): Message[] {
    return [...this.history];
  }

  toString(): string {
    return `Agent(name=${this.name}, provider=${this.llm.provider})`;
  }
}
