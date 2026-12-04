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

test("adds shared ingredient quantity across both dishes and calculates the shortage", () => {
  const first = r("a", [["tomato", 100]]);
  const second = r("b", [["tomato", 150]]);
  const enough = evaluatePair(first, second, opts({ tomato: { amount: 250 } }));
  const short = evaluatePair(first, second, opts({ tomato: { amount: 249 } }));
  assert.equal(enough.ok, true);
  assert.equal(enough.plan.totals[0].needed, 250);
  assert.equal(short.ok, true);
  assert.equal(short.plan.missingIngredients[0].toBuy, 1);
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

test("combines missing ingredients across both dishes and respects the three-kind limit", () => {
  const first = r("a", [["cabbage", 100], ["greenOnion", 10]]);
  const second = r("b", [["cabbage", 50], ["tofu", 100], ["egg", 1, "個"]]);
  const data = opts({ cabbage: { amount: 150, unit: "g" } });
  const result = evaluatePair(first, second, data);
  assert.equal(result.ok, true);
  assert.equal(result.plan.missingIngredientCount, 3);
  assert.deepEqual(result.plan.missingIngredients.map((item) => item.ingredientId).sort(), ["egg", "greenOnion", "tofu"]);
  assert.equal(result.plan.missingIngredients.find((item) => item.ingredientId === "greenOnion").toBuy, 10);
  assert.equal(evaluatePair(first, second, { ...data, maxMissingIngredients: 2 }).ok, false);
});

test("combines a shared missing ingredient once and excludes optional seasonings", () => {
  const first = r("a", [["tomato", 100], ["soy", 5, "ml"]]);
  const second = r("b", [["tomato", 100], ["soy", 8, "ml"], ["oil", 5, "ml", false]]);
  const result = evaluatePair(first, second, opts({ tomato: { amount: 200 } }));
  assert.equal(result.ok, true);
  assert.equal(result.plan.missingIngredientCount, 1);
  assert.equal(result.plan.missingIngredients[0].ingredientId, "soy");
  assert.equal(result.plan.missingIngredients[0].toBuy, 13);
});

test("lists the selected ingredient shortage as a buy amount", () => {
  const first = r("a", [["tomato", 100]]);
  const second = r("b", [["tomato", 50]]);
  const result = evaluatePair(first, second, opts({ tomato: { amount: 120 } }));
  assert.equal(result.ok, true);
  assert.equal(result.plan.missingIngredients[0].toBuy, 30);
  assert.equal(result.plan.missingIngredients[0].status, "shortage");
});

test("ranks ready plans ahead of plans that need shopping", () => {
  const recipes = [
    r("ready-a", [["x", 10]]), r("ready-b", [["y", 10]]),
    r("partial-a", [["x", 10], ["z", 1]]), r("partial-b", [["y", 10], ["w", 1]]),
  ];
  const plans = findPlans(recipes, opts({ x: { amount: 20 }, y: { amount: 20 } }), 4);
  assert.equal(plans[0].missingIngredientCount, 0);
  assert.ok(plans.slice(1).every((plan) => plan.missingIngredientCount > 0));
});

test("each dish may use only one of the selected ingredients", () => {
  const first = r("a", [["cabbage", 100]]);
  const second = r("b", [["cabbage", 50], ["tofu", 100]]);
  const result = evaluatePair(first, second, opts({ cabbage: { amount: 150 }, pork: { amount: 120 } }));
  assert.equal(result.ok, true);
  assert.equal(result.plan.selectedIngredientCount, 1);
});

test("explains when every pair exceeds the missing ingredient cap", () => {
  const first = r("a", [["tomato", 100], ["egg", 1, "個"], ["greenOnion", 5]]);
  const second = r("b", [["tomato", 100], ["tofu", 100], ["rice", 100]]);
  const reasons = diagnoseNoResult([first, second], opts({ tomato: { amount: 200 } }));
  assert.ok(reasons.some((reason) => reason.includes("補買超過 3 種")));
});
