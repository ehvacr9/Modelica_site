# 並聯、備援與動態負載驗證

使用本機 OpenModelica 1.27.1、Modelica 4.1.0、Buildings 14.0.0。27 個範例均由網站模型產生 Modelica 程式，使用 DASSL、範例設定的起訖時間與容許誤差、500 個輸出區間及事件紀錄。ClosedLoop 使用網站既有相容類別及輸出欄位篩選。未修改 Buildings。這次執行的是桌面版 OMC，並用網站的分析程式讀取原始輸出。

## 全期結果

27 個範例全部模擬成功，共 47,638 筆紀錄、149 項分析。每份 CSV 皆含完整 501 個固定時點，所有數值有限且時間未倒退。檢查前後生成的模型一致。以原始欄位另算峰值、時間加權平均及線性內插超額時長，並確認記錄的峰值時刻有對應資料。

| 範例 | 輸出筆數 | 動態分析 | 提醒 |
|---|---:|---:|---:|
| SpaceCooling.System1 | 502 | 2 | 0 |
| SpaceCooling.System2 | 502 | 4 | 1 |
| SpaceCooling.System3 | 726 | 4 | 0 |
| Boiler.System1 | 510 | 2 | 0 |
| Boiler.System2 | 734 | 4 | 0 |
| Boiler.System3 | 510 | 7 | 0 |
| Boiler.System4 | 638 | 7 | 0 |
| Boiler.System5 | 790 | 7 | 0 |
| Boiler.System6 | 1110 | 7 | 0 |
| Boiler.System7 | 2000 | 7 | 0 |
| CDL.System1 | 506 | 7 | 0 |
| CDL.System2 | 506 | 7 | 0 |
| CDL.System3 | 506 | 7 | 0 |
| CDL.System4 | 538 | 7 | 0 |
| CDL.System5 | 704 | 7 | 0 |
| CDL.System6 | 790 | 7 | 0 |
| SimpleHouse.SimpleHouse0 | 502 | 0 | 0 |
| SimpleHouse.SimpleHouse1 | 502 | 1 | 0 |
| SimpleHouse.SimpleHouse2 | 502 | 2 | 0 |
| SimpleHouse.SimpleHouse3 | 502 | 3 | 0 |
| SimpleHouse.SimpleHouse4 | 502 | 7 | 0 |
| SimpleHouse.SimpleHouse5 | 808 | 7 | 0 |
| SimpleHouse.SimpleHouse6 | 674 | 8 | 0 |
| ChillerPlant.DataCenter.ContinuousTimeControl | 508 | 10 | 1 |
| ChillerPlant.DataCenter.DiscreteTimeControl | 10574 | 10 | 1 |
| ChillerPlant.DataCenter.Renewables | 686 | 2 | 0 |
| ChillerPlant.Guideline36.ClosedLoop | 20306 | 6 | 3 |

SimpleHouse0 只有氣象與溫度邊界。無適合分析的負載，介面會明示資料限制。

## 6 項提醒

- SpaceCooling.System2 的盤管水側吸熱峰值 13.151 kW，額定冷量 8.363 kW。宜檢查實際入口空氣狀態與水側工況。額定工況不能當成出力硬上限。
- DataCenter 連續及離散控制各出現一次冷卻塔排熱峰值提醒，均約 1,461.3 kW，額定 1,000 kW。連續控制的週模擬在啟動後 75.708 秒出現峰值。粗略內插得到約 605 秒超額，但用同一執行檔另跑前 1,800 秒，每 2 秒輸出一次，估得此段約 27.63 秒。稀疏資料改列取樣區間估計範圍，避免誤解為精確時長。
- Guideline36.ClosedLoop 的三項提醒分別為控制器需求 409.47 kW 相對控制設計值 352.632 kW、兩塔同時排熱 403.57 kW 及主機冷凝側同時排熱 472.60 kW 相對兩塔額定合計 302.4 kW。兩種排熱量的峰值時刻不同。兩台主機同步供冷峰值 417.25 kW，單台性能資料為 742 kW。這只表示額定值能涵蓋觀察峰值，無法證明所有運轉條件都能成功切換。塔的實際能力仍會隨濕球溫度、流量等變動。

## 自建雙機試驗

以 SimpleHouse5 建立無範例識別碼的自建模型，將加熱器改為並聯的 2 kW 和 1 kW 兩台，各採原設計流量的一半並共用啟停控制。第二次將較大一台的加熱指令固定為零，保留水路。兩次皆使用 0 至 1,000,000 秒、容許誤差 1e-6、500 區間。

| 情境 | 紀錄 | 同步供熱峰值 | 散熱器峰值 |
|---|---:|---:|---:|
| 雙機可運轉 | 808 | 3 kW | 2.095 kW |
| 停用 2 kW 加熱指令 | 772 | 1 kW | 1.000073 kW |

停機試算得到 1 kW，與停用後供熱峰值相符。散熱器瞬間差約 0.073 W，保留原值並提示接近容量。停用指令未模擬故障隔離、閥門切換或泵浦失效。

## 重驗

使用 `node tests/verify-load-results.cjs <輸出目錄>`。目錄內每個模型須有同名 `.json` 與 `_res.csv`。SpaceCoolingSystem1、SpaceCoolingSystem2 直接採用模型名稱，其餘使用 Studio 加上去掉句點的完整範例鍵名。若提供 TwinHeat 與 LargestOff 兩組檔案，也會檢查雙機情境。原始 CSV 和編譯產物留在本機暫存目錄，不納入網站。
