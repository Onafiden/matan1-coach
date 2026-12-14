// Restricted expression grammar. No dynamic code or access to object properties.
const funcs = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  tg: Math.tan,
  lnabs: (x) => Math.log(Math.abs(x)),
  ln: Math.log,
  log: Math.log,
  exp: Math.exp,
  sqrt: Math.sqrt,
  abs: Math.abs,
  atan: Math.atan,
  arctan: Math.atan,
  arctg: Math.atan,
  asin: Math.asin,
  acos: Math.acos,
  arcsin: Math.asin,
  arccos: Math.acos,
  cot: (x) => 1 / Math.tan(x),
};
export function parse(input, integral = false) {
  let s = input
    .toLowerCase()
    .replace(/\s/g, "")
    .replaceAll("−", "-")
    .replaceAll("π", "pi")
    .replaceAll("х", "x")
    .replaceAll(",", ".")
    .replace(/[·×]/g, "*")
    .replace(/\|([^|]+)\|/g, "abs($1)")
    .replaceAll("√", "sqrt");
  if (integral) s = s.replace(/[+-][cс]$/, "");
  const tokens = s.match(
    /(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|arctan|arctg|arcsin|arccos|atan|asin|acos|sin|cos|tan|cot|tg|lnabs|ln|log|exp|abs|sqrt|pi|x|e|[-+*/^()!]/g,
  );
  if (!tokens || tokens.length > 150 || tokens.join("") !== s)
    throw Error("Проверь запись");
  let i = 0;
  const peek = () => tokens[i];
  function close() {
    if (tokens[i++] !== ")") throw Error("Нужна скобка");
  }
  function atom() {
    const t = tokens[i++];
    if (t === "(") {
      const f = sum();
      close();
      return f;
    }
    if (t === "x") return (x) => x;
    if (t === "e") return () => Math.E;
    if (t === "pi") return () => Math.PI;
    if (Number.isFinite(Number(t))) return () => Number(t);
    if (Object.hasOwn(funcs, t) && tokens[i++] === "(") {
      const f = sum();
      close();
      return (x) => funcs[t](f(x));
    }
    throw Error("Неизвестный символ");
  }
  function unary() {
    if (peek() === "-") {
      i++;
      const f = unary();
      return (x) => -f(x);
    }
    if (peek() === "+") {
      i++;
      return unary();
    }
    let f = atom();
    if (peek() === "!") {
      i++;
      const g = f;
      f = (x) => {
        const n = g(x);
        if (!Number.isInteger(n) || n < 0 || n > 170) return NaN;
        let value = 1;
        for (let j = 2; j <= n; j++) value *= j;
        return value;
      };
    }
    if (peek() === "^") {
      i++;
      const g = unary();
      return (x) => f(x) ** g(x);
    }
    return f;
  }
  function product() {
    let f = unary();
    while (peek() && !["+", "-", ")"].includes(peek())) {
      const op = peek();
      if (op === "*" || op === "/") i++;
      const a = f,
        b = unary();
      f = op === "/" ? (x) => a(x) / b(x) : (x) => a(x) * b(x);
    }
    return f;
  }
  function sum() {
    let f = product();
    while (peek() === "+" || peek() === "-") {
      const op = tokens[i++],
        a = f,
        b = product();
      f = op === "+" ? (x) => a(x) + b(x) : (x) => a(x) - b(x);
    }
    return f;
  }
  const f = sum();
  if (i !== tokens.length) throw Error("Лишняя скобка");
  return f;
}
export function check(input, expected) {
  if (!input.trim()) return null;
  const integral = expected.startsWith("~"),
    key = expected.replace(/^~/, "");
  let f;
  try {
    f = parse(input, integral);
  } catch {
    return null;
  }
  const g = parse(key),
    variable = /(^|[^a-z])x/.test(key);
  if (!variable && /(^|[^a-z])[xх]/i.test(input.replace(/\s/g, "")))
    return false;
  let offset,
    count = 0;
  for (let x of [
    0.271, 0.79, 1.12, 1.806, 2.49, 3.714, 4.39, -0.424, -1.31, -2.051, 0,
  ]) {
    if (integral && x <= 0 && !Number.isFinite(g(-0.5))) continue;
    let a = f(x),
      b = g(x);
    if (!Number.isFinite(b)) continue;
    if (!Number.isFinite(a)) return false;
    if (offset === undefined) offset = integral ? a - b : 0;
    if (
      Math.abs(a - offset - b) >
      1e-7 * Math.max(Math.abs(b), 0.00001) + 1e-11
    )
      return false;
    count++;
  }
  return count >= 5;
}
