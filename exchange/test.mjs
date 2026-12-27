import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import site, { exchange } from "./worker/index.js";
const raw = new DatabaseSync(":memory:");
const db = {
  batch: async (list) => list.map((x) => x.run()),
  prepare: (q) => {
    const stmt = raw.prepare(q);
    const wrap = (...values) => ({
      bind: wrap,
      first: () => stmt.get(...values),
      run: () => ({ meta: stmt.run(...values) }),
      all: () => ({ results: stmt.all(...values) }),
    });
    return wrap();
  },
};
const join = {
  action: "join",
  title: "Can we test this?",
  metric: "Test accuracy",
  method: "Compare 30 short and long examples.",
  consent: true,
};
const review = (id) => ({
  id,
  action: "review",
  comment: "Use a pre-specified scoring rule for consistency.",
  judgement: "Testable",
});
const w = 604800000;
await assert.rejects(exchange(db, "a", { ...join, consent: false }));
await exchange(db, "a", join, 0);
await exchange(db, "b", join, 0);
await exchange(db, "c", join, 0);
await assert.rejects(exchange(db, "a", review(1)));
await exchange(db, "a", review(2), 10);
await assert.rejects(exchange(db, "a", review(2)));
const third = await exchange(db, "c", review(2), 10);
assert(!JSON.stringify(third).includes("pre-specified"));
const result = await exchange(db, "b", review(1), 11);
assert.equal(result.stats.mature, 0);
assert.equal(result.others[0].comment, review(1).comment);
const late = await exchange(db, "b", review(3), 11 + w);
assert.deepEqual(
  { ...late.stats },
  { people: 3, reviews: 4, pairs: 2, mature: 2, reciprocated: 1 },
);
const left = await exchange(db, "b", { action: "leave" });
assert.equal(left.stats.pairs, 0);
assert.equal(left.stats.reviews, 0);
assert.equal(
  (await site.fetch(new Request("https://example.org/api"), { DB: db })).status,
  401,
);
const page = await (
  await site.fetch(new Request("https://example.org/"), {})
).text();
new Function(page.split("<script>")[1].split("</script>")[0]);
console.log("Exchange checks passed");
