# SmartMeal 前端展示版

依《SmartMeal 最終系統規格書》完成的 HTML、CSS、JavaScript 前端。登入、食譜資料及個人資料目前使用模擬服務；尚未串接 Firebase 或外部 AI API。

## 開啟方式

直接以本機 HTTP server 提供 `docs/` 目錄，例如：

```powershell
python -m http.server 8000 --directory docs
```

再開啟 `http://localhost:8000`。請勿直接以 `file://` 開啟，因為前端使用 JavaScript ES modules。

## GitHub Pages

網站本體位於 `docs/`，可由 `.github/workflows/pages.yml` 部署到 GitHub Pages。將程式推送至 `main` 後，GitHub Actions 會部署 `docs/` 內的完整 HTML、CSS、JavaScript、模擬食譜與操作流程；截圖與測試中間檔不會部署。

## 前端模組

- `docs/index.html`、`docs/css/styles.css`：頁面框架與 RWD 樣式。
- `docs/js/app.js`：畫面、操作事件及流程狀態。
- `docs/js/recommendationEngine.js`：純函式推薦、份量縮放與跨料理總量核算。
- `docs/js/mockServices.js`：模擬登入、Firestore 存取介面；後續可替換為 Firebase adapter。
- `docs/js/mockData.js`：模擬食材目錄與 20 筆展示食譜。

推薦時每道菜至少使用一項已選食材。可直接製作的方案優先顯示；符合條件但缺少必要食材的方案也會列出，每組最多缺 3 種，顯示跨兩道菜合併後的購買量。已選食材數量不足時顯示補足差額，可省略調味料不計入缺料種類。版本 1.1 的完整規格見 `spec/SmartMeal_最終系統規格書_v1.1.docx` 與 PDF。

登入按鈕會建立固定展示帳戶。模擬偏好與完成紀錄存在瀏覽器 `localStorage`，不會送往 Google 或 Firebase。

## 功能測試

```powershell
npm test
```

測試涵蓋份量換算、共享食材加總、缺料種類上限、補買數量差額、可直接製作方案排序、未知數量確認、不吃食材及料理時間條件。

## 後續 Firebase 接點

正式串接時以 Firebase Authentication 替換 `mockAuthService`，以 Firestore adapter 替換 `mockDataService`。推薦引擎不依賴 DOM 或服務實作，可沿用；個人文件需依登入 UID 套用 Firestore Security Rules。
