import { HelloAgentsLLM } from "./core/llm.js";
import { MyReActAgent } from "./my_react_agent.js";
import { CalculatorTool } from "./tools/builtin/calculator.js";
import { ToolRegistry } from "./tools/registry.js";

// 1. 使用 .env 中的配置创建模型客户端。
const llm = new HelloAgentsLLM();

// 2. 注册计算器，让智能体能执行 calculator[表达式]。
const toolRegistry = new ToolRegistry();
toolRegistry.registerTool(new CalculatorTool());

// 3. 执行一轮任务。模型调用计算器后，会收到结果并用 Finish[...] 给出答案。
const agent = new MyReActAgent("ReAct 计算助手", llm, toolRegistry);
const question = "请使用 calculator 工具计算 15 * 8 + 32，并告诉我结果。";
const answer = await agent.run(question);
console.log(`\n最终答案: ${answer}`);

// 4. 查看 Agent 保存的用户问题和最终回答。
console.log("\n=== 对话历史 ===");
for (const message of agent.getHistory()) {
  console.log(message.toString());
}
