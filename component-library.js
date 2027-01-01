"use strict";

// Order by modelling task. The type key, not the Modelica path, identifies
// a preset: several components can expose different ports on the same class.
const componentCatalog = {
  "空調箱與末端設備": [
    ["雙風管・設備與水路", "dd_fil dd_preHeaCoi dd_cooCoi dd_fanSupHot dd_fanSupCol dd_fanRet dd_sinHea dd_sinCoo dd_valCoo dd_souCoo dd_souHea dd_eco dd_heaCoi dd_valPreHea dd_pumPreHea dd_valHea", "DualFanDualDuct 雙風機雙風管"],
    ["雙風管・風管分歧", "dd_splRetRoo1 dd_splRetSou dd_splRetEas dd_splRetNor dd_splSupRoo1Hot dd_splSupSouHot dd_splSupEasHot dd_splSupNorHot dd_splHotColDec dd_splCol1 dd_splCol2 dd_splSupRoo1Col dd_splSupSouCol dd_splSupEasCol dd_splSupNorCol", "DualFanDualDuct 雙風機雙風管"],
    ["雙風管・空調區與氣象", "dd_amb dd_cor dd_sou dd_eas dd_nor dd_wes dd_weaDat dd_weaBus dd_flo", "DualFanDualDuct 雙風機雙風管"],
    ["雙風管・感測器", "dd_TOut dd_TPreHeaCoi dd_TRet dd_TMix dd_TCoiCoo dd_VOut1 dd_TRooAir dd_TCoiHea", "DualFanDualDuct 雙風機雙風管"],
    ["雙風管・控制", "dd_TSupSetHea dd_conFanSupHot dd_occSch dd_modeSelector dd_controlBus dd_min dd_ave dd_conEco dd_TSetRoo dd_conFanRet dd_TSetCoo dd_heaCoiCon dd_TSetHot dd_pStaPre_Set dd_conFanSupCol dd_pStaBui_Set dd_conPreHeatCoi dd_gaiPumPreCoi dd_conCooCoi dd_TMixSet dd_conTMix", "DualFanDualDuct 雙風機雙風管"],
    ["空調箱與變風量系統", "szVav mzASHRAE2006 mzGuideline36", "AHU VAV 空調機 空調箱"],
    ["風機盤管", "fcuNone fcuWaterBased fcuElectric", "FCU 風扇盤管"],
    ["末端與散熱設備", "branchLoad radiator heater", "末端"]
  ],
  "盤管與熱交換器": [
    ["空氣加熱器", "supplyAirHeater airHeaterU", "Heater_T 加熱盤管"],
    ["水盤管", "coolingCoil ratedWetCoil flowWetCoil plateNTU dryCoil", "coil 冰水盤管"],
    ["直膨盤管", "dxSingleSpeed dxMultiStage dxVariableSpeed", "DX coil 直接膨脹"],
    ["熱回收與自然冷卻", "heatRecovery dxRecovery economizer", "HX heat exchanger 熱交換器"]
  ],
  "冰水主機與冷熱源": [
    ["冰水機房與主機", "electricEIR eirMcQuay g36Plant", "chiller 冰水機"],
    ["冷卻水塔", "yorkTower testTower towerData towerApproach", "cooling tower"],
    ["鍋爐", "boiler", "boiler"]
  ],
  "風機與風管": [
    ["流量與壓差控制", "airFan pressureFan supplyDpFan returnDpFan plantFan dxFan", "fan 風機"],
    ["變速風機", "curveFan eulerFan efficiencyFan", "fan 風扇"],
    ["風門與混風", "damper resetDamper mixingBox airMixer", "混風"],
    ["風管阻力", "ahuResistance airLoss flowOpening airColumn ductReference", "duct 壓降"]
  ],
  "泵浦與水路": [
    ["流量與壓差控制", "waterPump presetPump pressurePump primaryPump condenserPump", "pump 水泵 幫浦"],
    ["定速與變速泵浦", "fixedSpeedPump speedPump", "pump 水泵 幫浦"],
    ["控制閥與注入迴路", "linearValve equalValve coilValve coilValveEq plateValve threeWay injection", "valve 閥門"],
    ["管件與水槽", "waterLoss junction expansionVessel towerVolume tankLayers tankEnhanced returnDelay3 returnDelay4", "水路"]
  ],
  "房間與熱傳": [
    ["熱傳與蓄熱", "thermalConductor thermalResistor heatCapacitor mixingVolume moistVolume mixAirVolume airSpace", "熱傳"],
    ["房間與熱區", "szZone fcuZone dxRoom mzFloor co2Suite serverRoom", "room zone 空間"],
    ["熱源與溫度邊界", "fixedTemperature prescribedTemperature temperatureInput fixedHeatFlow heatInput testHeat heatMeter", "熱源"]
  ],
  "流體邊界": [
    ["外氣與空氣流量源", "outside dxOutside outdoorFlow returnFlow inletAir variableAirSink moistAirSupply airFlowTX", "air"],
    ["空氣壓力邊界", "airBoundary airSink testAir outsidePressure ahuAir2 ahuAir3 airSix", "air"],
    ["水流量源", "waterSource eirSource variableWaterSink", "water"],
    ["水壓與水溫邊界", "waterSink testWater inletWater tankSupply tankReturn returnWater waterRef ahuWater fcuWater1 fcuWater3", "water"]
  ],
  "感測器與計量": [
    ["溫度", "temperatureSensor testProbe waterProbe enthalpyMeter humidityProbe waterFractionProbe liquidProbe heatProbe", "溫度計 sensor"],
    ["壓力與壓差", "ahuPressure ductPressure waterPressure", "sensor"],
    ["功率與耗能", "itPower hvacPower energyIntegral dxEnergy ahuEnergy", "power energy 電表"]
  ],
  "氣象與介質": [
    ["介質", "medium waterMedium", "medium 流體"],
    ["氣象資料", "weatherReader fcuWeather ahuWeather dxWeather sfWeather szWeather", "weather 天氣 氣象"],
    ["氣象匯流排", "weatherBus solarBus ahuWeatherBus wetBus", "weather bus 天氣 氣象"]
  ],
  "排程與訊號源": [
    ["常數", "realConstant fcuSetpoint constant integerSource ahuBoolean", "constant 訊號"],
    ["時程與負載", "schedule supplySchedule tankTemp tankPressure coilFlowWater coilFlowAir fcuOccupancy fcuLoad hydMode hydLoads", "schedule 排程"],
    ["脈波、步階與斜坡", "runPulse tempPulse ambientWave heatStep onPulse speedStep tempRamp damperRamp", "time"]
  ],
  "運算與邏輯": [
    ["濕空氣性質", "wetTemperature dryAirRatio airDensity airFractions", "乾濕球 濕度"],
    ["物性常數", "steamProperty waterProperty vaporProperty", "Constant 飽和蒸氣 液態水 比焓"],
    ["數值運算", "gain subtract weightedSum inverse product division integralSignal kMinusU plantFeedback ahuFeedback line valveMax temperaturePass humidityX", "math"],
    ["布林邏輯與轉換", "andGate orGate mslOr cdlNot mslNot cdlBooleanToReal mslBooleanToReal", "boolean 邏輯"],
    ["比較與切換", "greater less mslGreater requestThreshold cdlHysteresis mslHysteresis realSelect integerSwitch modeEnabled", "switch"],
    ["時間與速率", "trueDelay fcuTimer rateLimiter", "delay"],
    ["熱得分配與訊號複製", "fcuMatrix fcuGain fcuShade", ""]
  ],
  "空調控制器": [
    ["回授與啟停", "pid coolPID hotPID ductP tempBand twoStage dxP", "控制器"],
    ["空調箱與風機盤管", "szController fcuControlNone fcuControlWaterBased fcuControlElectric", "G36 guideline36"],
    ["機房與水路", "wseControl chillerSwitch pumpReset modePID", ""],
    ["設定值重設", "resetCurve trimRespond discreteTrim", "reset"]
  ],
  "CDL 與狀態機": [
    ["CDL 開迴路與閉迴路", "OpenLoopBoilerReturn BoilerReturn OpenLoopSystemOnOff SystemOnOff OpenLoopRadiatorSupply RadiatorSupply OpenLoopEquipmentOnOff EquipmentOnOff", "控制器"],
    ["狀態機", "stateGraphRoot InitialStepWithSignal Step StepWithSignal transition alternative", "stategraph"]
  ],
  "電力與儲能": [
    ["電網與發電", "grid windTurbine solarArray", ""],
    ["儲能與轉換", "battery batteryControl acdc", ""],
    ["用電負載", "dcLoad acLoad plantLoad", "load"]
  ]
};

function buildComponentLibrary(definitions, makeButton) {
  const root = document.getElementById("component-library");
  const seen = new Set();
  for (const [category, sections] of Object.entries(componentCatalog)) {
    const folder = document.createElement("details");
    folder.className = "library-group";
    folder.dataset.category = category;
    const summary = document.createElement("summary");
    summary.textContent = category;
    folder.append(summary);
    for (const [label, keys, keywords] of sections) {
      const section = document.createElement("div");
      section.className = "library-section";
      const heading = document.createElement("h3");
      heading.textContent = label;
      section.append(heading);
      for (const type of keys.split(" ")) {
        const def = definitions[type];
        if (!def || seen.has(type)) throw Error("元件分類錯誤："+type);
        seen.add(type);
        def.category = category;
        const button = makeButton(type, def);
        button.dataset.type = type;
        button.dataset.keywords = keywords;
        button.setAttribute("aria-haspopup","dialog");
        section.append(button);
      }
      folder.append(section);
    }
    root.append(folder);
  }
  const missing = Object.keys(definitions).filter(type=>!seen.has(type));
  if (missing.length) throw Error("元件尚未分類："+missing.join(", "));
}

function initLibrarySearch() {
  const input = document.getElementById("library-search");
  const panel = document.getElementById("library-panel");
  const status = document.getElementById("library-status");
  const normalize = value=>value.normalize("NFKC").toLowerCase().replace(/[\s._·\-（）()]/g,"");
  const folders = [...panel.querySelectorAll(".library-tree details")].reverse();
  const sections = [...panel.querySelectorAll(".library-section")];
  const entries = [...panel.querySelectorAll(".library-item,.example-item")].map(button=>{
    const folder = button.closest("details");
    const {type,keywords,tutorial} = button.dataset;
    const path = type ? "" : [folder.parentElement.firstElementChild.textContent,folder.firstElementChild.textContent].join(" ");
    const titles = type ? [folder.dataset.category,button.parentElement.firstElementChild.textContent].map(normalize) : [];
    const text = [path,keywords,type,tutorial,button.title,button.textContent].filter(Boolean).map(normalize).join(" ");
    return {button,isComponent:!!type,titles,text};
  });
  let previous;
  function filter() {
    const words = input.value.split(/\s+/).map(normalize).filter(Boolean);
    const active = words.length>0;
    if (active && !previous) previous = {open:folders.map(f=>f.open),scroll:panel.scrollTop};
    let parts=0, samples=0;
    for (const {button,text,isComponent,titles} of entries) {
      button.hidden = !words.every(word=>titles.includes(word) || text.includes(word));
      if (!button.hidden) isComponent ? parts++ : samples++;
    }
    for (const section of sections) section.hidden = !section.querySelector("button:not([hidden])");
    folders.forEach((folder,i)=>{
      const total = folder.querySelectorAll("button:not([hidden])").length;
      if (folder.dataset.category || folder.id==="example-library") folder.firstElementChild.dataset.count = total;
      folder.hidden = !total;
      if (active) folder.open = total>0;
      else if (previous) folder.open = previous.open[i];
    });
    status.textContent = parts+samples ? parts+" 個元件 · "+samples+" 個範例" : "找不到符合的元件或範例";
    if (active) panel.scrollTop = 0;
    else if (previous) {
      panel.scrollTop = previous.scroll;
      previous = null;
    }
  }
  input.addEventListener("input",filter);
  input.addEventListener("keydown",event=>{
    if (event.isComposing || event.key!=="Escape" || !input.value) return;
    event.preventDefault();
    event.stopPropagation();
    input.value = "";
    filter();
  });
  filter();
}
