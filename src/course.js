export const topics = [
  "Действительные числа",
  "Последовательности",
  "Пределы функций",
  "Непрерывность",
  "Производная и дифференциал",
  "Теоремы о среднем и формула Тейлора",
  "Исследование функций",
  "Неопределённый интеграл",
  "Интеграл Римана",
  "Площади и длина кривой",
];
export const topicOf = (n) =>
  n >= 24 && n <= 28
    ? 2
    : n >= 29 && n <= 31
      ? 3
      : [4, 12, 15, 23, 41, 52, 66, 74, 89, 92].findIndex((end) => n <= end);
export function generate(rows, fixed, workshop, testPaper, testPractice) {
  const bank = [];
  function add(id, row, family, testNumber) {
    let [ref, level, q, h1, h2, steps, answer, error, key, alt] =
      row.split("§");
    bank.push({
      id,
      ref: +ref,
      level: +level,
      q,
      h1,
      h2,
      steps,
      answer,
      error,
      key,
      alt,
      topic: topicOf(+ref),
      family,
      testNumber,
      type: testNumber
        ? "ikr"
        : id.startsWith("v")
          ? Number(id.slice(1)) <= 6
            ? "tkr"
            : "ikr"
          : key
            ? "ikr"
            : "tkr",
    });
  }
  fixed.forEach((s, i) => add("v" + (i + 1), s));
  workshop.forEach((s, i) => add("w" + (i + 1), s));
  const seen = new Set();
  for (let j = 0; j < 12; j++)
    for (let i = 0; i < rows.length; i++) {
      const a = 2 + ((j + i) % 12),
        b = 2 + ((j * 5 + i * 3 + 1) % 11);
      let conv = 1,
        fact = 1;
      for (let k = 1; k <= a; k++) {
        fact *= k;
        conv = conv * b + 1 / fact;
      }
      const values = {
        a,
        b,
        aa: a * a,
        bb: b * b,
        ab: a * b,
        aaa: a ** 3,
        bbb: b ** 3,
        two: 2 * a,
        even: 2 * a,
        odd: 2 * a - 1,
        triple: 3 * a * a,
        quad: 4 * a,
        d: a * (a - 1),
        m: a - 1,
        p: a + 1,
        conv,
      };
      const row = rows[i].replace(/@([a-z]+)/g, (_, k) => values[k]);
      const question = row.split("§")[2];
      if (!seen.has(question)) {
        add("g" + i + "-" + j, row, i);
        seen.add(question);
      }
    }
  testPaper.forEach((row, i) =>
    add("p" + (i + 1), row, "paper" + (i + 1), i + 1),
  );
  for (let a = 2; a <= 13; a++) {
    const params = {
      a,
      b: 2 + ((a + 1) % 5),
      sq: a * a,
      twice: 2 * a,
      den: 1 + a * a,
      plus: a + 2,
      four: a + 4,
    };
    testPractice.forEach((pattern, i) => {
      const row = pattern.replace(/@([a-z]+)/g, (_, name) => params[name]);
      add("p" + (i + 1) + "-" + a, row, "paper" + (i + 1), i + 1);
    });
  }
  return bank;
}
export function schedule(prev, ok, day) {
  const stage = ok ? Math.min((prev?.stage || 0) + 1, 6) : 0;
  return { stage, due: day + [0, 1, 3, 7, 14, 30, 60][stage] };
}
export const testIds = [
  4, 12, 15, 14, 17, 10, 21, 30, 31, 48, 49, 51, 36, 37, 47, 43, 44, 45, 76, 77,
  79, 87, 88, 92, 82, 83, 78, 65, 53, 59, 86,
];
export const definitions = [
  4, 5, 12, 11, 13, 16, 31, 32, 38, 42, 54, 58, 61, 66, 67, 75, 86, 87, 90, 92,
  24, 25, 26, 27, 28, 52, 69, 85, 41,
];
export const extra = [
  {
    title: "Формула Валлиса",
    page: "172–174",
    body: "$\\displaystyle\\lim_{m\\to\\infty}\\frac{(m!)^2 2^{2m}}{(2m)!\\sqrt m}=\\sqrt\\pi$.¶Для $I_n=\\int_0^{\\pi/2}\\sin^n x\\,dx$ интегрирование по частям даёт $I_n=(n-1)I_{n-2}/n$. Начинаем с $I_0=\\pi/2$, $I_1=1$. Из $I_{2m+1}\\le I_{2m}\\le I_{2m-1}$ получаем $I_{2m}/I_{2m+1}\\to1$. Подстановка произведений чётных и нечётных множителей даёт формулу.",
  },
  {
    title: "Формула Стирлинга",
    page: "174–176",
    body: "$n!\\sim\\sqrt{2\\pi n}(n/e)^n$ при $n\\to\\infty$.¶Знак $\\sim$ означает, что отношение стремится к единице. Для $(2n)!$ нужно заменить каждое вхождение $n$ на $2n$, в том числе под корнем.",
  },
];
export const reference = [
  [
    "Эквивалентности при x → 0",
    "$\\sin x\\sim\\tan x\\sim\\arcsin x\\sim\\arctan x\\sim x$¶$1-\\cos x\\sim x^2/2$¶$e^x-1\\sim\\ln(1+x)\\sim x$¶$(1+x)^m-1\\sim mx$ при $m\\ne0$.¶В произведениях и частных можно заменять множители эквивалентными. В разности сначала проверьте, не уничтожаются ли старшие члены.",
  ],
  [
    "Производные обратных функций",
    "$(\\\\arcsin x)'=1/\\\\sqrt{1-x^2}$ при $|x|<1$¶$(\\\\arccos x)'=-1/\\\\sqrt{1-x^2}$ при $|x|<1$¶$(\\\\arctan x)'=1/(1+x^2)$¶$(\\\\operatorname{arcctg}x)'=-1/(1+x^2)$".replaceAll(
      "\\\\",
      "\\",
    ),
  ],
  [
    "Таблица первообразных",
    "$\\int x^p dx=x^{p+1}/(p+1)+C$ при $p\\ne-1$ на $x>0$¶$\\int dx/x=\\ln|x|+C$¶$\\int e^x dx=e^x+C$¶$\\int a^x dx=a^x/\\ln a+C$ при $a>0$, $a\\ne1$¶$\\int\\sin x\\,dx=-\\cos x+C$¶$\\int\\cos x\\,dx=\\sin x+C$¶$\\int dx/(1+x^2)=\\arctan x+C$¶$\\int dx/\\sqrt{1-x^2}=\\arcsin x+C$ при $|x|<1$¶$\\int dx/\\cos^2 x=\\tan x+C$¶$\\int dx/\\sin^2 x=-\\cot x+C$",
  ],
  [
    "Исследование функции",
    "Найдите область определения, симметрию, период и пересечения с осями.¶Проверьте разрывы, пределы на границах и асимптоты на обеих бесконечностях.¶По знакам первой производной найдите интервалы монотонности и экстремумы. Проверьте точки недифференцируемости.¶По второй производной определите выпуклость и перегибы. Сопоставьте все данные на одном графике.",
  ],
];
