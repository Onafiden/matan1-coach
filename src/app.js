import katex from "./katex.mjs";
import { data } from "./data.js";
import {
  topics,
  topicOf,
  generate,
  schedule,
  definitions,
  testIds,
  reference,
  extra,
} from "./course.js";
import { check } from "./check.js";
import { torus, graph } from "./graphics.js";
const $ = (sel) => document.querySelector(sel);
const main = $("main"),
  dialog = $("dialog"),
  bank = generate(
    data.patterns,
    data.fixed,
    data.workshop,
    data.testPaper,
    data.testPractice,
  ),
  qs = data.theory;
const lookup = new Map(bank.map((t) => [t.id, t]));
const byId = (id) => lookup.get(id);
const testPaper = data.testPaper.map((_, i) => byId("p" + (i + 1)));
const testGroup = (n) =>
  bank.filter((t) => t.testNumber === n && t.id.includes("-"));
const lesson = (n) => qs[Number(n) - 1];
const cards = [...qs, ...extra.map((t, i) => ({ ...t, n: 93 + i }))];
const card = (n) => cards[n - 1];
const allTest = [...new Set([...definitions, ...testIds, 93, 94])];
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const ic = (name, size = 20) =>
  `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${data.icons[name]}</svg>`;
const math = (s) =>
  s
    .split("¶")
    .map((p) =>
      p
        .split("$")
        .map((s, i) =>
          i % 2
            ? '<span class="eq">' +
              katex.renderToString(s, { throwOnError: false }) +
              "</span>"
            : esc(s),
        )
        .join(""),
    )
    .join("</p><p>");
const prose = (s) => `<div class="prose"><p>${math(s)}</p></div>`;
const btn = (action, label, cls = "secondary", title = "") =>
  `<button data-do="${action}" class="${cls}" ${title ? 'title="' + title + '" aria-label="' + title + '"' : ""}>${label}</button>`;
const link = (route, label, cls = "") =>
  `<a href="#${route}" class="${cls}">${label}</a>`;
const arrow = ic("arrow-right", 18),
  chev = ic("chevron-right", 18);
const bar = (n, max) =>
  `<div class="bar"><i style="width:${Math.min(100, (n * 100) / (max || 1))}%"></i></div>`;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (items) => {
  let a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const noun = (n, one, few, many) =>
  n +
  " " +
  (n % 100 >= 11 && n % 100 <= 14
    ? many
    : n % 10 === 1
      ? one
      : n % 10 >= 2 && n % 10 <= 4
        ? few
        : many);
const countTasks = (n) => noun(n, "задача", "задачи", "задач");
const countQs = (n) => noun(n, "вопрос", "вопроса", "вопросов");
const dateKey = () =>
  Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
const dayText = (d) =>
  new Date(d * 86400000).toLocaleDateString("ru", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
const key = "matan1.v1";
function empty() {
  return {
    goal: 5,
    theme: "light",
    read: [],
    results: {},
    repeat: {},
    days: {},
    stars: [],
    draft: {},
    runs: [],
    history: [],
    deadline: "",
    last: 1,
  };
}
let st = empty(),
  bookURL,
  clock,
  toastId,
  offline = false,
  active,
  back = "practice",
  context = bank,
  flip = false,
  deck = "all",
  queue = [],
  picked,
  install;
try {
  st = { ...st, ...JSON.parse(localStorage.getItem(key) || "{}") };
} catch {
  notify("Не удалось загрузить сохранённый прогресс");
}
function notify(msg) {
  $("#toast").textContent = msg;
  $("#toast").classList.add("on");
  clearTimeout(toastId);
  toastId = setTimeout(() => $("#toast").classList.remove("on"), 3200);
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(st));
  } catch {
    notify("Не удалось сохранить прогресс. Проверь память браузера.");
  }
}
function credit(id) {
  const a = (st.days[dateKey()] ??= []);
  if (!a.includes(id)) a.push(id);
  save();
}
const done = () => st.days[dateKey()]?.length || 0;
const streak = () => {
  let n = 0,
    d = dateKey() - (done() ? 0 : 1);
  while (st.days[d--]?.length) n++;
  return n;
};
function grade(id, ok) {
  const result = (st.results[id] ??= { tries: 0, wins: 0 });
  result.tries++;
  result.wins += Number(ok);
  result.ok = ok;
  st.history.unshift({ id, ok, day: dateKey() });
  st.history.length = Math.min(300, st.history.length);
  if (ok) credit(id);
  else save();
}
const missed = () => bank.filter((t) => st.results[t.id]?.ok === false);
const solved = (list = bank) => list.filter((t) => st.results[t.id]?.ok).length;
const upcoming = () => qs.find((t) => !st.read.includes(t.n)) || qs[0];
const nextLesson = () =>
  !st.read.includes(st.last) ? lesson(st.last) || upcoming() : upcoming();
const dueIds = () =>
  cards.filter((t) => (st.repeat[t.n]?.due || 0) <= dateKey()).map((t) => t.n);
const menus = [
  ["home", "house", "Главная"],
  ["theory", "book-open", "Теория"],
  ["practice", "notebook-pen", "Практика"],
  ["cards", "layers", "Карточки"],
  ["guide", "library-big", "Справочник"],
  ["tkr", "clipboard-list", "ТКР"],
  ["ikr", "file-pen-line", "ИКР"],
  ["test", "list-checks", "Тестовая КР"],
  ["exam", "graduation-cap", "Экзамен"],
  ["sim", "timer", "Симулятор"],
  ["plan", "calendar-days", "План занятий"],
  ["stats", "chart-no-axes-column", "Статистика"],
  ["settings", "settings", "Настройки"],
];
function chrome(tab) {
  document.documentElement.dataset.theme = st.theme;
  $("aside").innerHTML =
    link(
      "home",
      '<img src="./mark.svg" width="38" height="38" alt="">Матан<sup>1</sup>',
      "brand",
    ) +
    "<nav>" +
    menus
      .map(
        ([id, icon, name]) =>
          (id === "tkr"
            ? "<small>Подготовка</small>"
            : id === "plan"
              ? "<small>Прогресс</small>"
              : id === "settings"
                ? '</nav><div class="foot">'
                : "") +
          link(id, ic(icon) + name, tab === id ? "nav current" : "nav"),
      )
      .join("") +
    `<div class="status">${ic(offline ? "cloud-check" : "wifi-off", 17)}${offline ? "Доступно офлайн" : "Офлайн-копия не готова"}</div></div>`;
  $("header").innerHTML =
    `${btn("menu", ic("menu"), "round mobile", "Меню")}<span class="mobile">Матан<sup>1</sup></span>${btn("search", ic("search", 19) + "<span>Поиск по курсу</span><kbd>Ctrl K</kbd>", "search", "Поиск по курсу")}<div class="actions"><span class="streak" title="Дни занятий подряд">${ic("flame", 20)}${noun(streak(), "день", "дня", "дней")}</span>${btn("theme", ic(st.theme === "light" ? "moon" : "sun", 20), "round", "Сменить тему")}</div>`;
}
function modal(title, html) {
  dialog.innerHTML = `<div class="line"><h2>${title}</h2>${btn("close", ic("x"), "round", "Закрыть")}</div>${html}`;
  dialog.showModal();
}
const topicGlyph = ["ℝ", "aₙ", "lim", "ƒ(x)", "ƒ′", "Tₙ", "∪", "∫", "∫ₐᵇ", "π"];
function tile(i) {
  return `<span class="tile c${i % 6}">${topicGlyph[i]}</span>`;
}
function topicRow(name, i) {
  const list = qs.filter((q) => topicOf(q.n) === i),
    n = list.filter((q) => st.read.includes(q.n)).length;
  return link(
    "theory/" + i,
    `${tile(i)}<div class="grow"><b>${name}</b><small>${countQs(list.length)} · ${countTasks(bank.filter((t) => t.topic === i).length)}</small></div><div class="ratio">${n} / ${list.length}${bar(n, list.length)}</div>${chev}`,
    "row topic",
  );
}
function head(title, sub = "", action = "") {
  return `<div class="line heading"><div><h1>${title}</h1>${sub ? "<p>" + sub + "</p>" : ""}</div>${action}</div>`;
}
function goal() {
  const n = done(),
    g = st.goal;
  return `<section class="panel goal"><div class="line"><h2>Цель на сегодня</h2>${btn("goal", ic("pencil", 17), "quiet", "Изменить цель")}</div><div class="goalbody"><div class="ring" style="--p:${Math.min(n / g, 1) * 360}deg"><span>${ic(n >= g ? "check" : "target", 32)}</span></div><div><strong>${n} <em>/ ${g}</em></strong><p>${n >= g ? "Цель достигнута!" : "заданий выполнено"}</p></div></div><div class="week">${Array.from(
    { length: 7 },
    (_, i) => {
      let d = dateKey() - ((new Date().getDay() + 6) % 7) + i;
      return `<div class="${d === dateKey() ? "today" : ""}"><small>${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"][i]}</small><i class="${st.days[d]?.length ? "has" : ""}">${st.days[d]?.length ? ic("check", 14) : ""}</i></div>`;
    },
  ).join("")}</div></section>`;
}
function home() {
  const q = nextLesson(),
    i = topicOf(q.n),
    daily = bank.filter(
      (t) =>
        [24, 26, 28, 52, 68, 69, 70, 75].includes(t.ref) &&
        t.q.includes("displaystyle") &&
        t.q.split("$").length === 3 &&
        t.key &&
        t.q.length < 94,
    );
  const t = daily[dateKey() % daily.length];
  return (
    head(
      "Математический анализ",
      "",
      '<span class="semester">1 семестр</span>',
    ) +
    `<section class="hero"><canvas id="torus" width="920" height="528" aria-label="Вращаемый тор"></canvas><div class="heroText"><span>${ic("book-open", 18)} Тема ${i + 1} из 10</span><h2>${topics[i]}</h2><p>Вопрос ${q.n}. ${q.title}</p>${link("lesson/" + q.n, (st.read.length || st.last !== 1 ? "Продолжить" : "Начать занятие") + arrow, "primary white")}</div></section>
 <div class="dashboard"><section class="panel course"><div class="line"><h2>Темы курса</h2>${link("theory", "Все темы " + chev, "textlink")}</div>${topics.map(topicRow).join("")}</section><div class="sidecol">${goal()}<section class="panel daily"><div class="line"><h2>Задача дня</h2><span class="bolt">${ic("zap", 19)}</span></div>${prose(t.q.slice(0, -1))}${link("task/" + t.id, "Решить задачу " + arrow, "secondary wide")}</section><section class="panel"><h2>Работа над ошибками</h2><p>${missed().length ? countTasks(missed().length) + " для повторения" : "Здесь появятся задачи, которые стоит решить ещё раз."}</p>${link(missed().length ? "practice/all/0/errors" : "stats", "Открыть " + chev, "textlink")}</section></div></div>`
  );
}
function qrow(q, from = "theory") {
  return link(
    "lesson/" + q.n + "/" + from,
    `<span class="num ${st.read.includes(q.n) ? "pass" : ""}">${st.read.includes(q.n) ? ic("check", 18) : q.n}</span><span class="grow">${q.title}</span>${chev}`,
    "row",
  );
}
function tabs(arr, route) {
  return (
    '<div class="tabs">' +
    arr.map(([r, l]) => link(r, l, r === route ? "selected" : "")).join("") +
    "</div>"
  );
}
function catalog(exam, id) {
  if (exam) {
    const ids = id === "test" ? allTest : qs.map((q) => q.n);
    return (
      head(
        "Экзамен",
        "Информатика · 1 семестр, 2026–2027",
        link("sim/exam", ic("timer") + "Взять билет", "primary"),
      ) +
      tabs(
        [
          ["exam", "92 вопроса"],
          ["exam/test", "Вопросы к тесту"],
        ],
        id === "test" ? "exam/test" : "exam",
      ) +
      (id === "test"
        ? `<section class="panel"><h2>Определения и формулы</h2>${[...definitions, 93, 94].map((n) => (n > 92 ? link("guide/" + n, card(n).title + chev, "row") : qrow(lesson(n), "exam"))).join("")}</section><section class="panel"><h2>Формулировки теорем</h2>${testIds.map((n) => qrow(lesson(n), "exam")).join("")}</section>`
        : `<section class="panel"><div class="line"><b>Изучено ${st.read.length} из ${ids.length}</b>${btn("randomLesson", "Случайный вопрос", "textlink")}</div>${bar(st.read.length, 92)}${qs.map((q) => qrow(q, "exam")).join("")}</section>`)
    );
  }
  if (!topics[id])
    return (
      head(
        "Теория",
        "92 вопроса по программе первого семестра",
        link("lesson/" + nextLesson().n, "К занятию " + arrow, "primary"),
      ) + `<section class="panel">${topics.map(topicRow).join("")}</section>`
    );
  return (
    link("theory", ic("arrow-left", 17) + "Все темы", "back") +
    head(
      topics[id],
      "Тема " + (+id + 1) + " из 10",
      link("practice/" + id, "Практика " + arrow, "primary"),
    ) +
    `<section class="panel">${qs
      .filter((t) => topicOf(t.n) === +id)
      .map((q) => qrow(q))
      .join("")}</section>`
  );
}
function source(q) {
  if (q.page === "0")
    return "<p>Дополнение к программе. Диагональный аргумент Кантора в этой части пособия не найден.</p>";
  return `<div class="source">${ic("book-open", 18)}<span>Леваков, Васьковский, Новичкова · Ч. 1, БГУ, 2024 · с. ${q.page}</span>${btn("pdf:" + parseInt(q.page), bookURL ? "Открыть страницу" : "Выбрать PDF", "textlink")}</div>`;
}
function theory(q, from) {
  st.last = q.n;
  save();
  const i = topicOf(q.n),
    read = st.read.includes(q.n);
  const related = bank.filter((t) => t.ref === q.n),
    items = related.length ? related : bank.filter((t) => t.topic === i);
  const next = q.n === 92 ? 1 : q.n + 1;
  return (
    link(
      from === "exam" ? "exam" : "theory/" + i,
      ic("arrow-left", 17) + (from === "exam" ? "Экзамен" : topics[i]),
      "back",
    ) +
    head(q.title, "Вопрос " + q.n + " из 92", star("q" + q.n)) +
    `<article class="panel lesson"><h2>Формулировка</h2>${prose(q.body)}<div class="plain"><h3>${ic("lightbulb", 19)} Простыми словами</h3>${prose(q.plain)}</div>${[24, 32, 38, 42, 44, 52, 58, 61, 75, 86, 91].includes(q.n) ? graphBox([86, 91].includes(q.n) ? 75 : q.n) : ""}<h2>${[16, 32, 58, 66, 70, 72, 73, 74, 75].includes(q.n) ? "Разбор" : "Доказательство и вывод"}</h2>${steps(q.proof)}${source(q)}<div class="line wrap">${btn("learn:" + q.n, ic("check", 18) + (read ? "Изучено" : "Отметить изученным"), read ? "secondary good" : "primary")}${link("lesson/" + next + "/" + (from || "theory"), "Следующий вопрос " + arrow, "textlink")}</div></article><section class="panel"><div class="line"><h2>${related.length ? "Закрепить материал" : "Практика по теме"}</h2>${link("practice/" + i, "Все задачи " + chev, "textlink")}</div>${items.slice(0, 3).map(taskRow).join("")}</section>`
  );
}
function steps(s) {
  return (
    '<ol class="steps">' +
    s
      .split("¶")
      .map((p) => "<li>" + prose(p) + "</li>")
      .join("") +
    "</ol>"
  );
}
function star(id) {
  return btn(
    "star:" + id,
    ic("bookmark"),
    st.stars.includes(id) ? "round marked" : "round",
    "В избранное",
  );
}
function level(t) {
  return `<span class="level" title="Сложность ${t.level} из 5">${Array.from({ length: 5 }, (_, i) => '<i class="' + (i < t.level ? "lit" : "") + '"></i>').join("")} ${t.level}/5</span>`;
}
function testPage(num) {
  const drill = !!testPaper[Number(num) - 1];
  const tasks = drill ? testGroup(+num) : testPaper;
  back = active;
  context = tasks;
  return (
    head(
      "Тестовая КР",
      "10 заданий · 120 похожих задач",
      link(
        drill ? "sim/test/new" : "sim/test",
        ic("timer", 18) + "Пройти на время",
        "primary",
      ),
    ) +
    "<p>Выбери номер, чтобы потренироваться на похожих задачах.</p>" +
    tabs(
      [
        ["test", "Контрольная"],
        ...testPaper.map((t) => ["test/" + t.testNumber, "№" + t.testNumber]),
      ],
      active,
    ) +
    '<section class="panel"><div class="line wrap"><h2>' +
    (drill ? "Похожие на №" + num : "Исходный вариант") +
    "</h2><small>Решено " +
    solved(tasks) +
    " из " +
    tasks.length +
    "</small></div>" +
    tasks.map(taskRow).join("") +
    "</section>"
  );
}
function taskLabel(t, fallback) {
  if (t.testNumber)
    return (
      "Тестовая КР · № " +
      t.testNumber +
      (t.id.includes("-")
        ? " · Тренировка " + (Number(t.id.split("-")[1]) - 1)
        : "")
    );
  if (t.id.startsWith("v"))
    return (
      (t.type === "tkr" ? "ТКР" : "ИКР") +
      " · Вариант 1 · № " +
      (((+t.id.slice(1) - 1) % 6) + 1)
    );
  return fallback;
}
function taskRow(t) {
  const r = st.results[t.id];
  return link(
    "task/" + t.id,
    `<div class="grow"><div class="meta">${r ? ic(r.ok ? "circle-check" : "circle-x", 16) : ""}${taskLabel(t, topics[t.topic])} ${level(t)}</div>${prose(t.q)}</div>${chev}`,
    "row problem",
  );
}
const select = (id, values, selected) =>
  `<select id="${id}" aria-label="${values[0][1]}">${values.map(([v, l]) => `<option value="${v}" ${String(v) === String(selected) ? "selected" : ""}>${l}</option>`).join("")}</select>`;
const topicOptions = [["all", "Все темы"], ...topics.map((t, i) => [i, t])];
function practice(tab, id = "all", lvl = "0", filter = "all", page = "1") {
  const type = tab !== "practice",
    historical = tab === "tkr" ? bank.slice(0, 6) : bank.slice(6, 12);
  const list = bank.filter(
    (t) =>
      (!type || (t.type === tab && !t.id.startsWith("v"))) &&
      (id === "all" || t.topic === +id) &&
      (!+lvl || t.level === +lvl) &&
      (filter === "all" ||
        (filter === "errors" && st.results[t.id]?.ok === false) ||
        (filter === "fresh" && !st.results[t.id]) ||
        (filter === "star" && st.stars.includes(t.id)) ||
        (filter === "auto" && t.key)),
  );
  context = list;
  back = active;
  const pages = Math.ceil(list.length / 15),
    p = Math.max(1, Math.min(pages, +page || 1));
  const url = [tab, id, lvl, filter].join("/") + "/";
  return (
    head(
      type ? tab.toUpperCase() : "Практика",
      type
        ? tab === "tkr"
          ? "Доказательства, формулировки и контрпримеры"
          : "Вычисления и проверка ответов"
        : "Задачи с подсказками и пошаговыми решениями",
      list.length
        ? btn("randomTask", ic("shuffle", 18) + "Случайная задача", "primary")
        : "",
    ) +
    (type
      ? `<section class="panel"><div class="line wrap"><h2>Вариант 1 · Прошлый год</h2>${link("sim/" + tab + "/past", "Пройти на время " + arrow, "textlink")}</div>${historical.map(taskRow).join("")}</section><h2>Дополнительная практика</h2>`
      : "") +
    `<div class="filters">${select("topic", topicOptions, id)}${select("level", [["0", "Любая сложность"], ...[1, 2, 3, 4, 5].map((n) => [n, "Уровень " + n])], lvl)}${select(
      "filter",
      [
        ["all", "Все задачи"],
        ["auto", "Автопроверка"],
        ["fresh", "Новые"],
        ["errors", "Ошибки"],
        ["star", "Избранное"],
      ],
      filter,
    )}</div><section class="panel"><div class="line"><b>${countTasks(list.length)}</b><small>Решено ${solved(list)}</small></div>${
      list
        .slice((p - 1) * 15, p * 15)
        .map(taskRow)
        .join("") || "<p>В этой подборке нет задач. Измени фильтры.</p>"
    }<div class="line pager">${p > 1 ? link(url + (p - 1), ic("chevron-left") + "Назад", "secondary") : "<span></span>"}${pages ? p + " / " + pages : ""}${p < pages ? link(url + (p + 1), "Дальше" + chev, "secondary") : ""}</div></section>`
  );
}
function fold(label, html, open = false) {
  return `<details ${open ? "open" : ""}><summary>${label}${ic("chevron-down", 18)}</summary>${html}</details>`;
}
function solution(t) {
  return (
    fold(
      "Решение по шагам",
      steps(t.steps) +
        (t.alt ? "<h3>Другой способ</h3>" + prose(t.alt) : "") +
        '<div class="warning"><b>На что обратить внимание</b>' +
        prose(t.error) +
        "</div>",
    ) + fold("Ответ", prose(t.answer))
  );
}
function inputBox(t, value) {
  return t.key
    ? `<input id="answer" autocomplete="off" spellcheck="false" aria-label="Ответ" placeholder="Введи число или выражение" value="${esc(value)}">`
    : `<textarea id="answer" rows="5" aria-label="Решение" placeholder="Запиши рассуждение или решай на бумаге">${esc(value)}</textarea>`;
}
function task(t) {
  let similar = bank.filter(
    (u) =>
      t.id !== u.id &&
      (t.family != null ? t.family === u.family : u.ref === t.ref),
  );
  if (!similar.length)
    similar = bank.filter((u) => t.id !== u.id && t.topic === u.topic);
  const progression = testPaper.includes(t)
    ? testPaper
    : t.testNumber && !context.includes(t)
      ? testGroup(t.testNumber)
      : t.id.startsWith("v")
        ? bank.slice(t.type === "tkr" ? 0 : 6, t.type === "tkr" ? 6 : 12)
        : context;
  let next =
    progression[progression.indexOf(t) + 1] || progression[0] || bank[0];
  return (
    link(back, ic("arrow-left", 17) + "К задачам", "back") +
    head(lesson(t.ref).title, topics[t.topic], star(t.id)) +
    `<section class="panel exercise"><div class="line wrap"><b>${taskLabel(t, "Задача " + (bank.indexOf(t) + 1))}</b>${level(t)}</div>${prose(t.q)}<div class="answerline">${inputBox(t, st.draft[t.id])}${t.key ? btn("submit", "Проверить", "primary") : ""}</div>${t.key ? "<small>Примеры ввода — 1/2, 2*x^3, sqrt(x), sin(x), exp(x), ln(x), atan(x), pi. Для первообразной +C необязательно. Проверка численная по точкам.</small>" : "<small>Сверь доказательство с решением и оцени себя.</small>"}<div id="feedback" role="status"></div>
 ${fold("Подсказка 1", prose(t.h1))}${fold("Подсказка 2", prose(t.h2))}${solution(t)}
 <div class="line wrap grading"><span>Самопроверка</span><div class="actions">${btn("grade:no", "Повторить")}${btn("grade:yes", ic("check", 16) + "Решено")}</div></div></section><div class="line wrap">${link("lesson/" + t.ref, ic("book-open", 18) + "Теория № " + t.ref, "textlink")}${t.id === "v3" ? link("guide/93", "Формула Валлиса", "textlink") : ""}${t.testNumber ? link("test/" + t.testNumber, "Все похожие", "textlink") : ""}${similar.length ? link("task/" + pick(similar).id, "Похожая задача", "secondary") : ""}${next.id !== t.id ? link("task/" + next.id, "Далее " + arrow, "primary") : ""}</div>`
  );
}
function graphBox(n = 32) {
  return `<div class="graphbox"><div class="line wrap"><h3>График</h3>${select(
    "chart",
    [
      [32, "Касательная к x²"],
      [24, "Предел sin(x) / x"],
      [52, "Тейлор для sin(x)"],
      [75, "Суммы Римана"],
      [58, "Хорда параболы"],
      [61, "Перегиб x³"],
    ],
    n,
  )}</div><canvas id="plot" width="1100" height="400"></canvas><div id="legend"></div><input type="range" id="slider" aria-label="Изменить параметр" min="1" max="100" value="70"></div>`;
}
function guide(id) {
  return (
    head("Справочник", "Формулы, графики и методы решения") +
    `<section class="panel">${graphBox(32)}</section><section class="panel">${[...extra, ...reference.map(([title, body]) => ({ title, body })), ...[24, 25, 26, 27, 28, 33, 34, 35, 37, 39, 41, 47, 48, 49, 50, 51, 52, 68, 69, 70, 72, 73, 74, 83, 84, 85, 91, 92].map(lesson)].map((t, i) => fold(t.title, prose(t.body) + (t.n ? link("lesson/" + t.n, "Посмотреть вывод " + arrow, "textlink") : t.page ? source(t) : ""), Number(id) === i + 93)).join("")}</section>`
  );
}
function setQueue() {
  const pool =
    deck === "all"
      ? cards.map((c) => c.n)
      : deck === "test"
        ? allTest
        : cards
            .filter((c) => c.n <= 92 && topicOf(c.n) === +deck)
            .map((t) => t.n);
  queue = pool
    .filter((n) => dueIds().includes(n))
    .sort(
      (a, b) =>
        (st.repeat[a]?.due ?? Infinity) - (st.repeat[b]?.due ?? Infinity),
    );
  flip = false;
}
function flash() {
  const q = card(queue[0]);
  return (
    head(
      "Карточки",
      "После верного ответа повторение через 1, 3, 7, 14, 30 и 60 дней.",
    ) +
    `<div class="line wrap">${select("deck", [topicOptions[0], ["test", "Список к тесту"], ...topicOptions.slice(1)], deck)}<b>К повторению · ${queue.length}</b></div><section class="panel flash">${q ? `<small>${q.n <= 92 ? "Вопрос " + q.n : "Формула"} · ${st.repeat[q.n] ? "Повторение" : "Новая карточка"}</small><h2>${q.title}</h2>${flip ? prose(q.body) + (q.plain ? fold("Простыми словами", prose(q.plain)) : "") + `<div class="actions">${btn("recall:no", "Ещё раз")}${btn("recall:yes", "Помню", "primary")}</div>${link(q.n <= 92 ? "lesson/" + q.n : "guide/" + q.n, "К разбору " + chev, "textlink")}` : btn("flip", "Показать ответ", "primary")}` : "<h2>На сегодня всё</h2><p>Следующие карточки появятся по расписанию.</p>" + link("practice", "К практике", "primary")}</section>`
  );
}
function recommendations() {
  const wrong = missed();
  const score = (i) =>
    bank
      .filter((t) => t.topic === i && st.results[t.id])
      .reduce((sum, t) => sum + Number(!st.results[t.id].ok), 0);
  const order = topics.map((_, i) => i).sort((a, b) => score(b) - score(a));
  const list = [],
    used = new Set();
  const add = (id, route, title, txt) => {
    if (!used.has(id) && !st.days[dateKey()]?.includes(id)) {
      used.add(id);
      list.push(
        link(
          route,
          `${ic("circle-check", 17)}<div class="grow"><b>${title}</b><small>${txt}</small></div>${chev}`,
          "row",
        ),
      );
    }
  };
  const theory = qs.filter((q) => !st.read.includes(q.n));
  const focus = order.find((i) => score(i) > 0) ?? topicOf(nextLesson().n);
  const practice = [
    ...wrong,
    ...bank.filter((t) => !st.results[t.id] && t.topic === focus),
    ...bank.filter((t) => !st.results[t.id]),
  ];
  const due = dueIds().filter((n) => st.repeat[n]);
  for (
    let i = 0;
    i < Math.max(qs.length, practice.length, due.length) &&
    list.length < st.goal;
    i++
  ) {
    const t = practice[i],
      q = theory[i],
      n = due[i];
    if (n) add("c" + n, "cards", card(n).title, "Повторить по карточкам");
    if (q) add("q" + q.n, "lesson/" + q.n, q.title, "Теория · Вопрос " + q.n);
    if (t)
      add(
        t.id,
        "task/" + t.id,
        lesson(t.ref).title,
        st.results[t.id] ? "Исправить ошибку" : "Практика · Уровень " + t.level,
      );
  }
  return list.slice(0, Math.max(0, st.goal - done())).join("");
}
function plan() {
  const days = st.deadline
    ? Math.round(Date.parse(st.deadline) / 86400000) - dateKey() + 1
    : 0;
  return (
    head("План занятий", dayText(dateKey())) +
    `<div class="dashboard"><section class="panel"><h2>Сегодня</h2><p>Сначала повторение и новые вопросы, затем задачи по слабым темам. Каждый вопрос, решённая задача и выученная карточка засчитываются один раз за день.</p>${recommendations() || "<p>План выполнен. Можно потренироваться в симуляторе.</p>" + link("sim", "К симулятору", "primary")}</section><div class="sidecol">${goal()}<section class="panel"><h2>Дата экзамена</h2><input id="deadline" type="date" aria-label="Дата экзамена" value="${esc(st.deadline)}"><p>${days > 0 ? "Осталось дней с учётом сегодняшнего — " + days + ". Чтобы пройти теорию, изучай по " + Math.ceil((92 - st.read.length) / days) + " в день." : "Выбери дату, чтобы рассчитать темп изучения теории."}</p></section></div></div>`
  );
}
function stats() {
  const solvedCount = solved(),
    tries = Object.values(st.results).reduce((s, r) => s + r.tries, 0),
    wins = Object.values(st.results).reduce((s, r) => s + r.wins, 0);
  return (
    head(
      "Статистика",
      "Результаты в этом браузере",
      link("practice/all/0/errors", "Ошибки · " + missed().length, "secondary"),
    ) +
    `<div class="metrics">${[
      ["Изучено вопросов", st.read.length + " / 92"],
      ["Решено задач", solvedCount],
      [
        "Успешных попыток",
        tries ? Math.round((100 * wins) / tries) + "%" : "—",
      ],
      ["Дней подряд", streak()],
    ]
      .map(
        ([s, v]) =>
          `<div class="panel"><small>${s}</small><strong>${v}</strong></div>`,
      )
      .join("")}</div><section class="panel"><h2>Достижения</h2>${[
      ["Первая задача", solvedCount > 0],
      ["Три дня подряд", streak() >= 3],
      ["Сложность 5", solved(bank.filter((t) => t.level === 5)) > 0],
      ["Вся теория", st.read.length === 92],
    ]
      .map(
        ([title, ok]) =>
          `<span class="badge ${ok ? "earned" : ""}">${ic("award", 17)}${title}</span>`,
      )
      .join(
        "",
      )}</section><section class="panel"><h2>Практика по темам</h2>${topics
      .map((title, i) => {
        const group = bank.filter((t) => t.topic === i),
          errors = group.filter((t) => st.results[t.id]?.ok === false).length;
        return link(
          "practice/" + i,
          `${tile(i)}<div class="grow"><b>${title}</b><small>Решено ${solved(group)} из ${group.length} · Ошибок ${errors}</small>${bar(solved(group), group.length)}</div>${chev}`,
          "row",
        );
      })
      .join(
        "",
      )}</section><section class="panel"><h2>Избранное</h2>${st.stars.map((id) => (byId(id) ? taskRow(byId(id)) : qrow(lesson(id.slice(1))))).join("") || "<p>Сохраняй задачи и вопросы значком закладки.</p>"}</section><section class="panel"><h2>История попыток</h2>${
      st.history
        .slice(0, 30)
        .map((h) =>
          link(
            "task/" + h.id,
            ic(h.ok ? "circle-check" : "circle-x") +
              '<span class="grow">' +
              lesson(byId(h.id).ref).title +
              "</span><small>" +
              dayText(h.day) +
              "</small>",
            "row",
          ),
        )
        .join("") || "<p>Попыток пока нет.</p>"
    }</section>`
  );
}
function settings() {
  return (
    head("Настройки") +
    `<section class="panel"><h2>Оформление</h2>${btn("theme", "Сменить тему")} ${btn("goal", "Цель на день · " + st.goal)}</section><section class="panel"><h2>Офлайн-режим</h2><p id="offline">${offline ? "Курс загружен. Можно открывать даже без сети." : "Открой сайт по HTTPS с доступом в интернет и дождись загрузки курса."}</p><p>Для установки выбери в меню браузера «Установить приложение» или «На экран Домой». На iPhone открой меню «Поделиться» в Safari.</p>${install ? btn("install", "Установить", "primary") : ""}</section><section class="panel"><h2>Прогресс</h2><p>На каждом устройстве свой прогресс. Перед очисткой данных браузера сохрани резервную копию. При импорте текущие результаты заменяются.</p>${btn("export", ic("download", 17) + "Сохранить файл")} ${btn("import", ic("upload", 17) + "Загрузить файл")}</section><section class="panel"><h2>Об источниках</h2><p>Программа экзамена по математическому анализу для специальности «Информатика» на 2026–2027 учебный год и три контрольные работы. Основной источник — А. А. Леваков, М. М. Васьковский, Д. А. Новичкова, «Математический анализ», часть 1, БГУ, 2024.</p><p>На сайте дан конспект доказательств с указанием страниц. Несчётность и часть о несобственных интегралах отмечены как дополнения. Пояснения и тренировочные задачи составлены для курса.</p><p>Выбери Levakov1.pdf для перехода к страницам оригинала в этой вкладке. Файл остаётся на устройстве до перезагрузки страницы. На телефоне просмотрщик может открыть первую страницу.</p>${btn("pdf:1", bookURL ? "Открыть пособие" : "Выбрать PDF")}</section>`
  );
}
function simulation(type = "tkr", mode) {
  const run = st.run;
  if (run) return showRun(run);
  return (
    head("Симулятор", "Ответы и разборы появятся после завершения.") +
    tabs(
      ["tkr", "ikr", "test", "exam"].map((t) => [
        "sim/" + t,
        t === "exam"
          ? "Экзамен"
          : t === "test"
            ? "Тестовая КР"
            : t.toUpperCase(),
      ]),
      "sim/" + type,
    ) +
    `<section class="panel"><h2>${type === "exam" ? "Экзаменационный билет" : type === "test" ? "Тестовая КР" : "Тренировочная контрольная"}</h2><p>${type === "exam" ? "Тренировочный формат — два вопроса и две задачи. Это не официальный состав билета." : type === "test" ? "10 заданий по образцу тестовой КР. Для № 5 вводи коэффициент при дифференциале. Развёрнутые ответы сверишь после завершения." : "Шесть заданий. Пиши решения здесь или на бумаге."}</p><div class="filters">${
      type === "test"
        ? select(
            "mode",
            [
              ["past", "Исходный вариант"],
              ["new", "Похожие задачи"],
            ],
            mode || "past",
          )
        : type !== "exam"
          ? select(
              "mode",
              [
                ["new", "Новый вариант"],
                ["past", "Вариант 1 · Прошлый год"],
              ],
              mode,
            )
          : ""
    }<label>Минуты <input id="minutes" type="number" min="1" max="240" value="${type === "exam" ? 90 : 60}"></label></div>${btn("start:" + type, ic("play", 17) + "Начать", "primary")}</section><section class="panel"><h2>Завершённые работы</h2>${st.runs.map((r, i) => btn("review:" + i, esc(r.title) + " · " + dayText(r.day) + " · " + scoreRun(r), "row")).join("") || "<p>Здесь сохранятся последние 10 работ.</p>"}</section>`
  );
}
function makeRun(type) {
  const minutes = +$("#minutes").value;
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 240)
    return notify("Укажи от 1 до 240 минут");
  const past = $("#mode")?.value === "past";
  let ids = [];
  if (type === "test")
    ids = testPaper.map((t) =>
      past ? t.id : pick(testGroup(t.testNumber)).id,
    );
  else if (past)
    ids = (type === "tkr" ? bank.slice(0, 6) : bank.slice(6, 12)).map(
      (t) => t.id,
    );
  else if (type === "exam")
    ids = [
      ...shuffle(qs)
        .slice(0, 2)
        .map((q) => "q" + q.n),
      ...["tkr", "ikr"].map(
        (type) => pick(bank.filter((t) => t.type === type && t.level >= 3)).id,
      ),
    ];
  else {
    const refs =
      type === "ikr"
        ? [
            [5, 31],
            [32, 47],
            [48, 66],
            [67, 69],
            [70, 74],
            [75, 92],
          ]
        : [
            [1, 15],
            [16, 31],
            [32, 66],
            [75, 92],
            [1, 92],
            [1, 92],
          ];
    const used = new Set();
    for (const [min, max] of refs) {
      let choices = bank.filter(
        (t) =>
          t.type === type &&
          t.ref >= min &&
          t.ref <= max &&
          !used.has(t.ref) &&
          !t.id.startsWith("v"),
      );
      if (!choices.length)
        choices = bank.filter((t) => t.type === type && !used.has(t.ref));
      const t = pick(choices);
      ids.push(t.id);
      used.add(t.ref);
    }
  }
  st.run = {
    ids,
    day: dateKey(),
    end: Date.now() + minutes * 60000,
    answers: {},
    marks: {},
    title:
      type === "test"
        ? "Тестовая КР · " + (past ? "Исходный вариант" : "Тренировка")
        : type === "exam"
          ? "Экзамен"
          : type.toUpperCase() + (past ? " · Вариант 1" : ""),
  };
  save();
  render();
}
const scoreRun = (r) =>
  Object.values(r.marks).filter(Boolean).length +
  " из " +
  r.ids.length +
  (Object.keys(r.marks).length < r.ids.length ? " · нужна самопроверка" : "");
function showRun(r, index = -1) {
  const review = index !== -1;
  return (
    head(
      esc(r.title),
      review ? scoreRun(r) : "Ответы сохраняются автоматически",
      review
        ? link("sim", "К симулятору", "secondary")
        : btn("finish", "Завершить", "primary"),
    ) +
    (!review
      ? '<div class="clock">' + ic("timer") + '<b id="clock"></b></div>'
      : "") +
    r.ids
      .map((id, i) => {
        const t = byId(id),
          q = t || lesson(id.slice(1)),
          answer = r.answers[id] || "",
          mark = r.marks[id];
        return `<section class="panel part" data-id="${id}"><div class="line"><b>Задание ${i + 1}</b>${review ? (mark == null ? "Оцени решение" : mark ? "Зачтено" : "Повторить") : ""}</div>${prose(t ? t.q : q.title)}${review ? `<p class="usertext">Твой ответ — ${esc(answer || "нет записи")}</p>${t ? solution(t) : fold("Сверить доказательство", prose(q.body) + steps(q.proof))}<div class="actions">${btn("mark:" + index + ":" + id + ":no", "Повторить")}${btn("mark:" + index + ":" + id + ":yes", "Зачесть")}</div>` : inputBox(q, answer).replace('id="answer"', 'data-answer="' + id + '"')} </section>`;
      })
      .join("") +
    (review ? "" : btn("finish", "Завершить работу", "primary"))
  );
}
function tick() {
  if (!st.run) return;
  const time = Math.max(0, Math.ceil((st.run.end - Date.now()) / 1000));
  if (!time) return finish();
  if ($("#clock"))
    $("#clock").textContent =
      Math.floor(time / 60) + ":" + String(time % 60).padStart(2, "0");
}
function finish() {
  if (!st.run) return;
  dialog.close();
  const r = st.run;
  for (let id of r.ids) {
    const t = byId(id);
    if (t?.key && r.answers[id]) {
      const ok = check(r.answers[id], t.key);
      if (ok !== null) {
        r.marks[id] = ok;
        grade(id, ok);
      }
    }
  }
  st.runs.unshift(r);
  st.runs = st.runs.slice(0, 10);
  delete st.run;
  save();
  go("review/0");
}
function render(scroll = true) {
  dialog.close();
  document.body.classList.remove("open");
  active = location.hash.slice(1) || "home";
  let [tab, a, b, c, d] = active.split("/");
  if (!/^[a-z0-9/-]+$/.test(active)) return go("home");
  if (st.run && st.run.end <= Date.now()) return finish();
  clearInterval(clock);
  if (st.run) clock = setInterval(tick, 1000);
  let page,
    nav = tab;
  switch (tab) {
    case "theory":
    case "exam":
      page = catalog(tab === "exam", a);
      break;
    case "practice":
    case "tkr":
    case "ikr":
      page = practice(tab, a, b, c, d);
      break;
    case "test":
      page = testPage(a);
      break;
    case "lesson":
      nav = b === "exam" ? "exam" : "theory";
      if (lesson(a)?.n) page = theory(lesson(a), b);
      break;
    case "task":
      nav = back.split("/")[0];
      if (byId(a)) page = task(byId(a));
      break;
    case "guide":
      page = guide(a);
      break;
    case "cards":
      if (scroll) setQueue();
      page = flash();
      break;
    case "plan":
      page = plan();
      break;
    case "stats":
      page = stats();
      break;
    case "settings":
      page = settings();
      break;
    case "sim":
      page = simulation(
        ["tkr", "ikr", "test", "exam"].includes(a) ? a : "tkr",
        b,
      );
      break;
    case "review":
      nav = "sim";
      if (st.runs[a]?.ids) page = showRun(st.runs[a], +a);
      break;
    default:
      nav = "home";
      page = home();
  }
  if (!page) return go("home");
  chrome(nav);
  document.title =
    (menus.find((m) => m[0] === nav)?.[2] || "Мой курс") + " · Матан";
  main.innerHTML =
    (st.run && tab !== "sim"
      ? link("sim", "Идёт работа · Вернуться к таймеру " + chev, "resume")
      : "") + page;
  if (scroll) window.scrollTo(0, 0);
  if ($("#torus")) torus($("#torus"));
  if ($("#plot")) graph();
  if ($("#clock")) tick();
  if (tab === "guide" && a) $("details[open]")?.scrollIntoView();
}
function go(path) {
  if (location.hash === "#" + path) render();
  else location.hash = path;
}
function search() {
  modal(
    "Поиск по курсу",
    '<input id="query" placeholder="Номер вопроса, тема или формула" autocomplete="off"><div id="matches"></div>',
  );
  const field = $("#query");
  field.oninput = () => {
    const str = field.value.trim().toLowerCase().replaceAll("ё", "е");
    const match = (t) => t.toLowerCase().replaceAll("ё", "е").includes(str);
    const lessons = qs.filter((q) => match(q.title) || String(q.n) === str);
    const tasks = bank
      .filter((t) => match(t.q) || match(lesson(t.ref).title))
      .slice(0, 8);
    $("#matches").innerHTML =
      menus
        .filter((m) => str && match(m[2]))
        .map((m) => link(m[0], ic(m[1]) + m[2], "row"))
        .join("") +
        lessons
          .slice(0, 12)
          .map((q) => qrow(q))
          .join("") +
        tasks.map(taskRow).join("") || "<p>Совпадений нет</p>";
  };
  field.oninput();
  field.focus();
}
function filePicker(accept, cb) {
  const el = document.createElement("input");
  el.type = "file";
  el.accept = accept;
  el.onchange = () => {
    if (el.files[0]) cb(el.files[0]);
  };
  el.click();
}
function pdf(n) {
  const show = () =>
    modal(
      "Пособие · с. " + n,
      `<p>Открывается локальная копия книги.</p><a class="primary" target="_blank" rel="noopener" href="${bookURL}#page=${n}">Открыть страницу ${ic("external-link", 18)}</a> ${btn("replace:" + n, "Сменить PDF")}`,
    );
  if (bookURL) show();
  else
    filePicker("application/pdf", (f) => {
      bookURL = URL.createObjectURL(f);
      show();
    });
}
function backup() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ version: 1, state: st })], {
      type: "application/json",
    }),
  );
  a.download = "matan-progress.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function restore() {
  filePicker(".json", async (f) => {
    try {
      const { state: s, version } = JSON.parse(await f.text());
      const valid = (id) =>
        !!byId(id) || (/^q\d+$/.test(id) && !!lesson(id.slice(1)));
      const run = (r) =>
        typeof r.title === "string" &&
        Number.isInteger(r.end) &&
        Number.isInteger(r.day) &&
        Array.isArray(r.ids) &&
        r.ids.every(valid) &&
        r.answers &&
        r.marks;
      if (
        version !== 1 ||
        !Number.isInteger(s.goal) ||
        s.goal < 1 ||
        s.goal > 100 ||
        !s.read.every((n) => Number.isInteger(n) && lesson(n)) ||
        !s.stars.every(valid) ||
        !s.runs.every(run) ||
        (s.run && !run(s.run)) ||
        !s.history.every((h) => byId(h.id) && Number.isInteger(h.day)) ||
        !Object.values(s.days).every(Array.isArray) ||
        ![s.results, s.draft, s.repeat].every(
          (v) => v && typeof v === "object" && !Array.isArray(v),
        ) ||
        !Object.values(s.results).every(
          (v) => Number.isInteger(v.tries) && Number.isInteger(v.wins),
        ) ||
        !Number.isInteger(s.last) ||
        !lesson(s.last)
      )
        throw Error();
      picked = s;
      modal(
        "Заменить прогресс?",
        "<p>Изучено вопросов в файле — " +
          s.read.length +
          ". Текущие данные будут заменены.</p>" +
          btn("confirmImport", "Загрузить", "primary"),
      );
    } catch {
      notify("Не удалось прочитать файл прогресса");
    }
  });
}
function feedback(ok) {
  const box = $("#feedback");
  box.className = ok === null ? "warning" : ok ? "success" : "warning";
  box.textContent =
    ok === null
      ? "Проверь запись. Используй скобки, например sin(2*x), и точку или запятую для дробей."
      : ok
        ? "Зачтено. Задача отмечена решённой."
        : "Задача добавлена в повторение. Можно открыть подсказку и попробовать ещё раз.";
}
function action(str) {
  const [cmd, v, id, value] = str.split(":");
  const t = byId(active.split("/")[1]);
  switch (cmd) {
    case "menu":
      document.body.classList.toggle("open");
      break;
    case "theme":
      st.theme = st.theme === "light" ? "dark" : "light";
      save();
      document.documentElement.dataset.theme = st.theme;
      $('[data-do="theme"]').innerHTML = ic(
        st.theme === "light" ? "moon" : "sun",
      );
      if ($("#plot")) graph();
      break;
    case "search":
      search();
      break;
    case "close":
      dialog.close();
      break;
    case "goal":
      modal(
        "Цель на сегодня",
        `<p>Сколько заданий хочешь выполнять в день?</p><input id="goal" type="number" min="1" max="100" value="${st.goal}">${btn("setGoal", "Сохранить", "primary")}`,
      );
      break;
    case "setGoal": {
      let n = +$("#goal").value;
      if (!Number.isInteger(n) || n < 1 || n > 100)
        return notify("Выбери от 1 до 100 заданий");
      st.goal = n;
      save();
      render(false);
      break;
    }
    case "randomLesson":
      go("lesson/" + pick(qs).n + "/exam");
      break;
    case "randomTask":
      go("task/" + pick(context).id);
      break;
    case "star":
      st.stars = st.stars.includes(v)
        ? st.stars.filter((x) => x !== v)
        : [...st.stars, v];
      save();
      $('[data-do^="star:"]').classList.toggle("marked", st.stars.includes(v));
      notify(
        st.stars.includes(v)
          ? "В избранном · Статистика"
          : "Удалено из избранного",
      );
      break;
    case "learn":
      if (!st.read.includes(+v)) {
        st.read.push(+v);
        credit("q" + v);
        notify("Вопрос изучен");
      } else {
        st.read = st.read.filter((n) => n !== +v);
        save();
      }
      render(false);
      break;
    case "submit":
    case "grade": {
      const ok =
        cmd === "submit" ? check($("#answer").value, t.key) : v === "yes";
      if (ok !== null) grade(t.id, ok);
      feedback(ok);
      break;
    }
    case "flip":
      flip = true;
      render(false);
      break;
    case "recall": {
      const n = queue.shift(),
        ok = v === "yes";
      st.repeat[n] = schedule(st.repeat[n], ok, dateKey());
      if (!ok) queue.push(n);
      else credit("c" + n);
      save();
      flip = false;
      render(false);
      break;
    }
    case "start":
      makeRun(v);
      break;
    case "finish":
      modal(
        "Завершить работу?",
        "<p>Ответы будут сохранены и откроется разбор.</p>" +
          btn("confirm", "Завершить", "primary"),
      );
      break;
    case "confirm":
      finish();
      break;
    case "review":
      go("review/" + v);
      break;
    case "mark": {
      const r = st.runs[v],
        ok = value === "yes";
      if (r.marks[id] === ok) break;
      const old = r.marks[id];
      r.marks[id] = ok;
      if (byId(id)) {
        if (old == null) grade(id, ok);
        else {
          const res = st.results[id];
          res.wins += ok ? 1 : -1;
          res.ok = ok;
          const h = st.history.find((h) => h.id === id && h.day === r.day);
          if (h) h.ok = ok;
          if (ok) credit(id);
        }
      } else if (ok) {
        const n = +id.slice(1);
        if (!st.read.includes(n)) st.read.push(n);
        credit(id);
      }
      save();
      render(false);
      break;
    }
    case "replace":
      URL.revokeObjectURL(bookURL);
      bookURL = null;
      pdf(v);
      break;
    case "pdf":
      pdf(v);
      break;
    case "export":
      backup();
      break;
    case "import":
      restore();
      break;
    case "confirmImport":
      st = picked;
      save();
      render();
      break;
    case "install":
      install.prompt();
      install = null;
      break;
  }
}
document.addEventListener("click", (e) => {
  const a = e.target.closest("a");
  if (a) {
    document.body.classList.remove("open");
    if (!a.target) dialog.close();
    if (a.hash === location.hash && !a.target) render();
  }
  if (e.target.id === "shade") document.body.classList.remove("open");
  const target = e.target.closest("[data-do]");
  if (target) action(target.dataset.do);
});
document.addEventListener("change", (e) => {
  const id = e.target.id;
  if (["topic", "filter", "level"].includes(id))
    go(
      [
        active.split("/")[0],
        $("#topic").value,
        $("#level").value,
        $("#filter").value,
      ].join("/"),
    );
  if (id === "deck") {
    deck = e.target.value;
    setQueue();
    render(false);
  }
  if (id === "deadline") {
    st.deadline = e.target.value;
    save();
    render(false);
  }
  if (id === "chart") graph();
});
document.addEventListener("input", (e) => {
  if (e.target.id === "answer") {
    st.draft[active.split("/")[1]] = e.target.value;
    save();
    $("#feedback").className = "";
    $("#feedback").textContent = "";
  }
  if (e.target.dataset.answer && st.run) {
    st.run.answers[e.target.dataset.answer] = e.target.value;
    save();
  }
  if (e.target.id === "slider") graph();
});
window.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && ["k", "л"].includes(e.key.toLowerCase())) {
    e.preventDefault();
    search();
  }
  if (e.key === "Escape") document.body.classList.remove("open");
  if (
    e.key === "Enter" &&
    e.target.id === "answer" &&
    e.target.tagName === "INPUT"
  )
    action("submit");
});
window.addEventListener("hashchange", () => render());
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  install = e;
});
render();
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js")
    .then(() => navigator.serviceWorker.ready)
    .then(() => {
      offline = true;
      $(".status").innerHTML = ic("cloud-check", 17) + "Доступно офлайн";
      if ($("#offline"))
        $("#offline").textContent =
          "Курс загружен. Можно открывать даже без сети.";
    })
    .catch(() => notify("Офлайн-копия не загрузилась. Проверь подключение."));
