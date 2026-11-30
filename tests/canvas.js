"use strict";

const output = document.getElementById("results");
document.getElementById("app").addEventListener("load", async event => {
  const app = event.target.contentWindow, doc = app.document;
  const $ = id => doc.getElementById(id);
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const tests = [];
  const test = (name, fn) => tests.push([name, fn]);

  test("library exposes the OpenModelica heat-transfer and air-medium models", () => {
    const definitions = app.eval("definitions");
    const expected = {
      fixedTemperature: "Modelica.Thermal.HeatTransfer.Sources.FixedTemperature",
      thermalConductor: "Modelica.Thermal.HeatTransfer.Components.ThermalConductor",
      mixingVolume: "Buildings.Fluid.MixingVolumes.MixingVolume",
      fixedHeatFlow: "Modelica.Thermal.HeatTransfer.Sources.FixedHeatFlow",
      medium: "Buildings.Media.Air"
    };
    assert(JSON.stringify(Object.keys(definitions)) === JSON.stringify(Object.keys(expected)),
      "元件庫包含非目標元件");
    assert(Object.entries(expected).every(([type, className]) =>
      definitions[type].modelicaClass === className), "元件類別未對應官方 Modelica 類型");
    assert($("thermal-library").querySelectorAll(".library-item").length === 5 &&
      !doc.getElementById("library"), "介面仍顯示舊元件庫");
  });

  test("component ports follow their Modelica heat-port orientations", () => {
    const expected = [
      ["fixedTemperature", "固定溫度", 1, 90, 1],
      ["thermalConductor", "熱導體", 2, 270, -1],
      ["mixingVolume", "混合容積", 1, 270, -1],
      ["fixedHeatFlow", "固定熱流", 1, 90, 1]
    ];
    for (const [type, name, count, rotation, direction] of expected) {
      app.eval('model = {diagramVersion:2, components:[], wires:[], stopTime:1}; render()');
      const button = [...$("thermal-library").querySelectorAll("button")]
        .find(item => item.textContent.includes(name));
      assert(button, `元件庫缺少${name}`);
      button.click();
      const part = app.eval("model.components").find(item => item.type === type);
      const node = doc.querySelector(`.node[aria-label="${name} ${part.id}"]`);
      assert(part && part.rotation === rotation && node.querySelectorAll(".port").length === count,
        `${name}的端點方向或數量錯誤`);
      assert(app.eval(`WireRouter.port(model.components.find(p => p.type === "${type}"), "p").dx`) === direction,
        `${name}的熱端口方向不符合 Modelica 圖示`);
      assert(node.querySelector(".symbol path"), `${name}缺少元件圖示`);
    }
    app.loadSystem1();
  });

  test("Medium is a nonphysical package node bound to the room", () => {
    const model = app.eval("model"), medium = model.components.find(part => part.type === "medium");
    const node = doc.querySelector(".node-medium");
    assert(medium && medium.id === "MediumA" && medium.pDefault === 101325 &&
      medium.tDefault === 293.15 && medium.xWater === 0.01,
      "範例缺少 Buildings.Media.Air 的空氣性質");
    assert(app.eval('portNames("medium").length') === 0 && node &&
      node.querySelectorAll(".port").length === 0 && doc.querySelector(".medium-link"),
      "Medium package 不應偽裝成熱端口元件");
    const code = app.eval("CircuitEngine.generate(model, true)");
    assert(code.includes("replaceable package MediumA = Buildings.Media.Air(") &&
      code.includes("redeclare package Medium = MediumA"),
      "Medium package 未套用至 MixingVolume");
  });

  test("port-name switch shows generated Modelica connector names", () => {
    const toggle = $("toggle-port-names");
    const model = app.eval("model");
    assert(toggle && !toggle.checked, "接點名稱開關預設應關閉");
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
      assert(app.getComputedStyle(label).visibility === "hidden", "關閉時仍顯示接點名稱");
    }
    toggle.checked = true;
    toggle.dispatchEvent(new app.Event("change", {bubbles:true}));
    assert(doc.querySelector("#canvas-world").classList.contains("show-port-names") &&
      app.getComputedStyle(doc.querySelector(".port-name")).visibility === "visible",
      "開啟後未顯示接點名稱");
    toggle.checked = false;
    toggle.dispatchEvent(new app.Event("change", {bubbles:true}));
    assert(!doc.querySelector("#canvas-world").classList.contains("show-port-names"),
      "關閉後未隱藏接點名稱");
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
    separator.dispatchEvent(new app.KeyboardEvent("keydown", {key:"End", bubbles:true}));
    assert(sidebar.getBoundingClientRect().width <=
      Number(separator.getAttribute("aria-valuemax")) + 1 &&
      workspace.getBoundingClientRect().width >= 280 &&
      separator.getAttribute("aria-valuenow") ===
        String(Math.round(sidebar.getBoundingClientRect().width)),
      "左側欄擴展時應保留中央工作區最小寬度");
    separator.dispatchEvent(new app.KeyboardEvent("keydown", {key:"Home", bubbles:true}));
    assert(sidebar.getBoundingClientRect().width >= 180,
      "左側欄不應縮小至最小寬度以下");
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
    const nodeRect = node.getBoundingClientRect();
    const glyphRect = node.querySelector(".symbol g").getBoundingClientRect();
    const portRect = node.querySelector(".port").getBoundingClientRect();
    const port = app.eval('WireRouter.port(model.components.find(part => part.id === "TOut"), "p")');
    const modelPart = app.eval('model.components.find(part => part.id === "TOut")');
    const expectedX = nodeRect.left + (port.x - modelPart.x) / 120 * nodeRect.width;
    const expectedY = nodeRect.top + (port.y - modelPart.y) / 72 * nodeRect.height;
    assert(glyphRect.left - nodeRect.left < nodeRect.width * 0.35 &&
      glyphRect.top - nodeRect.top < nodeRect.height * 0.35,
      "圖示被平移到元件框外");
    assert(Math.abs(portRect.left + portRect.width / 2 -
      expectedX) < 1 &&
      Math.abs(portRect.top + portRect.height / 2 -
      expectedY) < 1,
      "畫布接點與繞線端點不一致");
  });

  test("default model generates the SpaceCooling System1 topology", () => {
    const model = app.eval("model"), router = WireRouter.create(model.components, model.wires);
    const code = app.eval("CircuitEngine.generate(model, true)");
    assert(model.components.map(part => part.id).join("|") === "MediumA|TOut|theCon|vol|preHea" &&
      model.wires.length === 3 && model.wires[2].branch.parent === 1 && model.stopTime === 10800 &&
      model.wires.every((_, index) => router.route(index)),
      "System1 範例缺少元件、連線或模擬時間");
    assert(code.includes("Modelica.Thermal.HeatTransfer.Sources.FixedTemperature TOut(T=263.15);") &&
      code.includes("Modelica.Thermal.HeatTransfer.Components.ThermalConductor theCon(G=333.3333333333333);") &&
      code.includes("Buildings.Fluid.MixingVolumes.MixingVolume vol(") &&
      code.includes("Modelica.Thermal.HeatTransfer.Sources.FixedHeatFlow preHea(Q_flow=QRooInt_flow);") &&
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
    $("load").dispatchEvent(new app.Event("change", {bubbles:true}));
    for (let i = 0; i < 100 && !app.eval('model.components.some(part => part.type === "medium")'); i++)
      await new Promise(resolve => setTimeout(resolve, 20));
    assert(app.eval('model.components.some(part => part.id === "MediumA" && part.type === "medium")'),
      "舊房間模型匯入後未建立 Medium package");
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

  test("simulation end-time settings stay separate from component properties", () => {
    const menu = $("simulation-settings-menu");
    const toggle = $("simulation-settings-toggle");
    const panel = $("simulation-settings-panel");
    assert(menu && !menu.open && $("stop-time").value === "10800" &&
      $("stop-time").closest("#simulation-settings-panel") === panel &&
      !doc.querySelector("#model-settings .simulation-settings"),
      "模擬時間應獨立於元件屬性面板，且保留範例時間");
    toggle.click();
    assert(menu.open && app.getComputedStyle(panel).display !== "none",
      "模擬設定按鈕未開啟結束時間設定");
    const node = doc.querySelector('.node[aria-label$=" TOut"]');
    node.setPointerCapture = () => {};
    node.dispatchEvent(new app.PointerEvent("pointerdown", {
      bubbles:true, button:0, pointerId:41, clientX:0, clientY:0
    }));
    node.dispatchEvent(new app.PointerEvent("pointerup", {
      bubbles:true, button:0, pointerId:41, clientX:0, clientY:0
    }));
    assert(!menu.open && $("properties").classList.contains("properties-form"),
      "選取元件後設定面板應收合，並顯示元件屬性");
    menu.open = true;
    doc.dispatchEvent(new app.KeyboardEvent("keydown", {
      key:"Escape", bubbles:true, cancelable:true
    }));
    assert(!menu.open && doc.activeElement === toggle,
      "Escape 應關閉設定並將焦點還原至設定按鈕");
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
        const menu = $("simulation-settings-menu");
        menu.open = true;
        const settings = rect($("simulation-settings-panel"));
        view.settingsFit = settings.left >= 0 && settings.right <= app.innerWidth;
        menu.open = false;
        $("tab-plotting").click();
        view.resultScrollWidth = doc.documentElement.scrollWidth;
        view.plottingVisible = !$("plotting").hidden;
        $("tab-modeling").click();
        mobile.push(view);
      }
    } finally {
      frame.style.width = previousWidth;
      frame.getBoundingClientRect();
    }
    assert(mobile.every(view => view.scrollWidth <= view.width &&
      view.layout === "block" && view.leftHandle === "none" &&
      view.rightHandle === "none" &&
      view.sidebar.bottom <= view.workspace.top + 1 &&
      view.workspace.bottom <= view.inspector.top + 1 &&
      view.settingsFit && view.resultScrollWidth <= view.width &&
      view.plottingVisible),
      `手機版應垂直排列工作區、隱藏桌面分隔線且不產生水平溢出：${JSON.stringify(mobile)}`);
  });

  let failures = 0;
  for (const [name, run] of tests) {
    try { await run(); output.textContent += `PASS ${name}\n`; }
    catch (error) { failures++; output.textContent += `FAIL ${name}: ${error.message}\n`; }
  }
  output.dataset.failures = String(failures);
});
