export const ingredientCatalog = [
  { id: "egg", name: "雞蛋", unit: "個", aliases: ["蛋"], quick: true },
  { id: "tomato", name: "番茄", unit: "g", aliases: ["蕃茄"], quick: true },
  { id: "rice", name: "白飯", unit: "g", aliases: ["飯", "米飯"], quick: true },
  { id: "tofu", name: "板豆腐", unit: "g", aliases: ["豆腐"], quick: true },
  { id: "cabbage", name: "高麗菜", unit: "g", aliases: ["包心菜"], quick: true },
  { id: "chicken", name: "雞胸肉", unit: "g", aliases: ["雞肉"], quick: true },
  { id: "onion", name: "洋蔥", unit: "g", aliases: [], quick: true },
  { id: "mushroom", name: "香菇", unit: "g", aliases: ["菇類", "香菇"], quick: true },
  { id: "carrot", name: "紅蘿蔔", unit: "g", aliases: ["胡蘿蔔"], quick: true },
  { id: "corn", name: "玉米粒", unit: "g", aliases: ["玉米"], quick: true },
  { id: "potato", name: "馬鈴薯", unit: "g", aliases: ["洋芋"], quick: true },
  { id: "spinach", name: "菠菜", unit: "g", aliases: [], quick: true },
  { id: "pork", name: "豬肉片", unit: "g", aliases: ["豬肉"], quick: true },
  { id: "noodles", name: "熟麵條", unit: "g", aliases: ["麵條", "麵"], quick: true },
  { id: "bread", name: "吐司", unit: "片", aliases: ["麵包"], quick: true },
  { id: "broccoli", name: "青花菜", unit: "g", aliases: ["花椰菜"], quick: false },
  { id: "greenOnion", name: "青蔥", unit: "g", aliases: ["蔥"], quick: false },
  { id: "garlic", name: "蒜頭", unit: "g", aliases: ["大蒜"], quick: false },
  { id: "oil", name: "食用油", unit: "ml", aliases: ["油"], quick: false },
  { id: "soy", name: "醬油", unit: "ml", aliases: [], quick: false },
  { id: "water", name: "水", unit: "ml", aliases: [], quick: false },
];

const recipe = (id, name, emoji, prepMinutes, cookMinutes, ingredients, steps, description) => ({
  id, name, emoji, prepMinutes, cookMinutes, baseServings: 1,
  totalMinutes: prepMinutes + cookMinutes, status: "verified",
  description, ingredients: ingredients.map(([ingredientId, amount, unit, required = true]) => ({ ingredientId, amount, unit, required })),
  steps,
});

export const recipes = [
  recipe("tomato-egg", "番茄炒蛋", "🍅", 5, 8, [["egg", 2, "個"], ["tomato", 150, "g"], ["oil", 5, "ml", false]], ["番茄洗淨切塊，雞蛋打散。", "熱鍋加入少量油，先將蛋炒至半熟後盛起。", "番茄炒軟後放回雞蛋，拌炒至熟。"], "酸甜番茄搭配滑嫩雞蛋，快速完成家常菜。"),
  recipe("cabbage-fried-rice", "高麗菜蛋炒飯", "🍚", 6, 8, [["rice", 220, "g"], ["egg", 1, "個"], ["cabbage", 80, "g"], ["carrot", 30, "g"], ["oil", 5, "ml", false]], ["高麗菜與紅蘿蔔切細，雞蛋打散。", "炒熟蛋液後加入蔬菜拌炒。", "加入白飯壓散，拌炒均勻即可。"], "善用隔夜白飯的一人份炒飯。"),
  recipe("pan-chicken", "香煎雞胸肉", "🍗", 5, 12, [["chicken", 150, "g"], ["garlic", 5, "g", false], ["oil", 5, "ml", false]], ["雞胸肉擦乾，兩面簡單調味。", "平底鍋加熱後煎至兩面上色。", "確認中心熟透後切片盛盤。"], "少步驟完成的雞胸主菜。"),
  recipe("tofu-vegetable", "豆腐蔬菜煎", "🥢", 6, 10, [["tofu", 180, "g"], ["egg", 1, "個"], ["cabbage", 60, "g"], ["oil", 5, "ml", false]], ["豆腐壓除多餘水分並切塊，高麗菜切絲。", "蛋液裹住豆腐，放入平底鍋煎至定型。", "加入高麗菜略炒至熟。"], "豆腐與蔬菜組成簡單的一人份料理。"),
  recipe("mushroom-egg", "香菇炒蛋", "🍄", 4, 7, [["egg", 2, "個"], ["mushroom", 100, "g"], ["onion", 30, "g"], ["oil", 5, "ml", false]], ["香菇及洋蔥切片，雞蛋打散。", "先炒香洋蔥與香菇。", "倒入蛋液炒至凝固即可。"], "香菇鮮味搭配雞蛋，備料簡單。"),
  recipe("tomato-tofu", "番茄豆腐煮", "🍅", 5, 10, [["tomato", 120, "g"], ["tofu", 160, "g"], ["onion", 30, "g"]], ["番茄切塊、洋蔥切絲、豆腐切塊。", "洋蔥與番茄加少量水煮軟。", "放入豆腐小火煮至入味。"], "清爽的番茄與豆腐組合。"),
  recipe("chicken-cabbage", "雞肉高麗菜炒", "🥬", 6, 10, [["chicken", 100, "g"], ["cabbage", 120, "g"], ["carrot", 30, "g"], ["oil", 5, "ml", false]], ["雞肉切片，高麗菜與紅蘿蔔切適口大小。", "先將雞肉炒至變色。", "加入蔬菜拌炒至熟。"], "雞肉與高麗菜同鍋快炒。"),
  recipe("corn-fried-rice", "玉米蛋炒飯", "🌽", 5, 8, [["rice", 220, "g"], ["egg", 1, "個"], ["corn", 60, "g"], ["greenOnion", 10, "g", false], ["oil", 5, "ml", false]], ["雞蛋打散，青蔥切末。", "炒熟蛋液後加入玉米粒。", "加入白飯拌炒均勻，可撒上青蔥。"], "玉米增加口感的一人份炒飯。"),
  recipe("potato-omelet", "馬鈴薯蛋餅", "🥔", 7, 12, [["potato", 140, "g"], ["egg", 2, "個"], ["onion", 20, "g"], ["oil", 5, "ml", false]], ["馬鈴薯切薄片，洋蔥切絲。", "將馬鈴薯與洋蔥煎至軟。", "倒入蛋液，兩面煎熟。"], "用馬鈴薯與雞蛋做成飽足主食。"),
  recipe("tofu-mushroom", "香菇豆腐煮", "🍲", 5, 10, [["tofu", 150, "g"], ["mushroom", 80, "g"], ["soy", 8, "ml", false], ["water", 120, "ml", false]], ["香菇切片、豆腐切塊。", "加入少量水煮滾後放入香菇。", "加入豆腐與醬油，小火煮至入味。"], "溫和簡單的香菇豆腐料理。"),
  recipe("chicken-rice-bowl", "洋蔥雞肉飯", "🍛", 5, 12, [["rice", 220, "g"], ["chicken", 100, "g"], ["onion", 50, "g"], ["soy", 8, "ml", false]], ["洋蔥切絲，雞肉切片。", "洋蔥與雞肉炒熟。", "放在熱白飯上即可。"], "白飯搭配洋蔥雞肉，作為完整一餐。"),
  recipe("pork-cabbage", "高麗菜炒豬肉", "🥬", 5, 10, [["pork", 120, "g"], ["cabbage", 120, "g"], ["greenOnion", 10, "g"], ["garlic", 4, "g", false], ["oil", 5, "ml", false]], ["豬肉與高麗菜切適口大小，青蔥切段。", "先炒豬肉至變色。", "加入高麗菜與青蔥拌炒至熟。"], "以高麗菜搭配豬肉與青蔥的快速主菜。"),
  recipe("spinach-soup", "菠菜蛋花湯", "🥣", 4, 7, [["spinach", 80, "g"], ["egg", 1, "個"], ["water", 250, "ml", false]], ["菠菜洗淨切段，雞蛋打散。", "水煮滾後放入菠菜。", "轉小火淋入蛋液，凝固後關火。"], "清爽的菠菜蛋花湯。"),
  recipe("mushroom-tofu-soup", "香菇豆腐湯", "🍲", 5, 9, [["mushroom", 80, "g"], ["tofu", 100, "g"], ["water", 280, "ml", false]], ["香菇切片、豆腐切塊。", "水煮滾後放入香菇。", "加入豆腐煮熟，以少量調味料調味。"], "香菇與豆腐組成簡單湯品。"),
  recipe("toast-egg", "吐司煎蛋", "🍳", 2, 6, [["bread", 2, "片"], ["egg", 1, "個"], ["oil", 3, "ml", false]], ["雞蛋打散。", "將蛋液煎熟，吐司烘熱。", "搭配盛盤。"], "適合簡單早餐或輕食的一人份料理。"),
  recipe("corn-egg", "玉米炒蛋", "🌽", 3, 6, [["corn", 80, "g"], ["egg", 2, "個"], ["oil", 4, "ml", false]], ["雞蛋打散。", "玉米粒入鍋稍微加熱。", "加入蛋液拌炒至熟。"], "玉米與雞蛋的簡單配菜。"),
  recipe("chicken-tomato", "番茄雞肉煮", "🍅", 5, 12, [["chicken", 100, "g"], ["tomato", 100, "g"], ["onion", 20, "g"]], ["雞肉切片，番茄與洋蔥切塊。", "洋蔥與雞肉炒熟。", "加入番茄及少量水煮至軟。"], "番茄自然酸甜搭配雞肉。"),
  recipe("potato-tofu", "馬鈴薯豆腐燒", "🥔", 6, 14, [["potato", 100, "g"], ["tofu", 100, "g"], ["carrot", 30, "g"]], ["馬鈴薯、紅蘿蔔與豆腐切塊。", "馬鈴薯與紅蘿蔔加水燉煮。", "放入豆腐煮至食材熟軟。"], "以常見食材製作的簡單燉煮料理。"),
  recipe("scallion-egg", "蔥花煎蛋", "🥚", 3, 6, [["egg", 2, "個"], ["greenOnion", 12, "g"], ["oil", 4, "ml", false]], ["青蔥切末，雞蛋打散。", "將青蔥拌入蛋液。", "入鍋煎至兩面熟透。"], "青蔥增添香氣的家常煎蛋。"),
  recipe("vegetable-noodles", "高麗菜炒麵", "🍜", 5, 10, [["noodles", 180, "g"], ["cabbage", 60, "g"], ["carrot", 25, "g"], ["soy", 8, "ml", false], ["oil", 5, "ml", false]], ["高麗菜及紅蘿蔔切絲。", "蔬菜炒軟後加入熟麵條。", "加入少量醬油拌炒均勻。"], "以熟麵條和蔬菜完成的一人份料理。"),
  recipe("broccoli-egg", "青花菜炒蛋", "🥦", 5, 8, [["broccoli", 100, "g"], ["egg", 1, "個"], ["oil", 4, "ml", false]], ["青花菜切小朵並汆燙至半熟。", "炒熟蛋液後加入青花菜。", "拌炒均勻即可。"], "青花菜搭配雞蛋的快速料理。"),
];

export const commonIngredientIds = ingredientCatalog.filter((x) => x.quick).map((x) => x.id);
export const findIngredient = (value) => {
  const query = String(value ?? "").trim().toLocaleLowerCase("zh-TW");
  return ingredientCatalog.find((item) => [item.id, item.name, ...item.aliases].some((label) => label.toLocaleLowerCase("zh-TW") === query)) ?? null;
};
