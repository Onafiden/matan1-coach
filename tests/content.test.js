import test from "node:test";
import assert from "node:assert/strict";
import katex from "katex";
import { data } from "../docs/data.js";
import {
  generate,
  schedule,
  topics,
  topicOf,
  reference,
  extra,
} from "../src/course.js";
import { check, parse } from "../src/check.js";
const bank = generate(data.patterns, data.fixed, data.workshop);
test("92 questions and printable lessons", () => {
  assert.equal(data.theory.length, 92);
  for (let q of data.theory)
    assert.ok(
      q.plain && q.body && q.proof && q.page && q.title && topics[topicOf(q.n)],
    );
});
test("All variants, keys and topics", () => {
  console.log(bank.length, "tasks", bank.filter((t) => t.key).length, "auto");
  assert.equal(data.fixed.length, 12);
  assert.equal(bank.length, 800);
  assert.equal(new Set(bank.map((t) => t.ref)).size, 92);
  assert.equal(new Set(bank.map((t) => t.q)).size, bank.length);
  for (let t of bank) {
    assert.ok(
      t.h1 &&
        t.h2 &&
        t.error &&
        t.answer &&
        t.steps &&
        t.level >= 1 &&
        t.level <= 5 &&
        data.theory[t.ref - 1],
    );
    if (t.key) assert.equal(check(t.key.replace(/^~/, ""), t.key), true, t.key);
  }
  for (let i = 0; i < topics.length; i++)
    assert.ok(bank.some((t) => t.topic === i));
});
test("Every formula parses", () => {
  const seen = new Set();
  for (let item of [...bank, ...data.theory, ...extra, ...reference]) {
    for (let s of Object.values(item)) {
      if (typeof s !== "string") continue;
      assert.doesNotMatch(s, /undefined|@[a-z]/);
      const parts = s.split("$");
      assert.equal(parts.length % 2, 1, s);
      for (let i = 1; i < parts.length; i += 2) {
        const tex = parts[i];
        if (seen.has(tex)) continue;
        katex.renderToString(tex, { throwOnError: true, strict: "error" });
        seen.add(tex);
      }
    }
  }
  console.log(seen.size, "formulas");
});
test("Expression precedence, constants, safe invalid input", () => {
  assert.equal(check("0,5", "1/2"), true);
  assert.equal(check("2x+3x", "5*x"), true);
  assert.equal(check("-2^2", "-4"), true);
  assert.equal(check("1/2+1/1000", "1/2"), false);
  assert.equal(check("ln|x| + C", "~ln(abs(x))"), true);
  assert.equal(check("x^2+42", "~x*x"), true);
  assert.equal(check("x^3", "~x*x"), false);
  assert.equal(check("0", "1/13^4"), false);
  assert.equal(check("π", "pi"), true);
  assert.equal(check("20!/8!", "60339831552000"), true);
  assert.equal(check("1/0", "1"), false);
  for (let s of ["", "alert(1)", "constructor()", "1+", "x**2", "sin("])
    assert.throws(() => parse(s));
});
test("Past paper checks and recall intervals", () => {
  for (let [i, s] of [
    [6, "1/2"],
    [8, "2|x|"],
    [9, "atan(x)/2-x/(2*(1+x^2))+C"],
    [10, "1.5x^(2/3)+6arctg(x^(1/6))+C"],
  ])
    assert.equal(check(s, bank[i].key), true);
  assert.deepEqual(schedule(schedule(null, true, 1), true, 2), {
    stage: 2,
    due: 5,
  });
  assert.deepEqual(schedule({ stage: 4 }, false, 2), { stage: 0, due: 2 });
});
