const EPSILON = 1e-8;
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

export function evaluatePair(first, second, options) {
  if (!first || !second || first.id === second.id) return { ok: false, reason: "方案需包含兩道不同料理。" };
  if (!recipeAllowed(first, options) || !recipeAllowed(second, options)) return { ok: false, reason: "料理不符合已設定條件。" };

  const totals = new Map();
  for (const recipe of [first, second]) {
    for (const item of recipe.ingredients) {
      if (item.required === false) continue;
      const amount = scaleAmount(item.amount, recipe.baseServings, options.servings);
      if (amount === null) return { ok: false, reason: "食譜份量資料不完整。" };
      const current = totals.get(item.ingredientId) ?? { ingredientId: item.ingredientId, needed: 0, unit: item.unit };
      const comparableAmount = convertAmount(amount, item.unit, current.unit);
      if (comparableAmount === null) return { ok: false, reason: "食材單位無法核算。" };
      current.needed += comparableAmount;
      totals.set(item.ingredientId, current);
    }
  }

  const checkedTotals = [];
  for (const total of totals.values()) {
    const available = options.available.get(total.ingredientId);
    if (!available) return { ok: false, reason: "缺少必要食材。" };
    if (available.status === "unknown") return { ok: false, reason: "尚有食材數量未確認。" };
    if (available.status === "confirmed") {
      checkedTotals.push({ ...total, available: null, status: "user-confirmed" });
      continue;
    }
    const availableAmount = convertAmount(available.amount, available.unit, total.unit);
    if (availableAmount === null || !Number.isFinite(available.amount)) {
      return { ok: false, reason: "食材單位或數量無法核算。" };
    }
    if (total.needed - availableAmount > EPSILON) return { ok: false, reason: "食材總需求超過現有數量。" };
    checkedTotals.push({ ...total, available: availableAmount, status: "verified" });
  }

  const usedIngredientCount = totals.size;
  const timeMinutes = Math.max(first.totalMinutes, second.totalMinutes);
  return {
    ok: true,
    plan: {
      id: [first.id, second.id].sort().join("--"),
      recipes: [first, second],
      totals: checkedTotals,
      servings: options.servings,
      timeMinutes,
      usedIngredientCount,
      hasUserConfirmedQuantities: checkedTotals.some((item) => item.status === "user-confirmed"),
      completed: false,
    },
  };
}

export function findPlans(recipes, options, limit = 2) {
  const candidates = [];
  for (let i = 0; i < recipes.length; i += 1) {
    for (let j = i + 1; j < recipes.length; j += 1) {
      const result = evaluatePair(recipes[i], recipes[j], options);
      if (result.ok) candidates.push(result.plan);
    }
  }
  candidates.sort((a, b) => b.usedIngredientCount - a.usedIngredientCount || a.timeMinutes - b.timeMinutes || a.id.localeCompare(b.id));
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
  if (reasons.has("缺少必要食材。")) mapped.push("現有食材未涵蓋部分料理的必要食材。");
  if (reasons.has("食材總需求超過現有數量。")) mapped.push("共用食材加總後的需求超過你輸入的數量。");
  if (reasons.has("尚有食材數量未確認。")) mapped.push("仍有必要食材數量未核實，請補上數量或確認備足。");
  if (reasons.has("食材單位或數量無法核算。") || reasons.has("食材單位無法核算。")) mapped.push("部分必要食材的數量或單位無法比較。");
  return mapped.length ? mapped.slice(0, 3) : ["現有食材與條件無法組成完整的兩道菜方案。"];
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
    .sort((a, b) => a.timeMinutes - b.timeMinutes || a.id.localeCompare(b.id));
}
