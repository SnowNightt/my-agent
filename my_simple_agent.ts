import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { SimpleAgent } from "./agents/simple_agent.js";
import type { Config } from "./core/config.js";
import type { HelloAgentsLLM, LLMRequestOptions } from "./core/llm.js";
import type { Tool } from "./tools/base.js";
import { ToolRegistry } from "./tools/registry.js";

type RunOptions = LLMRequestOptions & { maxToolIterations?: number };

/** 基础对话助手，按需使用注册表里的工具。 */
export class MySimpleAgent extends SimpleAgent {
  toolRegistry: ToolRegistry | null;
  enableToolCalling: boolean;

  /**
   * 通过父类初始化名称、模型、系统提示词和配置。
   * 工具调用需要同时提供工具注册表并开启 `enableToolCalling`。
   */
  constructor(
    name: string,
    llm: HelloAgentsLLM,
    systemPrompt: string | null = null,
    config?: Config | null,
    toolRegistry: ToolRegistry | null = null,
    enableToolCalling = true,
  ) {
    super(name, llm, systemPrompt, config);
    this.toolRegistry = toolRegistry;
    this.enableToolCalling = enableToolCalling && toolRegistry !== null;
    console.log(`✅ ${name} 初始化完成，工具调用：${this.enableToolCalling ? "启用" : "禁用"}`);
  }

  /**
   * 处理一轮对话。启用工具时进入工具循环，否则直接向模型请求回答。
   * `maxToolIterations` 默认为三轮，其余选项交给模型。返回最终回答并保存这轮问答。
   */
  override async run(inputText: string, { maxToolIterations = 3, ...options }: RunOptions = {}): Promise<string> {
    console.log(`🤖 ${this.name} 正在处理: ${inputText}`);
    const messages = this.buildMessages(inputText, this.getEnhancedSystemPrompt());
    const response = this.enableToolCalling
      ? await this.runWithTools(messages, maxToolIterations, options)
      : await this.llm.invoke(messages, options);

    // 工具交互留在本轮请求的消息列表里，历史只保存用户提问和最终回答。
    this.saveTurn(inputText, response);
    console.log(`✅ ${this.name} 响应完成`);
    return response;
  }

  /**
   * 生成本次请求的系统提示词。未提供提示词时使用默认的助手描述。
   * 工具已启用且注册表中有工具描述时，追加工具列表和模型应输出的调用标记格式。
   */
  private getEnhancedSystemPrompt(): string {
    const basePrompt = this.systemPrompt || "你是一个有用的AI助手。";
    if (!this.enableToolCalling || !this.toolRegistry) {
      return basePrompt;
    }

    const description = this.toolRegistry.getToolsDescription();
    if (!description || description === "暂无可用工具") {
      return basePrompt;
    }

    return basePrompt + [
      "",
      "",
      "## 可用工具",
      "你可以使用以下工具来帮助回答问题：",
      description,
      "",
      "## 工具调用格式",
      "当需要使用工具时，请使用以下格式：",
      "`[TOOL_CALL:{tool_name}:{parameters}]`",
      "例如：`[TOOL_CALL:search:Python编程]` 或 `[TOOL_CALL:memory:recall=用户信息]`",
      "",
      "工具调用结果会自动插入到对话中，然后你可以基于结果继续回答。",
      "",
    ].join("\n");
  }

  /**
   * 循环请求模型，执行回答中的工具调用，把去掉调用标记的回答和工具结果追加到本轮消息。
   * 模型直接给出回答时结束循环。达到工具轮数上限时，再请求一次并返回该次生成的文本。
   */
  private async runWithTools(
    messages: ChatCompletionMessageParam[],
    maxToolIterations: number,
    options: LLMRequestOptions,
  ): Promise<string> {
    for (let iteration = 0; iteration < maxToolIterations; iteration++) {
      const response = await this.llm.invoke(messages, options);
      const toolCalls = this.parseToolCalls(response);
      if (toolCalls.length === 0) {
        return response;
      }

      console.log(`🔧 检测到 ${toolCalls.length} 个工具调用`);
      const results: string[] = [];
      let cleanResponse = response;
      for (const call of toolCalls) {
        results.push(await this.executeToolCall(call.name, call.parameters));
        cleanResponse = cleanResponse.replaceAll(call.original, "");
      }

      // 一轮可以执行多个工具。把它们的结果一起交给模型，作为下一轮回答的依据。
      messages.push({ role: "assistant", content: cleanResponse });
      messages.push({
        role: "user",
        content: `工具执行结果：\n${results.join("\n\n")}\n\n请基于这些结果给出完整的回答。`,
      });
    }

    return this.llm.invoke(messages, options);
  }

  /**
   * 从模型回答中提取所有 `[TOOL_CALL:工具名:参数]` 标记，按出现顺序返回。
   * 每项包含去除首尾空格的名称和参数，以及供清理回答使用的原始标记。
   */
  private parseToolCalls(text: string) {
    return Array.from(text.matchAll(/\[TOOL_CALL:([^:]+):([^\]]+)\]/g), ([original, name, parameters]) => ({
      original,
      name: name.trim(),
      parameters: parameters.trim(),
    }));
  }

  /**
   * 按名称查找并执行一个工具。计算器接收表达式，其他工具接收解析后的参数对象。
   * 把执行结果、工具缺失或调用异常整理成可放回模型对话的文本。
   */
  private async executeToolCall(name: string, parameters: string): Promise<string> {
    if (!this.toolRegistry) {
      return "❌ 错误：未配置工具注册表";
    }

    try {
      let result: string;
      if (name === "calculator") {
        result = await this.toolRegistry.executeTool(name, parameters);
      } else {
        const tool = this.toolRegistry.getTool(name);
        if (!tool) {
          return `❌ 错误：未找到工具 '${name}'`;
        }
        result = await tool.run(this.parseToolParameters(name, parameters));
      }
      return `🔧 工具 ${name} 执行结果：\n${result}`;
    } catch (cause) {
      const detail = cause instanceof Error ? cause.message : String(cause);
      return `❌ 工具调用失败：${detail}`;
    }
  }

  /**
   * 把 `key=value` 或逗号分隔的多组参数转成对象，参数值保留为字符串。
   * 裸文本对 `search` 和 `memory` 用作 `query`，其中 `memory` 还补上 `action: "search"`。
   * 其他工具的裸文本放入 `input`。
   */
  private parseToolParameters(name: string, parameters: string): Record<string, string> {
    if (parameters.includes("=")) {
      const entries: [string, string][] = [];
      for (const pair of parameters.split(",")) {
        const separator = pair.indexOf("=");
        if (separator >= 0) {
          // 只在第一个等号处拆分，值里剩余的等号仍属于参数值。
          entries.push([pair.slice(0, separator).trim(), pair.slice(separator + 1).trim()]);
        }
      }
      return Object.fromEntries(entries);
    }

    if (name === "search") return { query: parameters };
    if (name === "memory") return { action: "search", query: parameters };
    return { input: parameters };
  }

  /**
   * 在基础流式对话前后打印进度。父类使用原始系统提示词逐段返回文本，
   * 并在流式响应读完后保存完整问答。工具循环由 `run()` 处理。
   */
  override async *streamRun(inputText: string, options: LLMRequestOptions = {}): AsyncGenerator<string> {
    console.log(`🌊 ${this.name} 开始流式处理: ${inputText}`);
    process.stdout.write("📝 实时响应: ");

    yield* super.streamRun(inputText, options);
    console.log();
    console.log(`✅ ${this.name} 流式响应完成`);
  }

  /** 注册一个工具。首次需要注册表时创建它并开启工具调用，已有注册表时沿用当前开关。 */
  addTool(tool: Tool): void {
    if (!this.toolRegistry) {
      this.toolRegistry = new ToolRegistry();
      this.enableToolCalling = true;
    }
    this.toolRegistry.registerTool(tool);
    console.log(`🔧 工具 '${tool.name}' 已添加`);
  }

  /** 检查工具调用是否开启且已有注册表。即使注册表为空，这两个条件仍可同时成立。 */
  hasTools(): boolean {
    return this.enableToolCalling && this.toolRegistry !== null;
  }

  /** 将工具名称交给注册表注销。返回值表示是否有注册表，工具是否存在由注册表处理。 */
  removeTool(name: string): boolean {
    if (!this.toolRegistry) return false;
    this.toolRegistry.unregister(name);
    return true;
  }

  /** 返回注册表中的工具名称。尚未创建注册表时返回空数组。 */
  listTools(): string[] {
    return this.toolRegistry?.listTools() ?? [];
  }
}
