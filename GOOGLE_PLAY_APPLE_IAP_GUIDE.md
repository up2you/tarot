# Aetheris Tarot 歐美雙商店上架與 RevenueCat 內購對接手冊

本專案已完整內建 **Google Play Billing + Apple App Store IAP（透過 RevenueCat）** 與 **全球多幣別後台對帳（USD / EUR / GBP / TWD…）**，只需完成以下 4 個後台配置步驟即可正式全球收款。

---

## 一、在 Google Play Console & App Store Connect 建立標準商品 ID

請在兩個商店後台建立 **完全一致** 的 Product ID（建議歐美基準美金定價如下，商店會自動換算 170+ 國幣別與代繳稅金）：

| 站內方案 | 商店商品 ID（Product ID） | 商品類型 | 建議台幣定價（綠界） | 建議美金定價（雙商店） |
|---|---|---|---|---|
| 5 次 AI 解讀點數（破冰輕量包） | `aetheris_credits_5` | 消耗型（Consumable） | NT$ 79 | US$ 2.99 |
| VIP 月費（標準訂閱） | `aetheris_vip_monthly` | 自動續訂訂閱（1 個月） | NT$ 199 / 月 | US$ 6.99 / 月 |
| VIP 年費（🌟 主打最受歡迎・省 50%） | `aetheris_vip_yearly` | 自動續訂訂閱（1 年） | NT$ 1,190 / 年 | US$ 39.99 / 年 |
| 終身 VIP 典藏版（一次買斷） | `aetheris_vip_lifetime` | 一次性非消耗型（Non-Consumable） | NT$ 2,990 | US$ 89.99 |
| 付費牌面風格（獨立收藏品項） | `aetheris_style_<style_key>` | 一次性非消耗型（Non-Consumable） | NT$ 60 ~ 190 | US$ 2.99 ~ 5.99 |

> 註：舊版 `aetheris_credits_10` 與 `aetheris_credits_20` 已於資料庫下架（避免與月費價格倒掛），無須在商店後台新建。

> 💡 **省 15% 抽成必做**：上架後立即申請 [Google Play 15% 服務費計畫](https://support.google.com/googleplay/android-developer/answer/10632485) 與 [App Store Small Business Program](https://developer.apple.com/app-store/small-business-program/)（年營收 100 萬美元以下抽成皆從 30% 降至 15%）。

---

## 二、設定 RevenueCat（月營收 $2,500 USD 內免費）

1. 前往 [app.revenuecat.com](https://app.revenuecat.com/) 建立專案 **Aetheris Tarot**。
2. 分別新增兩個 App：
   - **Google Play**（填入 Android Package Name，並綁定 Google Cloud Service Account JSON）
   - **Apple App Store**（填入 iOS Bundle ID，並綁定 App Store Connect In-App Purchase Key `.p8`）
3. 在 **Products** 匯入上述商品 ID，並建立一個 Entitlement（例如 `vip`）綁定月費／年費／終身方案。
4. 在 **Integrations → Webhooks** 新增一組 Webhook：
   - **Webhook URL**：`https://www.majorarcana.app/api/revenuecat-webhook`
   - **Authorization Header**：自訂一組 32 字元以上的隨機密鑰，例如 `Bearer <您的密鑰>`
   - **Environment**：選 `All`（後台報表會自動區分 `PRODUCTION` 與 `SANDBOX`，測試單不計入正式營收）
   - 點擊 **Send Test Event**，確認回傳 `200 OK`。

---

## 三、在 Vercel 與 App 建置環境設定環境變數

### 1. Vercel（Production 環境變數）
- `REVENUECAT_WEBHOOK_AUTH_KEY`：填入與 RevenueCat Webhook 相同的密鑰（不含或含 `Bearer ` 皆支援）
- 確認 `VITE_SUPABASE_URL` 與 `SUPABASE_SERVICE_ROLE_KEY` 已設定

### 2. 行動端打包環境（`.env.local` 或 CI）
```env
VITE_REVENUECAT_GOOGLE_KEY=goog_xxxxxxxxxxxxxxxxxxxxxxxx
VITE_REVENUECAT_APPLE_KEY=appl_xxxxxxxxxxxxxxxxxxxxxxxx
```
打包前執行：
```bash
npm run cap:build:android
# 或（需 macOS + Xcode）
npm run cap:build:ios
```

---

## 四、Supabase 資料庫一次性升級

至 **Supabase Dashboard → SQL Editor** 依序執行專案根目錄的：
1. [supabase_admin_p0_upgrade.sql](file:///home/angoo/taro/supabase_admin_p0_upgrade.sql)：啟用多幣別 `payment_records`、退款追蹤欄位、管理員 RPC 與 `admin_audit_logs`。
2. [supabase_pricing_v2_upgrade.sql](file:///home/angoo/taro/supabase_pricing_v2_upgrade.sql)：套用新版 4 階梯定價矩陣（下架倒掛點數包，僅保留年費唯一主打）並建立原子扣點 `use_credits` RPC。

---

## 五、已內建的雙商店審核合規項目

- ✅ App 端所有數位購買全面走 Google Play Billing / Apple IAP，不出現外部第三方付款連結
- ✅ 訂閱頁與牌面商店皆內建 **Restore Purchases（恢復購買）** 按鈕（Apple 審核必備）
- ✅ 訂閱頁底部附中英文自動續訂與取消說明條款（Apple 3.1.2 必備）
- ✅ 內建帳號刪除功能（`delete_my_account` RPC，雙商店強制要求）
- ✅ 商店退款由 `/api/revenuecat-webhook` 自動偵測並回收 VIP／點數／牌面，同步留存於後台稽核日誌
