// 7.3.1 消息系统。字符串字面量联合类型对应 Python 的 Literal。
export type MessageRole = "user" | "assistant" | "system" | "tool";

interface MessageOptions {
  timestamp?: Date;
  metadata?: Record<string, unknown> | null;
}

// 泛型保留具体角色，例如 new Message("你好", "user") 的 role 类型就是 "user"。
export class Message<Role extends MessageRole = MessageRole> {
  content: string;
  role: Role;
  timestamp: Date;
  metadata: Record<string, unknown> | null;

  constructor(content: string, role: Role, { timestamp = new Date(), metadata = {} }: MessageOptions = {}) {
    this.content = content;
    this.role = role;
    this.timestamp = timestamp;
    this.metadata = metadata;
  }

  // 对应 to_dict()。时间和元数据留在框架内部，导出的对象只含角色和内容。
  // 这里沿用原文的两个字段。向 OpenAI 发送 tool 消息时还需要 tool_call_id。
  toDict(): { role: Role; content: string } {
    return { role: this.role, content: this.content };
  }

  toString(): string {
    return `[${this.role}] ${this.content}`;
  }
}
