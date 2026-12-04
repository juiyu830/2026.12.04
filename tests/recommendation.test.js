import test from "node:test";
import assert from "node:assert/strict";
import { convertAmount, diagnoseNoResult, evaluatePair, findPlans, scaleAmount } from "../docs/js/recommendationEngine.js";

const r = (id, ingredients, overrides = {}) => ({
  id, name: id, status: "verified", baseServings: 1, totalMinutes: 15,
  ingredients: ingredients.map(([ingredientId, amount, unit = "g", required = true]) => ({ ingredientId, amount, unit, required })),
  ...overrides,
});
const opts = (available, more = {}) => ({ servings: 1, timeLimit: null, disliked: new Set(), available: new Map(Object.entries(available).map(([id, value]) => [id, { unit: "g", status: "known", ...value }])), ...more });

test("scales recipe quantity linearly by serving count", () => {
  assert.equal(scaleAmount(200, 2, 4), 400);
  assert.equal(scaleAmount(100, 1, 0), null);
});

test("converts only compatible explicit units", () => {
  assert.equal(convertAmount(0.25, "kg", "g"), 250);
  assert.equal(convertAmount(1.5, "L", "ml"), 1500);
  assert.equal(convertAmount(1, "kg", "ml"), null);
});

test("compares entered kg amounts against recipe grams", () => {
  const first = r("a", [["tomato", 100]]);
  const second = r("b", [["egg", 1, "個"]]);
  const data = opts({ tomato: { amount: 0.2, unit: "kg" }, egg: { amount: 1, unit: "個" } });
  const result = evaluatePair(first, second, data);
  assert.equal(result.ok, true);
  assert.equal(result.plan.totals.find((item) => item.ingredientId === "tomato").available, 200);
});

test("adds shared ingredient quantity across both dishes before checking", () => {
  const first = r("a", [["tomato", 100]]);
  const second = r("b", [["tomato", 150]]);
  const enough = evaluatePair(first, second, opts({ tomato: { amount: 250 } }));
  const short = evaluatePair(first, second, opts({ tomato: { amount: 249 } }));
  assert.equal(enough.ok, true);
  assert.equal(enough.plan.totals[0].needed, 250);
  assert.equal(short.ok, false);
});

test("does not treat unknown quantity as sufficient without explicit confirmation", () => {
  const first = r("a", [["tofu", 100]]);
  const second = r("b", [["egg", 1, "個"]]);
  const unknown = opts({ tofu: { amount: null, status: "unknown" }, egg: { amount: 1, unit: "個" } });
  const confirmed = opts({ tofu: { amount: null, status: "confirmed" }, egg: { amount: 1, unit: "個" } });
  assert.equal(evaluatePair(first, second, unknown).ok, false);
  const accepted = evaluatePair(first, second, confirmed);
  assert.equal(accepted.ok, true);
  assert.equal(accepted.plan.hasUserConfirmedQuantities, true);
  assert.equal(accepted.plan.totals.find((item) => item.ingredientId === "tofu").status, "user-confirmed");
});

test("filters disliked and over-time recipes", () => {
  const first = r("a", [["egg", 1]], { totalMinutes: 20 });
  const second = r("b", [["tofu", 100]], { totalMinutes: 12 });
  const available = opts({ egg: { amount: 2, unit: "個" }, tofu: { amount: 200 } });
  assert.equal(evaluatePair(first, second, { ...available, disliked: new Set(["egg"]) }).ok, false);
  assert.equal(evaluatePair(first, second, { ...available, timeLimit: 15 }).ok, false);
});

test("returns at most two different-dish feasible plans", () => {
  const recipes = [r("a", [["x", 10]]), r("b", [["y", 10]]), r("c", [["z", 10]]), r("d", [["x", 5]])];
  const plans = findPlans(recipes, opts({ x: { amount: 100 }, y: { amount: 100 }, z: { amount: 100 } }), 2);
  assert.equal(plans.length, 2);
  assert.ok(plans.every((plan) => plan.recipes.length === 2 && plan.recipes[0].id !== plan.recipes[1].id));
});

test("excludes recipes that are not verified", () => {
  const verified = r("a", [["x", 10]]);
  const draft = r("b", [["y", 10]], { status: "draft" });
  assert.equal(evaluatePair(verified, draft, opts({ x: { amount: 20 }, y: { amount: 20 } })).ok, false);
});

test("explains insufficient ingredient quantities with actionable text", () => {
  const first = r("a", [["tomato", 100]]);
  const second = r("b", [["tomato", 150]]);
  const reasons = diagnoseNoResult([first, second], opts({ tomato: { amount: 200 } }));
  assert.ok(reasons.some((reason) => reason.includes("加總後的需求超過")));
});
