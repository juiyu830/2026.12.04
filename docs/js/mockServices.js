import { ingredientCatalog, recipes } from "./mockData.js";

const pause = (ms = 160) => new Promise((resolve) => setTimeout(resolve, ms));
const clone = (value) => structuredClone(value);
const keyFor = (uid, suffix) => `smartmeal.demo.${uid}.${suffix}`;

export const mockAuthService = {
  async signInWithGoogle() {
    await pause(420);
    const user = { uid: "demo-student-01", displayName: "小安", email: "demo.student@example.test", provider: "Google（模擬）" };
    localStorage.setItem("smartmeal.demo.auth", JSON.stringify(user));
    return clone(user);
  },
  getCurrentUser() {
    try { return JSON.parse(localStorage.getItem("smartmeal.demo.auth") || "null"); }
    catch { return null; }
  },
  async signOut() {
    await pause(100);
    localStorage.removeItem("smartmeal.demo.auth");
  },
};

export const mockDataService = {
  async listRecipes() { await pause(180); return clone(recipes.filter((x) => x.status === "verified")); },
  async listIngredients() { await pause(80); return clone(ingredientCatalog); },
  async getPreferences(uid) {
    await pause(100);
    try { return JSON.parse(localStorage.getItem(keyFor(uid, "preferences")) || "{}"); }
    catch { return {}; }
  },
  async savePreferences(uid, preferences) {
    await pause(100);
    localStorage.setItem(keyFor(uid, "preferences"), JSON.stringify(clone(preferences)));
    return clone(preferences);
  },
  async getHistory(uid) {
    await pause(100);
    try { return JSON.parse(localStorage.getItem(keyFor(uid, "history")) || "[]"); }
    catch { return []; }
  },
  async addCompletedPlan(uid, plan) {
    await pause(120);
    const history = await this.getHistory(uid);
    const entry = {
      id: `history-${Date.now()}`,
      recipeIds: plan.recipes.map((item) => item.id),
      names: plan.recipes.map((item) => item.name),
      servings: plan.servings,
      completedAt: new Date().toISOString(),
    };
    const next = [entry, ...history].slice(0, 5);
    localStorage.setItem(keyFor(uid, "history"), JSON.stringify(next));
    return clone(next);
  },
  async clearPersonalData(uid) {
    await pause(120);
    localStorage.removeItem(keyFor(uid, "preferences"));
    localStorage.removeItem(keyFor(uid, "history"));
    return true;
  },
};
