import type { Tool } from "./base.js";

/** 按名称保存工具实例，供 Agent 查找和执行。 */
export class ToolRegistry {
  private readonly tools = new Map<string, Tool>();

  registerTool(tool: Tool): void {
    if (this.tools.has(tool.name)) {
      console.log(`⚠️ 警告：工具 '${tool.name}' 已存在，将被覆盖。`);
    }
    this.tools.set(tool.name, tool);
    console.log(`✅ 工具 '${tool.name}' 已注册。`);
  }

  unregister(name: string): void {
    if (this.tools.delete(name)) {
      console.log(`🗑️ 工具 '${name}' 已注销。`);
    } else {
      console.log(`⚠️ 工具 '${name}' 不存在。`);
    }
  }

  getTool(name: string): Tool | undefined {
    return this.tools.get(name);
  }

  async executeTool(name: string, input: string): Promise<string> {
    const tool = this.getTool(name);
    if (!tool) {
      return `错误：未找到名为 '${name}' 的工具。`;
    }

    // 原始字符串通过 input 字段交给工具。
    try {
      return await tool.run({ input });
    } catch (cause) {
      const detail = cause instanceof Error ? cause.message : String(cause);
      return `错误：执行工具 '${name}' 时发生异常: ${detail}`;
    }
  }

  getToolsDescription(): string {
    const descriptions = Array.from(this.tools.values(), tool => `- ${tool.name}: ${tool.description}`);
    return descriptions.join("\n") || "暂无可用工具";
  }

  listTools(): string[] {
    return [...this.tools.keys()];
  }
}
