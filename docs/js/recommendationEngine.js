const EPSILON = 1e-8;
export const DEFAULT_MAX_MISSING_INGREDIENTS = 3;
const UNIT_DEFINITIONS = {
  g: { dimension: "mass", factor: 1 }, kg: { dimension: "mass", factor: 1000 },
  ml: { dimension: "volume", factor: 1 }, L: { dimension: "volume", factor: 1000 },
};

export function convertAmount(amount, fromUnit, toUnit) {
  if (!Number.isFinite(amount)) return null;
  if (fromUnit === toUnit) return amount;
  const from = UNIT_DEFINITIONS[fromUnit];
  const to = UNIT_DEFINITIONS[toUnit];
  if (!from || !to || from.dimension !== to.dimension) return null;
  return amount * from.factor / to.factor;
}

export function scaleAmount(amount, baseServings, targetServings) {
  if (!Number.isFinite(amount) || baseServings < 1 || targetServings < 1) return null;
  return amount * targetServings / baseServings;
}

function isDisliked(recipe, disliked) {
  return recipe.ingredients.some((item) => disliked.has(item.ingredientId) && item.required !== false);
}

function recipeAllowed(recipe, options) {
  if (recipe.status !== "verified" || isDisliked(recipe, options.disliked)) return false;
  if (options.timeLimit && recipe.totalMinutes > options.timeLimit) return false;
  return true;
}

function usesSelectedIngredient(recipe, selectedIds) {
  return recipe.ingredients.some((item) => item.required !== false && selectedIds.has(item.ingredientId));
}

export function evaluatePair(first, second, options) {
  if (!first || !second || first.id === second.id) return { ok: false, reason: "方案需包含兩道不同料理。" };
  if (!recipeAllowed(first, options) || !recipeAllowed(second, options)) return { ok: false, reason: "料理不符合已設定條件。" };

  const selectedIds = new Set(options.available.keys());
  if (!usesSelectedIngredient(first, selectedIds) || !usesSelectedIngredient(second, selectedIds)) {
    return { ok: false, reason: "每道料理都必須使用至少一項已選食材。" };
  }

  const totals = new Map();
  for (const recipe of [first, second]) {
    for (const item of recipe.ingredients) {
      if (item.required === false) continue;
      const amount = scaleAmount(item.amount, recipe.baseServings, options.servings);
      if (amount === null) return { ok: false, reason: "食譜份量資料不完整。" };
      const current = totals.get(item.ingredientId) ?? { ingredientId: item.ingredientId, needed: 0, unit: item.unit, usedBy: [] };
      const comparableAmount = convertAmount(amount, item.unit, current.unit);
      if (comparableAmount === null) return { ok: false, reason: "食材單位無法核算。" };
      current.needed += comparableAmount;
      if (!current.usedBy.includes(recipe.id)) current.usedBy.push(recipe.id);
      totals.set(item.ingredientId, current);
    }
  }

  const checkedTotals = [];
  const missingIngredients = [];
  for (const total of totals.values()) {
    const available = options.available.get(total.ingredientId);
    if (!available) {
      const shortage = { ...total, available: 0, toBuy: total.needed, status: "missing" };
      checkedTotals.push(shortage);
      missingIngredients.push(shortage);
      continue;
    }
    if (available.status === "unknown") return { ok: false, reason: "尚有食材數量未確認。" };
    if (available.status === "confirmed") {
      checkedTotals.push({ ...total, available: null, toBuy: 0, status: "user-confirmed" });
      continue;
    }
    const availableAmount = convertAmount(available.amount, available.unit, total.unit);
    if (availableAmount === null || !Number.isFinite(available.amount)) {
      return { ok: false, reason: "食材單位或數量無法核算。" };
    }
    const toBuy = Math.max(0, total.needed - availableAmount);
    const checked = { ...total, available: availableAmount, toBuy, status: toBuy > EPSILON ? "shortage" : "verified" };
    checkedTotals.push(checked);
    if (toBuy > EPSILON) missingIngredients.push(checked);
  }

  const maxMissing = options.maxMissingIngredients ?? DEFAULT_MAX_MISSING_INGREDIENTS;
  if (missingIngredients.length > maxMissing) {
    return { ok: false, reason: "需要補買的必要食材種類超過上限。" };
  }

  const selectedIngredientCount = [...totals.keys()].filter((id) => selectedIds.has(id)).length;
  const timeMinutes = Math.max(first.totalMinutes, second.totalMinutes);
  return {
    ok: true,
    plan: {
      id: [first.id, second.id].sort().join("--"),
      recipes: [first, second],
      totals: checkedTotals,
      missingIngredients,
      missingIngredientCount: missingIngredients.length,
      selectedIngredientCount,
      servings: options.servings,
      timeMinutes,
      usedIngredientCount: totals.size,
      hasUserConfirmedQuantities: checkedTotals.some((item) => item.status === "user-confirmed"),
      completed: false,
    },
  };
}

function comparePlans(a, b) {
  return a.missingIngredientCount - b.missingIngredientCount
    || b.selectedIngredientCount - a.selectedIngredientCount
    || a.timeMinutes - b.timeMinutes
    || a.id.localeCompare(b.id);
}

export function findPlans(recipes, options, limit = 2) {
  const candidates = [];
  for (let i = 0; i < recipes.length; i += 1) {
    for (let j = i + 1; j < recipes.length; j += 1) {
      const result = evaluatePair(recipes[i], recipes[j], options);
      if (result.ok) candidates.push(result.plan);
    }
  }
  candidates.sort(comparePlans);
  return candidates.slice(0, limit);
}

export function diagnoseNoResult(recipes, options) {
  const verified = recipes.filter((recipe) => recipe.status === "verified");
  if (verified.length < 2) return ["目前食譜資料不足以組成兩道不同料理。"];
  const withoutDislikes = verified.filter((recipe) => !isDisliked(recipe, options.disliked));
  if (withoutDislikes.length < 2) return ["不吃食材條件排除了足夠的料理，請調整偏好。"];
  const withinTime = options.timeLimit ? withoutDislikes.filter((recipe) => recipe.totalMinutes <= options.timeLimit) : withoutDislikes;
  if (withinTime.length < 2) return ["目前烹調時間上限過短，請放寬時間或取消時間限制。"];

  const reasons = new Set();
  for (let i = 0; i < withinTime.length; i += 1) {
    for (let j = i + 1; j < withinTime.length; j += 1) {
      const result = evaluatePair(withinTime[i], withinTime[j], options);
      if (result.ok) return [];
      reasons.add(result.reason);
    }
  }
  const mapped = [];
  if (reasons.has("每道料理都必須使用至少一項已選食材。")) mapped.push("目前無法讓兩道料理都使用你選的食材，請增加可用食材或調整條件。");
  if (reasons.has("需要補買的必要食材種類超過上限。")) mapped.push(`符合的料理組合都需要補買超過 ${options.maxMissingIngredients ?? DEFAULT_MAX_MISSING_INGREDIENTS} 種必要食材。`);
  if (reasons.has("尚有食材數量未確認。")) mapped.push("仍有必要食材數量未核實，請補上數量或確認備足。");
  if (reasons.has("食材單位或數量無法核算。") || reasons.has("食材單位無法核算。")) mapped.push("部分必要食材的數量或單位無法比較。");
  return mapped.length ? mapped.slice(0, 3) : ["目前食材和條件沒有符合的兩道菜方案，請增加食材數量或調整條件。"];
}

export function replacementOptions(recipes, fixedRecipe, dislikedIds, timeLimit, servings, available, replacedId) {
  const options = { disliked: new Set(dislikedIds), timeLimit, servings, available };
  return recipes
    .filter((candidate) => candidate.id !== fixedRecipe.id && candidate.id !== replacedId)
    .map((candidate) => {
      const result = evaluatePair(candidate, fixedRecipe, options);
      return result.ok ? result.plan : null;
    })
    .filter(Boolean)
    .sort(comparePlans);
}
