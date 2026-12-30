# 支路流率與熱回收器尺度驗證

以 `9de38db` 為基準，正式產生器只改動 12 個預設模型。修改前後各執行 23 例、兩平台，共 92 次完整模擬。46 對原始 CSV 在各自平台上逐位元組相同。未修改 Buildings 函式庫，也未隱藏警告。

| 警告 | 網頁修改前 | 網頁修改後 | 桌面修改前 | 桌面修改後 |
|---|---:|---:|---:|---:|
| 初始值 start | 9 | 9 | 170 | 170 |
| 求解尺度 nominal | 181 | 83 | 178 | 80 |

[目前逐組明細](alias-analysis.html)可核對代表變數、選用來源及候選式。[先前的隔離試驗](alias-review.md)說明全面改寫尺度時出現的數值變動。

## 套用條件

- **水路支路**只針對定物性水、兩端直接相接且共用同一額定參數的阻力。三通之間限 1 ↔ 2 或 3 ↔ 3，三通接調節閥限 2 ↔ 1 或 3 ↔ 3。尺度沿用 `if abs(q) > Modelica.Constants.eps then abs(q) else 1`。只在計算尺度時取絕對值，實際流率的正負號不變。不同參數即使數值相同也不合併，包含流量差的算式及多端連線均保留原設定。
- **SimpleHouse6 熱回收器**限兩側共用預設空氣設定、額定流率與房間相同，並維持受測的房間、邊界、溫度感測器及壓力風機接法。將 `port_a1` 和 `port_b2` 的 `Xi_outflow` 求解尺度設為 0.01。未修改實際含濕量。SpaceCooling.System2、3 仍沿用原有尺度。
- 匯出與模擬均依當下模型判斷。預設 11 個鍋爐及 CDL 模型各減少八組支路衝突，SimpleHouse6 減少兩組空氣組成衝突，另有八組雅可比矩陣輔助變數衝突淨減少。兩平台各減少 98 組。

## 各例結果

單一數字表示前後組數相同。箭頭左側為修改前，右側為修改後。

| 範例 | 網頁 start | 網頁 nominal | 桌面 start | 桌面 nominal |
|---|---:|---:|---:|---:|
| SpaceCooling.System1 | 0 | 0 | 0 | 0 |
| SpaceCooling.System2 | 0 | 6 | 5 | 5 |
| SpaceCooling.System3 | 0 | 8 | 5 | 7 |
| Boiler.System1 | 0 | 0 | 0 | 0 |
| Boiler.System2 | 0 | 1 | 3 | 1 |
| Boiler.System3 | 0 | 14 → 5 | 13 | 14 → 5 |
| Boiler.System4 | 0 | 14 → 5 | 13 | 14 → 5 |
| Boiler.System5 | 0 | 14 → 5 | 14 | 15 → 7 |
| Boiler.System6 | 0 | 14 → 5 | 13 | 14 → 5 |
| Boiler.System7 | 0 | 14 → 5 | 14 | 15 → 6 |
| CDL.System1 | 0 | 14 → 5 | 13 | 14 → 5 |
| CDL.System2 | 0 | 14 → 5 | 13 | 14 → 5 |
| CDL.System3 | 0 | 14 → 5 | 14 | 15 → 7 |
| CDL.System4 | 1 | 15 → 7 | 13 | 14 → 5 |
| CDL.System5 | 1 | 15 → 7 | 13 | 14 → 5 |
| CDL.System6 | 1 | 15 → 7 | 14 | 15 → 7 |
| SimpleHouse.SimpleHouse0 | 0 | 0 | 0 | 0 |
| SimpleHouse.SimpleHouse1 | 0 | 0 | 0 | 0 |
| SimpleHouse.SimpleHouse2 | 0 | 0 | 0 | 0 |
| SimpleHouse.SimpleHouse3 | 0 | 0 | 0 | 0 |
| SimpleHouse.SimpleHouse4 | 2 | 1 | 3 | 1 |
| SimpleHouse.SimpleHouse5 | 2 | 2 | 3 | 2 |
| SimpleHouse.SimpleHouse6 | 2 | 6 → 4 | 4 | 4 → 2 |

## 驗證方式

1. 網頁以 Chrome 載入專案和本機模組，實際呼叫 `CircuitEngine.simulate`，使用 WebAssembly OpenModelica 1.28.0-dev.1805+g3d51a586ef.rust。桌面使用 Windows omc 1.27.1。兩平台均使用 Modelica 4.1.0、Buildings 14.0.0，開啟 `-d=aliasConflicts`。
2. 每一版本逐例確認網頁產生的模擬模型與桌面載入的 `.mo` 完全相同。保留教學模型起訖時間、容許誤差、DASSL 及 500 個輸出區間。桌面分批執行，降低記憶體用量。
3. 同平台逐位元組比較完整原始 CSV，包含欄序、時間、事件列及停流端口。另以 `node tests/verify-tutorial-results.cjs <結果目錄>` 檢查 501 個固定網格時間點、起訖時間、全部數值與跨平台排程及停流狀態。結果目錄含 `before`、`after`、`before-omc`、`after-omc` 四個子目錄。
   共核對網頁版 7,554,284 筆及桌面版 7,584,768 筆數值（含時間）。
4. Chrome 另通過 46 項引擎、61 項畫布及 31 項重建測試。涵蓋拆接線、參數同值不同名、不同水介質、自訂空氣組成，以及同一模型中使用多個熱回收器。

完全一致指同平台修改前後的這 23 個預設模型。兩版編譯器之間原有的輸出欄位及事件取樣差異仍存在。修改範例參數、連線、介質或更換編譯器後應重新驗證。
