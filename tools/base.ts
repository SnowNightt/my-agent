/** 名称用于查找工具，描述用于告诉模型这个工具能做什么。 */
export abstract class Tool {
  constructor(public readonly name: string, public readonly description: string) {}

  abstract run(parameters: Record<string, unknown>): string | Promise<string>;
}
