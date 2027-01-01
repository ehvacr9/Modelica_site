# Modelica Studio 網頁

以 OpenModelica 建立建築熱傳與空調模型的靜態網站，適合部署到 GitHub Pages。元件庫與範例包含 Buildings `SpaceCooling.System1` 和 `System2`；可連線、設定參數、匯入／匯出 JSON、匯出 Modelica 原始碼，並顯示模擬曲線。

## 多個 Case

底部「＋」會新增空白 Case。每個 Case 都有自己的參數、建模、求解和結果分頁，切換時會保留尚未完成的參數、模擬時間、視角、曲線和重播位置。切換時會暫停重播。

右鍵點選 Case 分頁或按 Shift + F10，可重新命名、複製或刪除。副本會開在來源右邊，保留參數草稿、模型與既有結果。修改副本不影響來源。直接拖曳分頁即可調整順序，拖到分頁列邊緣可捲動。也可雙擊名稱或按 F2 改名，點「×」關閉。至少保留一個 Case。

Case 保存在目前網頁的記憶體中。重新整理或離開前，請逐一匯出需要保留的模型 JSON 和結果 CSV。載入範例、匯入和匯出只作用於目前 Case。執行模擬期間需等候完成或中止後才能切換 Case。

## 元件屬性與工程單位

從元件庫新增設備時，流量、壓降、容量與設計溫度等必填欄位留白，輸入數值或從參數表選取名稱即可。切換盤管設定方式時，只檢查目前使用的欄位。未填完仍可接線並儲存 JSON 草稿，Modelica 匯出與求解前須完成必填欄位。載入範例保留各自的設計條件，舊檔未指定的選填設定沿用原有預設。

可換算的數值欄位在標題旁提供單位選單。直接輸入的數字依所選單位轉回模型原始單位，參數名稱和公式則保留原文，僅換算顯示結果。切換單位不改寫模型。絕對溫度可切換 K 和 °C，溫差使用 Δ°C。可選數值欄位可清空，或從說明按鈕還原預設值。

- 體積流率 L/min、m³/h 和空氣側的 CFM 依固定參考密度換算，空氣採 1.2 kg/m³，水採 1000 kg/m³。若要反映實際溫壓下的密度，請改用質量流率。
- 壓差換算採 1 mH₂O = 9806.65 Pa，冷量換算採 1 RT ≈ 3.51685 kW。設備的正負號約定維持原設定。

在「參數」或「建模」分頁點選元件數值欄位，可直接輸入數值或選取參數表中的名稱。舊模型已儲存的跨元件引用與熱平衡公式仍可讀取及計算。

## 畫布操作

- 右鍵點選元件可複製、貼上、建立副本、旋轉、重新命名、查看說明或刪除。快捷鍵為 Ctrl+C、Ctrl+V、Ctrl+D、R、Shift+R、F2 和 Delete。在 macOS 可改用 ⌘。
- Ctrl 加點選可多選，按住 Shift 在空白處拖曳可框選。拖曳已選元件可一起移動，複製時保留群組內部連線和介質關聯。若一起複製介質，設備副本會改用介質副本。復原、重做和切換 Case 時會保留群組選取。一般拖曳空白處可平移畫布。
- 在畫布空白處按右鍵可選「貼上」，若位置已被占用會另找空位。跨 Case 貼上會帶入公式所需的參數、說明與介質。同名且定義相同的參數或自動帶入的介質可共用，定義不同時會另取名稱並更新引用。若公式引用其他元件，請一起選取。一次復原可撤銷整次貼上。
- 點選接點後移動滑鼠可預覽連線，靠近相容接點會吸附。接點密集時可從清單選取。單擊連線會標示主線與分支，拖曳端點或使用右鍵選單重新接線。按 Esc 取消操作，Delete 刪除選取的連線。
- 每個 Case 各保留最近 50 步建模紀錄。使用 Ctrl+Z 復原，Ctrl+Y 或 Ctrl+Shift+Z 重做。輸入框保留文字編輯快捷鍵。離開參數頁時整批套用參數草稿。模型內容變更會清除舊的模擬結果，純布局操作保留結果。
- 拖曳兩側分隔線可調整元件庫與屬性欄寬度。工具列的「檢查」只計入需修正及請確認的問題，設計參考和流體迴路分析預設收合。

## 智慧建模檢查

在建模工具列點選「智慧建模檢查」，可在本機檢查目前畫布。點選「定位端口」或「定位元件」會將目標移到畫布中央並開啟屬性。檢查視窗只列出問題及定位操作。請從「求解」分頁執行模擬，執行前會自動檢查，若只有警告則可確認後繼續。

- **需修正**　必要端口未接、訊號缺少來源或有多個來源、介質衝突、參數或模擬設定錯誤等，修正後才能執行。
- **請確認**　包括可辨識的單位不符、重複指定溫度、設備容量與流量不匹配、溫差方向或量級異常。確認設計意圖後可繼續模擬。
- **設計參考**　列出由額定值推算的流量、溫差及不同設計基準。此項不阻擋執行。

展開「風路拓撲」或「水路拓撲」的路徑，可檢查串聯、同向並聯、環路、分支點、壓力參考與未接端口。只追蹤流體連線，熱交換器兩側分開處理。箭頭沿元件設計方向，無法確定方向時以直線顯示。壓降和升壓僅加總路徑上已知的額定值，不含未提供性能數據的設備，也不能用來判定實際流向、工作點或泵浦選型。

### 設備檢查的適用範圍

範例和自行建模共用同一套檢查。依元件類型、公式計算結果及實際接線判斷，元件改名不影響檢查。

- 風機、泵浦、閥、感測器、盤管與其他具備流量資料的元件按端口比較。直接相連的流量差超過較小值的 10% 時提示，分支不逐條比對總量，換熱器分側計算。三通按各口流率絕對值核對。直接接入的常數流量指令可與額定值比較。
- 在同一水迴路能辨識單一供應組時，比較鍋爐或加熱器與散熱器、冰水主機與有額定負載的濕盤管、冷卻水塔與主機冷凝側。單一配對採 10% 差距提醒，多機或多末端另列同時滿載與最大單機停機試算。
- 以 |Q| ≈ ṁ × cp × |ΔT| 估算。水與乾空氣比熱分別取 4184 和 1006 J/(kg·K)，Guideline 36 控制器依原模型取 4198。散熱器和冷卻水塔由溫差反推流量，與相鄰元件的額定值不同時列為參考。機房按顯熱估算，濕盤管只推算水側溫升。僅提供 UA 時不推定冷卻容量。
- 檢查散熱器熱流方向、冷卻水塔進出水及濕球溫度、盤管進水與進氣溫度。推算溫差達 100 K，或散熱器及冷卻水塔的額定水溫差小於 0.1 K 時提示複核。這些門檻用來協助找出輸入錯誤，實際選型仍需依設備條件判斷。

### 並聯與備援

建模時，檢查器會依流體端口追蹤共用的入口與出口，辨識同方向並聯的供熱設備、冰水主機、冷卻水塔、水泵與風機。可追蹤三通、二通閥、流量支路上的溫度感測器及設備專用泵。串聯、反向接線和僅共用介質的元件分開計算。Guideline 36 機房內的兩台主機與兩座冷卻水塔依各自的性能資料列出。

N−1 表示從額定合計扣除容量最大的單機，計算剩餘供應能力。可判別負載側時，另以同一迴路的末端同時滿載試算。多組來源、未設定容量或無法確定負載歸屬時不推定備援足夠。泵浦和風機採額定流量加總，仍須檢查實際壓差、分流和控制設定。

### 設備負載驗證紀錄

[查看 27 個範例與雙機停機試驗的完整驗證報告](load-validation.md)

檢查不改寫模型。未標註單位的純數值沿用欄位預設單位。檢查通過仍需透過 OpenModelica 編譯及模擬驗證方程式、初始化和運行結果。

## 模擬方式

使用 OpenModelica 官方 Playground 的瀏覽器版 WebAssembly 編譯器，在瀏覽器本機執行模型，而非呼叫 OMWebBook 的遠端模擬 API。模型及其模擬結果不會由本網站上傳到伺服器。

### 教材例題

從「元件庫 → 範例 → 外部參考案例 → 空調工程分析與設計（第 6 版） McQuiston」開啟「例題 3-4　濕空氣等濕加熱」。本例依 McQuiston、Parker、Spitler（2005）第 3 章例題 3-4 建模，範例鍵為 `McQuiston.Example3_4`。

入口為標準大氣壓、1,500 cfm、60 °F、90% RH，出口設定 110 °F。濕空氣體積流量源由 Buildings 的 X_pTphi 計算水蒸氣質量分率，再用混合理想氣體方程式換算實際流率。mDesign 僅供設備和感測器作為額定流率。加熱器不增減水分。題目求穩態，另取 60 秒觀察兩個感測器的起始響應。

網頁版和桌面 OpenModelica 1.27.1 均使用 Buildings 14.0.0、DASSL、500 個輸出區間、容許誤差 1e-8。兩端各 502 筆、21 欄，逐筆比對只有兩個感測器的時間導數有浮點差，最大絕對差 1.36 × 10⁻²⁰。heater.Q_flow 為 24,244.10 W，outletT.T 最後為 316.4833 K，outletRH.phi 為 0.180878。加熱器進出口水蒸氣質量分率均為 0.00982813。

| 計算法 | 熱傳率（Btu/h） | 模擬相對於該解答 |
|---|---:|---:|
| 書中式 3-22 焓差法 | 83,050 | −0.392% |
| 書中式 3-25 定比熱法 | 82,374 | +0.425% |
| 模擬（1 Btu = 1,055.05585262 J） | 82,724.31 | — |

書中由線圖讀得比體積 13.33 ft³/lb 乾空氣，模型換算約 13.31。對應乾空氣流率約 6,752 和 6,762 lb/h。線圖讀值、定比熱近似及模擬採用的物性不同，兩種書解各自與模擬相差不到 0.5%。本例採 0.5% 為回歸檢查門檻。

#### 例題 3-5　濕空氣的冷卻與除濕

開啟 `McQuiston.Example3_5`。標準大氣壓下，2,000 cfm 空氣由乾球 80 °F、濕球 67 °F 冷卻至 58 °F、80% RH，凝結水以 60 °F 排出。由 Buildings 濕球溫度、組成及密度元件求入口狀態，用 MixingVolumeMoistAir 與逆向約束求除濕量。液態水比焓由標準常數方塊的 k 引用 Buildings.Media.Air.enthalpyOfLiquid 計算。

- 書中 74,356 Btu/h 忽略凝結水焓。對應的空氣側冷卻量 `airHeat.Q_flow` 為 74,828 Btu/h（+0.63%）。
- 凝結水流率 `condensate.y` 為 11.72 kg/h。扣除 `drainHeat.y` 後，淨冷卻量 `netCooling.y` 為 74,105 Btu/h。書中比體積及凝結水焓各有兩組讀值，模型直接使用官方物性計算。

#### 例題 3-6　濕空氣的加熱與加濕

開啟 `McQuiston.Example3_6`。標準大氣壓下，1,600 cfm、60 °F、20% RH 空氣經 HeaterCooler_u 預熱至 112.29 °F（`heater.sta_b.T`），再於 MixingVolumeMoistAir 注入 212 °F 乾飽和蒸氣，達 115 °F、30% RH。標準常數方塊的 k 以 Modelica.Media.Water.StandardWater 的 setSat_T 與 dewEnthalpy 求蒸氣比焓。

- 蒸氣流率 `volume.mWat_flow` 為 124.85 lb/h，書中為 125 lb/h。蒸氣帶入的熱量 `steamHeat.y` 另計。
- 加熱量 `heater.Q_flow` 為 92,120 Btu/h，較書中 90,500 Btu/h 高 1.79%。以式 3-20a、3-36 及書中含濕比回算，預熱後比焓約 29.39 Btu/lb 乾空氣，線圖讀值為 29.2。公式所得加熱量為 91,941 Btu/h，與模擬相差約 0.19%。

兩題皆只用 Buildings 與 Modelica 標準函式庫元件。網頁版與桌面版 OpenModelica 均以 DASSL、容許誤差 1e-8 完成 0–60 秒模擬，各 502 筆。兩題分別有 64、70 個共同欄位。主要熱量最大平台差異約 1.1 × 10⁻¹¹ W。桌面版仍有別名初值、尺度與非線性初猜警告，兩題皆通過出口條件、水分及熱量平衡檢查。可使用 `node tests/verify-equipment-results.cjs <網頁結果目錄> <桌面結果目錄> <例題識別碼>` 複驗。

#### 例題 3-7　兩股濕空氣的絕熱混合

McQuiston.Example3_7 以兩組乾濕球狀態反求入口組成，依實際密度換算風量，再以三接口 MixingVolume 絕熱混合。MassFractionTwoPort 與 ToDryAir 輸出乾基含濕比。三個出口感測器均設 tau = 0，以符合穩流題意。

| 出口狀態 | 教材 | 網頁及桌面 OpenModelica |
|---|---:|---:|
| 乾球 outletT.T | 86 °F | 86.016 °F |
| 濕球 mixedWet.TWetBul | 68 °F | 67.625 °F |
| 含濕比 ratio.XiDry | 0.0103 | 0.010244 |

以 DASSL、容許誤差 1e-8 執行 60 秒，兩平台各輸出 502 筆、75 欄。逐筆驗證總質量、乾空氣與熱量平衡。教材採線圖近似值，模型用官方濕空氣物性。桌面版仍有兩組別名初值及兩組尺度警告。

#### 例題 3-8　室內顯熱與潛熱冷房負荷

McQuiston.Example3_8 在標準大氣壓下供應 1,500 cfm、54 °F、90% RH 的空氣。將室溫固定為 75 °F，熱流率計量得維持該狀態所需的室內總熱得。取顯熱比 SHF = 0.80，顯熱為總負荷乘以 SHF，餘量為潛熱。以 Modelica.Blocks.Math.Division 將潛熱除以室溫下的水蒸氣比焓，得到室內水蒸氣產生率並回送至濕空氣混合容積。比焓由標準 Constant 方塊的 k 引用 Buildings.Media.Air.enthalpyOfCondensingGas 計算。

| 冷房負荷 | 書中線圖（Btu/h） | 兩平台模擬（W） | 換算（Btu/h） | 與線圖差異 |
|---|---:|---:|---:|---:|
| 總負荷 total.Q_flow | 42,600 | 12,870.93 | 43,917 | +3.09% |
| 顯熱 sensible.y | 34,100 | 10,296.75 | 35,134 | +3.03% |
| 潛熱 latent.y | 8,500 | 2,574.19 | 8,783 | +3.34% |

書中線圖的乾空氣比焓差為 27.8 − 21.6 = 6.2 Btu/lb。依式 3-20a，用入口比焓 21.6 與乾球 54 °F 回推含濕比為 0.007962。用式 3-31、3-47 及書中乾空氣流率回算，總負荷為 6865 × (0.240 + 0.444 × 0.007962) × 21 / 0.8 ≈ 43,887 Btu/h，對應焓差約 6.39 Btu/lb。模擬與公式相差約 0.07%。

網頁與桌面 OpenModelica 以 DASSL、容許誤差 1e-8 完成 0–60 秒模擬，兩端 502 筆、40 欄輸出逐筆一致。室內相對濕度約 49.46%，水蒸氣產生率約 0.001011 kg/s。桌面端有別名初值、尺度及非線性初猜警告，已逐筆檢查能量與水分平衡。

例題 3-4～3-8 載入後直接顯示全部官方元件與連線，可在模型畫布上編輯。

### 官方教學範例

展開元件庫的「範例 → ChillerPlant」即可直接選取四個冰水機房範例。前三個屬於資料中心冷卻系統（DataCenter），ClosedLoop 用於測試 Guideline 36 的機房控制順序。各範例保留[官方套件](https://build.openmodelica.org/Documentation/Buildings.Examples.ChillerPlant.html)的完整模型路徑。

44 個範例的「模型說明」依 Buildings 14.0.0 各模型的官方文件與模型設定翻譯整理。完整建模步驟與圖示請參閱各範例附的官方文件連結。

從「元件庫 → 範例 → 官方範例」選擇模型，可預覽連線圖、查看官方文件，再按「載入此範例」。44 個範例皆可編輯，縮圖與建模畫布共用圖示、布局與配線。點選圖中想看的位置可放大，按「顯示全圖」即可還原。除 SpaceCooling.System1 和 System2 外，另有下列範例。

| 系列 | 模型 | 起始至結束時間（秒） |
| --- | --- | --- |
| SpaceCooling | System3 | 15552000 – 15638400 |
| Boiler | System1 至 System7 | 0 – 172800 |
| CDL | System1 至 System6 | 1296000 – 1382400 |
| SimpleHouse | SimpleHouse0 至 SimpleHouse6 | 0 – 1000000 |
| ChillerPlant.DataCenter | [ContinuousTimeControl](https://build.openmodelica.org/Documentation/Buildings.Examples.ChillerPlant.DataCenter.ContinuousTimeControl.html) | 13046400 – 13651200 |
| ChillerPlant.DataCenter | [DiscreteTimeControl](https://build.openmodelica.org/Documentation/Buildings.Examples.ChillerPlant.DataCenter.DiscreteTimeControl.html) | 13046400 – 13651200 |
| ChillerPlant.DataCenter | [Renewables](https://build.openmodelica.org/Documentation/Buildings.Examples.ChillerPlant.DataCenter.Renewables.html) | 0 – 604800 |
| ChillerPlant.Guideline36 | [ClosedLoop](https://build.openmodelica.org/Documentation/Buildings.Examples.ChillerPlant.Guideline36.ClosedLoop.html) | 15638400 – 15897600 |
| SingleZone.VAV | [Guideline36](https://build.openmodelica.org/Documentation/Buildings.Air.Systems.SingleZone.VAV.Examples.Guideline36.html) | 0 – 864000 |
| VAVReheat | [ASHRAE2006](https://build.openmodelica.org/Documentation/Buildings.Examples.VAVReheat.ASHRAE2006.html)、[Guideline36](https://build.openmodelica.org/Documentation/Buildings.Examples.VAVReheat.Guideline36.html) | 0 – 172800 |
| HeatExchangers | [PlateHeatExchangerEffectivenessNTUPControl](https://build.openmodelica.org/Documentation/Buildings.Fluid.HeatExchangers.Examples.PlateHeatExchangerEffectivenessNTUPControl.html) | 0 – 3600 |
| Storage | [Stratified](https://build.openmodelica.org/Documentation/Buildings.Fluid.Storage.Examples.Stratified.html) | 0 – 10800 |
| HeatExchangers | [WetCoilCounterFlowMassFlow](https://build.openmodelica.org/Documentation/Buildings.Fluid.HeatExchangers.Examples.WetCoilCounterFlowMassFlow.html) | 0 – 3600 |
| DualFanDualDuct | [ClosedLoop](https://build.openmodelica.org/Documentation/Buildings.Examples.DualFanDualDuct.ClosedLoop.html) | 0 – 172800 |
| Multizone | [NaturalVentilation](https://build.openmodelica.org/Documentation/Buildings.Airflow.Multizone.Examples.NaturalVentilation.html) | 0 – 7200 |
| HeatExchangers | [WetCoilCounterFlowPControl](https://build.openmodelica.org/Documentation/Buildings.Fluid.HeatExchangers.Examples.WetCoilCounterFlowPControl.html) | 0 – 3600 |
| Chillers | [ElectricEIR](https://build.openmodelica.org/Documentation/Buildings.Fluid.Chillers.Examples.ElectricEIR.html) | 0 – 14400 |
| Movers | [PumpsParallel](https://build.openmodelica.org/Documentation/Buildings.Fluid.Movers.Examples.PumpsParallel.html) | 0 – 300 |
| CoolingTowers | [YorkCalc](https://build.openmodelica.org/Documentation/Buildings.Fluid.HeatExchangers.CoolingTowers.Examples.YorkCalc.html) | 15552000 – 15638400 |
| DXSystems | [SpaceCooling](https://build.openmodelica.org/Documentation/Buildings.Fluid.DXSystems.Cooling.AirSource.Examples.SpaceCooling.html) | 15811200 – 16416000 |
| VAVCO2 | [VAVSystemCTControl](https://build.openmodelica.org/Documentation/Buildings.Examples.VAVCO2.VAVSystemCTControl.html) | 0 – 172800 |
| HydronicConfigurations | [InjectionTwoWayVariable](https://build.openmodelica.org/Documentation/Buildings.Fluid.HydronicConfigurations.ActiveNetworks.Examples.InjectionTwoWayVariable.html) | 0 – 86400 |
| Movers | [StaticReset](https://build.openmodelica.org/Documentation/Buildings.Fluid.Movers.Examples.StaticReset.html) | 0 – 3600 |
| FanCoils | [FourPipe](https://build.openmodelica.org/Documentation/Buildings.Examples.FanCoils.FourPipe.html) | 0 – 86400 |

**變風量空調箱**　單區範例包含 24 個元件、41 條連線，可修改額定風量、冷暖房能力與使用時段。兩個五區範例各有 11 個元件、19 條連線，使用相同的芝加哥氣象與分區條件，分區設計質量流率由每小時換氣次數、區域體積與空氣密度換算。以 OpenModelica 1.27.1、Buildings 14.0.0 執行 `checkModel`，三者均通過模型檢查，尚未驗證完整時程的計算結果。

**FourPipe**　「範例 → FanCoils → FourPipe」比較三個熱區的冷房型、熱水加熱型與電熱型風機盤管。可在參數分頁調整房間幾何、窗牆比與室內熱得倍率，或在畫布修改盤管、控制器和使用時段。第二區的空氣、冰水與熱水分別指定介質。為了能個別接線，將原始模型中三組風機確認訊號的陣列展開為獨立元件。共 39 個元件及 85 條連線。

網頁版會載入完整 Buildings 函式庫，輸出元件主要訊號及流體端口的壓力與質量流率。可比較 `senTRooAir1.T` 至 `senTRooAir3.T`（室溫）、`fanCoiUni1.TAirSup`（第一區送風溫度）及 `conFCU1.yCooCoi`（第一區冷卻控制訊號）。

ClosedLoop 的 `chiPla` 是官方 Guideline 36 冰水機房子模型，內部使用固定的 Buildings.Media.Water。畫布可編輯盤管、二通閥、混風、送風溫控、整數請求及延遲控制。預設為 70% 回風與 30% 外氣，送風設定為 18 °C。兩個溫差判斷共用 `requestDelay`，預設 120 秒。

**ClosedLoop 模擬**　網站執行及匯出 .mo 時會加入[事件迴路相容模型](guideline36.md)，避開 OpenModelica 編譯非線性 `when` 方程式的限制。官方 Buildings 14.0.0 保持原樣。三天模擬較耗時，網頁版僅輸出主要訊號。

DiscreteTimeControl 與連續版共用冰水設備。離散控制器每隔 `controlPeriod`（預設 120 秒）取樣，依控制偏差上調或下調輸出。可比較兩個版本的 `triAndRes.y` 與送風溫度。

離散事件會在同一時刻留下事件前後的兩筆讀值。結果讀取器保留這些資料，最多接受 50,000 筆、2,000 欄，總數不得超過 2,000 萬個數值。若縮短取樣週期，可能也需要縮短模擬期間。

Renewables 以官方的連續控制機房子模型提供交流和直流負載需求及氣象訊號。於「電力與儲能」可加入發電、儲能、轉換與負載元件。交流與直流必須透過轉換器連接。修改額定電壓會同步改變轉換比，修改 `batteryEnergy` 可調整電池容量。結果預設顯示 `bat.SOC`，1 代表滿電。

兩個冰水控制範例以舊金山氣象資料模擬七天。修改參數表的 `QRoo_flow` 可同步調整機房熱負載及三個額定流率。結果可查看送風溫度 `TAirSup.T`、空調功率 `PHVAC.y`、空調累積耗能 `EHVAC.y` 和資訊設備累積耗能 `EIT.y`。冷卻水塔性能資料、逼近溫差和功率量測依設備類型自動引用，相關設備需各保留一個。

Boiler 和 CDL 的供水主線由左往右，回水管位於下方，旁通支路垂直對齊。Boiler.System7 左側是啟停狀態機。SimpleHouse 以氣象與牆體熱傳為主線，供暖迴路在下方，SimpleHouse6 的通風迴路在上方。

載入後可修改元件屬性、增刪元件、拆線或重新配線。參數分頁可改公式、數值和說明。JSON 保存元件、連線及參數，先前只含教學範例識別碼的存檔會在開啟時轉為可編輯模型。匯出的 `.mo` 依目前畫布產生，需搭配 Buildings 14.0.0。這 26 個範例的模擬使用官方起始時間，為減少泵浦切換時的跨平台差異，Boiler.System2 和 System4 的容差收緊為 `1e-8`。CDL.System5、System6 及 SimpleHouse3、4、6 採用 `1e-9`，Boiler.System7 為 `1e-7`，其餘為 `1e-6`。結束時間可以調整，每次最長 1000000 秒。

拆線後若元件和其餘配線位置未變，直接點選原本的兩個端口即可恢復該線的順序和折點，點選順序不限。拆除主線時一併移除的分支需要逐條接回。若先接分支，接回主線後才會恢復原分支位置。

[23 個範例的拆接線、布局與雙平台模擬驗證](layout-validation.md) · [初始化與原始結果比對](result-validation.md) · [先前 21 個範例的雙平台模擬比對](tutorial-simulation-report.md)

### HVAC 設備範例驗證

#### 新增五組可編輯範例

以瀏覽器 WebAssembly 執行畫布模型，桌面 OpenModelica 1.27.1 執行原始 Buildings 14.0.0 模型。以下為 501 個共同時間點的最大絕對差。事件另按實際發生時間比對，數值並非逐筆相等。

| 範例 | 全時程 | 網頁／桌面筆數 | 主要差異 |
|---|---:|---:|---|
| 板式熱交換器 | 1 h | 503／504 | 溫度 0.000012 K，換熱量 0.000391 W |
| 分層式蓄熱水槽 | 3 h | 508／508 | 兩槽流率差均為零，dH.y 差 0.000058 J |
| 變流量濕式盤管 | 1 h | 507／512 | 換熱量 0.014 W，凝結水流率 4.12 × 10⁻¹⁰ kg/s |
| 五區雙風管 | 48 h | 573／572 | 室溫 0.07241 K，冷風機功率 41.78 W |
| 自然通風 | 2 h | 509／510 | 室溫 0.000020 K，開口流率 0.000033 kg/s |

濕式盤管兩端求解容許誤差均設為 1e-8。3585.6 秒時兩平台空氣流率分別約 −1.26 × 10⁻¹¹ 與 1.21 × 10⁻⁸ kg/s，方向相反，停流端口 hex.sta_a2.T 相差 13.39 K。此時端口狀態不宜解讀為實際送風溫度。

雙風管網頁版限制輸出欄位，與桌面版比對 613 個共用欄位。風機啟停 4 次，時間差小於 0.001 秒。控制模式 6 次切換順序相同，節能模式切換最大差 12.26 秒。按各自完整輸出以梯形法積分，三台風機合計 88.738／88.667 kWh，差約 0.08%。驗證程式的限值用於追蹤回歸，並非設備驗收標準。可在兩個目錄參數後指定要重驗的範例鍵。

#### 先前八組範例

八個範例共 164 個元件、209 條連線。使用 Buildings 14.0.0。先在桌面 OpenModelica 1.27.1 執行原始模型，再以網站重建的可編輯模型在桌面版和瀏覽器 WebAssembly 引擎完成下列全時程模擬。兩平台均使用 DASSL、500 個輸出區間，保留事件前後紀錄。下表比較可編輯模型在兩平台的輸出。

| 範例 | 時程 | 網頁／桌面原始筆數 | 501 個共同時間點的最大絕對差 |
|---|---|---:|---|
| 濕式冷卻盤管 | 1 小時 | 513／514 | 出風溫度 0.00000370 K、空氣側熱傳率 0.00944 W |
| 冰水主機 | 4 小時 | 529／532 | 功率 0.000363 W、COP 3.94 × 10⁻⁸ |
| 並聯泵浦 | 300 秒 | 503／504 | 兩支路質量流率均小於 10⁻⁹ kg/s |
| 冷卻水塔 | 24 小時 | 594／598 | 出水溫度 0.0000133 K、散熱量 0.242 W |
| 直膨式空調 | 7 天 | 5214／5214 | 三區室溫均小於 0.0000124 K、累積耗電差均小於 7.66 J |
| CO₂ 需求控制通風 | 48 小時 | 544／546 | 六室 CO₂ 體積分率 0.000073 ppm、風機功率 0.00940 W |
| 二通閥變流量注入水路 | 24 小時 | 524／524 | 末端質量流率 9.66 × 10⁻⁷ kg/s、回水溫度 5.52 × 10⁻⁷ K、壓差 0.0164 Pa |
| 風管靜壓重設 | 1 小時 | 502／502 | 三台風機功率 0.00124 W、風管靜壓 0.000053 Pa |

CO₂ 範例的混合箱風門指令固定為 50%，各室依 CO₂ 調節送風。網頁求解時載入 `vavco2.mo`，在多室模型內直接呼叫原風阻函式，避免低流量區使用近似反函式。桌面匯出保留原始 Suite。四次風機切換時間差小於 0.000001 秒。二通閥範例保留末端重新宣告後的風量計算式，兩次泵浦切換時間完全相同。靜壓範例的歐拉數與固定效率風機共用實測曲線風機的壓力曲線，建模時需保留一台實測曲線風機。三例原始輸出的密度、控制器設定值等常數及別名欄位因編譯器而異，驗證程式逐項列出允許的欄位差異。

以上新增的三例、濕式盤管、冷卻水塔及直膨式空調將模擬容許誤差從 10⁻⁶ 收緊到 10⁻⁸，其餘維持 10⁻⁶。冰水主機 16 次啟停、冷卻水塔 29 次泵浦切換、定頻 568 次啟停、多段式 1012 次段位變化與變頻 786 次跨越最低轉速比 0.2，兩平台順序與次數一致，最大時間差 0.00725 秒。事件紀錄數與浮點數值仍有差異。

水塔停流時，極小流率的正負差異可能改變端口取用的流體狀態，原始冷卻溫差 TRan 最大相差約 8.76 K。一般檢視將停流端口溫度、冷卻溫差和趨近溫差標為停流，保留出水感測值 TLvg。網頁引擎省略的 m_flow.y 和 swi.u1 由直接相連的常數設定補足，只用於結果檢視，原始 CSV 保留原值與欄位。

使用 `node tests/verify-equipment-results.cjs <網頁資料夾> <桌面資料夾>` 重驗。檔名使用範例鍵，例如 `Movers.PumpsParallel.csv` 與 `Movers.PumpsParallel_res.csv`。程式檢查起訖時間、比對檢視欄位與 501 個取樣點，針對主要物理量檢查絕對差，並逐一核對上述控制事件。事件落在取樣時間前後 0.0001 秒內時採事件後的值。

### FourPipe 網頁與桌面比對

[24 小時曲線與控制事件](fourpipe-validation.html) 可切換三個熱區，逐點查看室溫、送風溫度、設定值、風量、轉速、閥門及電熱命令。基準為桌面 OpenModelica 1.27.1 直接執行 Buildings 14.0.0 [官方範例](https://build.openmodelica.org/Documentation/Buildings.Examples.FanCoils.FourPipe.html)。兩邊均以 DASSL、容差 `1e-6` 求解 0 至 86400 秒。每 172.8 秒輸出一次，含起訖共 501 點。下表比較同時刻的最大絕對差。控制事件另按各自原始時間比對。

| 熱區 | 室溫差修正前 → 後 (°C) | 送風溫差修正前 → 後 (°C) | 修正後有送風時最大差 (°C) |
|---|---:|---:|---:|
| 1 冷房 | 0.12991 → 0.000275 | 2.5212 → 0.002639 | 0.002639 |
| 2 熱水加熱 | 0.13958 → 0.000073 | 5.8488 → 0.007805 | 0.001583 |
| 3 電熱 | 0.19872 → 0.000073 | 7.4173 → 0.001368 | 0.001115 |

有送風定義為桌面版風機質量流率絕對值大於 0.00001 kg/s。第二區最大差在 00:54:43.2，兩邊風量均接近零。所有停機讀值都保留在完整曲線中。

**差異原因**　14:41:16.8 第三區的風機轉速比同為 10%，舊網頁版的空氣質量流率為 0.04884 kg/s，桌面為 0.07815 kg/s。網頁版與桌面版的送風設定分別為 27.854、23.443 °C，電熱功率分別為 271.28、226.33 W，送風溫度分別為 31.051、23.634 °C。低風量加上控制器回授及熱慣性，放大了送風溫差。室溫受房間蓄熱緩衝，差異較小。

[風阻模型](https://build.openmodelica.org/Documentation/Buildings.Fluid.FixedResistances.PressureDrop.html) 預設 `from_dp=false`，由流量求壓差。兩個方向的公式在低流量區使用不同的平滑多項式，無法精確互逆。以轉換點流量、壓差正規化為 x、y，正向為 `y=x(0.375+0.75x²−0.125x⁴)`，反向為 `x=y(1.40625−0.5625y²+0.15625y⁴)`。三區修正前的網頁結果符合反向式，桌面結果符合正向式。縮小容差或停用方程式拆解都未消除偏差。只固定風阻求解方向後，三區送風溫度最大差分別降至 0.2701、0.0375、0.0019 °C，第一區殘差集中於冷卻閥初開時。

[網站相容模型](fourpipe.mo) 沿用 Buildings 的風機、盤管、閥門致動器及 `basicFlowFunction_m_flow`，網頁版風阻直接呼叫正向函式。水閥在低流量區使用牛頓法求同一正向多項式的根，避開接近全關時的高阻力數值問題。自建模型的三種 FourPipe 同樣適用。官方函式庫、G36 控制器、桌面匯出與求解器與容差均保留。升級 Buildings 時應重新核對元件預設與接線。

**控制事件**　兩邊三區均於 05:00 預熱、06:00 進入使用時段、19:00 結束。風機 05:00 啟動，05:02:01.500 確認運轉。修正後停止確認在第一、三區為 19:00:02.250，第二區為 19:00:03.566，與桌面一致至毫秒。舊網頁版第三區電熱命令下午三次降到 0.00001 以下，修正後與桌面一樣持續至停機。以命令超過 0.00001 的首筆紀錄比較，第一區冷卻命令仍提早 0.219 秒，第三區電熱命令晚 0.001 秒。這些為連續量跨越門檻的觀測時間。

桌面共 586 筆，網頁由 604 筆降至 588 筆。網頁在 120 秒多一對事件紀錄。兩邊的事件取樣與浮點結果仍有些微差異，172.8 秒是共同輸出間隔，求解器內部採自適應步長。

### 低流量反函式的版本核對

2026-12-31 以[最小測試模型](tests/LowFlow.mo)重現低流量區兩個多項式的差別。這是刻意重現 Buildings 14 的近似反函式宣告，僅用來檢查編譯器是否採用該宣告。以 `simulate(LowFlow, method="dassl", numberOfIntervals=1, outputFormat="csv")` 執行，初始無因次壓差為 0.12。將求得的無因次流量代回正向式，檢查殘差。

| 實測引擎 | 無因次流量 | 正向式殘差 |
|---|---:|---:|
| 桌面 1.27.1 | 0.2777134623 | 1.39 × 10⁻¹⁷ |
| 網站 1.28.0-dev.1805+g3d51a586ef.rust | 0.167781888 | −0.0535560212 |
| [Playground 當日下載版](https://playground.openmodelica.org/OpenModelicaCompiler-web-latest.zip) 2.0.0-dev.820+g55af2ecc65.rust | 0.167781888 | −0.0535560212 |

[OpenModelica #17247](https://github.com/OpenModelica/OpenModelica/pull/17247) 加入使用反函式宣告解方程式的支援。[桌面穩定版 1.28.0](https://github.com/OpenModelica/OpenModelica/releases/tag/v1.28.0) 的版本歷史包含這項變更，此次未安裝或實跑該版。採用宣告本身符合編譯器的設計，但 [Buildings 14.0.0 的宣告](https://github.com/lbl-srg/modelica-buildings/blob/v14.0.0/Buildings/Fluid/BaseClasses/FlowModels/basicFlowFunction_m_flow.mo) 使用近似反算式，低流量時不保證滿足原式。

[Buildings #4806](https://github.com/lbl-srg/modelica-buildings/pull/4806) 新增精確反函式，[開發分支](https://github.com/lbl-srg/modelica-buildings/blob/master/Buildings/Fluid/BaseClasses/FlowModels/basicFlowFunction_m_flow.mo) 已改用 `basicFlowFunction_m_flow_inv`。目前正式版仍為 14.0.0。未更換網站引擎或函式庫。日後正式版納入修正時，應直接用新版官方 FourPipe 重跑 24 小時比對，再決定是否移除相容模型。最小測試固定使用舊公式，不能用它判斷新版 Buildings 是否已修正。

### 空調箱（AHU）文件盤點

[可篩選清單與 CSV 匯出](ahu-inventory.html) 依 [OpenModelica 文件索引](https://build.openmodelica.org/Documentation/index.html) 的 199 個函式庫版本、114,055 筆類別整理。共 435 個 model 或 block，含直接相關 281 筆（其中 26 筆歸為範例）、延伸系統 33 筆、周邊 24 筆、內文關聯 32 筆、待核對 10 筆與舊版 55 筆。每個路徑各算一筆，包含基礎元件與驗證模型，未逐一測試是否可單獨模擬。

可先看 [單區 VAV 控制](https://build.openmodelica.org/Documentation/Buildings.Air.Systems.SingleZone.VAV.Examples.Guideline36.html)、[多區再熱 VAV](https://build.openmodelica.org/Documentation/Buildings.Examples.VAVReheat.Guideline36.html)。

### 結果檢視

- 流體端口狀態溫度（例如 `fan.sta_a.T`）依同側端口質量流率判斷。缺少該端口流率時，使用同一流路的質量流率。絕對值 ≤ 10⁻⁸ kg/s 的取樣顯示為停流，折線在此中斷。未找到流率時保留溫度並提示。房間、感測器和熱端口溫度不套用此規則。
- 更新函式庫後，將桌面輸出的 `*_init.xml`、`*_res.csv` 及網頁原始 CSV 分別置於兩個目錄。檔名使用生成的模型名稱，執行 `node tools/result-units.cjs <桌面目錄> <網頁目錄>` 重建 21 個教學範例的欄序和共用單位資料。SpaceCooling.System1、System2 的原始欄序已一致。

連線圖由 Buildings 14.0.0 的 Placement 與 Line 註記產生。在專案根目錄執行 `node tools/tutorial-diagrams.cjs "<Buildings 14.0.0 資料夾>/Examples/Tutorial"` 可重建 `tutorial-diagrams.js`。更新版本時須重新核對參數、繼承關係及模擬起訖時間。

### 與桌面版 OpenModelica 比對

[支路流率與熱回收器尺度驗證](scale-validation.md) 列出 23 例正式修改前後的警告數及原始 CSV 比對結果。[先前的隔離試驗](alias-review.md) 記錄選擇兩項方案的原因。

[23 例別名診斷明細](alias-analysis.html) 可依範例或變數查詢兩平台的候選式和選用來源。[動態泵浦驗證紀錄](pump-validation.md) 列出本次輸出比對與逆流試驗。[先前的初始化試驗](initialization-validation.md) 保留鍋爐、空氣邊界及散熱器等項目的比對結果。

流量控制泵浦（`Buildings.Fluid.Movers.FlowControlled_m_flow`）可在屬性面板設定初始溫度、初始壓力及是否允許逆流。使用 `Buildings.Media.Water`、初始溫度與壓力留空且允許逆流時，兩個端口的比焓猜值會沿用 `Medium.h_default`。改選變密度水、填入任一初始條件或停用逆流時，網站會改用函式庫原有的狀態計算。預配置流量控制泵浦（`Preconfigured.FlowControlled_m_flow`）一律沿用原設定。

模擬和匯出使用相同設定。鍋爐的外殼熱端口與熱導元件兩端都沿用 `T_start`，入口壓降元件的比焓初始猜值沿用 `h_outflow_start`。外部溫度空氣邊界的內部比焓尺度採用該介質的 `Medium.h_default`。這些設定不會指定固定的溫度或比焓邊界條件。

模擬成功時，若編譯器回傳訊息，可展開「OpenModelica 訊息」查看原文。

詳見 [23 個範例的驗證紀錄與重測方式](simulation-alignment.md)。

請使用網站最新匯出的同一份 `.mo`，搭配 Modelica 4.1.0 和 Buildings 14.0.0。自由建模及 SpaceCooling.System1、System2 以 DASSL、500 個輸出區間、容差 `1e-8` 計算。匯出檔的 `experiment` 會記錄時間範圍、輸出間隔與容差。若 OMEdit 沿用先前設定，請核對求解器和上述選項。System1 和 System2 範例的模擬範圍為 0 至 10800 秒，每 21.6 秒輸出一次。匯出間隔的末位會視浮點除法結果調整，避免桌面版截斷成 499 個區間。

輸出間隔只決定取樣時間。DASSL 會自行調整內部步長，瀏覽器與桌面編譯器的結果可能有微小差異，尤其在啟動時的熱流及溫度變化率。較嚴格的容差可縮小差異，也可能增加求解時間。

OpenModelica 會合併代表同一物理量的別名變數。若各自宣告的起始值（`start`）或求解尺度（`nominal`）不同，編譯器會選用其中一項並可能發出警告。連到單一房間熱端口的熱源、熱導元件會沿用該房間的 `T_start` 作為初始猜值。Buildings 內部仍可能有焓或質量流率等尺度差異，可在翻譯時加上 `-d=aliasConflicts` 查看候選值與採用值。遇到警告時請核對初始化是否成功及初始狀態是否符合設定。

網站會在模擬與匯出的模型內，為使用到的混合容積、風機、室外空氣源、供回水邊界、熱回收器、鍋爐、散熱器、加熱器和冷卻盤管產生共用的 `Studio…` 衍生類別。它們透過 `extends` 繼承 Buildings 14.0.0，沿用既有的焓及空氣組成尺度設定，並對齊熱端口的溫度初始猜值。由氣象乾球溫度驅動的指定溫度邊界會沿用氣象訊號的 293.15 K 猜值，模擬溫度仍由訊號決定。盤管只在空氣側套用組成尺度。熱回收器的 `port_b1`、`port_a2` 和盤管的 `port_a2`、`port_b2` 使用 `Xi_outflow(each nominal=0.01)`。熱回收器其餘兩個端口保留官方尺度，以免改變 System2 房間及盤管的濕度狀態尺度與求解步長。升級 Buildings 時應重新檢查繼承欄位，並逐點比對兩端的模擬結果。

### 資源包下載

「版本資訊與更新」列出網站部署編號與隨站提供的引擎、函式庫版本。檢查更新只會查詢 GitHub Pages 已部署的編號。引擎及函式庫由專案固定版本，升級時須另外驗證 27 個範例。

- 開啟頂端「資源包下載」，自行按綠底白字的「下載資源包」後才會下載大型運算資源，包含 OpenModelica WebAssembly 引擎、數值運算模組、Modelica Standard Library 4.1.0、Buildings 14.0.0 及相依函式庫。首次安裝需要網路、可能需要數分鐘及數百 MB 空間；紅底白字的「清除（釋出空間）」可刪除下載的資源。
- 安裝會執行一個房間熱交換模型以驗證資源完整性，成功才標示「已安裝」。不會取代目前模型或結果。下載失敗會顯示錯誤，已完整保存的檔案可在重試時重用；未完成的單一檔案需重新下載。舊版已保存的函式庫檔案也可重用，但仍需完成一次安裝。
- 後續開啟網站，直接從 IndexedDB 讀取已安裝的引擎與函式庫，不依賴瀏覽器 HTTP 暫存。模擬不會自動下載；尚未安裝或缺少資源時，會提示到「資源包下載」下載。安裝驗證成功後，同一分頁可直接重用引擎與函式庫。重新開頁後首次模擬會初始化引擎，只有使用 Buildings 元件時才載入該函式庫。
- 支援原始 DEFLATE 解壓縮的瀏覽器可從本機 Buildings 14.0.0 壓縮檔只解開網站元件、相依套件及氣象等資源，保留四個教學系列，略過其他範例和驗證模型。原始下載檔保持完整。版本或格式不符時使用完整函式庫，若精簡載入後發現缺少相依類別，會以完整函式庫重試一次。中斷、錯誤、清除資源包或關閉分頁會釋放引擎，下一次需要重新初始化。
- 檢查本機資源包或初始化 WebAssembly 引擎若分別超過 120 秒或 180 秒，會停止等待並顯示錯誤；引擎初始化逾時也會終止 worker。其後的函式庫準備、載入與求解共受 600 秒的引擎執行時限保護。資源檢查期間亦可按「中斷模擬」立即返回。
- 面板顯示模組資料大小；「清除（釋出空間）」會刪除本網站保存的引擎、函式庫及安裝紀錄，不刪除畫布模型或目前結果，下次模擬前需重新下載。容量為模組位元組數，不包含瀏覽器資料庫額外管理空間。其他分頁有下載、模擬或清除工作時，操作會明確拒絕，避免互相覆蓋。
- 模組保存於同一瀏覽器設定檔及同一網站來源的網站儲存空間，不是作業系統下載資料夾。下載時申請 `navigator.storage.persist()`，面板會顯示是否獲准；瀏覽器未核准、空間不足、使用無痕模式或清除網站資料時，仍可能需要重新下載。無法保證永久保存。
- 下載資源包佔用的是**使用者裝置的磁碟空間**，不會寫回開發者 GitHub 儲存庫或增加網站主機的儲存用量；網站原本提供下載的檔案則仍佔用其原有託管空間，提供下載也可能計入託管服務的流量。
- 網站 HTML／JavaScript 等介面檔仍照常由網站載入，這不是整站離線安裝。需要 HTTPS（GitHub Pages）或 localhost、IndexedDB、Web Locks、WebAssembly 與 module worker 支援。

此版本的 OpenModelica 是開發版，瀏覽器的支援能力與官方資源可用性可能改變；若資源下載或模擬失敗，介面會顯示錯誤。需使用支援 WebAssembly 與 module worker 的現代瀏覽器；網站不支援完整 Modelica 編輯。

## 工作區

- 開啟網站時畫布為空白模型，可從元件庫新增元件，或從範例載入完整模型。
- 元件庫收錄 211 個元件，依建模用途分成 14 個主分類。風機與風管、泵浦與水路、盤管與熱交換器可分開瀏覽。氣象資料與介質集中在同一類。控制相關元件分為排程與訊號源、運算與邏輯、空調控制器、CDL 與狀態機。
- 搜尋支援中文名稱、英文縮寫、Modelica 類別路徑及範例名稱。可輸入 `FCU`、`CO2`、`泵浦 變速` 或 `Movers.StaticReset`。清空搜尋或按 Esc 會還原先前展開的分類。拖曳元件至畫布，或點擊預覽圖示、說明及官方文件，再選「新增至畫布」。
- `component-library.js` 依元件識別碼排列。同一 Modelica 類別可有不同端口或參數設定，保留各自的元件項目。元件庫、預覽、畫布和範例縮圖共用 `tutorial-icons.js` 的 SVG 圖示。
- 元件庫提供 `FixedTemperature`（室外溫度）、`ThermalConductor`（外牆熱導）、Buildings `MixingVolume`（房間空氣體積及熱容）、`FixedHeatFlow`（室內熱增益）及 `Buildings.Media.Air`（空氣介質 package）。
- 元件庫也提供 `PrescribedTemperature`（訊號指定溫度）與 Buildings CDL `Constant`（實數常數），可將常數輸出接至指定溫度的輸入。熱接點與實數訊號不可混接，同一訊號網路不可有多個輸出；模擬前輸入須有訊號來源。
- `MixingVolume`、室外空氣邊界及水側邊界可設定零至三個流體端口；選取同類型的另一端點後，元件上的「＋」可新增並連接下一個端口。縮減端口數之前須移除受影響的連線；舊模型未指定時保留各元件原本的預設數量。空氣與水流體端口不可互接或連至熱端口；`TemperatureTwoPort` 的 `T` 是可選的實數輸出。
- 元件庫另提供定流量風機、熱回收器、濕式冷卻盤管、室外空氣邊界、水流量源、水壓力邊界、水介質，以及氣象資料讀取器和匯流排。盤管的 `port_a1`／`port_b1` 為水側，`port_a2`／`port_b2` 為空氣側。模擬前控制輸入和氣象匯流排必須有來源，同一網路不可有多個來源。
- 點擊左側元件庫的 **範例 → SpaceCooling → System1** 會先開啟預覽視窗，顯示模型縮圖、Information 段落的繁中翻譯與來源連結。按「載入此範例」才會確認是否取代目前模型；關閉或按 Escape 不會改動模型。
- **範例 → SpaceCooling → System2** 提供模型縮圖及說明預覽，確認後可載入房間、送回風、熱回收器、冷卻盤管、水路及氣象資料網路。預設模擬 10800 秒；預設設計流量與盤管負荷依官方範例數值計算後各自保存，修改一個元件的參數不會自動重新計算其他元件，必要時請一併調整。氣象讀取器使用 Buildings 資源包中的芝加哥 TMY3 檔案；設定的乾球溫度及大氣壓依產生碼採用參數值。
- 元件名稱可在屬性面板編輯，已連接線路會同步更新；名稱不可重複、使用 Modelica 關鍵字或與產生碼內建名稱衝突。新增混合容積時，請指定房間體積、額定空氣質量流率與等效熱容量倍率。
- 載入範例會保留目前分頁，並填入參數及繁體中文說明。Name 是參數名稱，Expression 可輸入數值、公式與中括號單位，Value 顯示唯讀計算結果，Description 可自行填寫。從最後一列新增，按 Esc 還原未套用的變更。切換分頁、匯出或模擬前會驗證並套用。模型 JSON 保存原始公式和說明。
- Name、Expression 與 Description 會依欄寬自動換行，列高隨內容調整。四欄會隨中央工作區寬度縮放。拖曳表頭分隔線可調整各欄比例，按兩下可在可用空間內配合內容調整。按住 Shift 再按兩下可還原全部欄寬。也可以用 Tab 選取分隔線，以方向鍵調整，按 Enter 配合內容。欄寬比例保存在目前瀏覽器。
- 單位寫在數值或括號後，支援乘除、整數次方和括號。例如 `0.5[J/kg/K]` 顯示 0.5 J/(kg·K)，`10[W/m^2/K]` 顯示 10 W/(m²·K)，`2300[kg/m^3]` 顯示 2300 kg/m³。可用底線標記下標，例如 `kg_CO2`。相依公式會推算單位，例如 `2[m]*50[cm]` 得到 1 m²。沒有單位的純數字仍可直接使用。
- 模型使用 SI 數值，`1[kW]` 會換算為 1000 W，`24[degC]` 會換算為 297.15 K。溫差請用 K。支援常見熱流體單位，清單見 engine.js 的 unitScales。無法辨識的單位或不相容的帶單位加減會提示錯誤。代入元件前仍請確認物理量符合欄位用途。
- 可直接從「參數」頁右側的下拉選單切換元件。選取元件後，在「參數」或「建模」點選右側的實數欄位會列出可引用的名稱和計算值。「參數」頁即時顯示草稿的計算值，選取參數後可繼續在同頁修改公式，放棄變更時會一起撤銷該頁的數值綁定。可點選或用方向鍵與 Enter 代入，按 Esc 關閉。直接輸入數值就會解除該欄位的參數連動。參數值使用元件欄位標示的單位，請注意絕對溫度欄位使用 K。
- System1 和 System2 分別載入 Buildings 14.0.0 的 3 和 16 個模型參數。System2 的空氣額定流率 `mA_flow_nominal` 隨房間冷負荷更新，並連動盤管額定冷量和冷水額定流率 `mW_flow_nominal`。若要獨立調整送風或供水控制值，可在右側選取 `mAir_flow` 或 `mWat_flow`，將其屬性改為數值。
- 實數欄位可輸入數值或算式，例如 `10000/30`、`mA_flow_nominal`；「參數」可定義如 `eps=0.8` 的實數參數，供元件使用。支援數值、已定義參數、`+ - * / ^`、括號、`Modelica.Constants.pi`／`e`，以及純量函式 `abs`、`sqrt`、`min`、`max`、`sin`、`cos`、`tan`、`asin`、`acos`、`atan`、`atan2`、`sinh`、`cosh`、`tanh`、`exp`、`log`、`log10`（`min`、`max` 和 `atan2` 使用兩個參數）。函式或 `Modelica` 名稱若被模型參數或元件佔用，相關呼叫會被拒絕。不支援陣列、任意函式或完整 Modelica 語法。未定義名稱、循環參照、非有限運算與超出範圍的結果會被拒絕；JSON 保存公式及參數。清空畫布也會清除模型參數。
- 單一室內固定熱源預設自動產生 `QRooInt_flow`；也可在「參數」明確定義，例如 `QRooInt_flow=1500`，再將熱源的熱傳率設為 `QRooInt_flow`。明確定義本身不會更改尚未綁定的熱源值；移除仍被熱源使用的參數會被拒絕。
- 單一混合容積填妥設計值後，可透過 `mA_flow_nominal` 引用額定流率。也可先在參數表定義該名稱，再將混合容積與控制訊號綁定至此參數。只有未包含流率欄位的舊檔沿用依房間體積估算的行為。
- 單一混合容積的 `V` 預設由元件體積產生；也可明確定義模型參數 `V`，再將房間體積欄位設為 `V`。尚未綁定時，房間體積及依體積推導的額定流率不會因新增參數而改變。
- 新增或刪除元件若會使其他元件引用的自動模型參數消失，操作會被拒絕並顯示原因；可先在「參數」明確定義該參數再重試。新增元件及自動建立的介質名稱會避開已定義的模型參數。
- 混合容積的熱容量倍率及初始化方式、風機的初始化與預設壓力曲線選項、熱回收器兩側流率與壓降、盤管壓降及初始化方式可在屬性面板設定；未設定的欄位維持舊模型預設。盤管可選擇額定冷卻能力或額定熱導度 `UA_nominal`，切換模式時保留另一模式的輸入，但產生碼只使用目前模式的數值。氣象匯流排的實數抽頭可在屬性面板或首次連接抽頭時選擇；多個不同抽頭可使用多個匯流排元件。變更某個已連線匯流排的抽頭會更新該匯流排的所有訊號連線。
- 右側屬性設定依元件顯示中文可折疊區塊，預設展開主要參數和適用的「介質設定」。可同時展開多個區塊，切換元件時保留各自的展開狀態。元件名稱旁的 ⓘ 可開啟說明，欄位旁的 ⓘ 可查看用途和對應變數。盤管設定方式與水流率來源會決定顯示哪些輸入欄位。混合容積與風機的初始溫度 `T_start`、初始壓力 `p_start` 可輸入數值或表達式，留空時沿用介質預設值；初始化值是否影響解取決於能量平衡模式。
- 氣象讀取器的大氣壓與乾球溫度可分別選擇參數、檔案或訊號輸入；選擇訊號輸入後顯示相應端口，切換來源前須移除受影響的連線。氣象資料檔可指定 Buildings 套件內的 `modelica://Buildings/Resources/weatherdata/...mos` 路徑；檔案須包含在已安裝資源中，否則模擬會報錯，模擬不會下載缺少的檔案。
- 水流量源可在訊號輸入與固定流率間切換；切換前須移除受影響的輸入連線。水介質可選固定密度的 `Buildings.Media.Water` 或溫度相關密度的 `Buildings.Media.Specialized.Water.TemperatureDependentDensity`。
- 可加入多個空氣或水介質。選取流體元件，展開右側「介質設定」。下拉選單只列出相容的介質名稱，預設顯示實際使用的介質。熱回收器的兩側可分別選空氣介質，冷卻盤管第 1 側用水、第 2 側用空氣。
- 未指定介質的元件會跟隨同一流體迴路中手動指定的介質，沒有指定時採用模型中第一個同類介質。斷開連線後會重新判斷。修改介質會先列出同一流體迴路中受影響的元件。確認後整個迴路一起切換，取消則保留原設定。連線兩端使用不同介質時，系統會列出兩側的介質及使用元件。選擇其中一種即可統一介質並接線，取消時保留原設定。重新命名會更新引用，使用中的介質無法刪除。
- `MediumA` 和 `MediumW` 是 Modelica replaceable package，不是可用 `connect()` 連接的物理元件。畫布以可選取的介質圖示呈現；勾選預設關閉的「顯示介質關聯」可用灰色虛線顯示介質套用關係。空氣介質可設定初始化預設壓力 `p_default`、溫度 `T_default` 及水蒸氣質量分率 `X_default[1]`；乾空氣質量分率由 `1-X_default[1]` 計算。
- 空氣和水介質的本機圖示參考官方的灰階分子風格，分別以粒子與水分子辨識；預覽仍提供官方圖示。
- 畫布參考 OpenModelica 桌面風格顯示熱傳紅方塊、流體藍圓點、實數訊號方向三角形和氣象匯流排端點；球形元件使用本地徑向漸層。元件名稱下方顯示目前產生碼中的參數綁定或數值，會隨編輯更新。
- 畫布元件圖示統一使用 72 × 72 的繪圖範圍，接點位於元件圖示邊緣，圖示旋轉時保留長寬比例；四端口熱交換器以相反方向呈現兩側流路，室外邊界和房間的接點位於圓形圖示兩側。舊模型匯入後若手動路徑不再符合端點位置，會自動重新繞線並提示，不改變模型連接。
- 元件均直接產生為 Modelica Standard Library 4.1.0 或 Buildings 14.0.0 的模型類別；畫布與清單使用本機繪製的向量圖，參考原生元件的形狀與配色，方便離線辨識，但不是官方圖示的精確重製。元件預覽提供官方文件連結。參考來源：[FixedTemperature](https://build.openmodelica.org/Documentation/Modelica.Thermal.HeatTransfer.Sources.FixedTemperature.html)、[ThermalConductor](https://build.openmodelica.org/Documentation/Modelica.Thermal.HeatTransfer.Components.ThermalConductor.html)、[MixingVolume](https://build.openmodelica.org/Documentation/Buildings.Fluid.MixingVolumes.MixingVolume.html)、[風機](https://build.openmodelica.org/Documentation/Buildings.Fluid.Movers.FlowControlled_m_flow.html)、[冷卻盤管](https://build.openmodelica.org/Documentation/Buildings.Fluid.HeatExchangers.WetCoilEffectivenessNTU.html)。
- 畫布元件符號以本地座標中心旋轉；System1 使用室外溫度 → 外牆熱導 → 房間的主線，室內熱增益以分支接入熱網路。實線依端口類型配色：實數訊號 `#00007F`、氣象匯流排 `#FFCC33`、空氣 `#00A86B`、水 `#007FFF`、熱傳 `#BF0000`；氣象匯流排抽出的實數訊號使用實數線色。布林 `#FF00FF` 與整數 `#FF7F00` 已預留線色，目前尚無對應的訊號元件。灰色虛線只表示 Medium package 綁定；無法繞線時使用紅色虛線及警告。
- `Buildings.Media.Air` 是含水蒸氣的空氣介質模型，具有可設定的預設壓力、溫度及成分；更多模型定義見 [Buildings.Media.Air](https://build.openmodelica.org/Documentation/Buildings.Media.Air.html) 及 [Buildings.Examples.Tutorial.SpaceCooling.System1 的實作說明](https://build.openmodelica.org/Documentation/Buildings.Examples.Tutorial.SpaceCooling.System1.html)。
- System1 範例對應 [Buildings.Examples.Tutorial.SpaceCooling.System1](https://build.openmodelica.org/Documentation/Buildings.Examples.Tutorial.SpaceCooling.System1.html)：室外溫度 −10°C（263.15 K）、外牆熱導度 10000/30 W/K、房間體積 180 m³、室內熱增益 1000 W，模擬 10800 秒。房間溫度 `vol.T` 可在模擬結果中檢視；Buildings 函式庫由使用者預先下載，再於模擬時從本機載入。
- **建模 → 模型視圖**：編輯房間熱交換模型與參數；使用畫布下方的**程式碼視圖**查看、複製即時產生的唯讀 Modelica 程式碼。有效參數輸入、元件及連線變更會立即同步，不需要模擬；刪除範例中的元件後，會依剩餘元件產生宣告、參數與接線，不再要求保留完整 System1 組合。未接齊的模型仍可查看程式碼，但模擬前會檢查端點；房間使用中的 Medium package 仍需保留。無效輸入會標示錯誤並保留模型最後有效值。
- 頂端「匯出模型」可選擇 JSON 或 Modelica `.mo`。`.mo` 下載當前生成的原始碼，檔名採模型名稱；程式碼產生失敗時會顯示原因，不會下載錯誤訊息。`.mo` 不包含目前畫布位置、手動繞線或模擬結束時間，也不能由本網站匯入；要保存或還原完整畫布及設定，請選擇 JSON。
- 在中央工作區的「求解」可查看目前 Case 的起始時間，用秒、分鐘、小時或天輸入時長，也可直接設定結束秒數。切換單位會換算顯示值，保留模型起訖時間。點選「執行模擬」，成功後會自動開啟「結果」。
- 模擬期間編輯區半透明且無法操作，中央面板顯示初始化／載入函式庫／編譯／求解等階段、已耗時間與進度；只有引擎回報百分比時才顯示該階段的實際百分比，未回報時使用不定進度條，不推估剩餘時間。按「中斷模擬」或 Escape 會終止該次 worker、釋放模組操作鎖並恢復編輯，不刪除已下載資源包。模擬成功後自動切換到結果頁；中斷或失敗則留在建模頁。
- 模型視圖畫布標題旁的「顯示元件名稱」可同時切換元件名稱與數值，標籤不使用背景框；「顯示接點名稱」預設關閉，可獨立切換端口標籤，名稱使用產生碼中的 Modelica connector 名稱，例如 `port_a`、`port_b` 與 `heatPort`。拖曳左側元件庫與中央畫布間的分隔線可擴展元件庫，拖曳右側分隔線可調整屬性／變數欄寬；兩側分隔線也可聚焦後使用方向鍵調整。
- 在畫布空白處拖曳可平移，滾輪或「＋／−」按鈕可縮放；按「填滿視窗」可將全部元件置於畫布可見範圍。元件位置可延伸至畫布可視區域以外，並隨模型匯出；空白模型的「填滿視窗」會還原初始視角。
- 在桌面版面中，畫布會隨瀏覽器高度伸縮，模型視圖與程式碼視圖分頁位於建模工作區底部；畫面高度不足時可捲動頁面。
- 行動版在 700px 以下改為單欄縱向捲動；可用觸控點擊元件及端點、拖曳元件或平移畫布，並使用畫布縮放按鈕。設定彈窗會避開螢幕邊緣，桌面版拖曳分隔線則會隱藏。
- 滑鼠停在線段上時，僅突出顯示目前的線段至下一個轉折或接點；拖曳仍會移動該直線段，點擊只選取該線並標示受影響的分支。元件靠近時會縮小繞線間距；若端點被其他元件遮住而無法繞出，仍需移開重疊元件。
- 拖曳元件時，優先調整該元件端點附近的線段，保留其餘路徑及分支接點位置；若移動後線路受阻或無法維持端點方向，受影響的線路會重新繞線。調整後的路徑會隨模型儲存。
- 拖曳連接接點的分支末段時，接點會沿相交的主線滑動並吸附格點；無法維持連接或避開元件的位置不會套用。
- 元件、端點、線段與分支接點會吸附至 12 單位格點；格點會隨畫布平移及縮放。匯入舊模型時會自動對齊，若無法保留手動路徑則重新繞線並提示；模型連接不變。
- 按「一鍵優化布局」或在模型視圖按 **Ctrl+Shift+A**（macOS 亦可使用 Command+Shift+A），會依連線由左向右分層、合併處理迴路、以重心排序減少交叉，並嘗試將熱傳、空氣、水與控制元件分區。間距依畫布元件平均大小計算；為維持既有畫布及匯入相容性，實際座標與路徑仍使用 12 單位格線，而非精確的 0.2U。自動繞線將 0.25U 安全邊距向上取整至格線、避開可見的元件名稱與參數標籤，並以轉彎懲罰減少折線；跨線仍以跳線區分。
- 這是啟發式布局，不保證全局最佳解或所有圖形都能完全分區。無法找到完整且不模糊的線路時會提示並保留原布局；確認後套用新布局會取代既有手動路徑，並將新的折點存入 JSON。完成後以 250ms 過渡並置中顯示，尊重系統減少動態效果的設定。布局可與其他建模操作一起依序復原或重做。
- 載入範例時使用預設優化布局；按「一鍵優化布局」會比較原圖、壓縮空白區段、原位重新繞線和不同間距的分層排列。壓縮時同步移動元件、線段及分支接點，保留端口方向。原圖配線有效且無歧義時，會排除增加匯流排長、最長單線長度或跨線數的方案。獨立的元件群組可依畫布比例分排。優先避免標籤重疊及線路交叉，再考量轉折、線長及整圖可讀大小。若無改善，保留原圖。
- 點擊元件端點後，可點擊既有線段以建立分支及接點；已連接到同一網路的端點不會重複連接。接點隨主線重新繞線或拖曳移動，分支會重新繞線。刪除主線時會列出並確認一併刪除的所有分支；刪除主線端點所屬元件也會一併移除相關分支。分支資訊會保存在匯出的 JSON 中。
- 連線會隨元件位置自動繞開元件。用滑鼠左鍵拖曳線段可調整位置；調整只影響圖形，不改變模型連接或清除模擬結果，並會存入 JSON。若手動路徑因元件移動或遮擋而失效，畫面暫時改用自動繞線並顯示提示；原手動路徑仍會保留，直到重新拖曳或恢復可用。無法繞線時會顯示紅色虛線及警告。刪除含有分支的主線前會顯示確認提示。
- 同一網路的線路分支在三條以上線段交會處顯示接點；兩條穿過彼此的線段則以跨線拱形表示，即使它們在別處連接亦然。跨線不會建立新的連接。不同網路的線段重疊或跨線太靠近線段端點時會顯示警告，請手動分開線段。
- 模擬完成後自動切換至**結果**頁，右側的**變數工作區**顯示每個變數的名稱、目前時間的數值、單位與說明。數值靠左對齊；拖曳名稱與數值欄間的分隔線可移動數值欄，名稱欄會保留最小寬度以避免互相覆蓋。拖曳數值與單位欄間的分隔線則可調整其欄寬。調整位置、旋轉或重新繞線會保留模擬結果。修改參數、連線關係或結束時間會清除舊結果。
- 拖曳變數清單底部的把手可調整清單高度（120–1200 像素），或聚焦把手使用上下方向鍵、Home、End；觸控也支援拖曳。較長清單仍可捲動，調整不會影響模擬結果或曲線選取。
- 每次求解完成後，Y 軸留白，請在變數工作區勾選要繪製的變數。按下方「＋ 新增繪圖區」往下加入 Plot2、Plot3，捲動查看各圖。拖曳圖名或在圖名按 Alt + ↑ / ↓ 可調整順序，每張新圖預設以時間為 X 軸，Y 軸留白。各圖獨立保留 X、Y 軸、曲線顏色、線型和粗細，同一 Case 共用重播時間。按目前圖表的「×」可移除該圖，至少保留一張。
- 「結果」繪圖區預設以時間為 X 軸。點選 X 軸或 Y 軸後，在右側變數工作區直接勾選。X 軸單選，Y 軸可複選。只有一個 Y 軸變數時，可按 ⇄ 交換座標。需要切回時間軸時，點選 X 軸後在變數工作區勾選 time。
- 例如載入 Movers.StaticReset 並求解，X 軸選 `fan1.m_flow`，Y 軸選 `fan1.P`、`fan2.P`、`fan3.P`。折線依模擬時間順序連接同一筆資料的 X、Y 值，保留往返路徑。一般檢視中，任一軸遇到停流遮罩時會略過該筆資料並中斷折線。切換 Case 會保留軸選取和重播位置。
- 每個變數名稱前提供曲線核選方塊；名稱本身仍可切換顯示／隱藏。表頭的核選方塊可全選／取消全選，部分選取時顯示中間狀態。自訂色彩會同步套用曲線、末端標記與圖例，切換變數或播放時維持相同顏色；重新模擬或修改模型清除結果後重設。
- 勾選 Y 軸變數後，點選繪圖區圖例中變數名稱前的線段，可調整顏色、線型（實線、虛線、點線或點畫線）及粗細（1～6 px）。新增曲線時會優先分配尚未使用的線型。
- 變數工作區依元件分組，time 固定在表頭下方。點選元件名稱展開或收合，右側數字顯示已選數量與變數總數。展開時表格會利用下方空間加高，必要時自動捲動至該元件。收合不會取消勾選。單位依 System1、System2 的 OpenModelica 變數定義顯示，無因次量顯示 1，未知單位顯示 —。
- 點擊變數工作區的名稱、數值或單位標題可切換升冪／降冪排序；數值以未四捨五入的最後結果比較，未知單位固定排列在最後。排序不影響勾選、顏色或重播。
- 結果頁右側變數工作區上方提供播放、暫停、速度與進度控制，重播**已完成**的暫態結果，並非控制正在執行的 OpenModelica。播放期間切換曲線會保留重播時間；播放或拖曳進度條時，每張圖的圖例與變數工作區同步顯示當下數值與單位。連續訊號採線性內插，階梯訊號維持上一筆值，同一時間有多筆事件資料時取最後一筆。
- 播放速度預設為「自動」。模擬時間短於 12 秒時放慢至 12 秒，超過 25 秒時加速至 25 秒，其餘以原速播放。也可手動選擇 0.25 至 1000 倍。繪圖縱軸只顯示數值刻度，單位顯示於座標選擇器、圖例與變數工作區。同圖多條曲線共用數值縱軸，建議選擇單位與尺度相近的變數。

## 本機預覽

在此資料夾執行（Python 僅供本機預覽，GitHub Pages 不需要 Python）：

```powershell
py -m http.server 8000 --bind 127.0.0.1
```

使用瀏覽器開啟 <http://127.0.0.1:8000/>。不要直接以 `file://` 開啟，因為瀏覽器會限制 worker 與資源載入。按 `Ctrl+C` 停止。

開啟 <http://127.0.0.1:8000/tests/cross-case.html> 可測試 47 個範例跨 Case 複製到空白及同名衝突模型，並檢查右鍵貼上、公式、介質與復原。

開啟 <http://127.0.0.1:8000/tests/model-edits.html> 可逐一測試 47 個範例的拆線、重接、群組複製與移動、復原與重做，並核對元件屬性、介質、分支及求解程式碼。

開啟 <http://127.0.0.1:8000/tests/engine.html> 可執行結果解析與模型驗證測試，<http://127.0.0.1:8000/tests/replay.html> 可測試介面和結果重播，<http://127.0.0.1:8000/tests/canvas.html> 可測試畫布視角，<http://127.0.0.1:8000/tests/cache.html> 可測試本機資源快取。<http://127.0.0.1:8000/tests/reconstruction.html> 從空白畫布重建兩個範例並比較狀態及產生碼；在網址加上 `?simulate=1` 會使用已安裝資源實際模擬原始和重建模型並比較所有結果，未安裝時跳過，不會下載資源。

## GitHub Pages

將本資料夾推送至 GitHub 儲存庫的 `main` 分支，在儲存庫 **Settings → Pages → Build and deployment → Source** 選擇 **GitHub Actions**。推送後執行 `.github/workflows/pages.yml`，並從 Actions 或 Pages 設定查看發布狀態及網址。

## 第三方元件

`vendor/` 內的 OpenModelica WebAssembly 編譯器及相關檔案，取自 [OpenModelica Playground 官方發行檔](https://playground.openmodelica.org/OpenModelicaCompiler-web-latest.zip)，下載於 2026-11-09；原始 ZIP 的 SHA-256 為 `5691153c4c4d2a1ad2e28094a77ea101046e844e26625d60c75509de58935956`。測試版本為 `v1.28.0-dev.1805+g3d51a586ef.rust`。其 [OpenModelica 原始碼](https://github.com/OpenModelica/OpenModelica/tree/3d51a586ef) 與 [授權條款](vendor/OSMC-License.txt) 由 Open Source Modelica Consortium 提供；另需遵守各相依元件的授權。上游的 nightly 發行檔可能變更，不能假設 `latest` 日後仍是同一版本。
