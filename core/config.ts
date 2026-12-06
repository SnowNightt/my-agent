// 7.3.2 配置管理。用类型描述配置字段，构造函数负责填入默认值。
interface ConfigValues {
  defaultModel: string;
  defaultProvider: string;
  temperature: number;
  maxTokens: number | null;
  debug: boolean;
  logLevel: string;
  maxHistoryLength: number;
}

export class Config {
  // LLM 配置
  /** 预设的模型名称，例如 gpt-3.5-turbo。环境变量为 LLM_MODEL_ID。 */
  defaultModel: string;
  /** 预设的模型服务商，例如 openai。环境变量为 DEFAULT_PROVIDER。 */
  defaultProvider: string;
  /** 控制生成的随机性，值越高，回答通常越多样。环境变量为 TEMPERATURE。 */
  temperature: number;
  /** 单次生成的 token 数上限。null 表示省略上限参数。环境变量为 MAX_TOKENS。 */
  maxTokens: number | null;

  // 系统配置
  /** 调试模式开关。环境变量 DEBUG 的值为 true 时开启，大小写均可。 */
  debug: boolean;
  /** 日志级别，例如 INFO 或 ERROR。环境变量为 LOG_LEVEL。 */
  logLevel: string;

  // 历史配置
  /** 预设的历史消息条数上限，供具体 Agent 裁剪历史时使用。环境变量为 MAX_HISTORY_LENGTH。 */
  maxHistoryLength: number;

  // Partial 允许只传入要覆盖的配置，其余字段使用本节给出的默认值。
  constructor(options: Partial<ConfigValues> = {}) {
    this.defaultModel = options.defaultModel ?? "gpt-3.5-turbo";
    this.defaultProvider = options.defaultProvider ?? "openai";
    this.temperature = options.temperature ?? 0.7;
    this.maxTokens = options.maxTokens ?? null;
    this.debug = options.debug ?? false;
    this.logLevel = options.logLevel ?? "INFO";
    this.maxHistoryLength = options.maxHistoryLength ?? 100;
  }

  // 读取 Config 对应的全部环境变量。未设置的值交给构造函数使用默认值。
  static fromEnv(): Config {
    const {
      LLM_MODEL_ID,
      DEFAULT_PROVIDER,
      TEMPERATURE,
      MAX_TOKENS,
      DEBUG,
      LOG_LEVEL,
      MAX_HISTORY_LENGTH,
    } = process.env;

    // 环境变量是字符串。先检查数值格式，再转换为 number。
    if (TEMPERATURE !== undefined && !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(TEMPERATURE.trim())) {
      throw new TypeError("TEMPERATURE 必须是有效的浮点数");
    }
    const integerPattern = /^[+-]?\d+$/;
    if (MAX_TOKENS && !integerPattern.test(MAX_TOKENS.trim())) {
      throw new TypeError("MAX_TOKENS 必须是有效的整数");
    }
    if (MAX_HISTORY_LENGTH && !integerPattern.test(MAX_HISTORY_LENGTH.trim())) {
      throw new TypeError("MAX_HISTORY_LENGTH 必须是有效的整数");
    }

    return new Config({
      defaultModel: LLM_MODEL_ID || undefined,
      defaultProvider: DEFAULT_PROVIDER || undefined,
      temperature: TEMPERATURE === undefined ? undefined : Number(TEMPERATURE),
      maxTokens: MAX_TOKENS ? Number(MAX_TOKENS) : null,
      debug: DEBUG?.toLowerCase() === "true",
      logLevel: LOG_LEVEL,
      maxHistoryLength: MAX_HISTORY_LENGTH ? Number(MAX_HISTORY_LENGTH) : undefined,
    });
  }

  // 对应 to_dict()。展开实例字段，得到包含全部配置的普通对象。
  toDict(): ConfigValues {
    return { ...this };
  }
}
