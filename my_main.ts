import { MyLLM } from "./MyLLM.js";

// 7.2.1：MyLLM 通过 super(options) 使用父类内置的 DeepSeek 配置。
const llm = new MyLLM({ provider: "deepseek" });
console.log("DeepSeek Response:");
for await (const _chunk of llm.think([{ role: "user", content: "你好，请介绍一下你自己。" }])) {
  // for await 驱动生成器逐块读取响应。think() 每次 yield 前已经打印，这里消费即可。
}
