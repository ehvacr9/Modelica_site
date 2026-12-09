# 元件庫與範例對齊修改報告

## 完成情況

已修正元件名稱、部分參數、表達式與端口操作缺口，並保留從空白畫布重建目前兩個範例的測試。重建測試比較所有模型狀態、元件位置、分支、手動線路及產生碼（僅將未指定的旋轉方向正規化為 0）。完整 Modelica 表達式、所有元件參數與任意介質仍未支援。

## 範例規格

下表的「預設」指本網站元件庫新增元件的預設值，不是 Buildings 函式庫原生預設值。未另註的參數均為 Real；端口數為 Integer。數值分別為：

- `A = 0.6461232604373758 kg/s`，`W = 0.49777066766070416 kg/s`，`Q = -8362.54721669983 W`。
- 無 `mFlow` 時，混合容積的產生碼使用 `V*1.2*6/3600`；單一容積的模型級參數名稱為 `mA_flow_nominal`。

### System1

停止時間 10800 s。下列值均等於元件庫預設值；`mFlow` 和 `nPorts` 未在範例狀態中設定。

| 實例 | Modelica 類別 | 參數／範例設定 |
|---|---|---|
| MediumA | Buildings.Media.Air | `p_default=101325 Pa`、`T_default=293.15 K`、`X_default[1]=0.01` |
| TOut | Modelica.Thermal.HeatTransfer.Sources.FixedTemperature | `T=263.15 K` |
| theCon | Modelica.Thermal.HeatTransfer.Components.ThermalConductor | `G=333.3333333333333 W/K` |
| vol | Buildings.Fluid.MixingVolumes.MixingVolume | `V=180 m³`，自動額定流率；`nPorts=0` |
| preHea | Modelica.Thermal.HeatTransfer.Sources.FixedHeatFlow | `Q_flow=1000 W` |

連接：`TOut.port → theCon.port_a`、`theCon.port_b → vol.heatPort`、`preHea.port → vol.heatPort`。第三條在線路圖中為第二條的分支。

### System2

停止時間 10800 s。下表列出範例儲存的參數；除另註外與元件庫預設相同。

| 實例 | Modelica 類別 | 參數／範例設定 |
|---|---|---|
| MediumA | Buildings.Media.Air | `p_default=101325 Pa`、`T_default=293.15 K`、`X_default[1]=0.01` |
| MediumW | Buildings.Media.Water | 預設固定密度水，可選溫度相關密度水介質 |
| weaDat | Buildings.BoundaryConditions.WeatherData.ReaderTMY3 | `TDryBul=303.15 K` |
| weaBus | Buildings.BoundaryConditions.WeatherData.Bus | 抽頭預設為 `TDryBul` |
| TOut | Modelica.Thermal.HeatTransfer.Sources.PrescribedTemperature | 無狀態參數 |
| theCon | Modelica.Thermal.HeatTransfer.Components.ThermalConductor | `G=333.3333333333333 W/K` |
| vol | Buildings.Fluid.MixingVolumes.MixingVolume | `V=180 m³`、`m_flow_nominal=A`、`nPorts=2`；後兩項不同於新增時的自動流率和 0 個端口 |
| preHea | Modelica.Thermal.HeatTransfer.Sources.FixedHeatFlow | `Q_flow=1000 W` |
| out | Buildings.Fluid.Sources.Outside | 無狀態參數 |
| hex | Buildings.Fluid.HeatExchangers.ConstantEffectiveness | `m1_flow_nominal=A`、`m2_flow_nominal=A`、`eps=0.8` |
| senTemHXOut、senTemSupAir | Buildings.Fluid.Sensors.TemperatureTwoPort | 各自 `m_flow_nominal=A` |
| cooCoi | Buildings.Fluid.HeatExchangers.WetCoilEffectivenessNTU | `m1_flow_nominal=W`、`m2_flow_nominal=A`、`Q_flow_nominal=Q`、`T_a1_nominal=285.15 K`、`T_a2_nominal=298.35 K`、`w_a2_nominal=0.0135 kg/kg` |
| fan | Buildings.Fluid.Movers.FlowControlled_m_flow | `m_flow_nominal=A` |
| souWat | Buildings.Fluid.Sources.MassFlowSource_T | `T=285.15 K` |
| sinWat | Buildings.Fluid.Sources.Boundary_pT | 無狀態參數 |
| mAir_flow、mWat_flow | Buildings.Controls.OBC.CDL.Reals.Sources.Constant | `k=A`、`k=W`；新增時各自預設為 303.15 |

連接：

1. `weaDat.weaBus → weaBus`；`out.weaBus → weaDat.weaBus`（圖形分支）。
2. `weaBus.TDryBul → TOut.T`；`TOut.port → theCon.port_a`。
3. `theCon.port_b → vol.heatPort`；`preHea.port → vol.heatPort`（圖形分支）。
4. `fan.port_b → vol.ports[1]`；`vol.ports[2] → hex.port_a2`。
5. `out.ports[1] → hex.port_a1`；`out.ports[2] → hex.port_b2`。
6. `souWat.ports[1] → cooCoi.port_a1`；`cooCoi.port_b1 → sinWat.ports[1]`。
7. `mAir_flow.y → fan.m_flow_in`；`mWat_flow.y → souWat.m_flow_in`。
8. `hex.port_b1 → senTemHXOut.port_a`；`senTemHXOut.port_b → cooCoi.port_a2`；`cooCoi.port_b2 → senTemSupAir.port_a`；`senTemSupAir.port_b → fan.port_a`。

### 參數編輯與仍固定的設定

- 混合容積：`energyDynamics=FixedInitial`（Enumeration）、`mSenFac=3`（Real）均可編輯；可選 `T_start`、`p_start`（Real，留空使用介質預設）。介質由唯一空氣 package redeclare。
- 風機：`energyDynamics=SteadyState`（Enumeration）及 `nominalValuesDefineDefaultPressureCurve=true`（Boolean）均可編輯，亦可選 `T_start`、`p_start`；關閉預設壓力曲線確認後 Buildings 可能提示警告。
- 熱回收器：`dp1_nominal=200 Pa`、`dp2_nominal=200 Pa`（Real）及第二側額定流率均可編輯，留空時第二側流率與第一側相同。
- 盤管：`dp1_nominal=6000 Pa`、`dp2_nominal=200 Pa`（Real）、`show_T=true`（Boolean）、`energyDynamics=FixedInitial`（Enumeration）可編輯；`use_Q_flow_nominal=true` 可切換為額定熱導 `UA_nominal` 模式（本網站初始值 1000 W/K）。兩種模式的輸入各自保留，但產生碼只輸出目前模式的參數。
- 水源：`nPorts=1`（Integer）可設定；`use_m_flow_in=true`（Boolean）可切換為固定 `m_flow`。室外邊界 `nPorts=2`，水壓力邊界 `nPorts=1` 均可設定。
- 天氣讀取器：`pAtmSou` 和 `TDryBulSou` 預設為 `DataSource.Parameter`，可切換為 `File` 或 `Input`；大氣壓與 Buildings 內的 `.mos` 天氣資源路徑可編輯。
- 單一容積的 `V`、`mA_flow_nominal` 與單一固定熱源的 `QRooInt_flow` 預設由元件值推導，也可明確定義並讓元件引用。明確定義參數不會改變尚未綁定的房間體積、流率或熱源。

## 修改與尚存缺口

- [app.js](./app.js)：元件名稱與模型參數可編輯；元件屬性、天氣抽頭、條件輸入及陣列端口與新增元件共用操作。屬性面板依 General／Nominal／Initialization／Dynamics 分類，支援鍵盤切換及空分類提示。
- [engine.js](./engine.js)：提供共用參數 Schema、運算式驗證、介質與天氣資料來源，以及對應的 Modelica 產生碼。
- 修正 `QRooInt_flow` 與自動產生參數的名稱衝突，允許熱源設定為明確定義的模型參數，並保留舊範例的產生碼。
- 修正 `mA_flow_nominal` 與自動產生參數的名稱衝突，允許房間與其他元件共用明確定義的額定流率。
- 修正 `V` 與自動產生參數的名稱衝突，允許房間引用明確定義的體積，且未綁定時仍以房間實際體積推導流率。
- 新增或刪除元件前驗證候選模型，防止房間或熱源數量變化導致其他元件的自動參數引用失效；新元件及自動介質命名會避開模型參數。
- [router.js](./router.js)、[workspace.css](./workspace.css)：支援新增端口的定位與外觀。[index.html](./index.html) 新增模型參數及天氣抽頭對話框，並更新資源版本。
- 算式支援數值、模型參數、四則運算、次方、括號、部分純量數學函式及 `Modelica.Constants.pi`／`e`；仍不是完整 Modelica 表達式語法。未涵蓋所有繼承參數；水介質提供兩種選項，介質只支援每種類型各一個。
- 混合容積及流體邊界最多三個端口，可在選取另一同類流體端點後自動新增下一個；天氣匯流排可從屬性面板或首次連接時選擇 Buildings 定義的實數抽頭。

## 驗證

- [tests/reconstruction.html](./tests/reconstruction.html) 與 [tests/reconstruction.js](./tests/reconstruction.js)：以合成 DOM 事件操作元件庫預覽、屬性欄位、端口、分支線段及拖曳，從空白畫布重建兩個範例，逐一比較模型狀態及產生碼；檢查載入範例的 Schema 欄位與選項，並實際修改參數及隱含預設值。端口另以畫面命中測試確認未遮擋，但其餘合成事件不等同真實滑鼠操作。
- 可在測試網址加上 `?simulate=1`，使用本機已安裝資源依序模擬原始與重建模型，按變數與時間點比較全部結果（絕對與相對容差均為 `1e-8`）。未安裝資源時明確標示跳過，不自動下載。
- 實測結果：重建及屬性測試 17 項、OpenModelica 模擬測試 9 項通過；System1、System2 的原始與重建模型模擬逐點一致。明確綁定相同的房間體積後，System1 的時間及房間溫度逐點一致。明確綁定額定空氣流率後，System2 的時間、房間溫度與風機流率逐點一致，穩定後流率亦符合設定值。明確綁定室內熱增益參數後，實際模擬確認提高熱增益會使房間溫度上升。天氣條件輸入與水介質、天氣檔案、流體邊界陣列，以及盤管 UA、風機、初始化及數學函式表達式的四個變體也分別實際模擬成功，房間初始溫度 300 K 已核對。
- 引擎測試 32 項、畫布測試 54 項及結果回放測試 19 項通過。
