import { Tool } from "../base.js";

export class CalculatorTool extends Tool {
  constructor() {
    super("calculator", "执行数学计算，支持四则运算和括号。例如：2 + 3 * 4。");
  }

  override run(parameters: Record<string, unknown>): string {
    const expression = parameters.input || parameters.expression;
    if (typeof expression !== "string" || !expression.trim()) {
      return "错误：计算表达式不能为空";
    }

    console.log(`🧮 正在计算: ${expression}`);
    try {
      const result = String(evaluateExpression(expression));
      console.log(`✅ 计算结果: ${result}`);
      return result;
    } catch (cause) {
      const detail = cause instanceof Error ? cause.message : String(cause);
      const error = `计算失败: ${detail}`;
      console.log(`❌ ${error}`);
      return error;
    }
  }
}

function evaluateExpression(expression: string): number {
  // 把输入拆成数字和单个符号，接下来只按四则运算的规则读取。
  const tokens = expression.match(/\d+(?:\.\d*)?|\.\d+|\S/g) ?? [];
  let position = 0;

  function readSum(): number {
    let value = readProduct();
    while (tokens[position] === "+" || tokens[position] === "-") {
      const operator = tokens[position++];
      const next = readProduct();
      value = operator === "+" ? value + next : value - next;
    }
    return value;
  }

  // 先把相连的乘除算完，再返回给加减这一层。
  function readProduct(): number {
    let value = readFactor();
    while (tokens[position] === "*" || tokens[position] === "/") {
      const operator = tokens[position++];
      const next = readFactor();
      if (operator === "/" && next === 0) {
        throw new Error("除数不能为 0");
      }
      value = operator === "*" ? value * next : value / next;
    }
    return value;
  }

  function readFactor(): number {
    const token = tokens[position++];
    if (token === "+") return readFactor();
    if (token === "-") return -readFactor();
    if (token === "(") {
      const value = readSum();
      if (tokens[position++] !== ")") throw new Error("缺少右括号");
      return value;
    }
    if (token === undefined || !/^\d|^\.\d/.test(token)) {
      throw new Error("需要数字或括号内的表达式");
    }
    return Number(token);
  }

  const result = readSum();
  if (position !== tokens.length) throw new Error("表达式包含无法识别的内容");
  return result;
}
