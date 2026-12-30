# Guideline 36 的 OpenModelica 相容模型

適用於 Buildings 14.0.0 的 [ClosedLoop](https://build.openmodelica.org/Documentation/Buildings.Examples.ChillerPlant.Guideline36.ClosedLoop.html)。試驗從 15,638,400 秒到 15,897,600 秒，間隔 518.4 秒，容許誤差 1e-6。

## 使用方式

在「範例 → ChillerPlant → ClosedLoop」載入模型。網頁模擬及匯出 Modelica 時會讀取同目錄的 `guideline36.mo`。JSON 保留畫布與設定，程式碼預覽保留官方類別名稱。匯出的 .mo 內含相容類別，在 OMEdit 載入 Modelica 4.1.0、Buildings 14.0.0 及該 .mo 即可執行。請勿將相容類別安裝到 Buildings 目錄。

網頁版保留頂層元件訊號、機房控制輸出、冰水溫度與壓差設定等欄位。每 30 秒的排程會產生大量事件紀錄，因此由 OpenModelica 在寫入 CSV 時篩選欄位，求解仍包括所有方程式。網頁執行上限為 6 小時，其他範例仍為 600 秒。可用桌面版選取更多內部變數。

## 控制器

原模型通過結構檢查，但泵浦啟停、冰水溫度與壓差重設、台數切換形成同一事件迴路。OpenModelica 1.27.1 在產生非線性殘差方程式時遇到 `when` 而中止。

相容檔以官方 `Buildings.Examples.ChillerPlant.Guideline36.BaseClasses.Guideline36` 為入口（Studio2）。由於部分子元件未宣告為 replaceable，檔內包含通往下列五種區塊的父類別副本。各類別前的註解標示來源，授權聲明位於檔首。其餘元件仍引用已安裝的函式庫。更新 Buildings 版本時需重新核對這些類別。

依照 [Modelica 事件方程式語意](https://specification.modelica.org/maint/3.6/equations.html)，將事件當下的輸出與記憶狀態分開。實數狀態以 `when` 寫入 held，下一次事件可由 `pre(held)` 取得前值。當次事件直接使用本次計算的值，未加入取樣週期、微小時間延遲或放寬容許誤差。

| 官方區塊 | 相容類別 | 事件處理 |
| --- | --- | --- |
| Timer | Studio25 | 上升緣優先更新起始時間，其次檢查逾時，下降緣清除 passed |
| TriggeredSampler | Studio36 | 使用 y_start 初始化，觸發時取當下輸入，其他時刻維持前值 |
| TrueDelay | Studio37 | 依序處理初始化、上升緣、下降緣和到期，保留 delayOnInit |
| TrueFalseHold | Studio42 | 兩個保持期限皆滿才允許輸出跟隨輸入，保留原始計時事件 |
| Latch | Studio62 | 設定與清除同時發生時，清除優先 |

## 驗證方式

安裝上述版本後執行 `node tests/guideline36.cjs`。若 omc 不在 PATH，可在指令最後加上 omc 執行檔完整路徑。測試並排執行官方與相容區塊，檢查初始輸入真偽、不同延遲、短脈衝、同時觸發與事件前後的輸出。它也會列出原始 CSV 和編譯紀錄所在的暫存目錄。

這些區塊測試與兩平台的整機試跑可檢查已測情境。原版 ClosedLoop 在相同編譯器無法產生三天基準曲線，因此無法以該曲線證明所有時間點完全相同。

## 預設模型實測

30 組區塊測試的 36 個輸出在 274 筆時間紀錄中均一致。下表為完整三天模擬的終點值，兩次桌面測試使用 OpenModelica 1.27.1。

| 執行方式 | 紀錄數 | 終點（秒） | 送風溫度（K） | 盤管閥開度 | 機房請求 | 冰水重設請求 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Chrome WebAssembly | 20,374 | 15,897,600 | 294.2190755404 | 1 | 1 | 2 |
| 桌面版獨立測試模型 | 20,306 | 15,897,600 | 294.2190754635 | 1 | 1 | 2 |
| 桌面版匯出檔 | 20,306 | 15,897,600 | 294.2190754635 | 1 | 1 | 2 |

網頁版與桌面版相差 68 筆紀錄，表中只比較終點。桌面版仍有未綁定參數、別名、初始條件過度指定和範圍警告，包括冷卻塔控制的部分負載比曾達 1.16118。保留原始診斷與控制值，未額外限幅。
