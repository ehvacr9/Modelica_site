# Modelica Studio 網頁

以 OpenModelica 建立建築熱傳與空調模型的靜態網站，適合部署到 GitHub Pages。元件庫與範例包含 Buildings `SpaceCooling.System1` 和 `System2`；可連線、設定參數、匯入／匯出 JSON、匯出 Modelica 原始碼，並顯示模擬曲線。

## 模擬方式

使用 OpenModelica 官方 Playground 的瀏覽器版 WebAssembly 編譯器，在瀏覽器本機執行模型，而非呼叫 OMWebBook 的遠端模擬 API。模型及其模擬結果不會由本網站上傳到伺服器。

### 資源包下載

- 開啟頂端「資源包下載」，自行按綠底白字的「下載資源包」後才會下載大型運算資源，包含 OpenModelica WebAssembly 引擎、數值運算模組、Modelica Standard Library 4.1.0、Buildings 14.0.0 及相依函式庫。首次安裝需要網路、可能需要數分鐘及數百 MB 空間；紅底白字的「清除（釋出空間）」可刪除下載的資源。
- 安裝會執行一個房間熱交換模型以驗證資源完整性，成功才標示「已安裝」。不會取代目前模型或結果。下載失敗會顯示錯誤，已完整保存的檔案可在重試時重用；未完成的單一檔案需重新下載。舊版已保存的函式庫檔案也可重用，但仍需完成一次安裝。
- 後續開啟網站，直接從 IndexedDB 讀取已安裝的引擎與函式庫，不依賴瀏覽器 HTTP 暫存。模擬不會自動下載；尚未安裝或缺少資源時，會提示到「資源包下載」下載。每次開頁後的第一次模擬仍需初始化引擎並解析大型函式庫，可能需要數分鐘；同一分頁後續模擬重用已就緒的 worker 與函式庫，不再每次重新載入。中斷、錯誤、清除資源包或關閉分頁會釋放引擎，下一次需要重新初始化。
- 檢查本機資源包或初始化 WebAssembly 引擎若分別超過 120 秒或 180 秒，會停止等待並顯示錯誤；引擎初始化逾時也會終止 worker。其後的函式庫準備、載入與求解共受 600 秒的引擎執行時限保護。資源檢查期間亦可按「中斷模擬」立即返回。
- 面板顯示模組資料大小；「清除（釋出空間）」會刪除本網站保存的引擎、函式庫及安裝紀錄，不刪除畫布模型或目前結果，下次模擬前需重新下載。容量為模組位元組數，不包含瀏覽器資料庫額外管理空間。其他分頁有下載、模擬或清除工作時，操作會明確拒絕，避免互相覆蓋。
- 模組保存於同一瀏覽器設定檔及同一網站來源的網站儲存空間，不是作業系統下載資料夾。下載時申請 `navigator.storage.persist()`，面板會顯示是否獲准；瀏覽器未核准、空間不足、使用無痕模式或清除網站資料時，仍可能需要重新下載。無法保證永久保存。
- 下載資源包佔用的是**使用者裝置的磁碟空間**，不會寫回開發者 GitHub 儲存庫或增加網站主機的儲存用量；網站原本提供下載的檔案則仍佔用其原有託管空間，提供下載也可能計入託管服務的流量。
- 網站 HTML／JavaScript 等介面檔仍照常由網站載入，這不是整站離線安裝。需要 HTTPS（GitHub Pages）或 localhost、IndexedDB、Web Locks、WebAssembly 與 module worker 支援。

此版本的 OpenModelica 是開發版，瀏覽器的支援能力與官方資源可用性可能改變；若資源下載或模擬失敗，介面會顯示錯誤。需使用支援 WebAssembly 與 module worker 的現代瀏覽器；網站不支援完整 Modelica 編輯。

## 工作區

- 開啟網站時畫布為空白模型，可從元件庫新增元件，或從範例載入完整模型。
- 元件庫以 Windows 檔案總管式樹狀清單呈現，依 HVAC 建模用途分為房間與熱傳、熱源與溫度邊界、空調設備、流體邊界、感測器、控制與訊號、天氣資料及介質，不以函式庫來源區分。元件保留完整 Modelica 類別與官方文件連結；點選可預覽圖示及繁中功能摘要，按「新增至畫布」才加入模型。關閉預覽不會改動模型，也可直接拖曳元件到畫布。預覽中的官方圖示需網路連線，載入失敗會顯示提示；畫布上的元件仍可直接點選編輯屬性。
- 元件庫提供 `FixedTemperature`（室外溫度）、`ThermalConductor`（外牆熱導）、Buildings `MixingVolume`（房間空氣體積及熱容）、`FixedHeatFlow`（室內熱增益）及 `Buildings.Media.Air`（空氣介質 package）。
- 元件庫也提供 `PrescribedTemperature`（訊號指定溫度）與 Buildings CDL `Constant`（實數常數），可將常數輸出接至指定溫度的輸入。熱接點與實數訊號不可混接，同一訊號網路不可有多個輸出；模擬前輸入須有訊號來源。
- `MixingVolume` 可設定零至兩個空氣流體端口；縮減端口數之前須移除受影響的連線，舊模型未指定時保留零端口。空氣與水流體端口不可互接或連至熱端口；`TemperatureTwoPort` 的 `T` 是可選的實數輸出。
- 元件庫另提供定流量風機、熱回收器、濕式冷卻盤管、室外空氣邊界、水流量源、水壓力邊界、水介質，以及天氣資料讀取器和總線。盤管的 `port_a1`／`port_b1` 為水側，`port_a2`／`port_b2` 為空氣側。模擬前控制輸入和天氣總線必須有來源，同一網路不可有多個來源。
- 點擊左側元件庫的 **範例 → SpaceCooling → System1** 會先開啟預覽視窗，顯示直接連結自 OpenModelica 官方文件的模型縮圖、Information 段落的繁中翻譯與來源連結；縮圖需連線載入，失敗時會顯示提示。按「載入此範例」才會確認是否取代目前模型；關閉或按 Escape 不會改動模型。
- **範例 → SpaceCooling → System2** 提供官方模型圖及說明預覽，確認後可載入房間、送回風、熱回收器、冷卻盤管、水路及天氣資料網路。預設模擬 10800 秒；預設設計流量與盤管負荷依官方範例數值計算後各自保存，修改一個元件的參數不會自動重新計算其他元件，必要時請一併調整。天氣讀取器使用 Buildings 資源包中的芝加哥 TMY3 檔案；設定的乾球溫度及大氣壓依產生碼採用參數值。
- `MediumA` 和 `MediumW` 是 Modelica replaceable package，不是可用 `connect()` 連接的物理元件。畫布以 package 方塊及灰色虛線表示介質套用關係。空氣介質可設定初始化預設壓力 `p_default`、溫度 `T_default` 及水蒸氣質量分率 `X_default[1]`；乾空氣質量分率由 `1-X_default[1]` 計算。
- 空氣和水介質的本機圖示參考官方的灰階分子風格，分別以粒子與水分子辨識；預覽仍提供官方圖示。
- 元件均直接產生為 Modelica Standard Library 4.1.0 或 Buildings 14.0.0 的模型類別；畫布與清單使用本機繪製的向量圖，參考原生元件的形狀與配色，方便離線辨識，但不是官方圖示的精確重製。官方圖示可在元件預覽中查看。參考來源：[FixedTemperature](https://build.openmodelica.org/Documentation/Modelica.Thermal.HeatTransfer.Sources.FixedTemperature.html)、[ThermalConductor](https://build.openmodelica.org/Documentation/Modelica.Thermal.HeatTransfer.Components.ThermalConductor.html)、[MixingVolume](https://build.openmodelica.org/Documentation/Buildings.Fluid.MixingVolumes.MixingVolume.html)、[風機](https://build.openmodelica.org/Documentation/Buildings.Fluid.Movers.FlowControlled_m_flow.html)、[冷卻盤管](https://build.openmodelica.org/Documentation/Buildings.Fluid.HeatExchangers.WetCoilEffectivenessNTU.html)。
- 畫布元件符號以本地座標中心旋轉；System1 使用室外溫度 → 外牆熱導 → 房間的主線，室內熱增益以分支接入熱網路。實線代表熱傳、空氣、水、天氣或控制訊號連接，虛線只表示 Medium package 綁定。
- `Buildings.Media.Air` 是含水蒸氣的空氣介質模型，具有可設定的預設壓力、溫度及成分；更多模型定義見 [Buildings.Media.Air](https://build.openmodelica.org/Documentation/Buildings.Media.Air.html) 及 [Buildings.Examples.Tutorial.SpaceCooling.System1 的實作說明](https://build.openmodelica.org/Documentation/Buildings.Examples.Tutorial.SpaceCooling.System1.html)。
- System1 範例對應 [Buildings.Examples.Tutorial.SpaceCooling.System1](https://build.openmodelica.org/Documentation/Buildings.Examples.Tutorial.SpaceCooling.System1.html)：室外溫度 −10°C（263.15 K）、外牆熱導度 10000/30 W/K、房間體積 180 m³、室內熱增益 1000 W，模擬 10800 秒。房間溫度 `vol.T` 可在模擬結果中檢視；Buildings 函式庫由使用者預先下載，再於模擬時從本機載入。
- **建模 → 模型視圖**：編輯房間熱交換模型與參數；使用畫布下方的**程式碼視圖**查看、複製即時產生的唯讀 Modelica 程式碼。有效參數輸入、元件及連線變更會立即同步，不需要模擬；刪除範例中的元件後，會依剩餘元件產生宣告、參數與接線，不再要求保留完整 System1 組合。未接齊的模型仍可查看程式碼，但模擬前會檢查端點；房間使用中的 Medium package 仍需保留。無效輸入會標示錯誤並保留模型最後有效值。
- 頂端「匯出模型」可選擇 JSON 或 Modelica `.mo`。`.mo` 下載當前生成的原始碼，檔名採模型名稱；程式碼產生失敗時會顯示原因，不會下載錯誤訊息。`.mo` 不包含目前畫布位置、手動繞線或模擬結束時間，也不能由本網站匯入；要保存或還原完整畫布及設定，請選擇 JSON。
- 模擬結束時間由頂端「執行模擬」旁的齒輪按鈕設定，不再佔用元件屬性面板；點選畫布或按 Escape 可收合設定面板。
- 模擬期間編輯區半透明且無法操作，中央面板顯示初始化／載入函式庫／編譯／求解等階段、已耗時間與進度；只有引擎回報百分比時才顯示該階段的實際百分比，未回報時使用不定進度條，不推估剩餘時間。按「中斷模擬」或 Escape 會終止該次 worker、釋放模組操作鎖並恢復編輯，不刪除已下載資源包。模擬成功後自動切換到結果頁；中斷或失敗則留在建模頁。
- 模型視圖畫布標題旁的「顯示接點名稱」開關會切換元件端口標籤；名稱使用產生碼中的 Modelica connector 名稱，例如 `port_a`、`port_b` 與 `heatPort`。拖曳左側元件庫與中央畫布間的分隔線可擴展元件庫，拖曳右側分隔線可調整屬性／變數欄寬；兩側分隔線也可聚焦後使用方向鍵調整。
- 在畫布空白處拖曳可平移，滾輪或「＋／−」按鈕可縮放；按「填滿視窗」可將全部元件置於畫布可見範圍。元件位置可延伸至畫布可視區域以外，並隨模型匯出；空白模型的「填滿視窗」會還原初始視角。
- 在桌面版面中，畫布會隨瀏覽器高度伸縮，模型視圖與程式碼視圖分頁位於建模工作區底部；畫面高度不足時可捲動頁面。
- 行動版在 700px 以下改為單欄縱向捲動；可用觸控點擊元件及端點、拖曳元件或平移畫布，並使用畫布縮放按鈕。設定彈窗會避開螢幕邊緣，桌面版拖曳分隔線則會隱藏。
- 滑鼠停在線段上時，僅突出顯示目前的線段至下一個轉折或接點；拖曳仍會移動該直線段，點擊則會確認刪除整條連線及其分支。元件靠近時會縮小繞線間距；若端點被其他元件遮住而無法繞出，仍需移開重疊元件。
- 拖曳元件時，優先調整該元件端點附近的線段，保留其餘路徑及分支接點位置；若移動後線路受阻或無法維持端點方向，受影響的線路會重新繞線。調整後的路徑會隨模型儲存。
- 拖曳連接接點的分支末段時，接點會沿相交的主線滑動並吸附格點；無法維持連接或避開元件的位置不會套用。
- 元件、端點、線段與分支接點會吸附至 12 單位格點；格點會隨畫布平移及縮放。匯入舊模型時會自動對齊，若無法保留手動路徑則重新繞線並提示；模型連接不變。
- 按「優化布局」或在模型視圖按 **Ctrl+Shift+A**（macOS 亦可使用 Command+Shift+A），會參照 Simulink 自動整理的操作方式：依連線由左向右分層、將迴路合併處理、以相鄰層的重心排序減少交叉、統一間距並重新進行正交繞線。熱傳連接本身沒有訊號方向，布局以熱源、房間角色與端口慣例推定閱讀方向，不改變物理語義。候選布局會評估交叉、重疊、轉折、長度與緊湊程度；不增加原有跨線或將無警告布局變成有警告布局。這不是 Simulink 原始演算法，也不保證全局最佳解。確認後若套用新布局，既有手動線路將被取代；無法完整繞線或沒有較佳方案時保留原布局。此功能不改變模型連接或清除模擬結果；輸入欄位與對話框內不攔截快捷鍵。
- 載入範例時會套用相同的優化布局；對未修改的範例再次優化，不會改變模型圖。
- 點擊元件端點後，可點擊既有線段以建立分支及接點；已連接到同一網路的端點不會重複連接。接點隨主線重新繞線或拖曳移動，分支會重新繞線。刪除主線時會列出並確認一併刪除的所有分支；刪除主線端點所屬元件也會一併移除相關分支。分支資訊會保存在匯出的 JSON 中。
- 連線會隨元件位置自動繞開元件。用滑鼠左鍵拖曳線段可調整位置；調整只影響圖形，不改變模型連接或清除模擬結果，並會存入 JSON。若手動路徑因元件移動或遮擋而失效，畫面暫時改用自動繞線並顯示提示；原手動路徑仍會保留，直到重新拖曳或恢復可用。無法繞線時會顯示紅色虛線及警告。點擊連線後須確認才會刪除。
- 同一網路的線路分支在三條以上線段交會處顯示接點；兩條穿過彼此的線段則以跨線拱形表示，即使它們在別處連接亦然。跨線不會建立新的連接。不同網路的線段重疊或跨線太靠近線段端點時會顯示警告，請手動分開線段。
- 模擬完成後自動切換至**結果**頁，右側的**變數工作區**顯示每個變數的名稱、最後一筆數值與單位。數值靠左對齊；拖曳名稱與數值欄間的分隔線可移動數值欄，名稱欄會保留最小寬度以避免互相覆蓋。拖曳數值與單位欄間的分隔線則可調整其欄寬。若修改模型或模擬設定，舊結果會清除，需重新模擬。
- 拖曳變數清單底部的把手可調整清單高度（120–1200 像素），或聚焦把手使用上下方向鍵、Home、End；觸控也支援拖曳。較長清單仍可捲動，調整不會影響模擬結果或曲線選取。
- 每個變數名稱前提供曲線核選方塊與可點選的顏色方塊；名稱本身仍可切換顯示／隱藏。表頭的核選方塊可全選／取消全選，部分選取時顯示中間狀態。自訂色彩會同步套用曲線、末端標記與圖例，切換變數或播放時維持相同顏色；重新模擬或修改模型清除結果後重設。System1 範例預設繪製房間溫度 `vol.T`。
- 點擊變數工作區的名稱、數值或單位標題可切換升冪／降冪排序；數值以未四捨五入的最後結果比較，未知單位固定排列在最後。排序不影響勾選、顏色或重播。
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
