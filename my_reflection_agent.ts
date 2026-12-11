import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { ReflectionAgent } from "./agents/reflection_agent.js";
import type { Config } from "./core/config.js";
import type { HelloAgentsLLM, LLMRequestOptions } from "./core/llm.js";
import { Message } from "./core/message.js";

const DEFAULT_PROMPTS = {
  initial: `请完成下面的任务，给出完整、准确的回答。

## 任务
{task}`,
  reflect: `请对照原始任务检查当前回答，指出具体问题并给出修改建议。
如果回答已经满足任务要求，请只输出下面一行。
无需改进

## 原始任务
{task}

## 当前回答
{content}`,
  refine: `请参考评审反馈修改上一版回答，给出一份完整的修订稿。

## 原始任务
{task}

## 上一版回答
{last_attempt}

## 评审反馈
{feedback}`,
};

type ReflectionPrompts = typeof DEFAULT_PROMPTS;

/** 第 7.4.3 节的 Reflection Agent，通过评审反馈逐轮修订回答。 */
export class MyReflectionAgent extends ReflectionAgent {
  private readonly prompts: ReflectionPrompts;

  constructor(
    name: string,
    llm: HelloAgentsLLM,
    systemPrompt: string | null = null,
    config?: Config | null,
    readonly maxIterations = 3,
    customPrompts: Partial<ReflectionPrompts> = {},
  ) {
    super(name, llm, systemPrompt, config);
    if (!Number.isSafeInteger(maxIterations) || maxIterations < 0) {
      throw new RangeError("maxIterations 必须是非负整数");
    }

    this.prompts = {
      initial: customPrompts.initial ?? DEFAULT_PROMPTS.initial,
      reflect: customPrompts.reflect ?? DEFAULT_PROMPTS.reflect,
      refine: customPrompts.refine ?? DEFAULT_PROMPTS.refine,
    };
  }

  override async run(task: string, options: LLMRequestOptions = {}): Promise<string> {
    const initialPrompt = this.formatPrompt(this.prompts.initial, { task });
    let answer = await this.invokePrompt(initialPrompt, options);

    for (let iteration = 0; iteration < this.maxIterations; iteration++) {
      const reflectPrompt = this.formatPrompt(this.prompts.reflect, { task, content: answer });
      const feedback = await this.invokePrompt(reflectPrompt, options);
      if (this.isReflectionComplete(feedback)) break;

      const refinePrompt = this.formatPrompt(this.prompts.refine, {
        task,
        last_attempt: answer,
        feedback,
      });
      answer = await this.invokePrompt(refinePrompt, options);
    }

    this.addMessage(new Message(task, "user"));
    this.addMessage(new Message(answer, "assistant"));
    return answer;
  }

  private async invokePrompt(prompt: string, options: LLMRequestOptions): Promise<string> {
    const messages: ChatCompletionMessageParam[] = [];
    if (this.systemPrompt) messages.push({ role: "system", content: this.systemPrompt });
    messages.push({ role: "user", content: prompt });

    const response = await this.llm.invoke(messages, options);
    if (!response.trim()) throw new Error("MyReflectionAgent 收到空的模型响应");
    return response;
  }
}
