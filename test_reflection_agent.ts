import { HelloAgentsLLM } from "./core/llm.js";
import { MyReflectionAgent } from "./my_reflection_agent.js";

const llm = new HelloAgentsLLM();

const generalAgent = new MyReflectionAgent("我的反思助手", llm);

// 自定义提示词示例，分别用于生成、评审和优化 Python 代码。
const codePrompts = {
  initial: "以 typescript 专家的身份完成函数编写任务。\n{task}",
  reflect: "检查下面的代码，指出算法效率可以改进的地方。\n任务：{task}\n代码：{content}",
  refine: "按照评审建议优化代码。\n任务：{task}\n评审意见：{feedback}",
};
const codeAgent = new MyReflectionAgent("我的代码生成助手", llm, undefined, undefined, undefined, codePrompts);

const result = await generalAgent.run("写一篇关于人工智能发展历程的简短文章");
console.log(`最终结果: ${result}`);
