// 对应 Python 的 load_dotenv()，让后面的配置代码可以从 process.env 读取 .env。
import "dotenv/config";
import OpenAI from "openai";
import type { ChatCompletionCreateParamsNonStreaming, ChatCompletionMessageParam } from "openai/resources/chat/completions";

const defaults = {
  modelscope: { baseUrl: "https://api-inference.modelscope.cn/v1/", model: "Qwen/Qwen2.5-72B-Instruct" },
  openai: { baseUrl: "https://api.openai.com/v1", model: "gpt-3.5-turbo" },
  deepseek: { baseUrl: "https://api.deepseek.com", model: "deepseek-flash" },
  qwen: { baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "qwen-plus" },
  kimi: { baseUrl: "https://api.moonshot.cn/v1", model: "moonshot-v1-8k" },
  zhipu: { baseUrl: "https://open.bigmodel.cn/api/paas/v4", model: "glm-4" },
  ollama: { baseUrl: "http://localhost:11434/v1", model: "llama3.2" },
  vllm: { baseUrl: "http://localhost:8000/v1", model: "meta-llama/Llama-2-7b-chat-hf" },
  local: { baseUrl: "http://localhost:8000/v1", model: "local-model" },
  auto: { baseUrl: undefined, model: "gpt-3.5-turbo" },
};

// 从配置表的键推导出 "openai"、"ollama" 等可选值，传错名称时 TS 会提示。
type Provider = keyof typeof defaults;

export interface LLMOptions {
  model?: string;
  apiKey?: string;
  baseUrl?: string;
  provider?: Provider;
  temperature?: number;
  maxTokens?: number;
  timeout?: number; // 秒
}

// 单次请求可以覆盖生成参数。模型、消息和输出模式由调用方法决定。
export type LLMRequestOptions = Omit<ChatCompletionCreateParamsNonStreaming, "model" | "messages" | "stream">;

// 优先检查 7.2.3 正文列出的专用密钥，同一服务商也可使用配套包支持的别名。
const keyVariables: Partial<Record<Provider, string[]>> = {
  modelscope: ["MODELSCOPE_API_KEY"],
  openai: ["OPENAI_API_KEY"],
  zhipu: ["ZHIPU_API_KEY", "GLM_API_KEY"],
  deepseek: ["DEEPSEEK_API_KEY"],
  qwen: ["DASHSCOPE_API_KEY"],
  kimi: ["KIMI_API_KEY", "MOONSHOT_API_KEY"],
  ollama: ["OLLAMA_API_KEY"],
  vllm: ["VLLM_API_KEY"],
};

function providerKey(provider: Provider) {
  return keyVariables[provider]?.map(name => process.env[name]).find(Boolean);
}

function providerHost(provider: Provider) {
  if (provider === "ollama") return process.env.OLLAMA_HOST;
  if (provider === "vllm") return process.env.VLLM_HOST;
}

/** 7.2.3 的 _auto_detect_provider：省略 provider 或传入 "auto" 时才需要推断。 */
function autoDetectProvider(apiKey?: string, baseUrl?: string): Provider {
  // 专用环境变量优先级最高。即使传入本地 URL，已设置的 OPENAI_API_KEY 也可能先命中。
  for (const provider of Object.keys(keyVariables) as Provider[]) {
    if (providerKey(provider) || providerHost(provider)) return provider;
  }

  // 接着看地址。云端服务各有域名，本机服务共享 localhost，需要再看端口。
  const url = URL.parse(baseUrl || process.env.LLM_BASE_URL || "");
  if (url) {
    switch (url.hostname) {
      case "api-inference.modelscope.cn": return "modelscope";
      case "api.openai.com": return "openai";
      case "api.deepseek.com": return "deepseek";
      case "dashscope.aliyuncs.com": return "qwen";
      case "api.moonshot.cn": return "kimi";
      case "open.bigmodel.cn": return "zhipu";
      case "localhost":
      case "127.0.0.1":
        if (url.port === "11434" || url.href.toLowerCase().includes("ollama")) return "ollama";
        if (url.port === "8000") return "vllm";
        return "local";
    }
    if (["8080", "7860", "5000"].includes(url.port)) return "local";
  }

  // 地址也未命中时才看密钥特征。多个服务都用 sk- 前缀，无法唯一确定时走通用配置。
  const key = apiKey || process.env.LLM_API_KEY || "";
  if (key.startsWith("ms-")) return "modelscope";
  if (key.startsWith("sk-") && key.length > 50) return "auto";
  if (key.slice(-20).includes(".")) return "zhipu";
  switch (key.toLowerCase()) {
    case "ollama": return "ollama";
    case "vllm": return "vllm";
    case "local": return "local";
    default: return "auto";
  }
}

/** 对应 _resolve_credentials。确定服务商后，再分别选出实际请求使用的密钥和地址。 */
function resolveCredentials(provider: Provider, apiKey?: string, baseUrl?: string) {
  const env = process.env;
  const isLocal = provider === "ollama" || provider === "vllm" || provider === "local";

  // 两项都先用调用者传入的值，再查服务商专用变量和通用 LLM_* 变量。
  // 本地服务通常无需鉴权，此时用服务商名作占位密钥，满足 SDK 的非空要求。
  return {
    apiKey: apiKey || providerKey(provider) || env.LLM_API_KEY || (isLocal ? provider : undefined),
    baseUrl: baseUrl || providerHost(provider) || env.LLM_BASE_URL || defaults[provider].baseUrl,
  };
}

function defaultModel(provider: Provider): string {
  if (provider !== "auto") return defaults[provider].model;
  // 自定义代理地址可能含有模型平台名称。用这个线索选默认模型，仍向用户配置的地址发请求。
  const url = (process.env.LLM_BASE_URL || "").toLowerCase();
  if (url.includes("modelscope")) return defaults.modelscope.model;
  if (url.includes("deepseek")) return defaults.deepseek.model;
  if (url.includes("dashscope")) return defaults.qwen.model;
  if (url.includes("moonshot")) return defaults.kimi.model;
  if (url.includes("bigmodel")) return defaults.zhipu.model;
  if (url.includes("ollama") || url.includes(":11434")) return defaults.ollama.model;
  if (url.includes("vllm") || url.includes(":8000")) return defaults.vllm.model;
  if (url.includes("localhost") || url.includes("127.0.0.1")) return defaults.local.model;
  return defaults.auto.model;
}

export class HelloAgentsLLM {
  readonly provider: Provider;
  readonly model: string;
  readonly client: OpenAI;
  readonly temperature: number;
  readonly maxTokens?: number;
  readonly timeout: number; // 秒，与 Python 客户端一致

  get apiKey() { return this.client.apiKey; }
  get baseUrl() { return this.client.baseURL; }

  // 从这里读初始化流程：确定服务商 → 解析密钥和地址 → 选模型 → 创建 SDK 客户端。
  constructor(options: LLMOptions = {}) {
    if (!options.provider || options.provider === "auto") {
      this.provider = autoDetectProvider(options.apiKey, options.baseUrl);
      console.log(`自动检测到的 provider: ${this.provider}`);
    } else {
      this.provider = options.provider;
    }

    const { apiKey, baseUrl } = resolveCredentials(this.provider, options.apiKey, options.baseUrl);
    if (!apiKey || !baseUrl) {
      throw new Error("API 密钥和服务地址必须被提供或在 .env 文件中定义。");
    }
    this.model = options.model || process.env.LLM_MODEL_ID || defaultModel(this.provider);
    this.temperature = options.temperature ?? 0.7;
    this.maxTokens = options.maxTokens;
    this.timeout = options.timeout ?? Number(process.env.LLM_TIMEOUT || "60");
    // 本节沿用 Python 的秒数，传给 OpenAI 的 JS SDK 时要换算为毫秒。
    this.client = new OpenAI({ apiKey, baseURL: baseUrl, timeout: this.timeout * 1000 });
  }

  /** 开始迭代时才发送请求，已有调用可以继续直接传入 temperature。 */
  async *think(
    messages: ChatCompletionMessageParam[],
    temperature = this.temperature,
  ): AsyncGenerator<string> {
    yield* this.streamInvoke(messages, { temperature });
  }

  /** 等模型生成完毕，返回整段文本。 */
  async invoke(messages: ChatCompletionMessageParam[], options: LLMRequestOptions = {}): Promise<string> {
    try {
      const response = await this.client.chat.completions.create({
        temperature: this.temperature,
        max_tokens: this.maxTokens,
        ...options,
        model: this.model,
        messages,
        stream: false,
      });
      return response.choices[0]?.message.content ?? "";
    } catch (cause) {
      const detail = cause instanceof Error ? cause.message : String(cause);
      throw new Error(`LLM调用失败: ${detail}`, { cause });
    }
  }

  /** 逐块打印并产出文本，调用方可以在迭代时收集完整回答。 */
  async *streamInvoke(messages: ChatCompletionMessageParam[], options: LLMRequestOptions = {}): AsyncGenerator<string> {
    console.log(`🧠 正在调用 ${this.model} 模型...`);
    try {
      const response = await this.client.chat.completions.create({
        temperature: this.temperature,
        max_tokens: this.maxTokens,
        ...options,
        model: this.model,
        messages,
        stream: true,
      });
      console.log("✅ 大语言模型响应成功:");
      for await (const chunk of response) {
        // delta 只包含本次新增的内容，有些块只有角色或结束信息。
        const content = chunk.choices[0]?.delta.content;
        if (content) {
          process.stdout.write(content);
          // 同一段文本也交给调用方，可在外层循环中收集完整回答。
          yield content;
        }
      }
      console.log();
    } catch (cause) {
      const detail = cause instanceof Error ? cause.message : String(cause);
      console.error(`❌ 调用LLM API时发生错误: ${detail}`);
      throw new Error(`LLM调用失败: ${detail}`, { cause });
    }
  }
}
