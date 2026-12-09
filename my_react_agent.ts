import { ReActAgent } from "./agents/react_agent.js";
import type { Config } from "./core/config.js";
import type { HelloAgentsLLM, LLMRequestOptions } from "./core/llm.js";
import { Message } from "./core/message.js";
import type { ToolRegistry } from "./tools/registry.js";

const MY_REACT_PROMPT = `你是一个具备推理和行动能力的AI助手。你可以通过思考分析问题，然后调用合适的工具来获取信息，最终给出准确的答案。

## 可用工具
{tools}

## 工作流程
请严格按照以下格式进行回应，每次只能执行一个步骤:

Thought: 分析当前问题，思考需要什么信息或采取什么行动。
Action: 选择一个行动，格式必须是以下之一:
- \`{{tool_name}}[{{tool_input}}]\` - 调用指定工具
- \`Finish[最终答案]\` - 当你有足够信息给出最终答案时

## 重要提醒
1. 每次回应必须包含Thought和Action两部分
2. 工具调用的格式必须严格遵循:工具名[参数]
3. 只有当你确信有足够信息回答问题时，才使用Finish
4. 如果工具返回的信息不够，继续使用其他工具或相同工具的不同参数

## 当前任务
**Question:** {question}

## 执行历史
{history}

现在开始你的推理和行动:
`;

/** 第 7.4.2 节的 ReAct Agent，通过工具观察结果推进推理。 */
export class MyReActAgent extends ReActAgent {
  readonly promptTemplate: string;

  constructor(
    name: string,
    llm: HelloAgentsLLM,
    readonly toolRegistry: ToolRegistry,
    systemPrompt: string | null = null,
    config?: Config | null,
    readonly maxSteps = 5,
    customPrompt?: string,
  ) {
    super(name, llm, systemPrompt, config);
    this.promptTemplate = customPrompt || MY_REACT_PROMPT;
    console.log(`✅ ${name} 初始化完成，最大步数: ${maxSteps}`);
  }

  override async run(inputText: string, options: LLMRequestOptions = {}): Promise<string> {
    const currentHistory: string[] = [];
    console.log(`\n🤖 ${this.name} 开始处理问题: ${inputText}`);

    for (let step = 1; step <= this.maxSteps; step++) {
      console.log(`\n--- 第 ${step} 步 ---`);

      // 1. 构建提示词，双花括号表示模板中的字面花括号。
      const values = {
        tools: this.toolRegistry.getToolsDescription(),
        question: inputText,
        history: currentHistory.join("\n"),
      };
      const prompt = this.promptTemplate.replace(
        /\{\{|\}\}|\{(tools|question|history)\}/g,
        (match, key: keyof typeof values | undefined) => key ? values[key] : match[0],
      );

      // 2. 调用模型。
      const response = await this.llm.invoke([{ role: "user", content: prompt }], options);

      // 3. 解析输出。
      const [, action] = this.parseOutput(response);
      if (!action) continue;

      // 4. 检查完成条件。
      if (action.startsWith("Finish")) {
        const finalAnswer = this.parseActionInput(action);
        this.addMessage(new Message(inputText, "user"));
        this.addMessage(new Message(finalAnswer, "assistant"));
        return finalAnswer;
      }

      // 5. 执行工具调用，并将观察结果放入下一步提示词。
      const toolCall = this.parseAction(action);
      if (!toolCall) {
        currentHistory.push("Observation: 无效的Action格式，请检查。");
        continue;
      }
      const [toolName, toolInput] = toolCall;
      const observation = await this.toolRegistry.executeTool(toolName, toolInput);
      currentHistory.push(`Action: ${action}`, `Observation: ${observation}`);
    }

    const finalAnswer = "抱歉，我无法在限定步数内完成这个任务。";
    this.addMessage(new Message(inputText, "user"));
    this.addMessage(new Message(finalAnswer, "assistant"));
    return finalAnswer;
  }
}
