import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { Agent } from "../core/agent.js";
import type { LLMRequestOptions } from "../core/llm.js";
import { Message } from "../core/message.js";

/** 基础对话 Agent，负责组织消息并记录问答。 */
export class SimpleAgent extends Agent {
  /** 发送本次提问和已有对话，等待模型生成完整回答，再把这轮问答写入历史。 */
  override async run(inputText: string, options: LLMRequestOptions = {}): Promise<string> {
    const messages = this.buildMessages(inputText, this.systemPrompt);
    const response = await this.llm.invoke(messages, options);
    this.saveTurn(inputText, response);
    return response;
  }

  /**
   * 以异步生成器返回模型生成的文本片段，调用方用 `for await` 逐段读取。
   * 整个流读完后，把拼接好的完整回答和本次提问写入历史。
   */
  async *streamRun(inputText: string, options: LLMRequestOptions = {}): AsyncGenerator<string> {
    const messages = this.buildMessages(inputText, this.systemPrompt);
    let fullResponse = "";
    for await (const chunk of this.llm.streamInvoke(messages, options)) {
      fullResponse += chunk;
      yield chunk;
    }

    this.saveTurn(inputText, fullResponse);
  }

  /**
   * 为本次模型请求建立新的消息数组，顺序是系统提示词、已有对话、本次提问。
   * 系统提示词有内容时才加入。历史消息转换成只含角色和正文的对象。
   */
  protected buildMessages(inputText: string, systemPrompt: string | null): ChatCompletionMessageParam[] {
    const messages: ChatCompletionMessageParam[] = [];
    if (systemPrompt) {
      messages.push({ role: "system", content: systemPrompt });
    }

    for (const message of this.history) {
      messages.push(message.toDict() as ChatCompletionMessageParam);
    }
    messages.push({ role: "user", content: inputText });
    return messages;
  }

  /** 按用户、助手的顺序追加两条历史消息，供下一轮模型请求使用。 */
  protected saveTurn(inputText: string, response: string): void {
    this.addMessage(new Message(inputText, "user"));
    this.addMessage(new Message(response, "assistant"));
  }
}
