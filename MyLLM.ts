import { HelloAgentsLLM, type LLMOptions } from "./core/llm.js";

/** 7.2.1 对应 my_llm.py：子类定制 ModelScope 的初始化，流式调用继承父类的 think()。 */
export class MyLLM extends HelloAgentsLLM {
  constructor(options: LLMOptions = {}) {
    if (options.provider !== "modelscope") {
      // 只有显式指定 modelscope 才走下面的定制逻辑，自动检测也交给父类。
      super(options);
      return;
    }

    console.log("正在使用自定义的 ModelScope Provider");
    const apiKey = options.apiKey || process.env.MODELSCOPE_API_KEY;
    if (!apiKey) {
      throw new Error("ModelScope API key not found. Please set MODELSCOPE_API_KEY environment variable.");
    }
    // 先展开调用者的选项，保留 temperature、maxTokens 等设置，再填入本示例的模型和地址。
    // super 用这组配置创建客户端，因此子类可以直接使用父类的 think()。
    super({
      ...options,
      apiKey,
      baseUrl: options.baseUrl || "https://api-inference.modelscope.cn/v1/",
      model: options.model || process.env.LLM_MODEL_ID || "Qwen/Qwen2.5-VL-72B-Instruct",
      timeout: options.timeout ?? 60,
    });
  }
}
