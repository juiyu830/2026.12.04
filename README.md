# SmartMeal 前端展示版

依《SmartMeal 最終系統規格書》完成的 HTML、CSS、JavaScript 前端。Google 登入已接上 Firebase Authentication；食譜與個人資料目前使用模擬服務，Firestore 尚未串接。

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
- `docs/js/authService.js`：Firebase Authentication Google 登入、登入狀態與登出；僅在 localhost 加入 `?demo=1` 可啟用展示登入。
- `docs/js/firebaseConfig.js`：Firebase Web App 公開設定值。
- `docs/js/mockServices.js`：模擬食譜、個人資料與帳戶專屬自訂食譜存取。
- `docs/js/mockData.js`：本機食材目錄、別名與 42 筆展示食譜。

推薦時每道菜至少使用一項已選食材。可直接製作的方案優先顯示；缺少必要食材的方案也會列出，並合併計算兩道菜的補買數量。已選食材數量不足時顯示補足差額，可省略調味料不計入缺料種類。版本 1.1 的完整規格見 `spec/SmartMeal_最終系統規格書_v1.1.docx` 與 PDF。

正式模式使用 Firebase Authentication Google Provider；設定尚未完成時登入按鈕會停用，避免誤顯示登入成功。展示模式只可在 localhost 使用 `?demo=1` 開啟，正式網站會忽略此參數並使用 Firebase 登入。偏好、完成紀錄與自訂食譜目前按登入 UID 存在瀏覽器 `localStorage`，尚未同步至 Firestore。

使用者可在「偏好與紀錄」建立、編輯及刪除個人食譜；食譜需填名稱、每份食材用量、製作時間和步驟，並納入兩道菜推薦、替換、份量換算及缺料核算。個人食譜只供該帳戶使用。

食譜推薦完全使用隨網站提供的本機資料，不呼叫 AI 食譜服務。清單外食材可在個人偏好中建立對應食譜，之後即可參與推薦；推薦引擎會合併列出所有必要缺料。

## Firebase Authentication 設定

1. 在 Firebase Console 建立 Web App，將 `apiKey`、`authDomain`、`projectId`、`appId` 填入 `docs/js/firebaseConfig.js`。這些 Web 設定值會隨前端公開；不可放入服務帳戶金鑰或 Admin SDK 私鑰。
2. 在 Authentication > Sign-in method 啟用 Google Provider，並設定支援電子郵件。
3. 在 Authentication > Settings > Authorized domains 加入本機測試的 `localhost` 與正式網域 `juiyu830.github.io`（不含協定、路徑或連接埠）。
4. 推送變更至 GitHub Pages 部署後，以正式網址測試 Google 登入及登出。

## 功能測試

```powershell
npm test
```

測試涵蓋份量換算、共享食材加總、跨料理缺料合併、補買數量差額、可直接製作方案排序、未知數量確認、不吃食材及料理時間條件。

## 後續 Firebase 接點

目前只有 Firebase Authentication 已串接。下一階段以 Firestore adapter 替換 `mockDataService`；個人文件需依登入 UID 套用 Firestore Security Rules。
