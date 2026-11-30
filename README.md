# Modelica Studio 網頁

以 OpenModelica 建立建築熱傳模型的靜態網站，適合部署到 GitHub Pages。元件庫與預設範例聚焦於 Buildings `SpaceCooling.System1` 的房間熱交換系統；可連線、設定參數、匯入／匯出 JSON，並顯示 Modelica 程式碼和模擬曲線。

## 模擬方式

使用 OpenModelica 官方 Playground 的瀏覽器版 WebAssembly 編譯器，在瀏覽器本機執行模型，而非呼叫 OMWebBook 的遠端模擬 API。模型及其模擬結果不會由本網站上傳到伺服器。首次執行須下載編譯器、Modelica Standard Library 及 Buildings 14.0.0；函式庫由 OpenModelica 指定的來源下載，因此需要網路，首次下載與載入大型函式庫可能需要數分鐘。下載的函式庫檔案會存入瀏覽器的 IndexedDB，後續模擬可由裝置快取回填，避免重複從網路下載。瀏覽器清除網站資料、儲存空間不足或快取遭瀏覽器回收時，仍需重新下載；新資源首次使用時也需網路。

此版本的 OpenModelica 是開發版，瀏覽器的支援能力與官方資源可用性可能改變；若資源下載或模擬失敗，介面會顯示錯誤。需使用支援 WebAssembly 與 module worker 的現代瀏覽器。目前模型針對單一房間熱交換系統，不支援完整 Modelica 編輯。

## 工作區

- 元件庫提供 `FixedTemperature`（室外溫度）、`ThermalConductor`（外牆熱導）、Buildings `MixingVolume`（房間空氣體積及熱容）、`FixedHeatFlow`（室內熱增益）及 `Buildings.Media.Air`（空氣介質 package）。
- `MediumA` 是 Modelica replaceable package，不是可用 `connect()` 連接的物理元件。畫布以無熱端口的 package 方塊及灰色虛線表示它套用至房間；產生的程式碼使用 `replaceable package MediumA = Buildings.Media.Air(...)`，並在 `MixingVolume` 上 `redeclare package Medium = MediumA`。可設定初始化預設壓力 `p_default`、溫度 `T_default` 及水蒸氣質量分率 `X_default[1]`；乾空氣質量分率由 `1-X_default[1]` 計算。
- 元件均直接產生為 Modelica Standard Library 4.1.0 或 Buildings 14.0.0 的模型類別；不再提供舊版自製電氣元件。圖示依官方 `Icon` 的符號語彙重新繪製：`FixedTemperature` 使用斜線填充方框、K 標記與熱流箭頭，`ThermalConductor` 使用斜線填充導熱體，`FixedHeatFlow` 使用雙箭頭與端子，`MixingVolume` 使用容積槽，`Air` 使用 package 圖示。參考來源：[FixedTemperature](https://github.com/modelica/ModelicaStandardLibrary/blob/v4.1.0/Modelica/Thermal/HeatTransfer/Sources/FixedTemperature.mo)、[ThermalConductor](https://github.com/modelica/ModelicaStandardLibrary/blob/v4.1.0/Modelica/Thermal/HeatTransfer/Components/ThermalConductor.mo)、[FixedHeatFlow](https://github.com/modelica/ModelicaStandardLibrary/blob/v4.1.0/Modelica/Thermal/HeatTransfer/Sources/FixedHeatFlow.mo)、[MixingVolume](https://github.com/lbl-srg/modelica-buildings/blob/v14.0.0/Buildings/Fluid/MixingVolumes/MixingVolume.mo)、[Buildings.Media.Air](https://github.com/lbl-srg/modelica-buildings/blob/v14.0.0/Buildings/Media/Air.mo)。
- 畫布元件符號以本地座標中心旋轉，接點位置與 `HeatPort` 方向一致；System1 使用室外溫度 → 外牆熱導 → 房間的主線，室內熱增益以分支接入熱網路。實線代表熱傳連接，虛線只表示 Medium package 綁定。
- `Buildings.Media.Air` 是含水蒸氣的空氣介質模型，具有可設定的預設壓力、溫度及成分；更多模型定義見 [Buildings.Media.Air](https://build.openmodelica.org/Documentation/Buildings.Media.Air.html) 及 [Buildings.Examples.Tutorial.SpaceCooling.System1 的實作說明](https://build.openmodelica.org/Documentation/Buildings.Examples.Tutorial.SpaceCooling.System1.html)。
- 預設範例對應 [Buildings.Examples.Tutorial.SpaceCooling.System1](https://build.openmodelica.org/Documentation/Buildings.Examples.Tutorial.SpaceCooling.System1.html)：室外溫度 −10°C（263.15 K）、外牆熱導度 10000/30 W/K、房間體積 180 m³、室內熱增益 1000 W，模擬 10800 秒。房間溫度 `vol.T` 可在模擬結果中檢視；Buildings 函式庫由 OpenModelica 在模擬時安裝／載入。
- **建模 → 模型視圖**：編輯房間熱交換模型與參數；使用畫布下方的**程式碼視圖**查看、複製產生的唯讀 Modelica 程式碼。
- 模擬結束時間由頂端「執行模擬」旁的齒輪按鈕設定，不再佔用元件屬性面板；點選畫布或按 Escape 可收合設定面板。
- 模型視圖畫布標題旁的「顯示接點名稱」開關會切換元件端口標籤；名稱使用產生碼中的 Modelica connector 名稱，例如 `port_a`、`port_b` 與 `heatPort`。拖曳左側元件庫與中央畫布間的分隔線可擴展元件庫，拖曳右側分隔線可調整屬性／變數欄寬；兩側分隔線也可聚焦後使用方向鍵調整。
- 在畫布空白處拖曳可平移，滾輪或「＋／−」按鈕可縮放；按「填滿視窗」可將全部元件置於畫布可見範圍。元件位置可延伸至畫布可視區域以外，並隨模型匯出；空白模型的「填滿視窗」會還原初始視角。
- 在桌面版面中，畫布會隨瀏覽器高度伸縮，模型視圖與程式碼視圖分頁位於建模工作區底部；畫面高度不足時可捲動頁面。
- 行動版在 700px 以下改為單欄縱向捲動；可用觸控點擊元件及端點、拖曳元件或平移畫布，並使用畫布縮放按鈕。設定彈窗會避開螢幕邊緣，桌面版拖曳分隔線則會隱藏。
- 滑鼠停在線段上時，僅突出顯示目前的線段至下一個轉折或接點；拖曳仍會移動該直線段，點擊則會確認刪除整條連線及其分支。元件靠近時會縮小繞線間距；若端點被其他元件遮住而無法繞出，仍需移開重疊元件。
- 拖曳元件時，優先調整該元件端點附近的線段，保留其餘路徑及分支接點位置；若移動後線路受阻或無法維持端點方向，受影響的線路會重新繞線。調整後的路徑會隨模型儲存。
- 拖曳連接接點的分支末段時，接點會沿相交的主線滑動並吸附格點；無法維持連接或避開元件的位置不會套用。
- 元件、端點、線段與分支接點會吸附至 12 單位格點；格點會隨畫布平移及縮放。匯入舊模型時會自動對齊，若無法保留手動路徑則重新繞線並提示；模型連接不變。
- 按「優化布局」會依連接分組，對元件排列與間距進行整體繞線評分，考量交叉、重疊、轉折、短碎線及長度。若原布局有效，候選布局不會增加跨線、轉折、短碎線或重疊，也不會讓原本無警告的布局出現線路警告；找不到更好的候選時會保留原布局及手動線路。搜尋為有限候選的啟發式方法，不能保證任意模型的數學全局最佳解；大型模型會減少候選數。確認後若套用新布局，既有手動線路將被取代；若無法完成繞線，原布局不會變更。不同網路的重疊或過近交叉仍可能需要手動調整，畫面會顯示警告。此功能不改變模型連接或清除模擬結果。
- 載入範例時會套用相同的優化布局；對未修改的範例再次優化，不會改變模型圖。
- 點擊元件端點後，可點擊既有線段以建立分支及接點；已連接到同一網路的端點不會重複連接。接點隨主線重新繞線或拖曳移動，分支會重新繞線。刪除主線時會列出並確認一併刪除的所有分支；刪除主線端點所屬元件也會一併移除相關分支。分支資訊會保存在匯出的 JSON 中。
- 連線會隨元件位置自動繞開元件。用滑鼠左鍵拖曳線段可調整位置；調整只影響圖形，不改變模型連接或清除模擬結果，並會存入 JSON。若手動路徑因元件移動或遮擋而失效，畫面暫時改用自動繞線並顯示提示；原手動路徑仍會保留，直到重新拖曳或恢復可用。無法繞線時會顯示紅色虛線及警告。點擊連線後須確認才會刪除。
- 同一網路的線路分支在三條以上線段交會處顯示接點；兩條穿過彼此的線段則以跨線拱形表示，即使它們在別處連接亦然。跨線不會建立新的連接。不同網路的線段重疊或跨線太靠近線段端點時會顯示警告，請手動分開線段。
- 模擬完成後，切換至**結果**頁，右側的**變數工作區**顯示每個變數的名稱、最後一筆數值與單位。數值靠左對齊；拖曳名稱與數值欄間的分隔線可移動數值欄，名稱欄會保留最小寬度以避免互相覆蓋。拖曳數值與單位欄間的分隔線則可調整其欄寬。若修改模型或模擬設定，舊結果會清除，需重新模擬。
- 點選變數名稱可顯示曲線，再次點選可隱藏；可同時顯示多條曲線。System1 範例預設繪製房間溫度 `vol.T`。
- 結果頁右側變數工作區上方提供播放、暫停、速度與進度控制，重播**已完成**的暫態結果，並非控制正在執行的 OpenModelica。播放期間切換曲線會保留重播時間；變數工作區的數值仍為模擬結束時的值。
- 播放速度初始為 1 倍，可調整至 1000 倍。繪圖縱軸只顯示數值刻度，單位顯示於變數工作區；同圖多條曲線共用數值縱軸。

## 本機預覽

在此資料夾執行（Python 僅供本機預覽，GitHub Pages 不需要 Python）：

```powershell
py -m http.server 8000 --bind 127.0.0.1
```

使用瀏覽器開啟 <http://127.0.0.1:8000/>。不要直接以 `file://` 開啟，因為瀏覽器會限制 worker 與資源載入。按 `Ctrl+C` 停止。

開啟 <http://127.0.0.1:8000/tests/engine.html> 可執行結果解析與模型驗證測試，<http://127.0.0.1:8000/tests/replay.html> 可測試介面和結果重播，<http://127.0.0.1:8000/tests/canvas.html> 可測試畫布視角，<http://127.0.0.1:8000/tests/cache.html> 可測試本機資源快取。

## GitHub Pages

將本資料夾推送至 GitHub 儲存庫的 `main` 分支，在儲存庫 **Settings → Pages → Build and deployment → Source** 選擇 **GitHub Actions**。推送後執行 `.github/workflows/pages.yml`，並從 Actions 或 Pages 設定查看發布狀態及網址。

## 第三方元件

`vendor/` 內的 OpenModelica WebAssembly 編譯器及相關檔案，取自 [OpenModelica Playground 官方發行檔](https://playground.openmodelica.org/OpenModelicaCompiler-web-latest.zip)，下載於 2026-11-09；原始 ZIP 的 SHA-256 為 `5691153c4c4d2a1ad2e28094a77ea101046e844e26625d60c75509de58935956`。測試版本為 `v1.28.0-dev.1805+g3d51a586ef.rust`。其 [OpenModelica 原始碼](https://github.com/OpenModelica/OpenModelica/tree/3d51a586ef) 與 [授權條款](vendor/OSMC-License.txt) 由 Open Source Modelica Consortium 提供；另需遵守各相依元件的授權。上游的 nightly 發行檔可能變更，不能假設 `latest` 日後仍是同一版本。
