import { commonIngredientIds, findIngredient } from "./mockData.js";
import { mockDataService } from "./mockServices.js";
import { authMode, authService, canSignInWithGoogle, describeAuthError } from "./authService.js";
import { diagnoseNoResult, evaluatePair, findPlans, replacementOptions } from "./recommendationEngine.js";

const app = document.querySelector("#app");
const toast = document.querySelector("#toast");
const state = {
  user: null, catalog: [], recipes: [], baseCatalog: [], baseRecipes: [], customRecipes: [], view: "plan", ingredients: [],
  servings: 1, timeLimit: "", dislikedIds: [], plans: [], activePlan: null,
  history: [], swapFor: null, loading: false, error: "", noResultReasons: [], lastQuery: null,
  recipeFormOpen: false, editingRecipeId: null,
  recipeDraft: { name: "", timeMinutes: "", ingredients: [{ name: "", amount: "", unit: "" }], steps: "" },
};
let toastTimer;

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
function formatAmount(value) { return Number(value).toLocaleString("zh-TW", { maximumFractionDigits: 3 }); }
function notify(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}
const userKey = () => state.user?.uid;
function emptyRecipeDraft() { return { name: "", timeMinutes: "", ingredients: [{ name: "", amount: "", unit: "" }], steps: "" }; }
async function loadUserData(uid) {
  const [prefs, history, customRecipes] = await Promise.all([
    mockDataService.getPreferences(uid), mockDataService.getHistory(uid), mockDataService.getCustomRecipes(uid),
  ]);
  state.dislikedIds = prefs.dislikedIngredientIds ?? [];
  state.history = history.slice(0, 5);
  state.customRecipes = customRecipes;
  state.catalog = structuredClone(state.baseCatalog);
  state.recipes = [...state.baseRecipes, ...customRecipes];
  for (const recipe of customRecipes) {
    for (const item of recipe.ingredients) {
      if (!state.catalog.some((ingredient) => ingredient.id === item.ingredientId)) {
        state.catalog.push({ id: item.ingredientId, name: item.name, unit: item.unit, aliases: [], quick: false, custom: true });
      }
    }
  }
}
function clearUserDataFromView() {
  state.dislikedIds = [];
  state.history = [];
  state.customRecipes = [];
  state.recipes = [...state.baseRecipes];
  state.catalog = structuredClone(state.baseCatalog);
}
function currentOptions() {
  return {
    servings: Number(state.servings),
    timeLimit: state.timeLimit ? Number(state.timeLimit) : null,
    disliked: new Set(state.dislikedIds),
    available: new Map(state.ingredients.map((item) => [item.ingredientId, {
      amount: item.amount === "" ? null : Number(item.amount),
      unit: item.unit,
      status: item.amount !== "" ? "known" : (item.confirmed ? "confirmed" : "unknown"),
    }])),
  };
}
function ingredientById(id) { return state.catalog.find((item) => item.id === id); }
function recipeById(id) { return state.recipes.find((item) => item.id === id); }

function renderLogin() {
  app.innerHTML = `
    <main class="login-page">
      <section class="login-art" aria-label="SmartMeal 介紹">
        <div class="brand"><span class="brand-mark" aria-hidden="true">拾</span><span class="brand-name">拾味 SmartMeal</span></div>
        <div class="login-copy">
          <span class="eyebrow">Cook with what you have</span>
          <h1>冰箱裡的食材，剛好變成一餐。</h1>
          <p>整理手邊食材，規劃兩道料理。份量一起算清楚，少花時間搜尋，也少買用不到的食材。</p>
        </div>
        <div class="login-art-foot">為外宿生活設計的食材料理規劃工具</div>
      </section>
      <section class="login-panel">
        <div class="login-card">
          <span class="eyebrow">WELCOME TO SMARTMEAL</span>
          <h2>登入開始規劃</h2>
          <p>使用 Google 帳戶登入 SmartMeal。</p>
          <button class="google-button" id="googleLogin" type="button" ${state.loading || !canSignInWithGoogle ? "disabled" : ""}><span class="google-g" aria-hidden="true">G</span><span>${state.loading ? "正在連接 Google…" : "使用 Google 登入"}</span></button>
          ${authMode === "firebase" ? `<div class="demo-note"><strong>Google 登入已設定</strong><br>食譜與個人偏好目前仍使用展示資料；Firestore 尚未串接。</div>` : authMode === "demo" ? `<div class="demo-note"><strong>課程展示模式</strong><br>目前使用模擬帳戶與瀏覽器本機資料。移除網址的 <code>?demo=1</code> 可返回正式登入。</div>` : `<div class="demo-note"><strong>Firebase 設定尚未完成</strong><br>填入 Firebase Web App 設定並啟用 Google Provider 後，即可登入。</div>`}
          ${state.error ? `<div class="form-error show" role="alert">${esc(state.error)}</div>` : ""}
          <p class="small-print">應用程式不會儲存你的 Google 密碼。</p>
        </div>
      </section>
    </main>`;
}

function renderShell(content, title, subtitle = "") {
  const active = state.view === "settings" ? "settings" : "plan";
  const initials = (state.user?.displayName || "用").slice(0, 1);
  app.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar" aria-label="主要導覽">
        <div class="brand"><span class="brand-mark" aria-hidden="true">拾</span><span class="brand-name">拾味 SmartMeal</span></div>
        <div class="side-label">WORKSPACE</div>
        <nav class="side-nav">
          <button class="nav-button ${active === "plan" ? "active" : ""}" data-nav="plan"><span class="nav-icon" aria-hidden="true">⌂</span><span class="nav-text">開始規劃</span></button>
          <button class="nav-button ${active === "settings" ? "active" : ""}" data-nav="settings"><span class="nav-icon" aria-hidden="true">◉</span><span class="nav-text">偏好與紀錄</span></button>
        </nav>
        <div class="sidebar-spacer"></div>
        <div class="sidebar-note"><strong>食材優先</strong><br>優先推薦現有食材可做的料理，也會列出需補買的食材。</div>
        <div class="profile-mini"><span class="avatar">${esc(initials)}</span><div><strong>${esc(state.user?.displayName)}</strong><span>${authMode === "firebase" ? "Google 帳戶" : "模擬帳戶"}</span></div></div>
      </aside>
      <div class="main-column">
        <header class="topbar"><div><h1>${esc(title)}</h1>${subtitle ? `<p>${esc(subtitle)}</p>` : ""}</div><div class="top-actions"><span class="demo-badge">${authMode === "firebase" ? "展示資料" : "DEMO 資料"}</span><button class="text-button" id="signOut">登出</button></div></header>
        <main class="content" id="mainContent">${content}</main>
      </div>
    </div>`;
}

function renderIngredientRow(item) {
  const catalogItem = ingredientById(item.ingredientId);
  const unknown = item.amount === "";
  return `<div class="ingredient-row" data-row="${esc(item.ingredientId)}">
    <div><span class="ingredient-name">${esc(catalogItem?.name || item.name)}</span><span class="ingredient-meta">${unknown ? "數量未知" : "已填寫數量"}</span></div>
    <input aria-label="${esc(catalogItem?.name || item.name)} 數量" type="number" min="0.01" step="any" placeholder="數量" value="${unknown ? "" : esc(item.amount)}" data-amount="${esc(item.ingredientId)}" ${unknown ? "" : "required"} />
    <select aria-label="${esc(catalogItem?.name || item.name)} 單位" data-unit="${esc(item.ingredientId)}">${unitOptions(catalogItem?.unit || item.unit, item.unit)}</select>
    <button class="icon-button" type="button" aria-label="移除 ${esc(catalogItem?.name || item.name)}" data-remove="${esc(item.ingredientId)}">×</button>
    ${unknown ? `<label class="unknown-check"><input type="checkbox" data-confirm="${esc(item.ingredientId)}" ${item.confirmed ? "checked" : ""} /> 我已確認手邊足夠（方案會標示未作數值核算）</label>` : ""}
  </div>`;
}
function unitOptions(defaultUnit, selectedUnit) {
  const units = [...new Set([defaultUnit, "g", "kg", "ml", "L", "個", "片"])];
  return units.map((unit) => `<option value="${esc(unit)}" ${unit === selectedUnit ? "selected" : ""}>${esc(unit)}</option>`).join("");
}

function renderPlan() {
  const suggestions = state.catalog.filter((item) => item.quick).map((item) => `<button class="quick-chip" type="button" data-quick-add="${esc(item.id)}">+ ${esc(item.name)}</button>`).join("");
  const rows = state.ingredients.length ? state.ingredients.map(renderIngredientRow).join("") : `<div class="empty-inline">先搜尋或點選常用食材，開始整理手邊材料。</div>`;
  const dislikeOptions = state.catalog.filter((item) => !["oil", "soy", "water"].includes(item.id)).map((item) => `<label class="preference-pill"><input type="checkbox" value="${esc(item.id)}" data-dislike ${state.dislikedIds.includes(item.id) ? "checked" : ""} /><span>${esc(item.name)}</span></label>`).join("");
  const error = state.error ? `<div class="form-error show" role="alert">${esc(state.error)}</div>` : `<div class="form-error" id="planError" role="alert"></div>`;
  const content = `
    <div class="page-intro"><div><span class="eyebrow">YOUR INGREDIENTS, YOUR MEAL</span><h2>今天手邊有什麼？</h2><p>輸入食材和數量，我們會幫你組成兩道菜，並核對共用食材的總用量。</p></div><span class="step-pill">STEP 01 / 02</span></div>
    <div class="workspace-grid">
      <div class="stack">
        <section class="card card-pad" aria-labelledby="ingredientHeading">
          <div class="card-head"><div><h3 id="ingredientHeading">先整理現有食材</h3><p>可搜尋、勾選或手動新增。數量不確定時請明確標示。</p></div><span class="section-number">1</span></div>
          <div class="input-row"><div class="field" style="flex:1"><label for="ingredientSearch">搜尋食材</label><input class="input" id="ingredientSearch" list="ingredient-list" placeholder="例如：雞蛋、豆腐、高麗菜" autocomplete="off" /><datalist id="ingredient-list">${state.catalog.map((item) => `<option value="${esc(item.name)}"></option>`).join("")}</datalist></div><button class="secondary-button" id="addIngredient" type="button" style="align-self:end">＋ 加入</button></div>
          <div class="quick-list" aria-label="常用食材">${suggestions}</div>
          <div class="ingredient-list" id="ingredientRows">${rows}</div>
          <p class="helper">數量可以先留白；推薦前須補上數量，或確認手邊足夠。你也可以在「偏好與紀錄」新增個人食譜，讓自訂食材參與推薦。</p>
        </section>
        <section class="card card-pad">
          <div class="card-head"><div><h3>設定這一餐</h3><p>依用餐人數換算食譜份量；烹調時間為可選限制，包含備料。</p></div><span class="section-number">2</span></div>
          <div class="form-grid">
            <div class="field"><label for="servings">用餐人數</label><input class="input" id="servings" type="number" min="1" step="1" value="${esc(state.servings)}" /></div>
            <div class="field"><label for="timeLimit">烹調時間上限</label><select class="select" id="timeLimit"><option value="">不限時間</option><option value="15" ${state.timeLimit === "15" ? "selected" : ""}>15 分鐘內</option><option value="30" ${state.timeLimit === "30" ? "selected" : ""}>30 分鐘內</option><option value="45" ${state.timeLimit === "45" ? "selected" : ""}>45 分鐘內</option></select></div>
          </div>
          <div class="divider"></div>
          <div class="field"><span class="field-label">不吃的食材</span><div class="preference-options" style="margin-top:.55rem">${dislikeOptions}</div><p class="helper">首版僅排除不吃食材，不提供過敏、營養或醫療建議。</p></div>
        </section>
        ${error}
      </div>
      <aside class="card cta-card"><span class="eyebrow" style="color:#e6b78c">SMART PLANNING</span><h3>讓現有食材剛好成餐</h3><p>每道菜至少使用一項你選的食材。缺少的必要食材會合併計算並列出補買數量。</p><button class="primary-button" id="getRecommendations" type="button" ${state.loading ? "disabled" : ""}>${state.loading ? `<span class="loading-dot"></span> 正在整理食譜…` : "取得料理推薦　→"}</button><div class="mini-fact"><b>01</b><span>最多兩組方案，每組兩道不同料理。</span></div><div class="mini-fact"><b>02</b><span>共用食材會加總，缺料也會合併列出。</span></div><div class="mini-fact"><b>03</b><span>清單外食材可新增個人食譜後參與推薦。</span></div></aside>
    </div>`;
  renderShell(content, "料理規劃", "從現有食材開始，快速完成一餐");
}

function renderPlanCard(plan, index) {
  const unknown = plan.hasUserConfirmedQuantities;
  const needsShopping = plan.missingIngredients.length > 0;
  const missingRows = needsShopping ? `<div class="missing-list"><strong>還需要補買</strong><ul>${plan.missingIngredients.map((item) => {
    const name = ingredientById(item.ingredientId)?.name || item.ingredientId;
    const usedBy = item.usedBy.map((recipeId) => plan.recipes.find((recipe) => recipe.id === recipeId)?.name).filter(Boolean).join("、");
    return `<li><span><b>${esc(name)}</b> ${formatAmount(item.toBuy)} ${esc(item.unit)}</span><span class="missing-used-by">用於 ${esc(usedBy)}</span></li>`;
  }).join("")}</ul></div>` : "";
  return `<article class="card plan-card">
    <div class="plan-top"><div><span class="plan-label">MEAL PLAN 0${index + 1}</span><h3>兩道菜，剛好一餐</h3><p>${plan.servings} 人份 · ${plan.timeMinutes} 分鐘內可完成（含備料）</p></div><span class="status-chip ${needsShopping || unknown ? "caution" : ""}">${needsShopping ? `需補買 ${plan.missingIngredientCount} 種` : unknown ? "⚠ 有食材由你確認，未作數值核算" : "✓ 現有食材可做"}</span></div>
    <div class="dish-grid">${plan.recipes.map((recipe, dishIndex) => `<div class="dish-tile"><div><span class="dish-emoji" aria-hidden="true">${esc(recipe.emoji)}</span><h4>${esc(recipe.name)}</h4><p>${recipe.prepMinutes + recipe.cookMinutes} 分鐘 · ${plan.servings} 人份</p></div><span class="eyebrow" style="color:${dishIndex ? "#9e623d" : "#39705c"}">${dishIndex ? "DISH 02" : "DISH 01"}</span></div>`).join("")}</div>
    ${missingRows}
    <div class="plan-footer"><div class="plan-metrics"><span>共用食材 <strong>${plan.totals.length} 項</strong></span><span>人數 <strong>${plan.servings} 人</strong></span><span>${unknown ? "含使用者確認項目" : "所有必要食材已核算"}</span></div><button class="primary-button" data-open-plan="${esc(plan.id)}">查看料理與用量　→</button></div>
  </article>`;
}

function renderResults() {
  const reasonList = state.noResultReasons.length ? `<ul class="no-result-reasons">${state.noResultReasons.map((reason) => `<li>${esc(reason)}</li>`).join("")}</ul>` : "";
  const readyPlans = state.plans.filter((plan) => plan.missingIngredientCount === 0);
  const shoppingPlans = state.plans.filter((plan) => plan.missingIngredientCount > 0);
  const resultGroups = [
    readyPlans.length ? `<section class="results-group"><div class="results-group-head"><div><span class="eyebrow">READY WITH YOUR INGREDIENTS</span><h3>現有食材可做</h3></div><span class="group-count">${readyPlans.length} 組</span></div><div class="results-list">${readyPlans.map((plan) => renderPlanCard(plan, state.plans.indexOf(plan))).join("")}</div></section>` : "",
    shoppingPlans.length ? `<section class="results-group"><div class="results-group-head"><div><span class="eyebrow">INGREDIENTS TO BUY</span><h3>補齊食材後可做</h3><p>缺少的必要食材與數量已合併列出，共用食材只會計算一次。</p></div><span class="group-count">${shoppingPlans.length} 組</span></div><div class="results-list">${shoppingPlans.map((plan) => renderPlanCard(plan, state.plans.indexOf(plan))).join("")}</div></section>` : "",
  ].filter(Boolean).join("");
  const resultContent = state.plans.length
    ? `<div class="results-toolbar"><button class="back-link" data-nav="plan">← 返回修改食材與條件</button><span class="step-pill">${state.plans.length} 組推薦方案</span></div>${resultGroups}`
    : `<section class="card no-results"><div class="no-results-mark" aria-hidden="true">⌕</div><h3>目前條件找不到符合的兩道菜方案</h3><p>每道料理都需用到至少一項你選的食材。可檢查數量、偏好與時間條件後再試一次。</p>${reasonList}<div class="suggestion-row"><button class="secondary-button" data-nav="plan">修改食材與條件</button></div></section>`;
  const content = `<div class="page-intro"><div><span class="eyebrow">YOUR MEAL PLANS</span><h2>為你配好的兩道菜</h2><p>現有食材可做的方案優先顯示；需要補買的食材與數量會列在方案旁。</p></div><span class="step-pill">STEP 02 / 02</span></div>${resultContent}`;
  renderShell(content, "推薦結果", state.plans.length ? "選一組方案，查看食材總量與料理步驟" : "請調整輸入條件");
}

function renderDetail() {
  const plan = state.activePlan;
  if (!plan) { state.view = "results"; renderResults(); return; }
  const recipeCards = plan.recipes.map((recipe, index) => `
    <article class="recipe-card"><div class="recipe-card-head"><div><span class="plan-label">DISH 0${index + 1}</span><h4>${esc(recipe.emoji)} ${esc(recipe.name)}</h4><p>${esc(recipe.description)} · ${recipe.totalMinutes} 分鐘</p></div><button class="outline-button" data-swap="${esc(recipe.id)}">替換這道菜</button></div>
      <table class="ingredient-table"><thead><tr><th>食材</th><th>每份用量</th><th>總需求（${plan.servings} 人）</th></tr></thead><tbody>${recipe.ingredients.map((item) => `<tr><td>${esc(ingredientById(item.ingredientId)?.name || item.ingredientId)}${item.required === false ? " <span class='ingredient-meta'>可省略</span>" : ""}</td><td>${item.amount} ${esc(item.unit)}</td><td>${item.required === false ? "可省略" : `${(item.amount * plan.servings / recipe.baseServings).toLocaleString("zh-TW", { maximumFractionDigits: 3 })} ${esc(item.unit)}`}</td></tr>`).join("")}</tbody></table>
      <ol class="step-list">${recipe.steps.map((step) => `<li>${esc(step)}</li>`).join("")}</ol>
      ${state.swapFor === recipe.id ? renderSwapPanel(plan, recipe) : ""}
    </article>`).join("");
  const totalRows = plan.totals.map((item) => {
    const shortage = item.status === "missing" || item.status === "shortage";
    const amountInfo = item.available === null ? "數量未核算" : `現有 ${formatAmount(item.available)} ${esc(item.unit)}`;
    const buyInfo = shortage ? ` · 還需補買 ${formatAmount(item.toBuy)} ${esc(item.unit)}` : "";
    const statusText = shortage ? "需補買" : item.status === "user-confirmed" ? "你已確認備足" : "已核對";
    return `<div class="total-row"><strong>${esc(ingredientById(item.ingredientId)?.name || item.ingredientId)}</strong><span>兩道菜合計 ${formatAmount(item.needed)} ${esc(item.unit)} · ${amountInfo}${buyInfo}</span><span class="status-chip ${shortage || item.status === "user-confirmed" ? "caution" : ""}">${statusText}</span></div>`;
  }).join("");
  const content = `<div class="detail-head"><div><button class="back-link" data-nav="results">← 返回推薦結果</button><h2>兩道菜的料理與用量</h2><p>${plan.servings} 人份 · 估計 ${plan.timeMinutes} 分鐘內完成（以較長料理時間計）</p></div><span class="status-chip ${plan.hasUserConfirmedQuantities ? "caution" : ""}">${plan.hasUserConfirmedQuantities ? "含使用者確認的未知數量" : "必要食材已核算"}</span></div>
    <section class="card card-pad"><div class="detail-section"><h3>食材總需求</h3><div class="total-list">${totalRows}</div><p class="helper">數量比較使用食譜原始精度；只有單位可明確比較時才顯示核算結果。</p></div><div class="detail-section"><h3>料理步驟</h3>${recipeCards}</div><div class="detail-actions"><button class="primary-button" id="markComplete" ${plan.completed ? "disabled" : ""}>${plan.completed ? "已記錄完成 ✓" : "標記這餐已完成"}</button><button class="outline-button" data-nav="results">返回方案</button></div></section>`;
  renderShell(content, "料理詳情", "核對總量，再跟著步驟完成料理");
}

function renderSwapPanel(plan, recipe) {
  const other = plan.recipes.find((item) => item.id !== recipe.id);
  const options = replacementOptions(state.recipes, other, state.dislikedIds, state.timeLimit ? Number(state.timeLimit) : null, plan.servings, currentOptions().available, recipe.id);
  return `<div class="swap-panel"><strong>選擇可行替代料理</strong><p class="helper">替換後會重新核算所有食材總量；不符合條件的料理不會列出。</p><div class="swap-options">${options.length ? options.slice(0, 6).map((option) => { const replacement = option.recipes.find((item) => item.id !== other.id); return `<div class="swap-option"><div><strong>${esc(replacement.emoji)} ${esc(replacement.name)}</strong><span>${replacement.totalMinutes} 分鐘 · 總量符合</span></div><button class="secondary-button" data-choose-replacement="${esc(recipe.id)}|${esc(replacement.id)}">選擇</button></div>`; }).join("") : `<div class="empty-state">目前沒有符合條件的替代料理。請保留原方案或修改食材。</div>`}</div><button class="text-button" data-close-swap>取消</button></div>`;
}

function renderCustomRecipeForm() {
  if (!state.recipeFormOpen) return "";
  const draft = state.recipeDraft;
  const ingredientRows = draft.ingredients.map((item, index) => `<div class="custom-ingredient-row">
    <input class="input" data-recipe-name aria-label="第 ${index + 1} 項食材名稱" placeholder="食材名稱" value="${esc(item.name)}" />
    <input class="input" data-recipe-amount aria-label="第 ${index + 1} 項每份用量" type="number" min="0.01" step="any" placeholder="每份用量" value="${esc(item.amount)}" />
    <input class="input" data-recipe-unit aria-label="第 ${index + 1} 項單位" maxlength="12" placeholder="單位（如 g、個）" value="${esc(item.unit)}" />
    <button class="icon-button" type="button" data-remove-recipe-ingredient="${index}" aria-label="移除第 ${index + 1} 項食材">×</button>
  </div>`).join("");
  return `<div class="custom-recipe-editor" id="customRecipeForm"><div class="form-grid">
      <div class="field"><label for="customRecipeName">食譜名稱</label><input class="input" id="customRecipeName" maxlength="60" placeholder="例如：奶油蘑菇義大利麵" value="${esc(draft.name)}" /></div>
      <div class="field"><label for="customRecipeTime">製作時間（分鐘）</label><input class="input" id="customRecipeTime" type="number" min="1" step="1" placeholder="例如：20" value="${esc(draft.timeMinutes)}" /></div>
    </div>
    <div class="field custom-recipe-field"><span class="field-label">食材與每份用量</span><div class="custom-recipe-ingredients">${ingredientRows}</div><button class="outline-button" id="addRecipeIngredient" type="button">＋ 新增食材</button></div>
    <div class="field custom-recipe-field"><label for="customRecipeSteps">料理步驟</label><textarea class="input custom-recipe-steps" id="customRecipeSteps" rows="4" placeholder="每一行輸入一個步驟">${esc(draft.steps)}</textarea><p class="helper">每份用量會依用餐人數換算；步驟請逐行輸入。</p></div>
    <div class="settings-actions"><button class="primary-button" id="saveCustomRecipe" type="button">${state.editingRecipeId ? "儲存修改" : "儲存食譜"}</button><button class="outline-button" id="cancelCustomRecipe" type="button">取消</button></div>
  </div>`;
}

function renderSettings() {
  const options = state.catalog.filter((item) => !["oil", "soy", "water"].includes(item.id)).map((item) => `<label class="preference-pill"><input type="checkbox" value="${esc(item.id)}" data-setting-dislike ${state.dislikedIds.includes(item.id) ? "checked" : ""} /><span>${esc(item.name)}</span></label>`).join("");
  const history = state.history.length ? `<div class="history-list">${state.history.map((entry) => `<div class="history-row"><div><strong>${entry.names.map(esc).join(" ＋ ")}</strong><span>${entry.servings} 人份 · ${new Date(entry.completedAt).toLocaleDateString("zh-TW")}</span></div><span>已完成</span></div>`).join("")}</div>` : `<div class="empty-state">完成料理後，可在這裡查看最近五筆紀錄。紀錄只存在模擬帳戶的瀏覽器本機資料。</div>`;
  const accountType = authMode === "firebase" ? "Google 帳戶" : "模擬帳戶";
  const storageDescription = authMode === "firebase"
    ? "Google 身分由 Firebase Authentication 驗證；自訂食譜、偏好與完成紀錄按 UID 分開儲存在此瀏覽器，Firestore 尚未串接。"
    : "目前使用模擬 Google 帳戶；自訂食譜、偏好與完成紀錄按帳戶分開存在此瀏覽器。";
  const customRecipeList = state.customRecipes.length
    ? `<div class="custom-recipe-list">${state.customRecipes.map((recipe) => `<article class="custom-recipe-item"><div><strong>🍳 ${esc(recipe.name)}</strong><p>${recipe.totalMinutes} 分鐘 · ${recipe.ingredients.map((item) => `${esc(item.name)} ${formatAmount(item.amount)} ${esc(item.unit)}`).join("、")}</p></div><div class="custom-recipe-actions"><button class="outline-button" type="button" data-edit-recipe="${esc(recipe.id)}">編輯</button><button class="danger-button" type="button" data-delete-recipe="${esc(recipe.id)}">刪除</button></div></article>`).join("")}</div>`
    : `<div class="empty-state">建立個人食譜後，這些料理會依你填寫的食材與每份用量參與推薦。</div>`;
  const content = `<div class="page-intro"><div><span class="eyebrow">YOUR SPACE</span><h2>個人偏好與紀錄</h2><p>管理不吃的食材、建立個人食譜，並查看最近完成的料理。</p></div><span class="step-pill">${esc(state.user?.email || "Demo account")}</span></div><div class="settings-grid"><section class="card"><h3>不吃的食材</h3><p>套用於所有推薦與替換結果。首版不涵蓋過敏或醫療建議。</p><div class="preference-options">${options}</div><div class="settings-actions"><button class="primary-button" id="savePreferences">儲存偏好</button></div></section><section class="card"><h3>最近完成</h3><p>最多保留最近五筆料理紀錄。</p>${history}</section></div><section class="card custom-recipes-card"><div class="custom-recipes-heading"><div><h3>我的自訂食譜</h3><p>只屬於目前登入帳戶，並會和已確認食譜一起參與推薦。</p></div><button class="secondary-button" id="createCustomRecipe" type="button">＋ 新增食譜</button></div>${customRecipeList}${renderCustomRecipeForm()}</section><div class="settings-grid" style="margin-top:1rem"><section class="card"><h3>資料與帳戶</h3><p>${storageDescription}</p><div class="privacy-callout">目前登入：${accountType} <strong>${esc(state.user?.email)}</strong><br>此裝置的本機資料會在清除偏好及紀錄或瀏覽器資料後移除。</div></section><section class="card"><h3>清除個人資料</h3><p>移除此瀏覽器保存的不吃食材偏好、完成紀錄與自訂食譜。</p><button class="danger-button" id="clearPersonalData">清除偏好、紀錄與食譜</button></section></div>`;
  renderShell(content, "個人偏好與紀錄", "管理你的偏好並查看最近完成的料理");
}

function render() {
  if (!state.user) return renderLogin();
  if (state.view === "results") return renderResults();
  if (state.view === "detail") return renderDetail();
  if (state.view === "settings") return renderSettings();
  return renderPlan();
}

function addIngredient(value) {
  let item = findIngredient(value);
  if (!item) {
    const name = String(value ?? "").trim();
    if (name.length < 2) { notify("請輸入至少兩個字的食材名稱。"); return false; }
    item = state.catalog.find((entry) => entry.name.toLocaleLowerCase("zh-TW") === name.toLocaleLowerCase("zh-TW"));
    if (!item) {
      item = { id: `custom-${Date.now()}`, name, unit: "g", aliases: [], quick: false, custom: true };
      state.catalog.push(item);
    }
  }
  if (state.ingredients.some((entry) => entry.ingredientId === item.id || (item.custom && ingredientById(entry.ingredientId)?.name === item.name))) { notify(`${item.name}已在食材清單中。`); return false; }
  state.ingredients.push({ ingredientId: item.id, amount: "", unit: item.unit, confirmed: false });
  state.error = "";
  render();
  return true;
}

function availableOptions() { return currentOptions(); }
function generateRecommendations() {
  const servings = Number(document.querySelector("#servings")?.value ?? state.servings);
  if (!Number.isInteger(servings) || servings < 1) { setPlanError("用餐人數請輸入 1 以上的整數。"); return; }
  if (!state.ingredients.length) { setPlanError("請先加入至少一項現有食材。"); return; }
  state.servings = servings;
  state.timeLimit = document.querySelector("#timeLimit")?.value ?? state.timeLimit;
  const unknown = state.ingredients.filter((item) => item.amount === "" && !item.confirmed);
  if (unknown.length) { setPlanError(`請補上 ${unknown.map((item) => ingredientById(item.ingredientId)?.name).join("、")} 的數量，或勾選「我已確認手邊足夠」。`); document.querySelector(`[data-confirm="${unknown[0].ingredientId}"]`)?.focus(); return; }
  const invalid = state.ingredients.find((item) => item.amount !== "" && (!Number.isFinite(Number(item.amount)) || Number(item.amount) <= 0));
  if (invalid) { setPlanError(`${ingredientById(invalid.ingredientId)?.name}的數量必須大於 0。`); document.querySelector(`[data-amount="${invalid.ingredientId}"]`)?.focus(); return; }
  state.loading = true; state.error = ""; state.view = "plan"; render();
  setTimeout(() => {
    state.recipes = [...state.baseRecipes, ...state.customRecipes];
    state.plans = findPlans(state.recipes, availableOptions(), 2);
    state.noResultReasons = state.plans.length ? [] : diagnoseNoResult(state.recipes, availableOptions());
    state.lastQuery = { servings: state.servings, timeLimit: state.timeLimit, ingredients: structuredClone(state.ingredients) };
    state.loading = false; state.view = "results"; render();
  }, 220);
}
function setPlanError(message) {
  state.error = message;
  const box = document.querySelector("#planError");
  if (box) { box.textContent = message; box.classList.add("show"); }
  else render();
}
async function persistPreferences() {
  await mockDataService.savePreferences(userKey(), { dislikedIngredientIds: state.dislikedIds });
  notify("不吃食材偏好已儲存。");
}
function openPlan(planId) {
  state.activePlan = state.plans.find((plan) => plan.id === planId) ?? null;
  state.view = "detail"; state.swapFor = null; render();
}

function readCustomRecipeDraft() {
  return {
    name: document.querySelector("#customRecipeName")?.value ?? state.recipeDraft.name,
    timeMinutes: document.querySelector("#customRecipeTime")?.value ?? state.recipeDraft.timeMinutes,
    steps: document.querySelector("#customRecipeSteps")?.value ?? state.recipeDraft.steps,
    ingredients: [...document.querySelectorAll(".custom-ingredient-row")].map((row) => ({
      name: row.querySelector("[data-recipe-name]")?.value ?? "",
      amount: row.querySelector("[data-recipe-amount]")?.value ?? "",
      unit: row.querySelector("[data-recipe-unit]")?.value ?? "",
    })),
  };
}

async function saveCustomRecipeFromForm() {
  const draft = readCustomRecipeDraft();
  const name = draft.name.trim();
  const timeMinutes = Number(draft.timeMinutes);
  const steps = draft.steps.split(/\r?\n/).map((step) => step.trim()).filter(Boolean);
  const enteredRows = draft.ingredients.filter((item) => item.name.trim() || item.amount || item.unit.trim());
  if (!name) { notify("請填寫食譜名稱。"); return; }
  if (!Number.isInteger(timeMinutes) || timeMinutes < 1) { notify("製作時間請填寫 1 分鐘以上的整數。"); return; }
  if (!enteredRows.length) { notify("請至少新增一項食材及每份用量。"); return; }
  if (enteredRows.some((item) => !item.name.trim() || !Number.isFinite(Number(item.amount)) || Number(item.amount) <= 0)) {
    notify("每項食材都需要名稱及大於 0 的每份用量。"); return;
  }
  if (!steps.length) { notify("請至少填寫一個料理步驟。"); return; }

  const recipeIngredients = enteredRows.map((item) => {
    const ingredientName = item.name.trim();
    const existing = findIngredient(ingredientName)
      || state.catalog.find((entry) => entry.name.toLocaleLowerCase("zh-TW") === ingredientName.toLocaleLowerCase("zh-TW"));
    const id = existing?.id ?? `custom-${encodeURIComponent(ingredientName.toLocaleLowerCase("zh-TW"))}`;
    const ingredient = existing ?? { id, name: ingredientName, unit: item.unit.trim() || "g", aliases: [], quick: false, custom: true };
    if (!existing) state.catalog.push(ingredient);
    const unit = item.unit.trim() || ingredient.unit || "g";
    return { ingredientId: ingredient.id, name: ingredient.name, amount: Number(item.amount), unit, required: true };
  });
  const previous = state.customRecipes.find((recipe) => recipe.id === state.editingRecipeId);
  const recipe = {
    id: state.editingRecipeId || (crypto.randomUUID?.() ?? `custom-recipe-${Date.now()}`),
    name, emoji: "🍳", prepMinutes: 0, cookMinutes: timeMinutes, totalMinutes: timeMinutes,
    baseServings: 1, status: "user-created", description: "你的個人食譜",
    ingredients: recipeIngredients, steps,
    createdAt: previous?.createdAt ?? new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
  try {
    await mockDataService.saveCustomRecipe(userKey(), recipe);
    const index = state.customRecipes.findIndex((entry) => entry.id === recipe.id);
    if (index < 0) state.customRecipes.unshift(recipe);
    else state.customRecipes[index] = recipe;
    state.recipes = [...state.baseRecipes, ...state.customRecipes];
    state.recipeFormOpen = false; state.editingRecipeId = null; state.recipeDraft = emptyRecipeDraft();
    render(); notify(previous ? "自訂食譜已更新，會用於後續推薦。" : "自訂食譜已儲存，會用於後續推薦。");
  } catch {
    notify("食譜儲存失敗，請確認瀏覽器允許本機儲存後重試。");
  }
}

app.addEventListener("click", async (event) => {
  const target = event.target.closest("button");
  if (!target) return;
  if (target.id === "googleLogin") {
    state.loading = true; state.error = ""; render();
    try {
      state.user = await authService.signInWithGoogle();
      await loadUserData(userKey());
      state.loading = false; state.view = "plan"; render(); notify(authMode === "demo" ? "已進入模擬帳戶。" : "Google 登入成功。");
    } catch (error) { state.loading = false; state.error = describeAuthError(error); render(); }
    return;
  }
  if (target.id === "signOut") {
    try {
      await authService.signOut();
      state.user = null; state.ingredients = []; state.plans = []; state.activePlan = null; state.recipeFormOpen = false; clearUserDataFromView(); state.view = "plan"; render();
    } catch (error) { notify(describeAuthError(error)); }
    return;
  }
  if (target.dataset.nav) { state.view = target.dataset.nav; state.error = ""; render(); return; }
  if (target.dataset.quickAdd) { addIngredient(target.dataset.quickAdd); return; }
  if (target.id === "addIngredient") {
    const input = document.querySelector("#ingredientSearch");
    if (addIngredient(input.value)) input.value = "";
    return;
  }
  if (target.id === "getRecommendations") { generateRecommendations(); return; }
  if (target.dataset.openPlan) { openPlan(target.dataset.openPlan); return; }
  if (target.dataset.remove) { state.ingredients = state.ingredients.filter((item) => item.ingredientId !== target.dataset.remove); render(); return; }
  if (target.dataset.swap) { state.swapFor = target.dataset.swap; render(); return; }
  if (target.dataset.closeSwap !== undefined) { state.swapFor = null; render(); return; }
  if (target.dataset.chooseReplacement) {
    const [replacedId, replacementId] = target.dataset.chooseReplacement.split("|");
    const fixed = state.activePlan.recipes.find((item) => item.id !== replacedId);
    const replacement = recipeById(replacementId);
    const result = evaluatePair(fixed, replacement, currentOptions());
    if (!result.ok) { notify("替換後不符合條件，原方案已保留。"); return; }
    state.activePlan = { ...result.plan, completed: false };
    state.plans = state.plans.map((plan) => plan.id === result.plan.id ? state.activePlan : plan);
    state.swapFor = null; render(); notify("已替換料理並重新核對食材總量。"); return;
  }
  if (target.id === "markComplete") {
    state.activePlan.completed = true;
    state.history = await mockDataService.addCompletedPlan(userKey(), state.activePlan);
    render(); notify("已加入最近完成紀錄。"); return;
  }
  if (target.id === "savePreferences") { await persistPreferences(); return; }
  if (target.id === "createCustomRecipe") {
    state.recipeDraft = emptyRecipeDraft(); state.editingRecipeId = null; state.recipeFormOpen = true; render();
    document.querySelector("#customRecipeName")?.focus(); return;
  }
  if (target.id === "cancelCustomRecipe") {
    state.recipeFormOpen = false; state.editingRecipeId = null; state.recipeDraft = emptyRecipeDraft(); render(); return;
  }
  if (target.id === "addRecipeIngredient") {
    state.recipeDraft = readCustomRecipeDraft();
    state.recipeDraft.ingredients.push({ name: "", amount: "", unit: "" });
    render(); document.querySelector(".custom-ingredient-row:last-child [data-recipe-name]")?.focus(); return;
  }
  if (target.dataset.removeRecipeIngredient !== undefined) {
    state.recipeDraft = readCustomRecipeDraft();
    state.recipeDraft.ingredients.splice(Number(target.dataset.removeRecipeIngredient), 1);
    if (!state.recipeDraft.ingredients.length) state.recipeDraft.ingredients.push({ name: "", amount: "", unit: "" });
    render(); return;
  }
  if (target.id === "saveCustomRecipe") { await saveCustomRecipeFromForm(); return; }
  if (target.dataset.editRecipe) {
    const recipe = state.customRecipes.find((entry) => entry.id === target.dataset.editRecipe);
    if (!recipe) return;
    state.editingRecipeId = recipe.id; state.recipeFormOpen = true;
    state.recipeDraft = { name: recipe.name, timeMinutes: String(recipe.totalMinutes), ingredients: recipe.ingredients.map((item) => ({ name: item.name || ingredientById(item.ingredientId)?.name || "", amount: String(item.amount), unit: item.unit })), steps: recipe.steps.join("\n") };
    render(); document.querySelector("#customRecipeName")?.focus(); return;
  }
  if (target.dataset.deleteRecipe) {
    const recipe = state.customRecipes.find((entry) => entry.id === target.dataset.deleteRecipe);
    if (!recipe || !window.confirm(`刪除自訂食譜「${recipe.name}」？`)) return;
    await mockDataService.deleteCustomRecipe(userKey(), recipe.id);
    state.customRecipes = state.customRecipes.filter((entry) => entry.id !== recipe.id);
    state.recipes = [...state.baseRecipes, ...state.customRecipes];
    render(); notify("自訂食譜已刪除。"); return;
  }
  if (target.id === "clearPersonalData") {
    if (!window.confirm("確定清除此瀏覽器保存的不吃食材偏好、完成紀錄與自訂食譜嗎？")) return;
    await mockDataService.clearPersonalData(userKey()); await loadUserData(userKey()); state.recipeFormOpen = false; state.editingRecipeId = null; state.recipeDraft = emptyRecipeDraft(); render(); notify("偏好、紀錄與自訂食譜已清除。");
  }
});

app.addEventListener("change", async (event) => {
  const target = event.target;
  if (target.matches("[data-amount]")) {
    const item = state.ingredients.find((entry) => entry.ingredientId === target.dataset.amount);
    if (item) { item.amount = target.value; item.confirmed = false; render(); }
    return;
  }
  if (target.matches("[data-unit]")) {
    const item = state.ingredients.find((entry) => entry.ingredientId === target.dataset.unit);
    if (item) { item.unit = target.value; item.confirmed = false; }
    return;
  }
  if (target.matches("[data-confirm]")) {
    const item = state.ingredients.find((entry) => entry.ingredientId === target.dataset.confirm);
    if (item) { item.confirmed = target.checked; if (target.checked) item.amount = ""; render(); }
    return;
  }
  if (target.matches("[data-dislike]")) {
    state.dislikedIds = [...document.querySelectorAll("[data-dislike]:checked")].map((input) => input.value);
    await mockDataService.savePreferences(userKey(), { dislikedIngredientIds: state.dislikedIds });
    return;
  }
  if (target.matches("[data-setting-dislike]")) {
    state.dislikedIds = [...document.querySelectorAll("[data-setting-dislike]:checked")].map((input) => input.value);
    await mockDataService.savePreferences(userKey(), { dislikedIngredientIds: state.dislikedIds });
    return;
  }
});

app.addEventListener("input", (event) => {
  const target = event.target;
  if (target.closest("#customRecipeForm")) { state.recipeDraft = readCustomRecipeDraft(); return; }
  if (target.matches("[data-amount]")) {
    const item = state.ingredients.find((entry) => entry.ingredientId === target.dataset.amount);
    if (item) { item.amount = target.value; item.confirmed = false; }
  }
  if (target.id === "servings") state.servings = target.value;
});

async function initialize() {
  const [catalog, recipes] = await Promise.all([mockDataService.listIngredients(), mockDataService.listRecipes()]);
  state.baseCatalog = catalog;
  state.baseRecipes = recipes;
  state.catalog = structuredClone(catalog);
  state.recipes = [...recipes];
  let initialStateResolved = false;
  await new Promise((resolve) => {
    authService.onAuthStateChanged(async (user) => {
      state.user = user;
      if (user) await loadUserData(user.uid);
      else clearUserDataFromView();
      render();
      if (!initialStateResolved) { initialStateResolved = true; resolve(); }
    }, (error) => {
      state.error = describeAuthError(error);
      render();
      if (!initialStateResolved) { initialStateResolved = true; resolve(); }
    }).catch((error) => {
      state.error = describeAuthError(error);
      render();
      if (!initialStateResolved) { initialStateResolved = true; resolve(); }
    });
  });
}

initialize().catch(() => { state.error = "載入頁面資料時發生問題，請重新整理頁面。"; render(); });
