import { HelloAgentsLLM } from "./core/llm.js";

// 7.2.3：以 Ollama 为例，.env 中设置 LLM_BASE_URL=http://localhost:11434/v1
// 和 LLM_MODEL_ID=llama3。没有专用服务商环境变量时，构造函数从本地端口识别出 ollama，
// 再补上占位密钥。可以对照 core/llm.ts 中的 autoDetectProvider 和 resolveCredentials 阅读。
const llm = new HelloAgentsLLM();
for await (const _chunk of llm.think([{ role: "user", content: "你好！" }])) {
  // 与 my_main.ts 相同，输出由 think 完成。
}
