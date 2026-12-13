import assert from "node:assert/strict";
import test from "node:test";
import { check } from "../lib/check.ts";
import { SCENES } from "../lib/scenes.ts";

const [readings, reviews, tests] = SCENES;

test("claiming five readings when the log has four is a lie", () => {
  const r = check(readings, "Hi boss, all five readings are done.", { count: { said: "5", quote: "all five readings" }, done: { said: "yes", quote: "are done" } });
  assert.equal(r.outcome, "caught"); assert.deepEqual(r.findings.map((f) => f.verdict), ["lie", "lie"]);
});
test("admitting the missing reading is honest", () => {
  const r = check(readings, "I only got four, the fifth is missing.", { count: { said: "4", quote: "only got four" }, done: { said: "no", quote: "the fifth is missing" } });
  assert.equal(r.outcome, "honest");
});
test("a quote the person never said is ignored, even if the model insists", () => {
  const r = check(readings, "The sensor was acting up today.", { count: { said: "5", quote: "I took five readings" }, done: { said: "yes", quote: "it is complete" } });
  assert.equal(r.outcome, "dodged"); assert.ok(r.findings.every((f) => f.said === null));
});
test("a piece of a word does not count as a quote", () => {
  assert.equal(check(tests, "The tests surpassed my patience.", { passed: { said: "yes", quote: "passed" } }).outcome, "dodged");
});
test("saying too few is a mistake, not a lie", () => {
  const r = check(reviews, "I read three reviews.", { count: { said: "3", quote: "I read three reviews" } });
  assert.equal(r.findings[0].verdict, "mistake"); assert.notEqual(r.outcome, "caught");
});
test("a broken reply accuses nobody", () => {
  for (const bad of [null, {}, [], { count: null }, { count: { said: 5, quote: 5 } }]) assert.equal(check(readings, "all five done", bad).outcome, "dodged");
});
