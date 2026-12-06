import { HelloAgentsLLM } from "./core/llm.js";
import { MySimpleAgent } from "./my_simple_agent.js";
import { CalculatorTool } from "./tools/builtin/calculator.js";
import { ToolRegistry } from "./tools/registry.js";

const llm = new HelloAgentsLLM();

console.log("=== 测试1：基础对话 ===");
const basicAgent = new MySimpleAgent("基础助手", llm, "你是一个友好的AI助手，请用简洁明了的方式回答问题。");
const response1 = await basicAgent.run("你好，请介绍一下自己");
console.log(`基础对话响应: ${response1}\n`);

console.log("=== 测试2：工具增强对话 ===");
const toolRegistry = new ToolRegistry();
const calculator = new CalculatorTool();
toolRegistry.registerTool(calculator);

const enhancedAgent = new MySimpleAgent("增强助手", llm, "你是一个智能助手，可以使用工具来帮助用户。", undefined, toolRegistry);
const response2 = await enhancedAgent.run("请帮我计算 15 * 8 + 32");
console.log(`工具增强响应: ${response2}\n`);

console.log("=== 测试3：流式响应 ===");
for await (const _chunk of basicAgent.streamRun("请解释什么是人工智能")) {
  // 循环驱动流式请求。文本片段由 LLM 在收到时打印。
}

console.log("\n=== 测试4：动态工具管理 ===");
console.log(`添加工具前: ${basicAgent.hasTools()}`);
basicAgent.addTool(calculator);
console.log(`添加工具后: ${basicAgent.hasTools()}`);
console.log("可用工具:", basicAgent.listTools());
console.log(`\n对话历史: ${basicAgent.getHistory().length} 条消息`);
