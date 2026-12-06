import { HelloAgentsLLM } from "./core/llm.js";

// 7.2.2：两个示例都连接兼容 OpenAI 的 /v1 接口。构造函数只配置客户端，
// 真正提问前需要先启动对应的本地服务，并让 model 与服务实际加载的模型名一致。
// vLLM 示例监听 8000 端口；服务未开启鉴权时，apiKey 可以填非空占位字符串。
const vllm = new HelloAgentsLLM({
  provider: "vllm",
  model: "Qwen/Qwen1.5-0.5B-Chat",
  baseUrl: "http://localhost:8000/v1",
  apiKey: "vllm",
});

// Ollama 使用默认的 11434 端口，模型名对应教程中的 ollama run llama3。
const ollama = new HelloAgentsLLM({
  provider: "ollama",
  model: "llama3",
  baseUrl: "http://localhost:11434/v1",
  apiKey: "ollama",
});
