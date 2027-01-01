"use strict";

const output = document.getElementById("results");
document.getElementById("app").addEventListener("load", async event => {
  const app = event.target.contentWindow, doc = app.document;
  const $ = id => doc.getElementById(id);
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const tests = [];
  const test = (name, fn) => tests.push([name, fn]);

  test("port names and medium links start hidden", () => {
    const world = $("canvas-world");
    assert(!$("toggle-port-names").checked && !world.classList.contains("show-port-names") &&
      !$("toggle-medium-links").checked && !world.classList.contains("show-medium-links"),
      "接點名稱與介質關聯應預設關閉");
  });

  test("library categories and examples start collapsed and can be expanded", () => {
    const groups = [...doc.querySelectorAll(".library-tree details")];
    const category = doc.querySelector('[data-category="房間與熱傳"]');
    const examples = $("example-library"), official = $("official-examples"), external = $("external-examples"), spaceCooling = official.querySelector("details");
    const component = category.querySelector(".library-item"), sample = $("sample");
    assert(groups.length === 36 && groups.every(group => !group.open),
      "元件分類、範例與範例子分類均應預設收合");
    assert(official.firstElementChild.textContent==="官方範例" && external.firstElementChild.textContent==="外部參考案例" &&
      official.querySelectorAll("button").length===44 && external.querySelectorAll('[data-tutorial^="McQuiston."]').length===5,"範例來源分類錯誤");
    const families = [...official.querySelectorAll(":scope > details")];
    assert(families.map(group=>group.querySelector("summary small")?.textContent).join(",")===
      "SpaceCooling,SimpleHouse,Boiler,CDL,Storage,DualFanDualDuct,Multizone,HeatExchangers,DXSystems,FanCoils,SingleZone.VAV,VAVReheat,VAVCO2,Movers,HydronicConfigurations,Chillers,CoolingTowers,ChillerPlant","範例分類順序錯誤");
    const entries = [...examples.querySelectorAll("button")];
    assert(entries.length===49 && [...families.map(group=>group.firstElementChild),...entries].every(el=>
      /[一-鿿]/.test(el.textContent) && el.querySelector("small")?.textContent),"每個分類和範例都應有中英文名稱");
    const plant = families.at(-1);
    assert(!plant.querySelector("details, p, a") &&
      [...plant.querySelectorAll(":scope > button small")].map(b=>b.textContent).join(",")===
        "ContinuousTimeControl,DiscreteTimeControl,Renewables,ClosedLoop","四個範例應直接列在 ChillerPlant 下方");
    try {
      category.querySelector("summary").click();
      examples.querySelector("summary").click();
      official.querySelector("summary").click();
      spaceCooling.querySelector("summary").click();
      assert(category.open && examples.open && spaceCooling.open &&
        component.getClientRects().length > 0 && sample.getClientRects().length > 0,
        "點選標題後應能逐層展開並顯示元件與範例");
    } finally {
      category.open = false;
      examples.open = false;
      official.open = false;
      spaceCooling.open = false;
    }
  });

  test("startup canvas is empty and examples can still be loaded", () => {
    const model = app.eval("model"), confirm = app.confirm;
    assert(model.components.length === 0 && model.wires.length === 0 &&
      !doc.querySelector("#canvas-world .node") && !$("empty").hidden &&
      $("count").textContent === "0 個元件 · 0 條連線" && $("stop-time").value === String(model.stopTime),
      "開啟網頁應顯示空白模型與一致的初始設定");
    try {
      let prompts = 0;
      app.confirm = () => { prompts++; return false; };
      $("sample").click();
      assert($("example-dialog").open && model.components.length === 0, "範例應先預覽");
      $("load-example").click();
      assert(prompts === 0 && !$("example-dialog").open &&
        app.eval("model.components.length") === 5 && $("empty").hidden &&
        $("stop-time").value === "10800", "空白模型應可直接載入 System1");
    } finally { app.confirm = confirm; $("example-dialog").close(); }
  });

  test("library exposes the OpenModelica heat-transfer and air-medium models", () => {
    const definitions = app.eval("definitions");
    const expected = {
      fixedTemperature: "Modelica.Thermal.HeatTransfer.Sources.FixedTemperature",
      thermalConductor: "Modelica.Thermal.HeatTransfer.Components.ThermalConductor",
      mixingVolume: "Buildings.Fluid.MixingVolumes.MixingVolume",
      fixedHeatFlow: "Modelica.Thermal.HeatTransfer.Sources.FixedHeatFlow",
      prescribedTemperature: "Modelica.Thermal.HeatTransfer.Sources.PrescribedTemperature",
      realConstant: "Buildings.Controls.OBC.CDL.Reals.Sources.Constant",
      temperatureSensor: "Buildings.Fluid.Sensors.TemperatureTwoPort",
      airFan: "Buildings.Fluid.Movers.FlowControlled_m_flow",
      heatRecovery: "Buildings.Fluid.HeatExchangers.ConstantEffectiveness",
      coolingCoil: "Buildings.Fluid.HeatExchangers.WetCoilEffectivenessNTU",
      outside: "Buildings.Fluid.Sources.Outside",
      waterSource: "Buildings.Fluid.Sources.MassFlowSource_T",
      waterSink: "Buildings.Fluid.Sources.Boundary_pT",
      weatherReader: "Buildings.BoundaryConditions.WeatherData.ReaderTMY3",
      weatherBus: "Buildings.BoundaryConditions.WeatherData.Bus",
      waterMedium: "Buildings.Media.Water",
      medium: "Buildings.Media.Air"
    };
    assert(Object.keys(definitions).length > Object.keys(expected).length, "缺少教學元件");
    assert(Object.entries(expected).every(([type, className]) =>
      definitions[type].modelicaClass === className), "元件類別未對應官方 Modelica 類型");
    const categories = {
      "房間與熱傳":["thermalConductor","mixingVolume","fixedTemperature","fixedHeatFlow","prescribedTemperature"],
      "風機與風管":["airFan"],
      "盤管與熱交換器":["heatRecovery","coolingCoil"],
      "流體邊界":["outside","waterSource","waterSink"],
      "感測器與計量":["temperatureSensor"],
      "排程與訊號源":["realConstant"],
      "氣象與介質":["weatherReader","weatherBus","medium","waterMedium"]
    };
    const buttons = [...$("component-library").querySelectorAll(".library-item")];
    assert(buttons.length === Object.keys(definitions).length &&
      Object.entries(categories).every(([category, types]) => {
        const group = doc.querySelector(`[data-category="${category}"]`);
        return group && types.every(type => [...group.querySelectorAll(".library-item")].some(button=>button.title===expected[type]));
      }), "元件應依 HVAC 使用情境分類且保留原始 Modelica 類別");
  });

  test("component catalog is exhaustive, searchable and restores expanded folders", () => {
    const buttons = [...doc.querySelectorAll(".library-item")], input=$("library-search");
    const types = buttons.map(b=>b.dataset.type);
    const defs = app.eval("definitions");
    assert(new Set(types).size===Object.keys(defs).length && types.length===Object.keys(defs).length &&
      buttons.every(b=>b.title===defs[b.dataset.type].modelicaClass && b.draggable),"缺少元件或重複分類");
    const folder = doc.querySelector('[data-category="泵浦與水路"]');
    const search=q=>{
      input.value=q;
      input.dispatchEvent(new app.Event("input",{bubbles:true}));
      return buttons.filter(b=>!b.hidden).map(b=>b.dataset.type);
    };
    const original=app.eval("JSON.stringify(model)");
    folder.open=true;
    try {
      assert(search("泵浦").includes("speedPump") && !search("泵浦").includes("linearValve"),"分類名稱造成誤判");
      assert(search("泵浦 變速").join()==="speedPump","不應把同組的定速泵浦列為變速泵浦");
      assert(search("CHILLER McQuay").includes("eirMcQuay") && search("CO2").includes("co2Suite"),"中英文與下標搜尋失敗");
      assert(search("Buildings.Fluid.Movers.FlowControlled_m_flow").includes("airFan"),"類別路徑查找失敗");
      search("外部參考案例");
      assert($("external-examples").open && $("official-examples").hidden && doc.querySelectorAll(".example-item:not([hidden])").length===5,"教材分類搜尋失敗");
      search("Movers.StaticReset");
      assert($("example-library").open && doc.querySelectorAll(".example-item:not([hidden])").length===1,"找不到範例");
      assert(!search("xyz987nothing").length && $("library-status").textContent.includes("找不到"),"空結果提示失敗");
      input.dispatchEvent(new app.KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
      assert(!input.value && folder.open && !$("example-library").open && buttons.every(b=>!b.hidden),"搜尋前展開狀態未還原");
      assert(app.eval("JSON.stringify(model)")===original,"搜尋不應改動模型");
    } finally { search(""); folder.open=false; }
  });

  test("component symbols use distinct native-inspired colors while retaining local graphics", () => {
    const cases = [
      ["fixedTemperature", ".icon-temperature", "rgb(159, 159, 223)"],
      ["thermalConductor", ".icon-conductor", "rgb(192, 192, 192)"],
      ["coolingCoil", ".icon-exchanger", "rgb(95, 95, 95)"],
      ["weatherReader", ".icon-weather", "rgb(124, 142, 255)"],
      ["weatherBus", ".icon-bus", "rgb(255, 215, 136)"],
      ["medium", ".icon-medium-atom", "rgb(120, 120, 120)"],
      ["waterMedium", ".icon-medium-dark-atom", "rgb(17, 17, 17)"]
    ];
    for (const [type, selector, color] of cases) {
      const svg = app.symbol(type, app.eval(`defaultRotation("${type}")`));
      $("component-library").append(svg);
      try {
        const shape = svg.querySelector(selector);
        assert(shape && app.getComputedStyle(shape).fill === color &&
          !svg.querySelector("image"), `${type} 應以本機向量圖顯示可辨識的配色`);
      } finally { svg.remove(); }
    }
  });

  test("spherical symbols use independent local radial gradients", () => {
    const cases = [["mixingVolume", ".icon-dark"], ["outside", ".icon-dark"],
      ["waterSink", ".icon-dark"], ["waterSource", ".icon-control"], ["airFan", ".icon-fan"]];
    const ids = new Set();
    for (const [type, selector] of cases) for (let i = 0; i < 2; i++) {
      const svg = app.symbol(type, app.eval(`defaultRotation("${type}")`));
      $("component-library").append(svg);
      try {
        const gradient = svg.querySelector("radialGradient"), shape = svg.querySelector(selector);
        assert(gradient && !ids.has(gradient.id) && gradient.querySelectorAll("stop").length === 2 &&
          shape.style.fill === `url("#${gradient.id}")`,
          `${type} 應使用不與其他元件衝突的本機徑向漸層`);
        ids.add(gradient.id);
      } finally { svg.remove(); }
    }
  });

  test("air and water medium have different locally drawn molecular symbols", () => {
    const air = app.symbol("medium"), water = app.symbol("waterMedium");
    assert(air.querySelector(".icon-medium-background") && air.querySelector(".icon-medium-atom") &&
      !air.querySelector(".icon-medium-bond") && water.querySelector(".icon-medium-bond") &&
      water.querySelector(".icon-medium-dark-atom"), "空氣與水介質應能透過圖示辨識");
    assert(app.eval('portNames({type:"medium"}).length + portNames({type:"waterMedium"}).length') === 0,
      "介質圖示仍應表示非物理端口的 package");
  });

  test("component previews use local library icons without changing the model until confirmed", () => {
    const original = app.eval("JSON.stringify(model)");
    try {
      const buttons = $("component-library").querySelectorAll(".library-item");
      assert(buttons.length === Object.keys(app.eval("definitions")).length, "元件庫應列出全部圖示");
      for (const button of buttons) {
        button.click();
        const thumbnail = $("component-thumbnail").querySelector(".symbol");
        const box = thumbnail.getBBox(), frame = thumbnail.viewBox.baseVal;
        assert(box.width && box.height && box.x >= frame.x && box.y >= frame.y &&
          box.x+box.width <= frame.x+frame.width && box.y+box.height <= frame.y+frame.height,
          button.title+" 縮圖被裁切");
        assert($("component-dialog").open && app.eval("JSON.stringify(model)") === original &&
          $("component-class").textContent === button.title &&
          $("component-description").textContent.length > 0 &&
          !$("component-thumbnail").querySelector("img,image") &&
          $("component-thumbnail").querySelector(".symbol g").outerHTML.replace(/symbol-gradient-\d+/g,"gradient") ===
          button.querySelector(".symbol g").outerHTML.replace(/symbol-gradient-\d+/g,"gradient") &&
          !$("component-doc-link").parentElement.hidden && $("component-doc-link").href === `https://build.openmodelica.org/Documentation/${button.title}.html`,
          `元件 ${button.title} 的預覽資訊不正確`);
        $("close-component").click();
      }
      const button = doc.querySelector('[title="Modelica.Thermal.HeatTransfer.Sources.FixedTemperature"]');
      button.click();
      $("add-preview-component").click();
      assert(!$("component-dialog").open && app.eval("model.components.length") === JSON.parse(original).components.length + 1,
        "確認後應新增元件並關閉預覽");
    } finally { $("component-dialog").close(); app.loadSystem1(); }
  });

  test("selected canvas components open the same information preview", () => {
    try {
      app.loadSystem2();
      assert(!$("properties").querySelector(".component-info-button"),
        "未選取元件時不應顯示元件說明按鈕");
      const before = app.eval("JSON.stringify(model)"), code = $("code").textContent;
      const definitions = app.eval("definitions"), descriptions = app.eval("componentInfo");
      for (const [id, type] of [
        ["TOut", "prescribedTemperature"], ["MediumA", "medium"], ["MediumW", "waterMedium"],
        ["weaBus", "weatherBus"], ["cooCoi", "coolingCoil"]
      ]) {
        const node = doc.querySelector(`.node[aria-label$=" ${id}"]`);
        node.setPointerCapture = () => {};
        node.dispatchEvent(new app.PointerEvent("pointerdown", {button:0, pointerId:51, bubbles:true}));
        node.dispatchEvent(new app.PointerEvent("pointerup", {button:0, pointerId:51, bubbles:true}));
        const button = $("properties").querySelector(".component-info-button");
        assert(button && button.getAttribute("aria-label") === "元件說明", `${id} 的屬性缺少說明按鈕`);
        assert($("properties").firstElementChild.contains(button), `${id} 的元件說明應位於屬性最上方`);
        button.click();
        assert($("component-dialog").open && $("component-heading").textContent === definitions[type].name &&
          $("component-class").textContent === definitions[type].modelicaClass &&
          $("component-description").textContent === descriptions[type] &&
          $("component-thumbnail").querySelector(".symbol path") &&
          $("component-doc-link").href.endsWith(`/${definitions[type].modelicaClass}.html`) &&
          !$("add-preview-component").hidden, `${id} 的說明與元件庫預覽不一致`);
        $("close-component").click();
        assert(app.eval("JSON.stringify(model)") === before && $("code").textContent === code &&
          app.eval("selected") === id, `查看 ${id} 的說明不應改變模型或選取`);
      }
      $("properties").querySelector(".component-info-button").click();
      $("add-preview-component").click();
      assert(app.eval("model.components.length") === JSON.parse(before).components.length + 1 &&
        app.eval("model.components.at(-1).type") === "coolingCoil",
        "從畫布開啟同一預覽後，新增按鈕應新增目前選取的元件類型");
    } finally { $("component-dialog").close(); app.loadSystem1(); }
  });

  test("boolean and integer signal styles use their reserved colors", () => {
    const svg = $("wires"), ns = "http://www.w3.org/2000/svg";
    for (const [domain, color] of [["boolean", "rgb(255, 0, 255)"], ["integer", "rgb(255, 127, 0)"]]) {
      const line = doc.createElementNS(ns, "path");
      const junction = doc.createElementNS(ns, "circle");
      line.setAttribute("class", `wire wire-domain-${domain}`);
      junction.setAttribute("class", `wire-junction wire-domain-${domain}`);
      svg.append(line, junction);
      try {
        assert(app.getComputedStyle(line).stroke === color && app.getComputedStyle(junction).fill === color,
          `${domain} 訊號線與分支點應使用指定顏色`);
      } finally { line.remove(); junction.remove(); }
    }
  });

  test("desktop port markers remain visible and follow signal direction", () => {
    try {
      app.loadSystem2();
      const cases = [
        ["TOut", "p", "heat", "rgb(191, 0, 0)"],
        ["cooCoi", "p", "water", "rgb(0, 127, 255)"],
        ["cooCoi", "fluid1", "air", "rgb(0, 127, 255)"],
        ["weaDat", "p", "weather", "rgb(255, 204, 51)"],
        ["mAir_flow", "p", "signal", "rgb(0, 0, 127)", "output"],
        ["fan", "signal", "signal", "rgb(0, 0, 127)", "input"]
      ];
      for (const [id, port, domain, color, direction] of cases) {
        const node = doc.querySelector(`.node[aria-label$=" ${id}"]`);
        const button = node.querySelector(`.port.${port}`);
        const marker = app.getComputedStyle(button, "::before");
        assert(button.classList.contains(`domain-${domain}`) && marker.backgroundColor === color &&
          marker.width === "10px" && app.getComputedStyle(button).display !== "none",
          `${id}.${port} 的端點樣式不可見或類型錯誤`);
        if (domain === "signal") {
          const part = app.eval("model.components").find(item => item.id === id);
          const position = app.eval("WireRouter").port(part, port);
          const angle = Math.atan2(position.dy, position.dx) * 180 / Math.PI + (direction === "input" ? 180 : 0);
          assert(button.dataset.direction === direction && marker.clipPath.includes("polygon") &&
            parseFloat(button.style.getPropertyValue("--port-angle")) === angle,
            `${id}.${port} 訊號三角形應朝向${direction === "input" ? "元件" : "外部"}`);
        } else {
          assert(marker.borderRadius === (domain === "air" || domain === "water" ? "50%" : "0px"),
            `${id}.${port} 的端點形狀不正確`);
        }
      }
    } finally { app.loadSystem1(); }
  });

  test("the 20 heating and house layouts align equipment and preserve model equations", () => {
    const engine = app.eval("CircuitEngine");
    const layout = app.eval("CircuitLayout");
    let count = 0;
    for (const key of engine.tutorials.keys()) {
      if (!/^(SimpleHouse|Boiler|CDL)\./.test(key)) continue;
      const sample = engine.createTutorial(key);
      const model = layout.tutorial(sample);
      assert(model && engine.generate(model,true) === engine.generate(sample,true),key+" 改變模型方程式");
      const parts = new Map(model.components.map(p => [p.id,p]));
      function row(...ids) {
        const group = ids.map(id => parts.get(id)).filter(Boolean);
        assert(group.every((p,i) => !i || (p.y === group[0].y && p.x > group[i-1].x)),
          key+" 主線排列錯誤 "+ids.join(" → "));
      }
      if (key.startsWith("SimpleHouse.")) {
        row("weaDat","weaBus","TOut","walRes","walCap");
        row("TFanIn","fan","TFanOut","vavDam");
        row("heaWat","rad");
      } else {
        row("weaDat","weaBus","TOut","theCon","vol");
        row("boi","pumBoi","spl1","spl","valRad","mix","pumRad","temSup","rad");
        row("temRet","valBoi","mix2","spl4","spl2");
        for (const [a,b] of [["spl1","valBoi"],["spl","mix2"],["valRad","spl4"],["mix","spl2"]]) {
          if (parts.has(a)) assert(parts.get(a).x === parts.get(b).x && parts.get(a).y < parts.get(b).y,
            key+" 旁通管未對齊 "+a+" → "+b);
        }
      }
      count++;
    }
    assert(count === 20,"應檢查 20 個供暖及住宅範例");
  });

  test("loads every official tutorial with its diagram, experiment and parameters", () => {
    const confirm = app.confirm;
    app.confirm = () => true;
    try {
      const engine = app.eval("CircuitEngine");
      const buttons = [...doc.querySelectorAll("#example-library [data-tutorial]")];
      assert(new Set(buttons.map(b=>b.dataset.tutorial)).size === 47, "缺少教學範例");
      $("tab-modeling").click();
      $("tab-model-view").click();
      for (const button of buttons) {
        const key = button.dataset.tutorial;
        button.click();
        if (key==="McQuiston.Example3_4") assert($("tutorial-link").hidden && $("tutorial-source").textContent.includes("例題 3-4") && $("tutorial-description").textContent.includes("83,050"),"教材出處與解答遺失");
        else if (key==="McQuiston.Example3_8") assert($("tutorial-link").hidden && $("tutorial-source").textContent.includes("例題 3-8") && $("tutorial-description").textContent.includes("42,600"),"冷房負荷教材出處與解答遺失");
        else if (key==="McQuiston.Example3_7") assert($("tutorial-link").hidden && $("tutorial-source").textContent.includes("例題 3-7") && $("tutorial-description").textContent.includes("0.0103"),"絕熱混合教材出處與解答遺失");
        else if (key==="McQuiston.Example3_6") assert($("tutorial-link").hidden && $("tutorial-source").textContent.includes("例題 3-6") && $("tutorial-description").textContent.includes("90,500"),"加熱加濕教材出處與解答遺失");
        else if (key==="McQuiston.Example3_5") assert($("tutorial-link").hidden && $("tutorial-source").textContent.includes("例題 3-5") && $("tutorial-description").textContent.includes("74,356"),"冷卻除濕教材出處與解答遺失");
        else assert($("tutorial-description").textContent.trim().length > 8 && $("tutorial-link").href.endsWith((engine.equipmentExamples.has(key) && !/^(VAVCO2|DualFanDualDuct)\./.test(key) ? "Examples."+key.split(".").at(-1) : key) + ".html"),key + " 缺少官方說明");
        assert($("tutorial-dialog").open && $("tutorial-heading").textContent === key &&
          $("tutorial-preview").querySelector(".tutorial-diagram > path"), key + " 預覽失敗");
        const zoom = $("tutorial-preview").querySelector(".diagram-zoom");
        const preview = $("tutorial-preview").querySelector(".diagram-scroll");
        zoom.click();
        assert(preview.scrollWidth > preview.clientWidth || preview.scrollHeight > preview.clientHeight,
          key + " 預覽應可放大");
        zoom.click();
        assert(preview.scrollWidth === preview.clientWidth && preview.scrollHeight === preview.clientHeight,
          key + " 預覽應能完整顯示");
        const system3Icons = {senTemRoo:"icon-probe", sub:"icon-minus", con:"icon-threshold", mWat_flow:"icon-boolean"};
        if (key === "SpaceCooling.System3") {
          for (const icon of Object.values(system3Icons))
            assert($("tutorial-preview").querySelector(".symbol ." + icon), "預覽缺少 " + icon);
        }
        const previews = new Map([...$("tutorial-preview").querySelectorAll("g > title")].map(title =>
          [title.textContent.split(" · ")[0], title.parentElement.querySelector(".symbol")]));
        const thumbnailLabels = previewLabels($("tutorial-preview"));
        const captions = previewLabels($("tutorial-preview"), ".tutorial-region text");
        const regionCount = {"McQuiston.Example3_5":5,"McQuiston.Example3_6":5,
          "McQuiston.Example3_7":3,"McQuiston.Example3_8":4};
        if (key in regionCount) assert(captions.length === regionCount[key], key+" 縮圖缺少用途標題");
        $("load-tutorial").click();
        if (key.startsWith("McQuiston.")) {
          const sample=engine.createTutorial(key);
          assert(doc.querySelectorAll("#canvas-world .node:not([hidden])").length===sample.components.length &&
            doc.querySelectorAll("#wires path.wire").length===sample.wires.length,key+" 應直接顯示完整元件及連線");
        }
        checkPreview($("tutorial-preview"), thumbnailLabels, captions);
        const data = app.eval("model");
        if (key==="McQuiston.Example3_8") assert(["total.Q_flow","sensible.y","latent.y"].every(name=>app.variableQuantity(name)?.unit==="W") && app.variableQuantity("moisture.y")?.unit==="kg/s","冷房負荷結果單位錯誤");
        if (key==="McQuiston.Example3_7") assert(app.variableQuantity("ratio.XiDry")?.unit==="kg/kg" && app.variableQuantity("mixedWet.TWetBul")?.unit==="K","混合空氣結果單位錯誤");
        if (key==="McQuiston.Example3_5") assert(app.variableQuantity("netCooling.y")?.unit==="W" && app.variableQuantity("condensate.y")?.unit==="kg/s","除濕結果單位錯誤");
        if (key==="McQuiston.Example3_6") assert(app.variableQuantity("steamHeat.y")?.unit==="W" && app.variableQuantity("volume.mWat_flow")?.unit==="kg/s" && app.variableQuantity("heater.sta_b.T")?.unit==="K","加濕器結果單位錯誤");
        if (key==="McQuiston.Example3_4") assert(app.variableQuantity("heater.Q_flow")?.unit==="W" && app.variableQuantity("outletRH.phi")?.unit==="1","教材結果單位錯誤");
        if (key==="DXSystems.SpaceCooling") {
          assert(app.variableQuantity("sinSpePow.y")?.unit==="J" && app.variableQuantity("rooMulSpe.TRoo")?.unit==="K","直膨空調結果單位不符");
        }
        if (key==="CoolingTowers.YorkCalc") {
          const raw={timeIndex:0,names:["time","tow.m_flow","tow.TRan","tow.TAppAct","tow.TLvg"],columns:[[0,1],[0,0.5],[7,3],[6,4],[300,299]]};
          const view=app.eval("ResultView").prepare(raw,data);
          assert(view.stopped.get(2)?.mask[0] && !view.stopped.get(3)?.mask[1] && view.stopped.has(3) &&
            !view.stopped.has(4) && view.columns[2][0]===7,"冷卻水塔停流顯示錯誤");
          for(const name of ["m_flow.y","swi.u1"]) assert(view.columns[view.names.indexOf(name)]?.[0]===0.5 &&
            view.sources.has(name) && !raw.names.includes(name),"常數流量欄位未還原");
        }
        if (key==="ChillerPlant.Guideline36.ClosedLoop") {
          assert($("tutorial-summary").textContent.includes("事件迴路相容模型") && app.variableQuantity("supAirTem.T").unit==="K",
            "機房控制器相容說明或送風溫度單位遺漏");
          const request="chiPla.chiPlaCon.staSetCon.yCapReq";
          const ratio="chiPla.chiPlaCon.towCon.towFanSpe.fanSpeRetTem.parLoaRat.y";
          assert(app.variableQuantity(request)?.unit==="W" && app.variableQuantity(ratio)?.unit==="1" &&
            app.variableQuantity("chiPla.cooTow1.Q_flow")?.unit==="W","冰水機房診斷量的單位錯誤");
          const sample={names:["time",request,ratio,"chiPla.chi1.PLR1","chiPla.chi2.PLR1"],timeIndex:0,
            columns:[[100,150,150,200],[0,80000,120000,110000],[0,0.8,1.2,1.1],[0,0.4,0.3,0.2],[0,0.1,0.25,0.2]]};
          const note=app.plantDemandNote(sample);
          assert(["50 秒","120.00 kW","100.00 kW","120.00%","30.00%","25.00%"].every(s=>note.includes(s)),
            "需求比應以事件後的峰值和同一時刻的主機出力計算");
          sample.columns[2]=[0,0.8,1,0.9];
          assert(!app.plantDemandNote(sample),"未超過設計需求不應顯示警示");
          assert(doc.querySelectorAll(".wire-domain-integer").length>0,"缺少整數請求線");
        } else if (key==="FanCoils.FourPipe") {
          assert(app.variableQuantity("fanCoiUni2.TAirSup")?.unit==="K" && app.variableQuantity("conFCU1.yCooCoi")?.unit==="1" &&
            app.variableQuantity("fanCoiUni3.port_CHW_a.m_flow")?.unit==="kg/s","風機盤管輸出單位錯誤");
        } else if (key==="ChillerPlant.DataCenter.Renewables") {
          assert(app.variableQuantity("bat.SOC").unit==="1" && app.variableQuantity("dataCenterContinuousTimeControl.PAC").unit==="W",
            "供電系統單位不符");
        } else if (key.startsWith("ChillerPlant.DataCenter.")) {
          assert(app.variableQuantity("EHVAC.y").unit==="J" && app.variableQuantity("PHVAC.y").unit==="W" &&
            app.variableQuantity("TAirSup.T").unit==="K","機房模擬結果單位不符");
        }
        const paths = svg => [...svg.querySelectorAll("path")].map(path => path.getAttribute("d")).join(" ");
        for (const part of data.components) {
          const icon = doc.querySelector(`[data-component-id="${part.id}"] .symbol`);
          assert(icon && paths(icon) && !icon.querySelector("text,image"), key + " 缺少向量圖示 " + part.id);
          if (["medium","waterMedium"].includes(part.type)) continue;
          assert(previews.get(part.id) && paths(previews.get(part.id)) === paths(icon),
            key + " 預覽與畫布圖示不一致 " + part.id);
        }
        if (key === "SpaceCooling.System3") {
          for (const [id, icon] of Object.entries(system3Icons)) {
            const shape = doc.querySelector(`[data-component-id="${id}"] .symbol`);
            assert(shape?.querySelector("path." + icon) && !shape.querySelector("text,image"), id + " 應使用本機向量圖示");
          }
        }
        const code = app.eval("CircuitEngine.generate(JSON.parse(JSON.stringify(model)), true)");
        assert(data.tutorial === key && !code.includes("extends Buildings.Examples.Tutorial." + key) &&
          code.includes("StopTime=" + data.stopTime) && $("empty").hidden, key + " 載入失敗");
        assert(data.components.length === doc.querySelectorAll("#canvas-world .node").length &&
          data.wires.length > 0 && $("wire-warning").hidden, key + " 畫布或連線失敗");
        const wire = data.wires.at(-1);
        const count = data.wires.length;
        app.removeWires(new Set([count-1]));
        assert(app.eval("model.wires.length") === count-1, key + " 無法拆線");
        app.connect(wire.from); app.connect(wire.to);
        assert(app.eval("CircuitEngine.generate(model,true)") === code, key + " 重新連線後模型不一致");
        $("model-parameters").click();
        assert($("parameter-rows").rows.length === Object.keys(data.parameters).length+1 &&
          !$("parameter-rows").querySelector("textarea").readOnly, key + " 參數表錯誤");
        $("tab-modeling").click();
        assert($("parameters").hidden, key + " 套用參數失敗");
      }
      app.installModel(app.eval('CircuitEngine.createTutorial("SimpleHouse.SimpleHouse6")'));
      $("model-parameters").click();
      $("parameter-rows").rows[0].cells[1].firstChild.value = "125";
      $("tab-modeling").click();
      assert($("code").textContent.includes("AWall=125"), "牆面積沒有套用");
      $("clear").click();
      assert(!$("tutorial-canvas") && !$("optimize-layout").disabled && $("stop-time").value === "1", "清空後應可建模");
    } finally { app.confirm = confirm; app.loadSystem1(); }
  });

  test("System2 aligns guesses and scales only the selected air ports", () => {
    try {
      app.loadSystem2();
      const code = $("code").textContent;
      assert(code.includes("heatPort(T(start=T_start))") &&
        code.includes("prePow(port(T(start=T_start)))") &&
        code.split("h_internal(nominal=Medium.h_default)").length === 4,
        "風機與流體來源應使用元件起始溫度及介質焓尺度");
      const coil = code.split("model StudioWetCoilEffectivenessNTU")[1].split("end StudioWetCoilEffectivenessNTU")[0];
      assert(!coil.includes("state_a1_inflow") && !coil.includes("state_b1_inflow") &&
        coil.includes("state_a2_inflow") && coil.includes("state_b2_inflow") &&
        code.split("X(nominal={0.01, 1})").length === 7,
        "盤管只調整空氣側的組成尺度");
      const hex = code.split("model StudioConstantEffectiveness")[1].split("end StudioConstantEffectiveness")[0];
      const scaledPorts = text => [...text.matchAll(/port_([ab][12])\(Xi_outflow\(each nominal=0\.01\)\)/g)]
        .map(match => match[1]).sort().join(",");
      assert(scaledPorts(hex) === "a2,b1" && scaledPorts(coil) === "a2,b2" &&
        code.split("Xi_outflow").length === 5, "只調整指定的四個空氣端口，保留熱回收器 a1、b2 和盤管水側原始尺度");
    } finally { app.loadSystem1(); }
  });

  test("component annotations show actual generated bindings and follow edits", () => {
    try {
      app.loadSystem2();
      const model = app.eval("model"), code = $("code").textContent;
      const label = id => doc.querySelector(`.node[aria-label$=" ${id}"] .node-label small`).textContent;
      const conductor = model.components.find(item => item.id === "theCon");
      const constant = model.components.find(item => item.id === "mAir_flow");
      assert(label("theCon") === `G=${conductor.value}` && code.includes(`theCon(${label("theCon")}, port_a(T(start=293.15)), port_b(T(start=vol.T_start)))`) &&
        label("hex") === "eps=eps" && code.includes(label("hex")) &&
        label("mAir_flow") === `k=${constant.value}` && code.includes(`mAir_flow(${label("mAir_flow")})`) &&
        label("preHea") === "Q_flow=QRooInt_flow" && code.includes(label("preHea")) &&
        label("vol") === "V=V" && code.includes(label("vol")),
        "標註必須對應產生碼中的綁定，不能照抄參考圖的公式");
      app.eval('selected = "hex"; renderProperties()');
      const inputs = $("properties").querySelectorAll('input[data-field]:not([data-field="id"])');
      inputs[1].value = "0.65";
      inputs[1].dispatchEvent(new app.Event("input", {bubbles:true}));
      assert(label("hex") === "eps=0.65" && $("code").textContent.includes("eps=0.65"),
        "修改參數後標註與產生碼應立即同步");
    } finally { app.loadSystem1(); }
  });

  test("dragging a library item adds directly without opening a preview", () => {
    const button = doc.querySelector('[title="Modelica.Thermal.HeatTransfer.Sources.FixedTemperature"]');
    const transfer = new app.DataTransfer(), before = app.eval("model.components.length");
    try {
      button.dispatchEvent(new app.DragEvent("dragstart", {bubbles:true, dataTransfer:transfer}));
      $("canvas").dispatchEvent(new app.DragEvent("drop", {bubbles:true, dataTransfer:transfer, clientX:300, clientY:300}));
      assert(!$("component-dialog").open && app.eval("model.components.length") === before + 1,
        "拖曳應直接新增，不開啟預覽");
    } finally { app.loadSystem1(); }
  });

  test("room air ports and the sensor are editable and preserve connections", () => {
    try {
      app.eval('selected = "vol"; renderProperties()');
      let select = $("properties").querySelector('select[aria-label="空氣管路連接口數"]');
      assert($(select.getAttribute("aria-describedby")).textContent.includes("送風和回風"), "空氣管路說明應包含送風與回風範例");
      select.value = "2";
      select.dispatchEvent(new app.Event("change", {bubbles:true}));
      app.eval('addComponent("temperatureSensor", 960, 240)');
      const sensor = app.eval('model.components.find(item => item.type === "temperatureSensor").id');
      const room = app.eval('model.components.find(item => item.id === "vol")');
      const router = app.eval("WireRouter");
      const first = router.port(room, "fluid1"), second = router.port(room, "fluid2");
      assert(first.x === second.x && first.y !== second.y &&
        $("code").textContent.includes("nPorts=2,") &&
        doc.querySelector('[aria-label="連接 vol.ports[1]"]') &&
        doc.querySelector(`[aria-label="連接 ${sensor}.T"]`), "端口應有各自位置與名稱");
      app.connect({id:"vol",port:"fluid1"});
      app.connect({id:sensor,port:"p"});
      assert($("code").textContent.includes(`connect(vol.ports[1], ${sensor}.port_a);`),
        "空氣流體端口應能相連");
      app.eval('selected = "vol"; renderProperties()');
      select = $("properties").querySelector('select[aria-label="空氣管路連接口數"]');
      select.value = "0";
      select.dispatchEvent(new app.Event("change", {bubbles:true}));
      assert(select.value === "2" && room.nPorts === 2 &&
        $("message").textContent.includes("請先移除"), "不可移除仍有連線的端口");
      select.focus();
      select.dispatchEvent(new app.KeyboardEvent("keydown", {key:"Delete", bubbles:true, cancelable:true}));
      assert(app.eval('model.components.some(item => item.id === "vol")'),
        "操作端口數選單時不可刪除元件");
    } finally { app.loadSystem1(); }
  });

  test("third room port has its own slot and cannot be removed while connected", () => {
    try {
      app.loadSystem1();
      app.eval('selected = "vol"; renderProperties()');
      let select = $("properties").querySelector('select[aria-label="空氣管路連接口數"]');
      select.value = "3";
      select.dispatchEvent(new app.Event("change", {bubbles:true}));
      app.eval('addComponent("temperatureSensor", 960, 240)');
      app.connect({id:"vol",port:"fluid3"});
      app.connect({id:"temperatureSensor1",port:"p"});
      const room = app.eval('model.components.find(part => part.id === "vol")');
      const router = app.eval("WireRouter");
      for (const rotation of [0, 90, 180, 270]) {
        const points = ["fluid1", "fluid2", "fluid3"].map(port => router.port({...room, rotation}, port));
        assert(new Set(points.map(point => `${point.x},${point.y}`)).size === 3,
          "每個旋轉方向均須有三個獨立的端口");
      }
      assert($("code").textContent.includes("connect(vol.ports[3], temperatureSensor1.port_a);") &&
        doc.querySelector('[aria-label="連接 vol.ports[3]"]'), "第三個端口須可連接並產生正確程式碼");
      app.eval('selected = "vol"; renderProperties()');
      select = $("properties").querySelector('select[aria-label="空氣管路連接口數"]');
      select.value = "2";
      select.dispatchEvent(new app.Event("change", {bubbles:true}));
      assert(select.value === "3" && room.nPorts === 3 && $("message").textContent.includes("請先移除"),
        "不可縮減仍有連線的第三端口");
    } finally { app.loadSystem1(); }
  });

  test("JSON import preserves all three room air ports and sensor connections", async () => {
    try {
      app.eval(`model.components.find(item => item.id === "vol").nPorts = 3;
        addComponent("temperatureSensor",960,240);
        connect({id:"vol",port:"fluid1"}); connect({id:"temperatureSensor1",port:"p"});
        connect({id:"temperatureSensor1",port:"n"}); connect({id:"vol",port:"fluid3"});`);
      const expected = app.eval("structuredClone(model)");
      const transfer = new app.DataTransfer();
      transfer.items.add(new app.File([JSON.stringify(expected)], "air-model.json", {type:"application/json"}));
      app.loadSystem1();
      $("message").textContent = "";
      $("load").files = transfer.files;
      $("load").dispatchEvent(new app.Event("change", {bubbles:true}));
      for (let i = 0; i < 100 && !$("message").textContent.includes("模型已匯入"); i++)
        await new Promise(resolve => setTimeout(resolve, 20));
      assert($("message").textContent.includes("模型已匯入") &&
        app.eval('model.components.find(item => item.id === "vol").nPorts') === 3 &&
        app.eval('model.components.some(item => item.type === "temperatureSensor")') &&
        $("code").textContent.includes("connect(vol.ports[1], temperatureSensor1.port_a);") &&
        $("code").textContent.includes("connect(temperatureSensor1.port_b, vol.ports[3]);"),
        "匯入應保留空氣端口、感測器及其連線");
    } finally { app.loadSystem1(); }
  });

  test("control-signal connectors reject heat ports without changing the model", () => {
    try {
      app.eval(`addComponent("prescribedTemperature", 720, 240);
        addComponent("realConstant", 960, 240)`);
      const target = app.eval('model.components.find(item => item.type === "prescribedTemperature").id');
      const source = app.eval('model.components.find(item => item.type === "realConstant").id');
      app.connect({id: source, port: "p"});
      app.connect({id: target, port: "p"});
      assert(!app.eval(`model.wires.some(wire => wire.from.id === "${source}")`),
        "控制輸出不得連至熱接點");
      app.connect({id: source, port: "p"});
      app.connect({id: target, port: "n"});
      assert($("code").textContent.includes(`connect(${source}.y, ${target}.T);`),
        "常數輸出與指定溫度輸入應可連接並產生正確程式碼");
    } finally { app.loadSystem1(); }
  });

  test("System1 previews its official diagram and translated information before replacing the model", () => {
    assert($("sample").closest("#example-library") &&
      $("sample").parentElement.querySelector("summary small").textContent === "SpaceCooling" &&
      $("example-library").querySelector("summary").textContent === "範例" &&
      !doc.querySelector(".top-actions #sample"), "範例應位於左側的範例 → 官方範例 → SpaceCooling → System1");
    const confirm = app.confirm, before = app.eval("JSON.stringify(model)");
    try {
      app.confirm = () => false;
      $("sample").click();
      assert($("example-dialog").open && app.eval("JSON.stringify(model)") === before,
        "點選範例應先預覽，不可立即覆蓋模型");
      assert($("example-thumbnail").querySelector(".tutorial-diagram .symbol") &&
        $("example-dialog").textContent.includes("熱容量提高為原本的三倍") &&
        $("example-dialog").querySelector('a[href$="Buildings.Examples.Tutorial.SpaceCooling.System1.html"]'),
        "預覽應包含本機模型縮圖、繁中資訊及來源連結");
      $("close-example").dispatchEvent(new app.KeyboardEvent("keydown", {key:"Delete", bubbles:true}));
      $("load-example").click();
      assert($("example-dialog").open && app.eval("JSON.stringify(model)") === before,
        "取消取代確認應保留預覽及原模型");
      $("close-example").click();
      assert(!$("example-dialog").open && app.eval("JSON.stringify(model)") === before,
        "關閉預覽不可修改模型");
      $("sample").click();
      app.confirm = () => true;
      const thumbnailLabels = previewLabels($("example-thumbnail"));
      $("load-example").click();
      checkPreview($("example-thumbnail"), thumbnailLabels);
      assert(!$("example-dialog").open && app.eval("model.stopTime") === 10800 &&
        $("code").textContent.includes("SpaceCoolingSystem1"),
        "確認載入後應關閉預覽並同步完整模型與程式碼");
    } finally { app.confirm = confirm; $("example-dialog").close(); }
  });

  test("deleting example components immediately regenerates the remaining model", () => {
    try {
      for (const id of ["preHea", "TOut", "theCon", "vol"]) {
        app.loadSystem1();
        app.eval(`selected = "${id}"; removeSelected()`);
        const code = $("code").textContent;
        assert(code.startsWith("model ") && code.includes("\nequation\n") &&
          code === app.eval("CircuitEngine.generate(model)") &&
          !new RegExp(`\\b${id}[.(]`).test(code), `刪除 ${id} 後應立即移除宣告與相關接線`);
        if (id === "preHea")
          assert(!code.includes("preHea(") && code.includes("QRooInt_flow="), "刪除熱源應保留表格參數");
      }
      for (const id of ["MediumA", "TOut", "theCon", "preHea"]) {
        app.eval(`selected = "${id}"; removeSelected()`);
      }
      assert(app.eval("model.components.length") === 0 &&
        $("code").textContent === "model CircuitPrototype\n  parameter Real V=6*10*3;\n  parameter Real mA_flow_nominal=V*1.2*6/3600;\n  parameter Real QRooInt_flow=1000;\nequation\nend CircuitPrototype;\n",
        "刪至空白畫布仍應產生相符的模型程式碼");
    } finally { app.loadSystem1(); }
  });

  function previewLabels(container, selector = ".tutorial-label") {
    return [...container.querySelectorAll(selector)].map(el => {
      const {x,y,width,height} = el.getBBox();
      return [x,y,x+width,y+height,el.textContent];
    });
  }

  function checkPreview(container, labels, captions = []) {
    const parts = app.eval("model.components");
    const boxes = parts.map(p => [p.x+24,p.y,p.x+96,p.y+72,p.id]);
    const data = app.eval("model"), router = app.eval("WireRouter").create(parts,data.wires);
    data.wires.forEach((wire,i) => {
      const route = router.route(i);
      route.slice(1).forEach((b,j) => {
        const a = route[j];
        boxes.push([Math.min(a.x,b.x),Math.min(a.y,b.y),Math.max(a.x,b.x),Math.max(a.y,b.y),"連線 "+i]);
      });
    });
    assert(labels.length === parts.length,"縮圖缺少標籤");
    for (const label of [...labels, ...captions]) {
      const [l,t,r,b,id] = label;
      for (const [x,y,right,bottom,name] of boxes)
        assert(x>=r+2 || y>=b+2 || right<=l-2 || bottom<=t-2, "縮圖 "+id+" 與 "+name+" 太近");
      boxes.push(label);
    }
    const icons = container.querySelectorAll(".tutorial-diagram .symbol");
    assert(icons.length === parts.length && parts.every(({x,y},i) =>
      +icons[i].getAttribute("x") === x && +icons[i].getAttribute("y") === y),
      "縮圖元件位置應符合建模畫布");
    const paths = container.querySelectorAll(".tutorial-diagram > path");
    const wires = $("wires").querySelectorAll(".wire");
    assert(paths.length === wires.length && [...paths].every((p,i) =>
      p.getAttribute("d") === wires[i].getAttribute("d")), "縮圖配線應符合建模畫布");
  }

  test("all 49 examples preserve routes, branches and equations on reconnection and optimize cleanly", () => {
    const engine = app.eval("CircuitEngine"), routing = app.eval("WireRouter");
    const loaders = [app.loadSystem1, app.loadSystem2, ...Array.from(engine.tutorials.keys(),
      key => () => app.installModel(engine.createTutorial(key)))];
    assert(loaders.length === 49, "應檢查全部範例");
    function inspect(show) {
      $("toggle-port-names").checked = show;
      $("toggle-port-names").dispatchEvent(new app.Event("change"));
      const data = app.eval("model"), router = routing.create(data.components,data.wires);
      const paths = [], lengths = [];
      const boxes = data.components.map(p => [p.x+24,p.y,p.x+96,p.y+72,p.id]);
      data.wires.forEach((wire,i) => {
        const route = router.route(i);
        assert(route, "範例缺少配線 " + i);
        paths.push(route);
        lengths.push(route.slice(1).reduce((sum,b,j) =>
          sum+Math.abs(b.x-route[j].x)+Math.abs(b.y-route[j].y),0));
        for (const end of wire.branch ? ["from"] : ["from","to"]) {
          const {id,port} = wire[end];
          const pin = routing.port(data.components.find(p=>p.id===id),port);
          const a = route.at(end==="from" ? 0 : -1), b = route.at(end==="from" ? 1 : -2);
          assert(a.x===pin.x && a.y===pin.y && (b.x-a.x)*pin.dx+(b.y-a.y)*pin.dy>0,
            id+"."+port+" 端口接線方向錯誤");
        }
        for (let j=1; j<route.length; j++) {
          const a = route[j-1], b = route[j];
          for (const p of data.components) {
            assert(Math.min(a.x,b.x)>=p.x+96 || Math.max(a.x,b.x)<=p.x+24 ||
              Math.min(a.y,b.y)>=p.y+72 || Math.max(a.y,b.y)<=p.y, "連線穿過 " + p.id);
          }
          boxes.push([Math.min(a.x,b.x),Math.min(a.y,b.y),Math.max(a.x,b.x),Math.max(a.y,b.y),wire.from.id+"→"+wire.to.id]);
        }
      });
      if (show) {
        const origin = $("canvas-world").getBoundingClientRect(), scale = app.eval("view.scale");
        for (const port of doc.querySelectorAll(".node .port-name")) {
          const rect = port.getBoundingClientRect();
          const left = (rect.left-origin.left)/scale, top = (rect.top-origin.top)/scale;
          const right = left+rect.width/scale, bottom = top+rect.height/scale;
          for (const [x,y,r,b,id] of boxes)
            assert(x>=right+2 || y>=bottom+2 || r<=left-2 || b<=top-2, port.parentNode.title+" 與 "+id+" 重疊");
          boxes.push([left,top,right,bottom,port.parentNode.title]);
        }
      }
      for (const p of data.components) {
        const label = doc.querySelector('[data-component-id="'+p.id+'"] .node-label');
        const left = p.x+label.offsetLeft-label.offsetWidth/2, top = p.y+label.offsetTop;
        const right = left+label.offsetWidth, bottom = top+label.offsetHeight;
        assert(label.offsetWidth > 0, "標籤未顯示");
        for (const [x,y,r,b,id] of boxes)
          assert(x>=right+3 || y>=bottom+3 || r<=left-3 || b<=top-3, p.id+" 標籤與 "+id+" 重疊");
        boxes.push([left,top,right,bottom,p.id]);
      }
      const geometry = routing.crossings(data.wires,paths);
      assert(!geometry.ambiguous && $("wire-warning").hidden, "範例配線不明確");
      return {length:lengths.reduce((a,b)=>a+b,0), longest:Math.max(...lengths),
        crossings:[...geometry.bridges.values()].flat().length};
    }
    for (const load of loaders) {
      load();
      const current=app.eval("model"), prior=engine.generate(current,true);
      const issues=engine.checkModel(current);
      assert(prior===engine.generate(current,true),"智慧檢查不應變動模型方程式");
      $("check-model").click();
      assert($("check-dialog").open && $("check-items").querySelectorAll(".check-row").length===issues.length && !$("check-items").querySelector(".check-group[open]") && !$("check-run"),"範例檢查報告不完整");
      $("check-dialog").close();
      assert(!issues.some(i=>i.level!=="info"),JSON.stringify(issues));
      const code = app.eval("CircuitEngine.generate(model,true)");
      inspect(true);
      const before = inspect(false);
      const snapshot = app.layoutSnapshot();
      const index = snapshot.wires.find(w => w.branch)?.branch.parent ?? 0;
      const removed = [...app.dependentWires([index])];
      const confirm = app.confirm;
      try {
        app.confirm = () => true;
        $("wires").querySelectorAll(".wire")[index].dispatchEvent(new app.MouseEvent("click", {bubbles:true}));
        assert(app.eval("model.wires.length")===snapshot.wires.length && $("wires").querySelector(".selected-wire"),"點選連線應只選取");
        $("delete").click();
        assert(app.eval("model.wires.length") === snapshot.wires.length - removed.length, "主線及分支應一起拆除");
        for (const i of removed.reverse()) {
          const wire = snapshot.wires[i];
          for (const end of [wire.to,wire.from]) {
            doc.querySelector(`[data-component-id="${end.id}"] .port.${end.port}`).click();
            if ($("weather-tap-dialog").open) $("weather-tap-confirm").click();
          }
        }
        assert(JSON.stringify(app.layoutSnapshot()) === JSON.stringify(snapshot) && $("wire-warning").hidden,
          "反向點選端口接回後應保留配線順序、折點及分支 " + app.eval("model.tutorial"));
      } finally { app.confirm = confirm; }
      $("optimize-layout").click();
      doc.getAnimations().forEach(animation => animation.finish());
      const after = inspect(false);
      inspect(true);
      const key = app.eval("model.tutorial || model.components.length");
      assert(after.length <= before.length && after.longest <= before.longest &&
        after.crossings <= before.crossings, key+" 優化後線長或跨線增加");
      assert(code === app.eval("CircuitEngine.generate(model,true)"),key+" 優化改變模型方程式");
      assert(!$("message").textContent.includes("無法"),key+" 布局失敗");
    }
    $("toggle-port-names").click();
    app.loadSystem1();
  });

  test("reconnecting after a move does not reuse stale manual bends", () => {
    try {
      app.loadSystem2();
      const model = app.eval("model");
      const i = model.wires.findIndex(w => w.from.id === "vol" && w.to.id === "hex");
      const wire = model.wires[i];
      assert(wire.route?.length > 2, "測試需要含折點的回風管");
      app.removeWires(new Set([i]));
      model.components.find(p => p.id === "vol").x += 96;
      app.connect(wire.from);
      app.connect(wire.to);
      const added = model.wires.at(-1);
      assert(added.from.id === "vol" && added.to.id === "hex" && !added.route,
        "移動元件後接線應重新繞線");
      const router = app.eval("WireRouter").create(model.components,model.wires);
      assert(router.route(model.wires.length-1), "移動後回風管應能接回新位置");
    } finally { app.loadSystem1(); }
  });

  test("System2 previews and loads an editable complete model", () => {
    const before = app.eval("JSON.stringify(model)");
    const confirm = app.confirm;
    $("sample-system2").click();
    try {
      assert($("system2-dialog").open &&
        $("system2-thumbnail").querySelector(".tutorial-diagram .symbol") &&
        $("system2-dialog").textContent.includes("載入此範例") &&
        $("system2-dialog").querySelector('a[href$="Buildings.Examples.Tutorial.SpaceCooling.System2.html"]'),
        "System2 應顯示本機模型圖、來源及載入按鈕");
      $("close-system2").dispatchEvent(new app.KeyboardEvent("keydown", {key:"Delete", bubbles:true}));
      assert(app.eval("JSON.stringify(model)") === before, "預覽不得變更模型");
      app.confirm = () => false;
      $("load-system2").click();
      assert($("system2-dialog").open && app.eval("JSON.stringify(model)") === before,
        "取消載入應保留原模型");
      app.confirm = () => true;
      const thumbnailLabels = previewLabels($("system2-thumbnail"));
      $("load-system2").click();
      checkPreview($("system2-thumbnail"), thumbnailLabels);
      const sample = app.eval("structuredClone(model)");
      for (const id of ["vol", "out", "fan"]) {
        const shape = doc.querySelector(`[data-component-id="${id}"] .symbol :is(.icon-dark, .icon-fan)`);
        const box = shape.getBBox();
        assert(box.width === 72 && box.height === 72, id + " 圖示尺寸應統一為 72 × 72");
      }
      const wireRouter = app.eval("WireRouter"), engine = app.eval("CircuitEngine");
      const router = wireRouter.create(sample.components, sample.wires);
      const routes = sample.wires.map((_, i) => router.route(i));
      const code = engine.generate(sample, true);
      assert(!$("system2-dialog").open && sample.components.length === 18 &&
        sample.wires.length === 18 && sample.stopTime === 10800 &&
        routes.every(Boolean) && !wireRouter.crossings(sample.wires, routes).ambiguous,
        "載入的 System2 應具備完整且清楚的連線布局");
      assert(code.includes("model SpaceCoolingSystem2") &&
        code.includes("connect(out.weaBus, weaDat.weaBus);") &&
        code.includes("connect(souWat.ports[1], cooCoi.port_a1);") &&
        code.includes("connect(cooCoi.port_b2, senTemSupAir.port_a);") &&
        $("code").textContent === code, "System2 接線或即時程式碼不正確");
      const expectedConnections = [
        "weaDat.weaBus, weaBus", "out.weaBus, weaDat.weaBus",
        "weaBus.TDryBul, TOut.T", "TOut.port, theCon.port_a",
        "theCon.port_b, vol.heatPort", "preHea.port, vol.heatPort",
        "fan.port_b, vol.ports[1]", "vol.ports[2], hex.port_a2",
        "out.ports[1], hex.port_a1", "out.ports[2], hex.port_b2",
        "souWat.ports[1], cooCoi.port_a1", "cooCoi.port_b1, sinWat.ports[1]",
        "mAir_flow.y, fan.m_flow_in", "mWat_flow.y, souWat.m_flow_in",
        "hex.port_b1, senTemHXOut.port_a", "senTemHXOut.port_b, cooCoi.port_a2",
        "cooCoi.port_b2, senTemSupAir.port_a", "senTemSupAir.port_b, fan.port_a"
      ].sort();
      const actualConnections = [...code.matchAll(/connect\(([^;]+)\);/g)].map(match => match[1]).sort();
      assert(JSON.stringify(actualConnections) === JSON.stringify(expectedConnections),
        "System2 的空氣、水、氣象、熱傳與控制連線應對應官方範例");
      const port = (id, name) => wireRouter.port(sample.components.find(part => part.id === id), name);
      assert(port("cooCoi", "p").y > port("cooCoi", "fluid1").y &&
        port("cooCoi", "p").x > port("cooCoi", "n").x &&
        port("cooCoi", "fluid1").x < port("cooCoi", "fluid2").x &&
        port("hex", "fluid1").x > port("hex", "fluid2").x &&
        port("out", "p").x === port("out", "n").x,
        "System2 盤管、熱回收器與室外邊界端口應對應實際圖示和流向");
      const part = id => sample.components.find(item => item.id === id);
      assert(part("weaDat").y === part("TOut").y && part("vol").y < part("fan").y &&
        part("out").x < part("hex").x && part("hex").x < part("cooCoi").x &&
        part("cooCoi").x < part("fan").x && part("sinWat").x < part("souWat").x &&
        part("souWat").y > part("cooCoi").y,
        "System2 初始布局應保留官方範例的氣象、房間、送回風與水路位置");
      const colors = {signal:"rgb(0, 0, 127)", weather:"rgb(255, 204, 51)",
        air:"rgb(0, 168, 107)", water:"rgb(0, 127, 255)", heat:"rgb(191, 0, 0)"};
      const drawn = [...$("wires").querySelectorAll(".wire")];
      assert(drawn.length === sample.wires.length, "每條連線都應繪製");
      for (const [index, wire] of sample.wires.entries()) {
        const source = part(wire.from.id);
        const domain = engine.connectorDomain(source.type, wire.from.port);
        assert(app.getComputedStyle(drawn[index]).stroke === colors[domain],
          `${wire.from.id}.${wire.from.port} 的連線顏色不符合 ${domain}`);
      }
      assert(engine.connectorDomain("weatherBus", "p") === "weather" &&
        engine.connectorDomain("weatherBus", "n") === "signal",
        "氣象匯流排主線與抽出的乾球溫度訊號應使用不同線色");
      for (const mark of $("wires").querySelectorAll(".wire-junction, .wire-bridge")) {
        const domain = [...mark.classList].find(name => name.startsWith("wire-domain-")).slice(12);
        const color = app.getComputedStyle(mark)[mark.classList.contains("wire-junction") ? "fill" : "stroke"];
        assert(color === colors[domain], `${domain} 接點或跨線顏色不正確`);
      }
      const noWeather = structuredClone(sample);
      noWeather.components = noWeather.components.filter(part => part.id !== "weaDat");
      noWeather.wires = noWeather.wires.filter(wire =>
        wire.from.id !== "weaDat" && wire.to.id !== "weaDat").map(wire => {
          delete wire.branch; return wire;
        });
      let missingWeather = false;
      try { engine.generate(noWeather, true); }
      catch (error) { missingWeather = error.message.includes("weaBus.p"); }
      assert(missingWeather, "模擬前應拒絕缺少氣象來源的匯流排");
      app.eval('selected = "MediumW"; removeSelected()');
      assert(app.eval('model.components.some(item => item.id === "MediumW")'),
        "水介質使用中不得刪除");
      app.eval('selected = "cooCoi"; removeSelected()');
      assert(!$("code").textContent.includes("cooCoi.") &&
        $("code").textContent === app.eval("CircuitEngine.generate(model)"),
        "刪除 System2 元件後應即時更新程式碼");
    } finally { app.confirm = confirm; $("system2-dialog").close(); app.loadSystem1(); }
  });

  test("System2 JSON round-trip and Modelica export preserve the edited model", async () => {
    const createUrl = app.URL.createObjectURL, revokeUrl = app.URL.revokeObjectURL;
    const click = app.HTMLAnchorElement.prototype.click, downloads = [], blobs = [];
    try {
      app.loadSystem2();
      app.eval('model.components.find(item => item.id === "mWat_flow").value = 0.3; invalidate()');
      const expected = app.eval("structuredClone(model)");
      app.URL.createObjectURL = blob => { blobs.push(blob); return "blob:test"; };
      app.URL.revokeObjectURL = () => {};
      app.HTMLAnchorElement.prototype.click = function() { downloads.push(this.download); };
      $("export-model").click(); $("export-format").value = "mo"; $("confirm-export").click();
      assert(downloads[0] === "SpaceCoolingSystem2.mo" &&
        (await blobs[0].text()).includes("mWat_flow(k=0.3)"),
        "System2 MO 匯出應包含修改後的值及正確檔名");
      const transfer = new app.DataTransfer();
      transfer.items.add(new app.File([JSON.stringify(expected)], "system2.json", {type:"application/json"}));
      app.loadSystem1(); $("message").textContent = "";
      $("load").files = transfer.files;
      $("load").dispatchEvent(new app.Event("change", {bubbles:true}));
      for (let i = 0; i < 100 && !$("message").textContent.includes("模型已匯入"); i++)
        await new Promise(resolve => setTimeout(resolve, 20));
      assert($("message").textContent.includes("模型已匯入") &&
        JSON.stringify(app.eval("model")) === JSON.stringify(expected),
        "System2 JSON 匯入必須保留元件、參數、接線與手動路徑");
    } finally {
      $("export-dialog").close();
      app.URL.createObjectURL = createUrl; app.URL.revokeObjectURL = revokeUrl;
      app.HTMLAnchorElement.prototype.click = click; app.loadSystem1();
    }
  });

  test("import reroutes legacy round-component connections without changing System2 topology", async () => {
    try {
      const legacy = app.system2Model();
      legacy.components.find(item => item.id === "vol").rotation = 270;
      const wire = legacy.wires.find(item => item.from.id === "out" && item.from.port === "n");
      wire.route = [{x:0,y:396},{x:-12,y:396},{x:-12,y:480},{x:372,y:480},{x:372,y:408},{x:360,y:408}];
      legacy.wires.find(item => item.from.id === "vol" && item.from.port === "fluid2").route =
        [{x:1512,y:72},{x:1512,y:84},{x:396,y:84},{x:396,y:408},{x:360,y:408}];
      const engine = app.eval("CircuitEngine"), expectedCode = engine.generate(legacy);
      const transfer = new app.DataTransfer();
      transfer.items.add(new app.File([JSON.stringify(legacy)], "legacy-system2.json", {type:"application/json"}));
      app.loadSystem1(); $("message").textContent = "";
      $("load").files = transfer.files;
      $("load").dispatchEvent(new app.Event("change", {bubbles:true}));
      for (let i = 0; i < 100 && !$("message").textContent.includes("模型已匯入"); i++)
        await new Promise(resolve => setTimeout(resolve, 20));
      const imported = app.eval("model");
      assert($("message").textContent.includes("部分手動線路已重新繞線"),
        "舊端點的手動路徑未提示重新繞線");
      assert(!imported.wires.find(item => item.from.id === "out" && item.from.port === "n").route,
        "舊手動路徑未移除");
      assert(!imported.wires.find(item => item.from.id === "vol" && item.from.port === "fluid2").route,
        "房間的舊手動路徑未移除");
      assert(engine.generate(imported) === expectedCode, "重新繞線改變了 Modelica 模型");
    } finally { app.loadSystem1(); }
  });

  test("one export dialog offers Modelica code and editable JSON", async () => {
    const createUrl = app.URL.createObjectURL, revokeUrl = app.URL.revokeObjectURL;
    const click = app.HTMLAnchorElement.prototype.click, downloads = [], blobs = [];
    try {
      app.URL.createObjectURL = blob => { blobs.push(blob); return "blob:test"; };
      app.URL.revokeObjectURL = () => {};
      app.HTMLAnchorElement.prototype.click = function() { downloads.push(this.download); };
      $("export-model").click();
      assert($("export-dialog").open && !$("save") && !$("export-mo"),
        "頂端應只提供單一匯出入口");
      $("cancel-export").click();
      assert(!$("export-dialog").open && downloads.length === 0, "取消不可下載");
      $("export-model").click();
      $("export-format").value = "mo";
      $("confirm-export").click();
      assert(downloads[0] === "SpaceCoolingSystem1.mo" &&
        await blobs[0].text() === app.eval("CircuitEngine.generate(model)") && !$("export-dialog").open,
        "MO 匯出應使用模型名稱與當前產生碼");
      $("export-model").click();
      $("export-format").value = "json";
      $("confirm-export").click();
      assert(downloads[1] === "circuit.json" &&
        JSON.stringify(JSON.parse(await blobs[1].text())) === app.eval("JSON.stringify(model)"),
        "JSON 匯出必須保留完整可編輯模型");
      app.eval('model.components.find(item => item.type === "thermalConductor").value = 0');
      $("export-model").click();
      $("export-format").value = "mo";
      $("confirm-export").click();
      assert(downloads.length === 2 && $("export-dialog").open && !$("export-error").hidden &&
        $("export-error").textContent.includes("匯出模型失敗"),
        "產生碼失敗時應顯示錯誤而非下載錯誤文字");
    } finally {
      $("export-dialog").close();
      app.URL.createObjectURL = createUrl; app.URL.revokeObjectURL = revokeUrl;
      app.HTMLAnchorElement.prototype.click = click; app.loadSystem1();
    }
  });

  test("JSON round-trip preserves expressions, parameter settings and weather taps", async () => {
    try {
      app.loadSystem2();
      $("model-parameters").click();
      const eps = [...$("parameter-rows").rows].find(row => row.cells[0].firstChild.value === "eps");
      eps.cells[1].firstChild.value = "4/5";
      eps.cells[3].firstChild.value = "自訂效率";
      $("tab-modeling").click();
      app.eval('selected = "hex"; renderProperties()');
      for (const [field, value] of [["effectiveness", "eps"], ["dp1", "10000/30"]]) {
        const input = $("properties").querySelector(`[data-field="${field}"]`);
        input.value = value; input.dispatchEvent(new app.Event("change", {bubbles:true}));
      }
      app.eval('selected = "weaBus"; renderProperties()');
      const signal = $("properties").querySelector('[data-field="weatherSignal"]');
      signal.value = "relHum"; signal.dispatchEvent(new app.Event("change", {bubbles:true}));
      const expected = app.eval("structuredClone(model)"), code = app.eval("CircuitEngine.generate(model)");
      const transfer = new app.DataTransfer();
      transfer.items.add(new app.File([JSON.stringify(expected)], "expressions.json", {type:"application/json"}));
      app.loadSystem1(); $("message").textContent = "";
      $("load").files = transfer.files;
      $("load").dispatchEvent(new app.Event("change", {bubbles:true}));
      for (let i = 0; i < 100 && !$("message").textContent.includes("模型已匯入"); i++)
        await new Promise(resolve => setTimeout(resolve, 20));
      const imported = app.eval("model");
      assert($("message").textContent.includes("模型已匯入") &&
        JSON.stringify(imported.parameters) === JSON.stringify(expected.parameters) &&
        imported.parameterDescriptions.eps === "自訂效率" && imported.parameters.TRooSet === "297.15[K]" &&
        imported.components.find(part => part.id === "hex").dp1 === "10000/30" &&
        imported.components.find(part => part.id === "weaBus").weatherSignal === "relHum" &&
        app.eval("CircuitEngine.generate(model)") === code, "公式、參數或氣象抽頭匯入後遺失");
    } finally { app.loadSystem1(); }
  });

  test("code follows valid parameter input and connection edits immediately without losing focus", () => {
    app.eval('selected = "TOut"; renderProperties()');
    let input = $("properties").querySelector('[data-field="value"]');
    input.focus(); input.value = "308.15";
    input.dispatchEvent(new app.Event("input", {bubbles:true}));
    assert($("code").textContent.includes("TOut(T=308.15)") && doc.activeElement === input &&
      $("properties").contains(input), "輸入有效參數時應立即同步，不可重建輸入欄位或失去焦點");
    input.value = "-1"; input.dispatchEvent(new app.Event("input", {bubbles:true}));
    assert(input.getAttribute("aria-invalid") === "true" &&
      $("code").textContent.includes("TOut(T=308.15)"), "無效輸入應明確標示並保留有效模型");
    input.dispatchEvent(new app.Event("change", {bubbles:true}));
    app.eval('selected = "MediumA"; renderProperties()');
    input = $("properties").querySelector('[data-field="xWater"]');
    input.value = "0.02"; input.dispatchEvent(new app.Event("input", {bubbles:true}));
    assert($("code").textContent.includes("X_default={0.02, 0.98}"), "Medium 屬性未即時更新");
    app.eval("model.wires.pop(); render(); invalidate()");
    assert(!$("code").textContent.includes("connect(preHea.port, vol.heatPort)"), "移除連線未即時更新");
    $("tab-code-view").click();
    assert($("code").textContent === app.eval("CircuitEngine.generate(model)") &&
      $("code").getBoundingClientRect().height > 0, "程式碼視圖必須顯示目前模型的完整生成碼");
    $("tab-model-view").click();
    app.loadSystem1();
  });

  test("layered layout follows multi-stage connections and preserves model equations", () => {
    const model = app.eval("structuredClone(model)");
    model.components.push({id:"middle",type:"thermalConductor",value:20,rotation:270,x:0,y:0});
    model.components.forEach(part => { part.x = 0; part.y = 0; });
    model.wires = [
      {from:{id:"TOut",port:"p"},to:{id:"theCon",port:"p"}},
      {from:{id:"theCon",port:"n"},to:{id:"middle",port:"p"}},
      {from:{id:"middle",port:"n"},to:{id:"vol",port:"p"}},
      {from:{id:"preHea",port:"p"},to:{id:"vol",port:"p"}}
    ];
    const layout = app.eval(`CircuitLayout.optimize(${JSON.stringify(model.components)},${JSON.stringify(model.wires)})`);
    assert(layout, "重疊的多層網路應能完成自動布局與繞線");
    const positions = new Map(layout.components.map(part => [part.id, part]));
    assert(["TOut", "theCon", "middle"].every((id, i) =>
      positions.get(id).x < positions.get(["theCon", "middle", "vol"][i]).x),
      "應依連線分層，而非依元件名稱或隨機排列");
    for (const [i, a] of layout.components.entries()) for (const b of layout.components.slice(0, i))
      assert(Math.abs(a.x - b.x) >= 120 || Math.abs(a.y - b.y) >= 72, "布局不可重疊元件");
    const generate = app.eval("CircuitEngine.generate");
    assert(generate({...model,...layout}, true) === generate(model, true), "布局不可改變模型方程式");
    const cyclic = ["a","b","c"].map(id => ({id,type:"thermalConductor",value:10,x:0,y:0}));
    const loop = cyclic.map((part, i) => ({from:{id:part.id,port:"n"},to:{id:cyclic[(i+1)%3].id,port:"p"}}));
    const arranged = app.eval(`CircuitLayout.arrange(${JSON.stringify(cyclic)},${JSON.stringify(loop)})`);
    assert(new Set(arranged.map(part => `${part.x},${part.y}`)).size === 3 &&
      arranged.every(part => Number.isFinite(part.x) && Number.isFinite(part.y)),
      "回授迴路必須能有限且不重疊地排列");
  });

  test("layout resolves overlapping System2 networks without changing connections", async () => {
    const sample = app.eval("system2Model()"), wireRouter = app.eval("WireRouter");
    const positions = [[1296,0],[1440,0],[216,120],[432,120],[648,120],[864,120],
      [1296,120],[1176,288],[0,456],[216,288],[432,288],[648,288],[864,288],
      [1080,120],[0,624],[864,456],[0,288],[216,456]];
    const rotations = [0,0,270,270,270,270,270,0,90,270,270,90,270,270,270,270,270,270];
    sample.components.forEach((part, i) => {
      [part.x, part.y] = positions[i]; part.rotation = rotations[i];
    });
    sample.wires.forEach(wire => delete wire.route);
    sample.wires[5].branch.fraction = 32 / 37;
    const originalRouter = wireRouter.create(sample.components, sample.wires);
    assert(wireRouter.crossings(sample.wires, sample.wires.map((_, i) => originalRouter.route(i))).ambiguous,
      "測試布局應先重現線路重疊警告");
    const code = app.eval("CircuitEngine.generate")(sample, true), confirm = app.confirm;
    try {
      app.__layoutFixture = sample;
      app.eval("model = __layoutFixture; render(); invalidate()");
      app.confirm = () => true;
      $("optimize-layout").click();
      const result = app.eval("structuredClone(model)");
      const router = wireRouter.create(result.components, result.wires);
      const routes = result.wires.map((_, i) => router.route(i));
      assert(routes.every((route, i) => route && router.validManual(i, route)) &&
        !wireRouter.crossings(result.wires, routes).ambiguous && $("wire-warning").hidden,
        "優化後所有線路均應有效且不再有重疊或模糊跨線");
      const labels = Object.fromEntries([...doc.querySelectorAll("#canvas-world .node")].map(node => {
        const label = node.querySelector(".node-label");
        return [node.dataset.componentId, {width:label.offsetWidth,height:label.offsetHeight}];
      }));
      const strict = wireRouter.create(result.components, result.wires, {padding:24, labels});
      assert(result.wires.every((wire, i) => strict.validManual(i, wire.route) &&
        wire.route.every(point => wireRouter.onGrid(point.x) && wireRouter.onGrid(point.y))),
        "儲存路徑須避開文字及 0.25U 安全邊距，並對齊格線");
      assert(app.eval("CircuitEngine.generate")(result, true) === code,
        "調整布局與分支線路不可改變模型方程式");
      assert(result.wires.some(wire => wire.route), "改善後的路徑應保存在模型中");
      const transfer = new app.DataTransfer();
      transfer.items.add(new app.File([JSON.stringify(result)], "optimized.json", {type:"application/json"}));
      $("message").textContent = "";
      $("load").files = transfer.files;
      $("load").dispatchEvent(new app.Event("change", {bubbles:true}));
      for (let i = 0; i < 100 && !$("message").textContent.includes("模型已匯入"); i++)
        await new Promise(resolve => setTimeout(resolve, 20));
      assert($("message").textContent.includes("模型已匯入") &&
        !$("message").textContent.includes("重新繞線") && $("wire-warning").hidden &&
        app.eval("CircuitEngine.generate(model, true)") === code,
        "匯出後重新匯入必須保留清楚的線路與原有連接");
      $("optimize-layout").click();
      assert($("wire-warning").hidden && app.eval("CircuitEngine.generate(model, true)") === code,
        "再次優化後仍應保留清楚的線路與原有連接");
    } finally { app.confirm = confirm; delete app.__layoutFixture; app.loadSystem1(); }
  });

  test("auto layout undo and redo preserve parameters and reject later geometry changes", () => {
    try {
      app.loadSystem1();
      app.eval(`model.components.find(part => part.id === "TOut").x =
        model.components.find(part => part.id === "theCon").x; render()`);
      const before = app.eval("JSON.stringify(layoutSnapshot())");
      doc.activeElement.blur();
      $("optimize-layout").click();
      const after = app.eval("JSON.stringify(layoutSnapshot())");
      assert(before !== after && app.eval("model.wires.every(wire => wire.route?.length >= 2)"),
        "自動布局應保存新位置與折點");
      if (!app.matchMedia("(prefers-reduced-motion: reduce)").matches && $("canvas-world").animate) {
        assert($("canvas-world").getAnimations({subtree:true}).some(animation =>
          animation.effect.getTiming().duration === 250), "布局應以 250ms 過渡");
      }
      app.fitView();
      const canvas = $("canvas"), viewport = app.eval("view");
      for (const node of doc.querySelectorAll("#canvas-world .node")) {
        const label = node.querySelector(".node-label"), part = app.eval("model.components")
          .find(item => item.id === node.dataset.componentId);
        const left = Math.min(part.x, part.x + 60 - label.offsetWidth / 2);
        const right = Math.max(part.x + 120, part.x + 60 + label.offsetWidth / 2);
        assert(viewport.x + left * viewport.scale >= canvas.clientWidth * 0.09 - 1 &&
          viewport.x + right * viewport.scale <= canvas.clientWidth * 0.91 + 1 &&
          viewport.y + part.y * viewport.scale >= canvas.clientHeight * 0.09 - 1 &&
          viewport.y + (part.y + 72 + label.offsetHeight) * viewport.scale <= canvas.clientHeight * 0.91 + 1,
          "填滿視窗時元件及文字四周應保留至少 9% 留白");
      }
      app.eval('model.components.find(part => part.id === "TOut").value = 300');
      const key = (name, shift = false) => doc.dispatchEvent(new app.KeyboardEvent("keydown", {
        key:name, ctrlKey:true, shiftKey:shift, bubbles:true, cancelable:true
      }));
      key("z");
      assert(app.eval("JSON.stringify(layoutSnapshot())") === before &&
        app.eval('model.components.find(part => part.id === "TOut").value') === 300,
        "復原應還原布局但保留後續參數修改");
      key("z", true);
      assert(app.eval("JSON.stringify(layoutSnapshot())") === after, "重做應還原自動布局");
      app.eval('model.components.find(part => part.id === "TOut").x += 12');
      const changed = app.eval("JSON.stringify(layoutSnapshot())");
      key("z");
      assert(app.eval("JSON.stringify(layoutSnapshot())") === changed &&
        $("message").textContent.includes("無法安全復原"), "後續移動不可被舊布局覆蓋");
    } finally { app.loadSystem1(); }
  });

  test("one-click layout packs independent nodes for the viewport and reserves long labels", () => {
    const layout = app.eval("CircuitLayout");
    const button = $("optimize-layout");
    assert(button.textContent.includes("一鍵優化布局") && button.title.includes("一鍵優化布局"), "按鈕與提示文字應一致");
    const parts = Array.from({length:12}, (_, i) => ({id:"unit"+i,type:"realConstant",x:i*120,y:0,rotation:90}));
    const sizes = Object.fromEntries(parts.map(part => [part.id,{width:120,height:72,label:{width:180,height:96}}]));
    const run = (width,height) => layout.optimize(parts, [], sizes, {width,height});
    const wide = run(1200,500), narrow = run(500,1200);
    const columns = result => new Set(result.components.map(part => part.x)).size;
    assert(columns(wide) > columns(narrow) && columns(narrow) > 1, "寬畫布應容納更多欄");
    for (const result of [wide,narrow]) {
      assert(!result.unchanged && !result.ambiguous, "名稱互相覆蓋時必須調整布局");
      for (const [i,a] of result.components.entries()) for (const b of result.components.slice(0,i))
        assert(Math.abs(a.x-b.x) >= 180 || Math.abs(a.y-b.y) >= 168, "多行標籤不可互相覆蓋");
    }
    assert(layout.optimize(wide.components, [], sizes, {width:1200,height:500}).unchanged,
      "相同條件再次優化應保留現有排列");
  });

  test("one-click layout separates conflicting automatic routes without changing the model", () => {
    const engine=app.eval("CircuitEngine");
    try {
      for (const key of ["McQuiston.Example3_5","McQuiston.Example3_7","Boiler.System3"]) {
        app.installModel(engine.createTutorial(key));
        app.eval("model.wires.forEach(w=>delete w.route);render();invalidate()");
        const before=app.eval("CircuitEngine.generate(model,true)");
        assert(!$("wire-warning").hidden,key+" 未重現線路衝突");
        $("optimize-layout").click();
        doc.getAnimations().forEach(a=>a.finish());
        assert($("wire-warning").hidden && app.eval("model.wires.every(w=>w.route)"),key+" 仍有線路衝突");
        assert(before===app.eval("CircuitEngine.generate(model,true)"),key+" 改變了模型方程式");
        $("undo").click();
        assert(!$("wire-warning").hidden,key+" 未還原原始配線");
        $("redo").click();
        assert($("wire-warning").hidden,key+" 重做後配線仍有衝突");
      }
    } finally {app.loadSystem1();}
  });

  test("one-click layout keeps both examples valid when repeated", () => {
    const confirm = app.confirm;
    try {
      for (const load of [app.loadSystem1,app.loadSystem2]) {
        load();
        const before = app.eval("CircuitEngine.generate(model,true)");
        let prompts = 0;
        app.confirm = () => { prompts++; return true; };
        $("optimize-layout").click();
        const first = app.eval("JSON.stringify(layoutSnapshot())");
        $("optimize-layout").click();
        assert(prompts === 0 && first === app.eval("JSON.stringify(layoutSnapshot())"),
          "重複優化不應持續搬動元件或要求確認");
        assert($("wire-warning").hidden && before === app.eval("CircuitEngine.generate(model,true)") &&
          !$("message").textContent.includes("無法"), "範例應成功布局且維持模型方程式 " + $("message").textContent);
      }
      app.loadSystem2();
      app.eval("model.components[0].x = model.components[1].x; render()");
      const edited = app.eval("JSON.stringify(layoutSnapshot())");
      let asked = false;
      app.confirm = () => { asked = true; return false; };
      $("optimize-layout").click();
      assert(asked && edited === app.eval("JSON.stringify(layoutSnapshot())"),
        "變更過的布局若包含指定線路，取消後應完整保留");
    } finally { app.confirm = confirm; app.loadSystem1(); }
  });

  test("adaptive layout metrics align to the existing grid and separate domains", () => {
    const layout = app.eval("CircuitLayout"), grid = app.eval("WireRouter.gridSize");
    const parts = [
      {id:"heat",type:"fixedTemperature",x:0,y:0},
      {id:"air",type:"airFan",x:0,y:0},
      {id:"water",type:"waterSource",x:0,y:0},
      {id:"control",type:"realConstant",x:0,y:0}
    ];
    const sizes = Object.fromEntries(parts.map(part => [part.id, {width:120,height:72}]));
    const metrics = layout.metricsFor(parts, sizes);
    assert(metrics.unit === 72 && metrics.requestedGridStep === 14.4 &&
      metrics.gridStep === grid && metrics.rankStep - metrics.width >= 1.8 * metrics.width &&
      metrics.rankStep - metrics.width <= 2.2 * metrics.width &&
      metrics.nodeStep - metrics.height >= 1.2 * metrics.height &&
      metrics.nodeStep - metrics.height <= 1.5 * metrics.height,
      "元件間距應符合尺寸比例，步進仍須使用既有格線");
    const connected = [
      {from:{id:"control",port:"p"},to:{id:"air",port:"signal"}},
      {from:{id:"air",port:"p"},to:{id:"water",port:"p"}},
      {from:{id:"water",port:"p"},to:{id:"heat",port:"p"}}
    ];
    const arranged = layout.arrange(parts, connected, 0, sizes);
    assert(new Set(arranged.map(part => part.y)).size === parts.length,
      "同一連通群組的不同領域應分配不同泳道");
  });

  test("wire paths cannot double back along their own segments", () => {
    const parts = [{id:"source",type:"fixedTemperature",x:0,y:0,rotation:90},
      {id:"target",type:"thermalConductor",x:240,y:0,rotation:270}];
    const wires = [{from:{id:"source",port:"p"},to:{id:"target",port:"p"}}];
    const router = app.eval("WireRouter").create(parts, wires);
    const reversed = [{x:96,y:36},{x:156,y:36},{x:144,y:36},{x:144,y:-24},
      {x:252,y:-24},{x:252,y:36},{x:264,y:36}];
    assert(!router.validManual(0, reversed) && router.validManual(0, router.route(0)),
      "線路不得折返重疊自身，正常自動路徑仍應有效");
  });

  test("strict orthogonal routing avoids visible labels and padded component bodies", () => {
    const router = app.eval("WireRouter");
    const parts = [{id:"source",type:"fixedTemperature",x:0,y:0,rotation:90},
      {id:"obstacle",type:"medium",x:144,y:-60,rotation:0},
      {id:"target",type:"thermalConductor",x:360,y:0,rotation:270}];
    const wires = [{from:{id:"source",port:"p"},to:{id:"target",port:"p"}}];
    const regular = router.create(parts, wires).route(0);
    const strict = router.create(parts, wires, {padding:24, labels:{obstacle:{width:120,height:40}}});
    const route = strict.route(0);
    assert(route && strict.validManual(0, route) && route.length > regular.length &&
      route.every(point => router.onGrid(point.x) && router.onGrid(point.y)),
      "安全繞線應繞過標籤與加大邊距，而非沿原直線穿過");
  });

  test("layout detects overlaps and crossings too close to draw separately", () => {
    const router = app.eval("WireRouter");
    const wires = ["a","b","c"].map(id => ({
      from:{id:`${id}1`,port:"p"}, to:{id:`${id}2`,port:"p"}
    }));
    const horizontal = [{x:0,y:0},{x:120,y:0}];
    const vertical = x => [{x,y:-24},{x,y:24}];
    const close = router.crossings(wires, [horizontal, vertical(60), vertical(66)]);
    const separated = router.crossings(wires, [horizontal, vertical(60), vertical(72)]);
    const overlap = router.crossings(wires.slice(0, 2),
      [horizontal, [{x:48,y:0},{x:72,y:0}]]);
    assert(close.ambiguous && close.conflicts.length > 0 && !separated.ambiguous &&
      overlap.ambiguous && overlap.conflicts[0].weight > 0,
      "重疊與間距不足 12 單位的跨線應列為衝突，足夠間距則不應警告");
  });

  test("Ctrl+Shift+A arranges only the model view, not property inputs or dialogs", () => {
    const optimize = app.optimizeLayout;
    let calls = 0;
    app.optimizeLayout = () => calls++;
    const key = () => doc.dispatchEvent(new app.KeyboardEvent("keydown", {
      key:"A",ctrlKey:true,shiftKey:true,bubbles:true,cancelable:true
    }));
    try {
      key();
      assert(calls === 1, "模型視圖應支援 Ctrl+Shift+A");
      app.eval('selected = "TOut"; renderProperties()');
      $("properties").querySelector("input").focus();
      key();
      assert(calls === 1, "輸入欄位不可攔截快捷鍵");
      app.loadSystem1();
      $("modules-dialog").showModal();
      key();
      assert(calls === 1, "對話框開啟時不可整理背景模型");
      $("modules-dialog").close();
      $("tab-code-view").click();
      key();
      assert(calls === 1, "程式碼視圖不可觸發布局");
    } finally {
      app.optimizeLayout = optimize;
      $("modules-dialog").close();
      $("tab-model-view").click();
      app.loadSystem1();
    }
  });

  test("component ports follow their Modelica heat-port orientations", () => {
    const expected = [
      ["fixedTemperature", "固定溫度", 1, 90, 1],
      ["thermalConductor", "熱導體", 2, 270, -1],
      ["mixingVolume", "混合容積", 1, 270, -1],
      ["fixedHeatFlow", "固定熱流", 1, 90, 1]
    ];
    try {
      for (const [type, name, count, rotation, direction] of expected) {
        app.eval('model = {diagramVersion:2, components:[], wires:[], stopTime:1}; render()');
        const button = [...$("component-library").querySelectorAll("button")]
          .find(item => item.textContent.includes(name));
        assert(button, `元件庫缺少${name}`);
        button.click();
        $("add-preview-component").click();
        const part = app.eval("model.components").find(item => item.type === type);
        const node = part && doc.querySelector(`.node[aria-label="${name} ${part.id}"]`);
        assert(part && part.rotation === rotation && node && node.querySelectorAll(".port").length === count,
          `${name}的端點方向或數量錯誤`);
        assert(app.eval(`WireRouter.port(model.components.find(p => p.type === "${type}"), "p").dx`) === direction,
          `${name}的熱端口方向不符合 Modelica 圖示`);
        assert(node.querySelector(".symbol path"), `${name}缺少元件圖示`);
      }
    } finally { $("component-dialog").close(); app.loadSystem1(); }
  });

  test("Medium is a nonphysical package node bound to the room", () => {
    const model = app.eval("model"), medium = model.components.find(part => part.type === "medium");
    const node = doc.querySelector(".node-medium");
    assert(medium && medium.id === "MediumA" && medium.pDefault === 101325 &&
      medium.tDefault === 293.15 && medium.xWater === 0.01,
      "範例缺少 Buildings.Media.Air 的空氣性質");
    assert(app.eval('portNames({type:"medium"}).length') === 0 && node &&
      node.querySelectorAll(".port").length === 0 && doc.querySelector(".medium-link"),
      "Medium package 不應偽裝成熱端口元件");
    const code = app.eval("CircuitEngine.generate(model, true)");
    assert(code.includes("replaceable package MediumA = Buildings.Media.Air(") &&
      code.includes("redeclare package Medium = MediumA"),
      "Medium package 未套用至 MixingVolume");
  });

  test("component names switch hides both names and values without hiding ports", () => {
    const toggle = $("toggle-component-names"), portToggle = $("toggle-port-names");
    const node = doc.querySelector('.node[aria-label$=" TOut"]');
    const label = node.querySelector(".node-label"), port = node.querySelector(".port");
    const before = app.eval("JSON.stringify(model)");
    assert(toggle.checked && label.querySelector("strong").textContent === "TOut" &&
      label.querySelector("small").textContent && app.getComputedStyle(label).display !== "none" &&
      app.getComputedStyle(label).backgroundColor === "rgba(0, 0, 0, 0)",
      "元件名稱和數值應預設顯示且不帶背景框");
    try {
      portToggle.checked = true;
      portToggle.dispatchEvent(new app.Event("change", {bubbles:true}));
      toggle.checked = false;
      toggle.dispatchEvent(new app.Event("change", {bubbles:true}));
      assert(app.getComputedStyle(label).display === "none" &&
        app.getComputedStyle(port).display !== "none" &&
        app.getComputedStyle(port.querySelector(".port-name")).visibility === "visible" &&
        node.getAttribute("aria-label") === "固定溫度 TOut",
        "隱藏名稱和數值不應隱藏接點、接點名稱或無障礙名稱");
      app.render();
      assert(app.getComputedStyle(doc.querySelector(".node-label")).display === "none" &&
        app.eval("JSON.stringify(model)") === before, "重新繪製後應保持設定且不改變模型");
    } finally {
      toggle.checked = true;
      toggle.dispatchEvent(new app.Event("change", {bubbles:true}));
      portToggle.checked = false;
      portToggle.dispatchEvent(new app.Event("change", {bubbles:true}));
    }
    assert(app.getComputedStyle(doc.querySelector(".node-label")).display !== "none",
      "重新勾選應顯示名稱與數值");
  });

  test("medium links are hidden by default and can be shown without changing System2", () => {
    const toggle = $("toggle-medium-links");
    try {
      app.loadSystem2();
      const links = [...doc.querySelectorAll(".medium-link")];
      const nodes = [...doc.querySelectorAll(".node-medium")];
      const wires = doc.querySelectorAll("#wires .wire").length;
      const before = app.eval("JSON.stringify(model)"), code = app.eval("CircuitEngine.generate(model)");
      assert(!toggle.checked && nodes.length === 2 && links.length > 2 &&
        links.every(link => app.getComputedStyle(link).display === "none") &&
        wires > 0 && nodes.every(node => node.querySelectorAll(".port").length === 0),
        "介質圖示應顯示，關聯線應預設隱藏");
      toggle.checked = true;
      toggle.dispatchEvent(new app.Event("change", {bubbles:true}));
      assert(links.every(link => app.getComputedStyle(link).display !== "none") &&
        doc.querySelectorAll("#wires .wire").length === wires &&
        app.eval("JSON.stringify(model)") === before && app.eval("CircuitEngine.generate(model)") === code,
        "顯示介質關聯不得改變物理連線或產生碼");
      app.render();
      assert([...doc.querySelectorAll(".medium-link")].every(link => app.getComputedStyle(link).display !== "none"),
        "重新繪製後應保持關聯線顯示狀態");
    } finally {
      toggle.checked = false;
      toggle.dispatchEvent(new app.Event("change", {bubbles:true}));
      app.loadSystem1();
    }
  });

  test("port-name switch shows generated Modelica connector names", () => {
    const toggle = $("toggle-port-names");
    const model = app.eval("model");
    assert(toggle && !toggle.checked && app.getComputedStyle(doc.querySelector(".port-name")).visibility === "hidden",
      "接點名稱開關預設應關閉");
    toggle.checked = true;
    toggle.dispatchEvent(new app.Event("change", {bubbles:true}));
    for (const [id, port, expected] of [
      ["TOut", "p", "port"], ["theCon", "p", "port_a"], ["theCon", "n", "port_b"],
      ["vol", "p", "heatPort"], ["preHea", "p", "port"]
    ]) {
      const type = model.components.find(part => part.id === id).type;
      const node = doc.querySelector(`.node[aria-label$=" ${id}"]`);
      const label = node && node.querySelector(`.port.${port} .port-name`);
      assert(label && label.textContent === expected &&
        app.eval(`CircuitEngine.connectorName("${type}", "${port}")`) === expected,
        `${id}.${port} 的接點名稱與 Modelica connector 不一致`);
      assert(app.getComputedStyle(label).visibility === "visible", "開啟後未顯示接點名稱");
    }
    toggle.checked = false;
    toggle.dispatchEvent(new app.Event("change", {bubbles:true}));
    assert(!doc.querySelector("#canvas-world").classList.contains("show-port-names") &&
      app.getComputedStyle(doc.querySelector(".port-name")).visibility === "hidden",
      "關閉後未隱藏接點名稱");
    toggle.checked = true;
    toggle.dispatchEvent(new app.Event("change", {bubbles:true}));
    assert(doc.querySelector("#canvas-world").classList.contains("show-port-names") &&
      app.getComputedStyle(doc.querySelector(".port-name")).visibility === "visible",
      "重新開啟後未顯示接點名稱");
    toggle.checked = false;
    toggle.dispatchEvent(new app.Event("change", {bubbles:true}));
  });

  test("right sidebar width can be resized with the keyboard", () => {
    const separator = $("inspector-resizer");
    const inspector = $("inspector-panel");
    if (!app.matchMedia("(min-width: 701px)").matches) {
      assert(app.getComputedStyle(separator).display === "none",
        "窄螢幕應隱藏桌面版欄寬調整把手");
      return;
    }
    const before = inspector.getBoundingClientRect().width;
    const min = Number(separator.getAttribute("aria-valuemin"));
    const max = Number(separator.getAttribute("aria-valuemax"));
    if (max <= min) return;
    const key = before < max ? "ArrowLeft" : "ArrowRight";
    separator.dispatchEvent(new app.KeyboardEvent("keydown", {key, bubbles:true}));
    const after = inspector.getBoundingClientRect().width;
    const bar=doc.querySelector(".sheet-bar").getBoundingClientRect();
    assert(Math.abs(bar.right-doc.querySelector(".workspace").getBoundingClientRect().right)<1 &&
      Math.abs(bar.bottom-inspector.getBoundingClientRect().bottom)<1,"Case 列應跟隨中央工作區右緣，屬性欄維持全高");
    assert((key === "ArrowLeft" ? after > before : after < before) &&
      separator.getAttribute("aria-valuenow") === String(Math.round(after)),
      "右側欄分隔線未調整欄寬");
    separator.dispatchEvent(new app.KeyboardEvent("keydown", {
      key: key === "ArrowLeft" ? "ArrowRight" : "ArrowLeft", bubbles:true
    }));
  });

  test("left component library can expand without squeezing the workspace below its minimum", () => {
    const separator = $("sidebar-resizer");
    const sidebar = $("library-panel");
    const workspace = doc.querySelector(".workspace");
    if (!app.matchMedia("(min-width: 701px)").matches) {
      assert(app.getComputedStyle(separator).display === "none",
        "窄螢幕應隱藏桌面版欄寬調整把手");
      return;
    }
    const checkCaseBar=()=>{
      const bar=doc.querySelector(".sheet-bar").getBoundingClientRect();
      assert(Math.abs(bar.left-workspace.getBoundingClientRect().left)<1 &&
        Math.abs(bar.right-workspace.getBoundingClientRect().right)<1 &&
        Math.abs(bar.bottom-sidebar.getBoundingClientRect().bottom)<1,"Case 列應限於中央工作區，元件庫維持全高");
    };
    separator.dispatchEvent(new app.KeyboardEvent("keydown", {key:"End", bubbles:true}));
    checkCaseBar();
    assert(sidebar.getBoundingClientRect().width <=
      Number(separator.getAttribute("aria-valuemax")) + 1 &&
      workspace.getBoundingClientRect().width >= 280 &&
      separator.getAttribute("aria-valuenow") ===
        String(Math.round(sidebar.getBoundingClientRect().width)),
      "左側欄擴展時應保留中央工作區最小寬度");
    separator.dispatchEvent(new app.KeyboardEvent("keydown", {key:"Home", bubbles:true}));
    assert(sidebar.getBoundingClientRect().width >= 180,
      "左側欄不應縮小至最小寬度以下");
    checkCaseBar();
  });

  test("left library separator responds to pointer dragging", () => {
    const separator = $("sidebar-resizer");
    const sidebar = $("library-panel");
    if (!app.matchMedia("(min-width: 701px)").matches) return;
    const before = sidebar.getBoundingClientRect().width;
    separator.setPointerCapture = () => {};
    separator.hasPointerCapture = () => false;
    separator.dispatchEvent(new app.PointerEvent("pointerdown", {
      bubbles:true, pointerId:9, clientX:100
    }));
    separator.dispatchEvent(new app.PointerEvent("pointermove", {
      bubbles:true, pointerId:9, clientX:120
    }));
    separator.dispatchEvent(new app.PointerEvent("pointerup", {
      bubbles:true, pointerId:9, clientX:120
    }));
    assert(sidebar.getBoundingClientRect().width > before,
      "拖曳左側分隔線未擴展元件庫");
    separator.dispatchEvent(new app.KeyboardEvent("keydown", {key:"Home", bubbles:true}));
  });

  test("symbols stay aligned with the component port geometry", () => {
    const node = doc.querySelector('.node[aria-label="固定溫度 TOut"]');
    const port = app.eval('WireRouter.port(model.components.find(part => part.id === "TOut"), "p")');
    const modelPart = app.eval('model.components.find(part => part.id === "TOut")');
    const scale = app.eval("view.scale");
    try {
      for (const zoom of [0.5, 1, 2, 4]) {
        app.eval(`view.scale = ${zoom}; updateView()`);
        const nodeRect = node.getBoundingClientRect();
        const glyphRect = node.querySelector(".symbol g").getBoundingClientRect();
        const portRect = node.querySelector(".port").getBoundingClientRect();
        const expectedX = nodeRect.left + (port.x - modelPart.x) / 120 * nodeRect.width;
        const expectedY = nodeRect.top + (port.y - modelPart.y) / 72 * nodeRect.height;
        assert(glyphRect.left - nodeRect.left < nodeRect.width * 0.35 &&
          glyphRect.top - nodeRect.top < nodeRect.height * 0.35, "圖示被平移到元件框外");
        assert(Math.abs(portRect.left + portRect.width / 2 - expectedX) < 1 &&
          Math.abs(portRect.top + portRect.height / 2 - expectedY) < 1,
          `${zoom} 倍畫布接點與繞線端點不一致`);
      }
    } finally { app.eval(`view.scale = ${scale}; updateView()`); }
  });

  test("component ports meet the symbol edge in every orientation", () => {
    const router = app.eval("WireRouter");
    const cases = [
      ["fixedTemperature", [["p", ".icon-temperature"]]],
      ["thermalConductor", [["p", ".icon-conductor"], ["n", ".icon-conductor"]]],
      ["mixingVolume", [["p", ".icon-dark"], ["fluid1", ".icon-dark"], ["fluid2", ".icon-dark"]]],
      ["fixedHeatFlow", [["p", ".icon-terminal"]]],
      ["prescribedTemperature", [["p", ".icon-temperature"], ["n", ".icon-temperature"]]],
      ["realConstant", [["p", ".icon-control"]]],
      ["temperatureSensor", [["p", ".icon-pipe", true], ["n", ".icon-pipe", true], ["signal", ".icon-sensor"]]],
      ["airFan", [["p", ".icon-pipe-body"], ["n", ".icon-pipe-body"], ["signal", ".icon-fan"]]],
      ["heatRecovery", [["p", ".icon-exchanger"], ["n", ".icon-exchanger"], ["fluid1", ".icon-exchanger"], ["fluid2", ".icon-exchanger"]]],
      ["coolingCoil", [["p", ".icon-exchanger"], ["n", ".icon-exchanger"], ["fluid1", ".icon-exchanger"], ["fluid2", ".icon-exchanger"]]],
      ["outside", [["p", ".icon-dark"], ["n", ".icon-dark"], ["signal", ".icon-dark"]]],
      ["waterSource", [["p", ".icon-control"], ["n", ".icon-control"]]],
      ["waterSink", [["p", ".icon-dark"]]],
      ["weatherReader", [["p", ".icon-weather"]]],
      ["weatherBus", [["p", ".icon-bus"], ["n", ".icon-bus"]]]
    ];
    for (const [type, ports] of cases) for (const rotation of [0, 90, 180, 270]) {
      const svg = app.symbol(type, rotation);
      $("component-library").append(svg);
      try {
        const inverse = svg.querySelector("g").transform.baseVal.consolidate().matrix.inverse();
        for (const [name, selector, stroke] of ports) {
          const position = router.port({type, x:0, y:0, rotation}, name);
          const inside = new app.DOMPoint(position.x - position.dx * 0.25, position.y - position.dy * 0.25).matrixTransform(inverse);
          const outside = new app.DOMPoint(position.x + position.dx * 0.25, position.y + position.dy * 0.25).matrixTransform(inverse);
          const shape = svg.querySelector(selector);
          assert(stroke ? shape.isPointInStroke(inside) :
            shape.isPointInFill(inside) && !shape.isPointInFill(outside),
            `${type}.${name} 旋轉 ${rotation} 度時接點未位於圖示邊緣`);
        }
      } finally { svg.remove(); }
    }
  });

  test("equipment icons distinguish stages and fan curves, with signals facing the connected equipment", () => {
    const engine = app.eval("CircuitEngine"), router = app.eval("WireRouter");
    for (const types of [["dxSingleSpeed","dxMultiStage","dxVariableSpeed"],
        ["plateNTU","flowWetCoil","dd_cooCoi","dd_heaCoi"],["tankLayers","tankEnhanced"],
        ["tankTemp","tankPressure","coilFlowWater","coilFlowAir"],["airColumn","flowOpening","airSpace"],
        ["dd_cor","dd_flo","dd_conFanRet","dd_controlBus","dd_TRooAir","dd_gaiPumPreCoi"],
        ["curveFan","eulerFan","efficiencyFan"],["speedPump","fixedSpeedPump"],
        ["ratedWetCoil","dxRecovery","branchLoad"],["airLoss","waterLoss","coilValveEq"]]) {
      const paths = types.map(type=>[...app.symbol(type,270).querySelectorAll("g path")]
        .map(p=>p.getAttribute("class")+p.getAttribute("d")).join(" "));
      assert(new Set(paths).size===types.length,types.join("、")+" 圖示無法區分");
    }
    for (const key of engine.equipmentExamples.keys()) {
      const data=engine.createTutorial(key);
      for (const p of data.components) {
        const pin=i=>router.port(p,"pin"+i);
        if (["plateNTU","flowWetCoil"].includes(p.type))
          assert(pin(0).dx===-1 && pin(1).dx===1 && pin(2).dx===1 && pin(3).dx===-1 &&
            pin(0).y===pin(1).y && pin(2).y===pin(3).y && pin(0).y<pin(2).y,key+" 逆流端口錯位");
        if (p.type==="airColumn") assert(pin(0).dy===-1 && pin(1).dy===1,"空氣柱上下端口錯位");
        if (p.type==="dd_fanRet") assert(pin(0).dx===1 && pin(1).dx===-1 && pin(2).dy===-1,"雙風管回風機方向錯誤");
        if (p.type==="dd_TRooAir") assert([0,1,2,3,4].every(i=>pin(i).dy===1),"室溫分接方向錯誤");
        if (["dd_cor","dd_nor","dd_sou","dd_eas","dd_wes"].includes(p.type))
          assert(pin(3).dy===-1 && pin(4).dy===-1 && pin(3).x<pin(4).x && pin(0).dy===1,"雙風管末端方向錯誤");
        if (p.type==="coolPID") assert(pin(1).dy===1 && pin(2).dx===1,key+" 控制器端口方向錯誤");
        if (["curveFan","eulerFan","efficiencyFan","speedPump","dxFan","resetDamper","coilValveEq"].includes(p.type))
          assert(pin(0).dx===-1 && pin(1).dx===1 && pin(2).dy===-1,key+" "+p.id+" 流向或控制端錯誤");
        if (["dxSingleSpeed","dxMultiStage","dxVariableSpeed"].includes(p.type))
          assert(pin(3).dy===-1 && pin(4).dy===1,p.id+" 控制與功率端口方向錯誤");
        if (p.type==="returnDpFan") assert(pin(0).dx===1 && pin(1).dx===-1 && pin(2).dy===-1,"回風機流向錯誤");
      }
    }
  });

  test("all component symbols fill the same centered 72 × 72 area through rotation", () => {
    for (const type of Object.keys(app.eval("definitions"))) for (const rotation of [0, 90, 180, 270]) {
      const svg = app.symbol(type, rotation);
      $("component-library").append(svg);
      try {
        const matrix = svg.querySelector("g").transform.baseVal.consolidate().matrix;
        const bounds = svg.getBBox();
        assert(Math.abs(bounds.x - 24) < 0.01 && Math.abs(bounds.y) < 0.01 &&
          Math.abs(bounds.width - 72) < 0.01 && Math.abs(bounds.height - 72) < 0.01 &&
          Math.abs(Math.hypot(matrix.a, matrix.b) - 1) < 0.001 &&
          Math.abs(Math.hypot(matrix.c, matrix.d) - 1) < 0.001 &&
          Math.abs(matrix.a * matrix.c + matrix.b * matrix.d) < 0.001,
          `${type} 旋轉 ${rotation} 度時圖示比例不正確`);
      } finally { svg.remove(); }
    }
  });

  test("four-port and round component geometry stays consistent through rotation", () => {
    const router = app.eval("WireRouter"), engine = app.eval("CircuitEngine");
    for (const type of ["heatRecovery", "coolingCoil", "outside", "mixingVolume"]) {
      for (const rotation of [0, 90, 180, 270]) {
        const part = {type, x:0, y:0, rotation};
        const p = router.port(part, "p"), n = router.port(part, "n");
        const svg = app.symbol(type, rotation);
        const matrix = svg.querySelector("g").transform.baseVal.consolidate().matrix;
        const endpoints = type === "outside" ?
          [["p", 24, 48], ["n", 24, 24], ["signal", 96, 36]] :
          type === "mixingVolume" ?
          [["p", 24, 36], ["fluid1", 96, 48], ["fluid2", 96, 24]] :
          [["p", 24, 24], ["n", 96, 24], ["fluid1", 96, 48], ["fluid2", 24, 48]];
        for (const [name, x, y] of endpoints) {
          const point = new app.DOMPoint(x, y).matrixTransform(matrix), expected = router.port(part, name);
          assert(Math.abs(point.x - expected.x) < 0.01 && Math.abs(point.y - expected.y) < 0.01,
            `${type}.${name} 旋轉 ${rotation} 度時圖示與接點未對齊`);
        }
        if (type === "outside" || type === "mixingVolume") {
          const first = type === "outside" ? p : router.port(part, "fluid1");
          const second = type === "outside" ? n : router.port(part, "fluid2");
          const opposite = type === "outside" ? router.port(part, "signal") : p;
          assert(first.dx === second.dx && first.dy === second.dy &&
            first.dx === -opposite.dx && first.dy === -opposite.dy &&
            (first.x !== second.x || first.y !== second.y) &&
            Math.hypot(first.x - 60, first.y - 36) === Math.hypot(36, 12) &&
            Math.hypot(opposite.x - 60, opposite.y - 36) === 36,
            `${type} 的三個接點應位於圓形兩側：${rotation}`);
        } else {
          const a2 = router.port(part, "fluid1"), b2 = router.port(part, "fluid2");
          assert(p.dx === -n.dx && p.dy === -n.dy &&
            a2.dx === n.dx && a2.dy === n.dy && b2.dx === p.dx && b2.dy === p.dy,
            `${type} 的第二流路接點方向應與第一流路相反：${rotation}`);
        }
      }
    }
    assert(engine.connectorDomain("coolingCoil", "p") === "water" &&
      engine.connectorDomain("coolingCoil", "fluid1") === "air",
      "盤管的 Medium1 為水、Medium2 為空氣");
  });

  test("round component ports remain routable in all orientations", () => {
    const router = app.eval("WireRouter");
    for (const [type, ports] of [["outside", ["p", "n", "fluid3", "signal"]],
      ["mixingVolume", ["p", "fluid1", "fluid2", "fluid3"]],
      ["waterSource", ["p", "fluid2", "fluid3"]],
      ["waterSink", ["p", "fluid2", "fluid3"]]]) {
      for (const rotation of [0, 90, 180, 270]) for (const name of ports) {
        const part = {id:"round", type, x:240, y:240, rotation};
        const position = router.port(part, name);
        const targetRotation = position.dx === 1 ? 270 : position.dx === -1 ? 90 : position.dy === 1 ? 0 : 180;
        const target = {id:"target", type:"fixedTemperature",
          x:part.x + position.dx * 240, y:part.y + position.dy * 240, rotation:targetRotation};
        const wires = [{from:{id:part.id, port:name}, to:{id:target.id, port:"p"}}];
        const instance = router.create([part, target], wires), route = instance.route(0);
        assert(route && instance.validManual(0, route), `${type}.${name} 旋轉 ${rotation} 度時無法繞線`);
      }
    }
  });

  test("loaded System1 model generates the SpaceCooling topology", () => {
    const model = app.eval("model"), router = WireRouter.create(model.components, model.wires);
    const code = app.eval("CircuitEngine.generate(model, true)");
    assert(model.components.map(part => part.id).join("|") === "MediumA|TOut|theCon|vol|preHea" &&
      model.wires.length === 3 && model.wires[2].branch.parent === 1 && model.stopTime === 10800 &&
      model.wires.every((_, index) => router.route(index)),
      "System1 範例缺少元件、連線或模擬時間");
    assert(code.includes("Modelica.Thermal.HeatTransfer.Sources.FixedTemperature TOut(T=263.15);") &&
      code.includes("Modelica.Thermal.HeatTransfer.Components.ThermalConductor theCon(G=333.3333333333333, port_b(T(start=vol.T_start)));") &&
      code.includes("extends Buildings.Fluid.MixingVolumes.MixingVolume(") &&
      code.includes("StudioMixingVolume vol(") &&
      code.includes("Modelica.Thermal.HeatTransfer.Sources.FixedHeatFlow preHea(Q_flow=QRooInt_flow, port(T(start=vol.T_start)));") &&
      code.includes("connect(TOut.port, theCon.port_a);") &&
      code.includes("connect(theCon.port_b, vol.heatPort);") &&
      code.includes("connect(preHea.port, vol.heatPort);") &&
      !code.includes("Modelica.Electrical"), "產生碼與官方元件或連線不符");
    assert(app.variableQuantity("vol.T").unit === "K" &&
      app.variableQuantity("theCon.Q_flow").unit === "W" &&
      app.variableQuantity("vol.heatPort.Q_flow").unit === "W", "結果變數單位錯誤");
  });

  test("model import rejects removed custom electrical components without replacing the model", async () => {
    const oldModel = {diagramVersion: 2, stopTime: 1,
      components: [{id: "resistor1", type: "resistor", value: 1000, x: 0, y: 0}], wires: []};
    const original = app.eval("JSON.stringify(model)");
    const transfer = new app.DataTransfer();
    transfer.items.add(new app.File([JSON.stringify(oldModel)], "old-model.json", {type: "application/json"}));
    $("load").files = transfer.files;
    $("load").dispatchEvent(new app.Event("change", {bubbles: true}));
    for (let i = 0; i < 100 && !$("message").textContent.includes("匯入失敗"); i++)
      await new Promise(resolve => setTimeout(resolve, 20));
    assert($("message").textContent.includes("匯入失敗") &&
      app.eval("JSON.stringify(model)") === original, "舊元件匯入應明確失敗且保留目前模型");
  });

  test("import migrates existing room models to an explicit Medium package", async () => {
    const legacyModel = {diagramVersion: 2, stopTime: 10800, components: [
      {id:"TOut",type:"fixedTemperature",value:263.15,x:0,y:120},
      {id:"theCon",type:"thermalConductor",value:10000/30,x:240,y:120},
      {id:"vol",type:"mixingVolume",value:180,x:480,y:120},
      {id:"preHea",type:"fixedHeatFlow",value:1000,x:360,y:288}
    ],wires: [
      {from:{id:"TOut",port:"p"},to:{id:"theCon",port:"p"}},
      {from:{id:"theCon",port:"n"},to:{id:"vol",port:"p"}},
      {from:{id:"preHea",port:"p"},to:{id:"vol",port:"p"}}
    ]};
    const transfer = new app.DataTransfer();
    transfer.items.add(new app.File([JSON.stringify(legacyModel)], "room-model.json", {type:"application/json"}));
    $("load").files = transfer.files;
    $("message").textContent = "";
    $("load").dispatchEvent(new app.Event("change", {bubbles:true}));
    for (let i = 0; i < 100 && $("message").textContent !== "模型已匯入。"; i++)
      await new Promise(resolve => setTimeout(resolve, 20));
    assert($("message").textContent === "模型已匯入。" &&
      app.eval('model.components.some(part => part.id === "MediumA" && part.type === "medium")'),
      "舊房間模型匯入後未建立 Medium package");
  });

  test("legacy room import avoids model parameter names when creating its medium", async () => {
    const legacyModel = {diagramVersion:2, stopTime:1, parameters:{MediumA:1, MediumA2:2},
      components:[{id:"room",type:"mixingVolume",value:180,x:240,y:120}], wires:[]};
    const transfer = new app.DataTransfer();
    transfer.items.add(new app.File([JSON.stringify(legacyModel)], "legacy.json", {type:"application/json"}));
    $("load").files = transfer.files;
    $("message").textContent = "";
    $("load").dispatchEvent(new app.Event("change", {bubbles:true}));
    for (let i = 0; i < 100 && $("message").textContent !== "模型已匯入。"; i++)
      await new Promise(resolve => setTimeout(resolve, 20));
    assert($("message").textContent === "模型已匯入。" &&
      app.eval('model.components.some(part => part.id === "MediumA3" && part.type === "medium")') &&
      $("code").textContent.includes("redeclare package Medium = MediumA3"),
      "舊模型自動介質不可與模型參數同名");
  });

  test("adding a room chooses an unused Medium package identifier", () => {
    app.eval(`model = {diagramVersion:2, stopTime:1, wires:[], components:[
      {id:"MediumA",type:"fixedTemperature",value:293.15,x:0,y:0},
      {id:"MediumA2",type:"fixedTemperature",value:293.15,x:120,y:0}
    ]}; render(); addComponent("mixingVolume",240,120);`);
    const components = app.eval("model.components");
    const medium = components.find(part => part.type === "medium");
    assert(medium && medium.id === "MediumA3" &&
      new Set(components.map(part => part.id)).size === components.length,
      "新房間建立的 Medium package 與既有元件 ID 衝突");
    app.loadSystem1();
  });

  test("duration and absolute end time remain synchronized for a nonzero start",()=>{
    const data=app.eval('CircuitEngine.createTutorial("ChillerPlant.Guideline36.ClosedLoop")');
    const change=(id,value)=>{
      $(id).value=value;
      $(id).dispatchEvent(new app.Event("change",{bubbles:true}));
    };
    try {
      app.installModel(data);
      assert($("duration-label").textContent==="3 天","應顯示三天的模擬時長");
      const revision=app.eval("revision");
      change("duration-unit","3600");
      assert($("simulation-duration").value==="72" && app.eval("revision")===revision,"切換單位不能變更模型");
      change("simulation-duration","1.5");
      assert(app.eval("model.stopTime")===15643800 && $("stop-time").value==="15643800","應計入非零起始時間");
      change("stop-time","15724800");
      assert($("duration-label").textContent==="1 天","結束時間應同時更新時長");
      change("simulation-duration","0");
      assert($("simulation-duration").value==="1" && app.eval("model.stopTime")===15724800,"無效時長應還原");
    } finally { app.loadSystem1(); }
  });

  test("solver tab groups time controls and simulation launch", () => {
    const tabs = [...doc.querySelectorAll('.primary-tabs [role="tab"]')];
    assert(tabs.map(t=>t.textContent).join("/")==="參數/建模/求解/結果","工作區分頁順序錯誤");
    $("tab-solver").click();
    assert(!$("solver").hidden && $("modeling").hidden && $("tab-solver").getAttribute("aria-selected")==="true" &&
      ["simulation-duration","duration-unit","stop-time","simulate"].every(id=>$("solver").contains($(id)) && $(id).offsetWidth),
      "求解應包含時間與執行按鈕");
    assert($("tutorial-start").readOnly && $("duration-label").textContent==="3 小時" && $("stop-time").value==="10800",
      "應保留範例時間");
    $("tab-modeling").click();
    assert($("solver").hidden && !$("simulate").offsetWidth,"離開求解應隱藏執行按鈕");
  });

  test("module manager requires opt-in and displays download failures without changing the model", async () => {
    const before = app.eval("JSON.stringify(model)");
    const engine = app.eval("CircuitEngine");
    const install = engine.installModules;
    let downloads = 0;
    engine.installModules = async () => { downloads++; };
    try {
      $("manage-modules").click();
      assert($("modules-dialog").open, "運算模組應以對話框開啟");
      $("close-modules").dispatchEvent(new app.KeyboardEvent("keydown", {key:"Delete", bubbles:true}));
      for (let i = 0; i < 100 && $("modules-status").textContent.includes("正在讀取"); i++)
        await new Promise(resolve => setTimeout(resolve, 20));
      assert(downloads === 0 && app.eval("JSON.stringify(model)") === before,
        "開啟模組管理不應自動下載或修改畫布");
      assert($("modules-status").textContent.includes("MB"), "應顯示已用容量與安裝狀態");
      engine.installModules = async () => { throw new Error("測試儲存空間不足"); };
      await app.manageModules(true);
      assert(!$("modules-error").hidden && $("modules-error").textContent.includes("測試儲存空間不足") &&
        !$("simulate").disabled && app.eval("JSON.stringify(model)") === before,
        "下載錯誤應在對話框內明確顯示，還原按鈕並保留模型");
      $("close-modules").click();
      assert(!$("modules-dialog").open, "關閉按鈕應收合對話框");
    } finally {
      engine.installModules = install;
      $("modules-error").hidden = true;
      $("modules-dialog").close();
    }
  });

  test("mobile viewport stacks the work areas without horizontal overflow", () => {
    const frame = app.frameElement;
    const previousWidth = frame.style.width;
    let mobile = [];
    try {
      const rect = element => {
        const bounds = element.getBoundingClientRect();
        return {
          left: bounds.left, right: bounds.right,
          top: bounds.top, bottom: bounds.bottom
        };
      };
      for (const width of [390, 320]) {
        frame.style.width = `${width}px`;
        frame.getBoundingClientRect();
        $("component-library").querySelectorAll("details").forEach(group => { group.open = true; });
        const view = {
          width: app.innerWidth,
          scrollWidth: doc.documentElement.scrollWidth,
          layout: app.getComputedStyle(doc.querySelector(".layout")).display,
          leftHandle: app.getComputedStyle($("sidebar-resizer")).display,
          rightHandle: app.getComputedStyle($("inspector-resizer")).display,
          sidebar: rect($("library-panel")),
          workspace: rect(doc.querySelector(".workspace")),
          inspector: rect($("inspector-panel"))
        };
        const header = rect(doc.querySelector(".canvas-header"));
        view.canvasControlsFit = ["toggle-component-names", "toggle-port-names", "toggle-medium-links", "count"]
          .every(id => {
            const control = rect($(id).closest("label") || $(id));
            return control.left >= header.left && control.right <= header.right &&
              control.top >= header.top && control.bottom <= header.bottom;
          });
        const component = doc.querySelector('[title="Buildings.Controls.OBC.CDL.Reals.Sources.Constant"]');
        component.click();
        const componentDialog = rect($("component-dialog"));
        view.componentFits = componentDialog.left >= 0 && componentDialog.right <= app.innerWidth &&
          $("component-dialog").scrollWidth <= $("component-dialog").clientWidth &&
          doc.documentElement.scrollWidth <= app.innerWidth;
        $("close-component").click();
        const previousTab = doc.querySelector(".primary-tabs .active");
        $("tab-solver").click();
        view.settingsFit = ["simulation-duration","duration-unit","stop-time","simulate"].every(id=>{
          const box = rect($(id));
          return box.right > box.left && box.left >= 0 && box.right <= app.innerWidth;
        });
        previousTab.click();
        $("modules-dialog").showModal();
        const modules = rect($("modules-dialog"));
        view.modulesFit = modules.left >= 0 && modules.right <= app.innerWidth;
        $("modules-dialog").close();
        $("export-dialog").showModal();
        const exportDialog = rect($("export-dialog"));
        view.exportFits = exportDialog.left >= 0 && exportDialog.right <= app.innerWidth &&
          $("export-dialog").scrollWidth <= $("export-dialog").clientWidth;
        $("export-dialog").close();
        $("example-dialog").showModal();
        const example = rect($("example-dialog"));
        view.exampleFits = example.left >= 0 && example.right <= app.innerWidth &&
          $("example-dialog").scrollWidth <= $("example-dialog").clientWidth;
        $("example-dialog").close();
        $("simulation-dialog").showModal();
        const simulation = rect($("simulation-dialog"));
        view.simulationFits = simulation.left >= 0 && simulation.right <= app.innerWidth;
        $("simulation-dialog").close();
        $("tab-plotting").click();
        view.resultScrollWidth = doc.documentElement.scrollWidth;
        view.plottingVisible = !$("plotting").hidden;
        $("tab-modeling").click();
        assert(view.exampleFits && view.componentFits, "元件與範例預覽在行動裝置不可水平溢出");
        mobile.push(view);
      }
    } finally {
      $("component-dialog").close();
      $("component-library").querySelectorAll("details").forEach(group => {
        group.open = !group.parentElement.closest("details");
      });
      frame.style.width = previousWidth;
      frame.getBoundingClientRect();
    }
    assert(mobile.every(view => view.scrollWidth <= view.width &&
      view.layout === "block" && view.leftHandle === "none" &&
      view.rightHandle === "none" &&
      view.sidebar.bottom <= view.workspace.top + 1 &&
      view.workspace.bottom <= view.inspector.top + 1 &&
      view.settingsFit && view.modulesFit && view.exportFits && view.simulationFits && view.canvasControlsFit && view.resultScrollWidth <= view.width &&
      view.plottingVisible),
      `手機版應垂直排列工作區、隱藏桌面分隔線且不產生水平溢出：${JSON.stringify(mobile)}`);
  });

  test("preflight locates a missing signal and keeps unit warnings advisory",()=>{
    $("tab-modeling").click();
    $("tab-model-view").click();
    app.loadSystem2();
    const data=app.eval("model");
    try {
      const original=data.wires;
      data.wires=original.filter(w=>!(w.to.id==="fan" && w.to.port==="signal"));
      $("simulate").click();
      assert($("check-dialog").open && !$("check-run") && !$("simulation-dialog").open,"缺線應先停止模擬");
      $("check-items").querySelector("button[aria-label^='定位端口 fan']").click();
      assert(!$("check-dialog").open && doc.activeElement.closest(".node")?.dataset.componentId==="fan","未定位風機端口");
      data.wires=original;
      data.components.find(p=>p.id==="fan").value=2;
      assert(app.eval("CircuitEngine.checkModel(model)").some(i=>i.level==="warning" && i.title.includes("10%")),"未提示額定流率差距");
      data.components.find(p=>p.id==="fan").value="V";
      const before=JSON.stringify(data);
      $("check-model").click();
      assert($("check-dialog").open && !$("check-run") && $("check-items").textContent.includes("核對參數單位"),$("check-dialog").innerText);
      assert(JSON.stringify(data)===before,"檢查不應更動模型");
    } finally { $("check-dialog").close(); app.loadSystem2(); }
  });

  test("sheets preserve independent drafts, canvas views, replay and plots",()=>{
    const tabs=()=>[...doc.querySelectorAll('#sheet-tabs [role="tab"]')];
    const first=tabs()[0], confirm=app.confirm, prompt=app.prompt;
    const change=(id,value)=>{
      $(id).value=value;
      $(id).dispatchEvent(new app.Event("change",{bubbles:true}));
    };
    try {
      app.loadSystem1();
      $("tab-modeling").click();
      $("tab-model-view").click();
      app.selectInspectorComponent("vol");
      app.eval("Object.assign(view,{x:83,y:27,scale:1.2}); updateView()");
      const original=app.eval("model");
      $("model-parameters").click();
      const formula=$("parameter-rows").rows[0].querySelectorAll("textarea")[1];
      formula.value="6*";
      formula.dispatchEvent(new app.Event("input",{bubbles:true}));
      $("add-sheet").click();
      assert(tabs().length===2 && !$("modeling").hidden && app.eval("!model.components.length && !selected && !simulationResult") &&
        $("stop-time").value==="1","新增畫布應有獨立的空白模型");
      const second=tabs()[1];
      assert(first.textContent==="Case 1" && second.textContent==="Case 2","分頁應使用 Case 編號");
      const footer=doc.querySelector(".sheet-bar").getBoundingClientRect();
      assert(footer.bottom<=app.innerHeight && (app.innerWidth<=700 || app.innerHeight<640 ||
        doc.querySelector(".view-tabs").getBoundingClientRect().bottom<=footer.top+1),"底部分頁不可蓋住建模視圖切換按鈕");
      app.prompt=()=>"冷房測試";
      second.dispatchEvent(new app.MouseEvent("dblclick",{bubbles:true}));
      assert(second.textContent==="冷房測試","畫布改名失敗");
      app.loadSystem2();
      $("tab-solver").click();
      change("stop-time",7200);
      first.click();
      second.click();
      assert(!$("solver").hidden && $("stop-time").value==="7200","切換 Case 應還原求解頁與時間");
      assert($("time-case").textContent.includes("冷房測試") && $("duration-label").textContent==="2 小時","時間設定應顯示目前 Case 名稱與時長");
      const result={names:["time","vol.T","fan.m_flow"],columns:[[0,3600,7200],[290,291,292],[0,1,0]],timeIndex:0};
      app.showResults(result);
      $("tab-plotting").click();
      $("add-plot").click();
      change("replay-speed",5);
      app.eval("replayTime=3600;currentPlot.x=1;currentPlot.y=new Set([2]);redrawReplay()");
      first.click();
      assert($("time-case").textContent.includes("Case 1") && $("duration-label").textContent==="3 小時","切換後時長應跟隨 Case");
      assert(app.eval("model")===original && !$("parameters").hidden &&
        $("parameter-rows").rows[0].querySelectorAll("textarea")[1].value==="6*" &&
        app.eval('selected==="vol" && !simulationResult && view.x===83 && view.scale===1.2'),"參數草稿、元件或視角遺失");
      formula.value="200[m^3]";
      $("tab-modeling").click();
      assert(app.eval('model.parameters.V==="200[m^3]"'),"參數修改未套用");
      second.click();
      assert(!$("plotting").hidden && $("plot-tabs").querySelectorAll(".plot-tab").length===2 && app.eval("simulationResult.original")===result &&
        app.eval("model.stopTime===7200 && replayTime===3600 && currentPlot.id===2 && currentPlot.x===1 && currentPlot.y.has(2)") &&
        $("replay-speed").value==="5",
        "模擬結果、時長或曲線狀態遺失");
      app.confirm=()=>false;
      second.nextElementSibling.click();
      assert(tabs().length===2,"取消後不應關閉");
      app.confirm=()=>true;
      second.nextElementSibling.click();
      assert(tabs().length===1 && first.nextElementSibling.hidden && app.eval("model")===original &&
        app.eval('model.parameters.V==="200[m^3]"'),"關閉分頁應保留其他模型");
    } finally {app.confirm=confirm;app.prompt=prompt;}
  });

  test("Case context actions, independent copies and drag order",()=>{
    const tabs=()=>[...doc.querySelectorAll('#sheet-tabs [role="tab"]')];
    const open=tab=>tab.dispatchEvent(new app.MouseEvent("contextmenu",{bubbles:true,cancelable:true,clientX:40,clientY:app.innerHeight-10}));
    const confirm=app.confirm, prompt=app.prompt;
    try {
      const first=tabs()[0];
      app.loadSystem1();
      const original=app.eval("model");
      app.showResults({names:["time","vol.T"],columns:[[0,10800],[291,295]],timeIndex:0});
      $("model-parameters").click();
      const formula=$("parameter-rows").rows[0].querySelectorAll("textarea")[1];
      formula.value="6*";
      open(first);
      assert(!$("case-menu").hidden && $("delete-case").disabled && $("case-menu").getBoundingClientRect().bottom<=app.innerHeight,"選單應留在視窗內並保留最後一個 Case");
      $("copy-case").click();
      const second=tabs()[1], copy=app.eval("model");
      assert(second.textContent===first.textContent+" (2)" && copy!==original && copy.components[0]!==original.components[0] &&
        app.eval("simulationResult.columns[1][1]===295"),"副本應有獨立元件與原結果");
      const clone=$("parameter-rows").rows[0].querySelectorAll("textarea")[1];
      assert(clone!==formula && clone.value==="6*","未複製參數草稿");
      clone.value="250[m^3]";
      $("tab-modeling").click();
      assert(copy.parameters.V==="250[m^3]" && !app.eval("simulationResult"),"修改副本應清除副本的舊結果");
      app.prompt=()=>"原始模型";
      open(first); $("rename-case").click();
      assert(first.textContent==="原始模型" && app.eval("model")===copy,"右鍵應作用於指定分頁");
      open(first); $("copy-case").click();
      const third=tabs()[1];
      assert(third!==second && tabs()[2]===second && app.eval("simulationResult.columns[1][1]===295"),"副本應緊鄰來源");
      const transfer=new app.DataTransfer();
      const drag=(target,type,x)=>target.dispatchEvent(new app.DragEvent(type,{dataTransfer:transfer,clientX:x,bubbles:true,cancelable:true}));
      drag(third,"dragstart",0);
      const x=second.getBoundingClientRect().right;
      drag(second,"dragover",x);
      drag(second,"drop",x);
      assert(tabs()[2]===third && app.eval("sheets[2]===activeSheet") && !$("sheet-tabs").querySelector(".dragging"),"分頁順序與作用中 Case 不一致");
      app.confirm=()=>true;
      open(second); $("delete-case").click();
      open(third); $("delete-case").click();
      assert(tabs().length===1 && app.eval("model")===original && formula.value==="6*" && app.eval("simulationResult.columns[1][1]===295"),"原始草稿及結果應保持不變");
    } finally {app.confirm=confirm;app.prompt=prompt;}
  });

  let failures = 0;
  for (const [name, run] of tests) {
    try { await run(); output.textContent += `PASS ${name}\n`; }
    catch (error) { failures++; output.textContent += `FAIL ${name}: ${error.message}\n`; }
  }
  output.dataset.failures = String(failures);
});
