# 鍋爐與空氣邊界初始化驗證

以網站版本 `e7fbf42` 為基準，所有試驗都使用 Modelica 4.1.0 及 Buildings 14.0.0。未修改官方函式庫。每個範例使用原有的起迄時間與容差，求解器為 DASSL，輸出區間數為 500。

## 正式設定

- 鍋爐外殼 `heatPort.T` 與 `UAOve.port_a.T` 的初始猜值一起採用 `T_start`，保留既有的 `UAOve.port_b.T` 設定。
- 鍋爐 `preDro.port_a.h_outflow` 的初始猜值採用繼承的 `h_outflow_start`。
- 空氣邊界 `Boundary_pT` 的 `h_internal` 以 `Medium.h_default` 為求解尺度，與水側同樣依各自的介質決定數值。

網站的模型產生器在模擬與匯出時都會套用這些設定。11 例使用鍋爐，SimpleHouse6 使用空氣邊界，另外 11 例的生成原始碼維持不變。

## 如何驗證

1. 在隔離的 Chrome 中，分別以基準和修改後的網站載入 23 例，透過 OpenModelica WebAssembly 1.28.0-dev.1805+g3d51a586ef.rust 完整求解。測試工具以 `-d=aliasConflicts` 取得詳細診斷。另與原先未開啟此選項的基準 CSV 比對。
2. 桌面端使用 Windows OpenModelica 1.27.1。重用先前以 omc 編譯的對應執行檔，前後各執行 23 次完整求解並另存結果。逐位元組確認各次使用的 .mo 原始碼與網站產生的版本相同。桌面警告來自這些執行檔的編譯紀錄。
3. 在同一平台內逐位元組比對原始 CSV，另用 [驗證程式](tests/verify-tutorial-results.cjs) 依欄名逐列檢查所有數值、事件與完整時間範圍。重測目錄格式見[驗證說明](simulation-alignment.md#重測)。

網頁版共 7,554,284 筆、桌面版共 7,584,768 筆數值，兩平台各自修改前後均無差異，原始 CSV 也逐位元組相同。跨平台仍有[既有數值差異](simulation-alignment.md#跨平台差異)。驗證範圍為 23 個預設範例。

## 各例警告組數

每格以「初始值／求解尺度」表示。詳細候選式可在[別名診斷明細](alias-analysis.html)查詢。

| 範例 | 網頁修改前 | 網頁修改後 | 桌面修改前 | 桌面修改後 |
|---|---:|---:|---:|---:|
| SpaceCooling.System1 | 0／0 | 0／0 | 0／0 | 0／0 |
| SpaceCooling.System2 | 0／6 | 0／6 | 5／5 | 5／5 |
| SpaceCooling.System3 | 0／8 | 0／8 | 5／7 | 5／7 |
| Boiler.System1 | 0／0 | 0／0 | 0／0 | 0／0 |
| Boiler.System2 | 1／1 | 1／1 | 3／1 | 3／1 |
| Boiler.System3 | 3／14 | 2／14 | 14／14 | 13／14 |
| Boiler.System4 | 3／14 | 2／14 | 14／14 | 13／14 |
| Boiler.System5 | 3／14 | 2／14 | 15／15 | 14／15 |
| Boiler.System6 | 3／14 | 2／14 | 14／14 | 13／14 |
| Boiler.System7 | 3／14 | 2／14 | 15／15 | 14／15 |
| CDL.System1 | 3／14 | 2／14 | 14／14 | 13／14 |
| CDL.System2 | 3／14 | 2／14 | 14／14 | 13／14 |
| CDL.System3 | 3／14 | 2／14 | 15／15 | 14／15 |
| CDL.System4 | 4／15 | 3／15 | 14／14 | 13／14 |
| CDL.System5 | 4／15 | 3／15 | 14／14 | 13／14 |
| CDL.System6 | 4／15 | 3／15 | 15／15 | 14／15 |
| SimpleHouse.SimpleHouse0 | 0／0 | 0／0 | 0／0 | 0／0 |
| SimpleHouse.SimpleHouse1 | 0／0 | 0／0 | 0／0 | 0／0 |
| SimpleHouse.SimpleHouse2 | 0／0 | 0／0 | 0／0 | 0／0 |
| SimpleHouse.SimpleHouse3 | 0／0 | 0／0 | 0／0 | 0／0 |
| SimpleHouse.SimpleHouse4 | 2／1 | 2／1 | 3／1 | 3／1 |
| SimpleHouse.SimpleHouse5 | 2／2 | 2／2 | 3／2 | 3／2 |
| SimpleHouse.SimpleHouse6 | 2／7 | 2／6 | 4／4 | 4／4 |
| **合計** | **43／182** | **32／181** | **181／178** | **170／178** |

## 泵浦及散熱器的比焓試驗

另以修改後的正式模型為對照，每次只換一種初始猜值，分別在 Boiler.System2、Boiler.System3、SimpleHouse4 執行。前兩例使用動態流量控制泵浦，第三例使用預先配置的穩態泵浦。每種方案都以同一份試驗模型在兩平台完整求解。以下試驗均未納入正式模型。

- 散熱器出口採用 `Medium.specificEnthalpy_pTX(p_start,T_start,X_start)`。
- 泵浦兩個端口採用 `Medium.h_default`。
- 泵浦兩個端口採用 `Medium.specificEnthalpy_pTX(p_start,T_start,X_start)`。

下表列出相對於正式版的結果。「相同」指原始 CSV 逐位元組相同。除表列項目外，警告組數沒有變化。

| 試驗 | 範例 | 網頁 CSV | 桌面 CSV | 別名衝突變化 |
|---|---|---|---|---|
| 散熱器出口按狀態計算 | Boiler.System2 | 相同 | 相同 | 無 |
| 散熱器出口按狀態計算 | Boiler.System3 | 相同 | 相同 | 網頁初始值 +1 |
| 散熱器出口按狀態計算 | SimpleHouse4 | 相同 | 相同 | 無 |
| 泵浦採介質預設值 | Boiler.System2 | 相同 | 相同 | 網頁初始值 −1 |
| 泵浦採介質預設值 | Boiler.System3 | 相同 | 相同 | 網頁初始值 −2 |
| 泵浦採介質預設值 | SimpleHouse4 | 相同 | 75 欄數值變動 | 無 |
| 泵浦按狀態計算 | Boiler.System2 | 相同 | 97 欄數值變動 | 無 |
| 泵浦按狀態計算 | Boiler.System3 | 僅零值正負號不同 | 僅零值正負號不同 | 網頁初始值 +1、尺度 +1 |
| 泵浦按狀態計算 | SimpleHouse4 | 相同 | 75 欄數值變動 | 無 |

### 判讀

**散熱器**的出口猜值和最後一段容積的 `dynBal.hStart` 即使代入相同參數，桌面編譯器仍將兩個來源分列。網頁版 Boiler.System3 還會列出 `rad.port_b.h_outflow` 與 `spl2.res1.port_b.h_outflow` 的衝突。保留原設定。

**泵浦**採用介質預設比焓時，兩個動態案例的網頁警告減少，但 SimpleHouse4 桌面室溫最大差約 2.20 × 10⁻⁶ K。改按初始狀態計算時，Boiler.System2 桌面版的時間欄最大差約 7.68 × 10⁻⁸ 秒，室溫逐列最大差約 8.67 × 10⁻⁷ K。這些差異未通過完全一致的要求。

後續可單獨研究 `FlowControlled_m_flow` 在預設水介質與初始狀態下的適用範圍，排除 `Preconfigured.FlowControlled_m_flow`。兩個案例同時有迴路與泵浦設定差異，目前無法將結果歸因於動態模式本身。擴大採用前需核對其餘鍋爐迴路、不同初始溫度、替換介質及逆流情境。
