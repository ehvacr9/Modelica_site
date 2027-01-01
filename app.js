"use strict";

const definitions = {
  fixedTemperature: {name: "固定溫度", modelicaClass: "Modelica.Thermal.HeatTransfer.Sources.FixedTemperature",
    parameter: "溫度 T", unit: "K", category:"熱源與溫度邊界"},
  thermalConductor: {name: "熱導體", modelicaClass: "Modelica.Thermal.HeatTransfer.Components.ThermalConductor",
    parameter: "熱導度 G", unit: "W/K", category:"房間與熱傳"},
  mixingVolume: {name: "混合容積", modelicaClass: "Buildings.Fluid.MixingVolumes.MixingVolume",
    parameter: "房間體積 V", unit: "m³", category:"房間與熱傳"},
  fixedHeatFlow: {name: "固定熱流", modelicaClass: "Modelica.Thermal.HeatTransfer.Sources.FixedHeatFlow",
    parameter: "熱傳率 Q_flow", unit: "W", category:"熱源與溫度邊界"},
  prescribedTemperature: {name: "指定溫度", modelicaClass: "Modelica.Thermal.HeatTransfer.Sources.PrescribedTemperature", category:"熱源與溫度邊界"},
  realConstant: {name: "實數常數", modelicaClass: "Buildings.Controls.OBC.CDL.Reals.Sources.Constant",
    parameter: "常數 k", unit: "1", category:"控制與訊號"},
  temperatureSensor: {name: "空氣溫度感測器", modelicaClass: "Buildings.Fluid.Sensors.TemperatureTwoPort",
    parameter: "額定質量流率 m_flow_nominal", parameterGroup:"Nominal", unit: "kg/s", category: "感測器"},
  airFan: {name: "定流量風機", modelicaClass: "Buildings.Fluid.Movers.FlowControlled_m_flow",
    parameter: "額定空氣質量流率", parameterGroup:"Nominal", unit: "kg/s", category: "空調設備"},
  heatRecovery: {name: "熱回收器", modelicaClass: "Buildings.Fluid.HeatExchangers.ConstantEffectiveness",
    parameter: "額定空氣質量流率", parameterGroup:"Nominal", unit: "kg/s", category: "空調設備",
    extra: [{field:"effectiveness", label:"熱回收效率", unit:"1", group:"Nominal", min:0, max:1}]},
  coolingCoil: {name: "濕式冷卻盤管", modelicaClass: "Buildings.Fluid.HeatExchangers.WetCoilEffectivenessNTU",
    parameter: "額定空氣質量流率", parameterGroup:"Nominal", unit: "kg/s", category: "空調設備",
    extra: [
      {field:"waterFlow", label:"額定水質量流率", unit:"kg/s", group:"Nominal", min:1e-12, max:1e12},
      {field:"coolingCapacity", label:"額定冷卻能力", unit:"W", group:"Nominal", min:-1e12, max:-1e-12},
      {field:"waterTemperature", label:"設計進水溫度", unit:"K", group:"Nominal", min:1e-12, max:1e4},
      {field:"airTemperature", label:"設計進氣溫度", unit:"K", group:"Nominal", min:1e-12, max:1e4},
      {field:"airHumidity", label:"設計進氣含濕比", unit:"kg/kg", group:"Nominal", min:0, max:1}
    ]},
  outside: {name: "室外空氣邊界", modelicaClass: "Buildings.Fluid.Sources.Outside", category:"流體邊界"},
  waterSource: {name: "水流量源", modelicaClass: "Buildings.Fluid.Sources.MassFlowSource_T",
    parameter:"供水溫度", unit:"K", category:"流體邊界"},
  waterSink: {name: "水壓力邊界", modelicaClass: "Buildings.Fluid.Sources.Boundary_pT", category:"流體邊界"},
  weatherReader: {name: "氣象資料讀取器", modelicaClass: "Buildings.BoundaryConditions.WeatherData.ReaderTMY3",
    parameter:"室外乾球溫度", unit:"K", category:"氣象資料"},
  weatherBus: {name: "氣象資料匯流排", modelicaClass: "Buildings.BoundaryConditions.WeatherData.Bus", category:"氣象資料"},
  medium: {name: "空氣介質", modelicaClass: "Buildings.Media.Air", category:"介質"},
  waterMedium: {name:"水介質", modelicaClass:"Buildings.Media.Water", category:"介質"}
};
const componentInfo = {
  fixedTemperature: "在熱端口提供固定的溫度邊界，溫度以 K 設定。",
  thermalConductor: "以固定熱導度表示兩端的熱傳，不儲存熱量。",
  mixingVolume: "表示均勻混合的流體容積，可透過熱端口與外界交換熱量。",
  fixedHeatFlow: "以固定熱傳率向連接的熱網路輸入或抽取熱量。",
  prescribedTemperature: "以實數輸入訊號指定熱端口的溫度邊界。",
  realConstant: "持續輸出設定的實數常數，可作為控制訊號。",
  temperatureSensor: "量測流經兩個端口的介質溫度，並輸出溫度訊號。",
  airFan: "依輸入訊號控制空氣質量流率的風機。",
  heatRecovery: "以固定效率描述兩股流體之間的熱交換。",
  coolingCoil: "模擬水與空氣間的冷卻及可能發生的水分凝結。",
  outside: "依氣象資料提供室外空氣的流體邊界條件。",
  waterSource: "以指定溫度和輸入質量流率提供流體。",
  waterSink: "提供指定壓力與溫度的流體邊界。",
  weatherReader: "讀取 TMY3 氣象資料並輸出至氣象匯流排。",
  weatherBus: "用於傳遞乾球溫度等氣象資料的可擴展匯流排。",
  medium: "用於建築流體模型的濕空氣介質設定。",
  waterMedium: "以固定密度與熱容量表示液態水的介質設定。"
};
for (const [type,part] of Object.entries(StudioParts.parts)) {
  definitions[type] = {name:part.name,modelicaClass:part.className,category:part.category};
  const ports = Object.values(part.connectors).filter(Boolean);
  componentInfo[type] = part.description || part.name + (ports.length ? "，接點包含 " + ports.join("、") + "。" :
    type==="towerData" ? "，提供 YorkCalc 冷卻水塔的額定條件與風機功率資料。" : "，提供狀態機的共用根節點。");
}
const portNames = part => CircuitEngine.ports(part);
const defaultRotation = type => ["medium", "waterMedium"].includes(type) ? 0 :
  ["fixedTemperature", "fixedHeatFlow", "prescribedTemperature", "realConstant", "waterSource", "waterSink", "weatherReader", "weatherBus"].includes(type) ? 90 : 270;
const $ = id => document.getElementById(id);
let model = {diagramVersion: 2, components: [], wires: [], stopTime: 1};
let selected = null;
const propertyStates = new WeakMap();
let pending = null;
let weatherTapEndpoint = null;
let revision = 0;
let noticeTimer;
let simulationResult = null;
const modelUndo = [], modelRedo = [];
const exampleLayouts = new WeakMap();
let layoutAnimations = [], layoutOverlay = null;
let variableSort = null;
const curvePalette = ["#607bf3", "#e36a4a", "#27977c", "#a05cc5", "#c48a22", "#397da8"];
let replayTime = 0;
let replayFrame = null;
let replayLastFrame = null;
let moduleOperation = false;
let simulationController = null;
const positionLimit = 1000000;
const view = {x: 0, y: 0, scale: 1};
let symbolSequence = 0;

function notify(text, error = false) {
  const box = $("message");
  box.textContent = text;
  box.classList.toggle("error", error);
  box.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { box.hidden = true; }, error ? 15000 : 4000);
}

async function post(path, body, options) {
  if (path === "/api/model") return {code: CircuitEngine.generate(body)};
  if (path === "/api/simulate") return CircuitEngine.simulate(body, (text, percent) => {
    $("compiler-status").textContent = text;
    updateSimulationProgress(text, percent);
  }, options);
  throw new Error("不支援的操作。");
}

function updateCode() {
  try { $("code").textContent = CircuitEngine.generate(model); }
  catch (error) { $("code").textContent = `無法產生程式碼：${error.message}`; }
}

function invalidate(field=null) {
  remember("edit",field);
  scheduleCheck();
  revision++;
  clearResults();
  $("result-state").textContent = "尚未執行";
  $("compiler-status").textContent = "模擬使用已下載資源包";
  $("compiler-status").classList.remove("error");
  updateCode();
}

function clearResults() {
  pauseReplay();
  simulationResult = null;
  $("curve-editor").hidePopover();
  variableGroups.clear();
  workspaceValues = [];
  updateAutoSpeedLabel();
  restorePlots();
  $("plot").onpointermove=null;
  $("workspace-axis").hidden=true;
  $("select-all-variables").hidden=false;
  $("solver-diagnostics").hidden = true;
  $("solver-messages").textContent = "";
  $("result-notes").textContent = "數值隨重播進度更新。";
  currentPlot.progress = null;
  currentPlot.y = new Set();
  syncAxes();
  currentPlot.colors.clear();
  $("select-all-variables").checked = false;
  $("select-all-variables").indeterminate = false;
  $("select-all-variables").disabled = true;
  document.querySelectorAll(".workspace-sort").forEach(button => { button.disabled = true; });
  replayTime = 0;
  updateReplayControls();
  $("plot-empty").hidden = false;
  $("plot-area").hidden = true;
  $("plot").replaceChildren();
  $("workspace-variables").replaceChildren();
  $("workspace-empty").hidden = false;
  $("workspace-count").textContent = "0";
}

function activateTab(tabId, choices, restoring=false) {
  const leavingParameters = choices === primaryTabs && !$("parameters").hidden;
  if (!restoring && (pending || wireSelection || groupIds.size)) { resetTools(); render(); }
  if (choices === primaryTabs && !restoring) {
    if (tabId === "model-parameters") {
      if (!$("parameters").hidden) return true;
      openParameters();
    } else if (!$("parameters").hidden) {
      if (!applyParameters()) return false;
      inspectorDraft.clear();
    }
  }
  for (const [id, panel] of choices) {
    const active = id === tabId;
    $(id).classList.toggle("active", active);
    $(id).setAttribute("aria-selected", String(active));
    $(id).tabIndex = active ? 0 : -1;
    $(panel).hidden = !active;
  }
  if (tabId==="tab-plotting") revealPlot();
  if (choices === primaryTabs) {
    const editing = tabId === "model-parameters";
    $("parameter-component").hidden = !editing;
    if (editing) {
      if (selected) refreshParameterPreview();
      else renderProperties();
    } else if (leavingParameters) {
      renderProperties();
    }
    $("model-settings").hidden = tabId === "tab-plotting";
    const resultsVisible = tabId === "tab-plotting";
    if ($("result-sidebar").hidden === resultsVisible) {
      $("result-sidebar").hidden = !resultsVisible;
      if (!panelWidths.has("--inspector-width")) {
        $("sheet-workspace").style.removeProperty("--inspector-width");
        resizeInspector(0);
      }
    }
    if (tabId !== "tab-plotting") pauseReplay();
  }
  if (choices === viewTabs) {
    $("canvas-navigation").hidden = tabId !== "tab-model-view";
    if (tabId === "tab-code-view") updateCode();
  }
  if ((tabId === "tab-modeling" || tabId === "tab-model-view") && !$("model-view").hidden) {
    if (fitOnShow) fitView();
    drawWires();
  }
  return true;
}

const primaryTabs = [["model-parameters", "parameters"], ["tab-modeling", "modeling"], ["tab-solver", "solver"], ["tab-plotting", "plotting"]];
const viewTabs = [["tab-model-view", "model-view"], ["tab-code-view", "code-view"]];
function wireTabs(choices) {
  for (const [id] of choices) {
    $(id).addEventListener("click", () => activateTab(id, choices));
    $(id).addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const enabled=choices.filter(([name])=>!$(name).disabled);
      const index = enabled.findIndex(([name]) => name === id);
      const next = event.key === "Home" ? 0 : event.key === "End" ? enabled.length - 1 :
        (index + (event.key === "ArrowRight" ? 1 : -1) + enabled.length) % enabled.length;
      if (activateTab(enabled[next][0], choices)) $(enabled[next][0]).focus();
    });
  }
}
wireTabs(primaryTabs);
wireTabs(viewTabs);

function updateView() {
  stopLayoutAnimation();
  $("canvas-world").style.setProperty("--port-zoom",Math.max(1,Math.min(12,1.2/view.scale)));
  $("canvas-world").style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
  $("zoom-level").textContent = `${Number((view.scale * 100).toPrecision(3))}%`;
  const spacing = WireRouter.gridSize * view.scale;
  const grid = model.tutorial ? Math.max(12, spacing) : spacing;
  $("canvas").style.backgroundSize = `${grid}px ${grid}px`;
  const halfGrid = grid / 2;
  $("canvas").style.backgroundPosition = `${view.x - halfGrid}px ${view.y - halfGrid}px`;
}

function canvasPoint(clientX, clientY) {
  const rect = $("canvas").getBoundingClientRect();
  return {x: (clientX - rect.left - view.x) / view.scale, y: (clientY - rect.top - view.y) / view.scale};
}

function zoomAt(scale, x, y) {
  const next = Math.max(0.00001, Math.min(4, scale));
  const ratio = next / view.scale;
  view.x = x - (x - view.x) * ratio;
  view.y = y - (y - view.y) * ratio;
  view.scale = next;
  updateView();
}

let fitOnShow = false;
function fitView() {
  const canvas = $("canvas");
  fitOnShow = !canvas.clientWidth || !canvas.clientHeight;
  if (fitOnShow) return;
  const folded=foldedCanvas();
  if (folded) {
    Object.assign(view,CircuitLayout.viewportFor(folded.components,displayRoutes(folded).filter(Boolean),nodeSizes(),
      {width:canvas.clientWidth,height:canvas.clientHeight}));
    updateView();
    return;
  }
  const router = WireRouter.create(model.components, model.wires);
  const routes = model.wires.map((wire, index) =>
    wire.route && router.validManual(index, wire.route) ? wire.route : router.route(index));
  Object.assign(view, CircuitLayout.viewportFor(model.components, routes, nodeSizes(),
    {width: canvas.clientWidth, height: canvas.clientHeight}));
  updateView();
}

function nodeSizes() {
  return Object.fromEntries([...$("canvas-world").querySelectorAll(".node")].map(node => {
    const label = node.querySelector(".node-label");
    return [node.dataset.componentId, {width: node.offsetWidth, height: node.offsetHeight,
      label: {width: label.offsetWidth, height: label.offsetHeight, x: label.offsetLeft, y: label.offsetTop}}];
  }));
}

function portPosition(endpoint) {
  const item = model.components.find(part => part.id === endpoint.id);
  if (!item) return null;
  return WireRouter.port(item, endpoint.port);
}

const gradientColors = {
  mixingVolume: ["#e6e6e6", "#303030"],
  outside: ["#e6e6e6", "#303030"],
  waterSink: ["#e6e6e6", "#303030"],
  waterSource: ["#aad5ff", "#000000"],
  ...Object.fromEntries(["airSpace","dd_amb","airBoundary","airSix","dxOutside","testAir","outsidePressure","ahuAir2","ahuAir3","airSink"].map(t=>[t,["#777f8e","#171f29"]])),
  ...Object.fromEntries(["airFlowTX","dd_fanSupHot","dd_fanSupCol","dd_fanRet","dd_pumPreHea","dd_sinHea","dd_sinCoo","dd_souHea","dd_souCoo",
      "tankSupply","tankReturn","variableAirSink","variableWaterSink","airFan","plantFan","pressureFan","waterPump","presetPump","pressurePump",
      "condenserPump","fcuWater1","fcuWater3","ahuWater","outdoorFlow","returnFlow","speedPump","fixedSpeedPump","primaryPump","curveFan","eulerFan","efficiencyFan",
    "supplyDpFan","returnDpFan","dxFan","inletAir","inletWater","eirSource","testWater","waterRef","returnWater"]
    .map(t=>[t,["#65c4ff","#003379"]]))
};

function symbol(type, rotation = 0) {
  const symbolRotation = (rotation - defaultRotation(type) + 360) % 360;
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 120 72");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("symbol");
  let gradientId;
  if (gradientColors[type]) {
    gradientId = `symbol-gradient-${++symbolSequence}`;
    const defs = document.createElementNS(ns, "defs");
    const gradient = document.createElementNS(ns, "radialGradient");
    gradient.id = gradientId;
    gradient.setAttribute("cx", "35%");
    gradient.setAttribute("cy", "30%");
    gradient.setAttribute("r", "75%");
    gradientColors[type].forEach((color, index) => {
      const stop = document.createElementNS(ns, "stop");
      stop.setAttribute("offset", String(index));
      stop.setAttribute("stop-color", color);
      gradient.append(stop);
    });
    defs.append(gradient);
    svg.append(defs);
  }
  const group = document.createElementNS(ns, "g");
  group.setAttribute("transform", `translate(60 36) rotate(${symbolRotation}) translate(-60 -36)`);
  for (const {d, className, upright, pivot} of tutorialIcons[type]) {
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", d);
    path.setAttribute("class", className);
    const reversedProbe = type === "heatProbe" && symbolRotation === 180 &&
      className !== "icon-flow" && className !== "icon-control-line";
    const instrument = type === "waterSink" && className === "icon-light-line";
    if ((reversedProbe || instrument || upright || pivot) && symbolRotation) {
      const center = reversedProbe ? "60 36" : pivot || "60 36";
      path.setAttribute("transform", `rotate(${-symbolRotation} ${center})`);
    }
    if (gradientId && ["icon-dark", "icon-fan", "icon-control"].includes(className))
      path.style.fill = `url(#${gradientId})`;
    group.append(path);
  }
  svg.append(group);
  return svg;
}

// Work in unscaled canvas coordinates so zooming never changes label placement.
function labelPlacement(components, routes, geometry) {
  const obstacles = components.map(p => [p.x + 24, p.y, p.x + 96, p.y + 72]);
  for (const route of routes) {
    if (!route) continue;
    for (let i = 1; i < route.length; i++) {
      const a = route[i-1], b = route[i];
      obstacles.push([Math.min(a.x,b.x),Math.min(a.y,b.y),Math.max(a.x,b.x),Math.max(a.y,b.y)]);
    }
  }
  for (const [segment, xs] of geometry.bridges) {
    const [wire,index] = segment.split(":").map(Number);
    const y = routes[wire][index].y;
    for (const x of xs) obstacles.push([x-5,y-5,x+5,y]);
  }
  for (const {x,y} of geometry.junctions) obstacles.push([x-6,y-6,x+6,y+6]);
  // Keep the preferred anchors first. Search nearby lanes only in crowded diagrams.
  function* candidates(offsets, centerY) {
    yield* offsets;
    for (let r = 12; r <= (components.length>60?720:216); r += 12) {
      for (let d = 0; d <= r; d += 12) {
        for (const shift of d ? [d,-d] : [0]) {
          yield [shift,centerY+r];
          yield [shift,centerY-r];
          if (d < r) {
            yield [r,centerY+shift];
            yield [-r,centerY+shift];
          }
        }
      }
    }
  }
  function choose(x0, y0, w, h, offsets, centerY = -h/2) {
    let best, score = Infinity;
    for (const [dx,dy] of candidates(offsets, centerY)) {
      const x = x0 + dx - w/2, y = y0 + dy;
      let hits = 0;
      for (const [left,top,right,bottom] of obstacles) {
        if (left < x+w+5 && right > x-5 && top < y+h+5 && bottom > y-5) hits++;
      }
      if (hits < score) { best = {dx,dy,box:[x,y,x+w,y+h]}; score = hits; }
      if (!hits) break;
    }
    obstacles.push(best.box);
    return best;
  }
  function component(part, w, h) {
    const offsets = [[0,78],[0,-h-6],[0,96],[0,-h-24]];
    for (const shift of [w/2+10,-w/2-10]) offsets.push([shift,78],[shift,-h-6]);
    for (const shift of [w/2+48,-w/2-48]) offsets.push([shift,36-h/2]);
    return choose(part.x+60, part.y, w, h, offsets, 36-h/2);
  }
  return {choose, component};
}

function placeLabels(routes, geometry) {
  const showPorts = $("toggle-port-names").checked;
  if ((!showPorts && !$("toggle-component-names").checked) || !$("canvas").clientWidth) return;
  const {choose, component} = labelPlacement(foldedCanvas()?.components || model.components, routes, geometry);
  const parts = new Map(model.components.map(p => [p.id,p]));
  const nodes = [...$("canvas-world").querySelectorAll(".node:not([hidden])")];
  const ports = showPorts ? nodes.flatMap(node => {
    const part = parts.get(node.dataset.componentId);
    return [...node.querySelectorAll(".port-name")].map(label => {
      const pos = WireRouter.port(part, label.dataset.port);
      return {label, pos, w:label.offsetWidth, h:label.offsetHeight};
    });
  }) : [];
  const entries = nodes.map(node => {
    const label = node.querySelector(".node-label");
    return {part:parts.get(node.dataset.componentId), label, w:label.offsetWidth, h:label.offsetHeight};
  });
  for (const {label,pos,w,h} of ports) {
    const offsets = [];
    for (const gap of [8, 22, 38]) for (const side of [-1,1]) {
      const x = pos.dx ? pos.dx * (w/2 + gap) : side * (w/2 + 8);
      const y = pos.dy ? pos.dy * (h/2 + gap) : side * (h/2 + 7);
      offsets.push([x,y-h/2]);
    }
    const best = choose(pos.x, pos.y, w, h, offsets);
    label.style.left = "calc(50% + " + best.dx + "px)";
    label.style.top = "calc(50% + " + best.dy + "px)";
  }
  for (const {part,label,w,h} of entries) {
    if (!part || !w) continue;
    const best = component(part,w,h);
    label.style.left = (60 + best.dx) + "px";
    label.style.top = best.dy + "px";
  }
}

function wirePathData(geometry, route, index, firstSegment = 0) {
  let data = `M ${route[0].x} ${route[0].y}`;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i];
    const direction = Math.sign(b.x - a.x);
    const jumps = [...new Set(geometry.bridges.get(`${index}:${firstSegment + i - 1}`) || [])]
      .filter(x => x > Math.min(a.x, b.x) && x < Math.max(a.x, b.x))
      .sort((x, y) => direction * (x - y));
    for (const x of jumps) {
      data += ` L ${x - direction * 5} ${a.y} Q ${x} ${a.y - 10} ${x + direction * 5} ${a.y}`;
    }
    data += ` L ${b.x} ${b.y}`;
  }
  return data;
}

function selectWire(wire) {
  resetTools();
  wireSelection=wire;
  const count=dependentWires([model.wires.indexOf(wire)]).size-1;
  $("wire-hint").textContent=wire.from.id+" ↔ "+wire.to.id+(count ? " · "+count+" 條分支" : "")+" · Delete 刪除";
  document.querySelectorAll("#canvas-world .node.selected").forEach(node=>node.classList.remove("selected"));
  renderProperties();
  drawWires();
}
function deleteWire() {
  const index=model.wires.indexOf(wireSelection);
  if (index<0) return;
  const removed=dependentWires([index]);
  if (removed.size>1 && !confirm("刪除主線也會移除 "+(removed.size-1)+" 條分支。確定刪除？")) return;
  removeWires(removed);
  resetTools();
  render();
  invalidate();
}
function reconnectWires(change,end) {
  const wires=structuredClone(model.wires);
  const wire=wires[change.index];
  const old=wire[change.side];
  wire[change.side]=end;
  if (change.side==="to") delete wire.branch;
  delete wire.route;
  // A branch must refer to an actual endpoint of its parent even after rewiring.
  for (const i of dependentWires([change.index])) {
    if (i===change.index) continue;
    const child=wires[i], parent=wires[child.branch.parent];
    if (![parent.from,parent.to].some(p=>samePort(p,child.to)) && samePort(child.to,old))
      child.to={...end};
    delete child.route;
  }
  return wires;
}
function startReconnect(side) {
  const index=model.wires.indexOf(wireSelection);
  if (index<0) return;
  reconnect={index,side};
  pending=wireSelection[side==="from"?"to":"from"];
  $("wire-menu").hidden=true;
  $("wire-hint").textContent="選擇新接點 · Esc 取消";
  render();
}
function samePort(a,b) { return a.id===b.id && a.port===b.port; }
let isTarget;
function portDescription(button) {
  const {id,port}=button.endpoint;
  const part=model.components.find(p=>p.id===id);
  if (!part) return button.title;
  const domain=CircuitEngine.connectorDomain(part.type,port);
  const medium={air:"空氣",water:"水",heat:"熱傳",signal:"實數訊號",boolean:"布林訊號",integer:"整數訊號",
    dc:"直流",ac:"交流",weather:"氣象",step:"步驟",transition:"轉移"}[domain] || domain;
  const direction=CircuitEngine.connectorDirection(part.type,port);
  return medium+(direction==="input" ? "輸入" : direction==="output" ? "輸出" : "接點")+" · "+button.title;
}
function decoratePort(button,item,port) {
  button.endpoint={id:item.id,port};
  if (pending && !samePort(pending,button.endpoint))
    button.classList.add(isTarget(item,port) ? "compatible" : "incompatible");
}
function nearestPorts(event) {
  const point=canvasPoint(event.clientX,event.clientY);
  const found=[];
  for (const button of $("canvas-world").querySelectorAll(".port")) {
    if (!button.endpoint || button.matches(".incompatible,.active")) continue;
    const node=button.parentElement;
    const x=parseFloat(node.style.left)+parseFloat(button.style.left);
    const y=parseFloat(node.style.top)+parseFloat(button.style.top);
    const d=Math.hypot(x-point.x,y-point.y)*view.scale;
    if (d<=(pending ? 14 : 10)) found.push({button,d,x,y});
  }
  return found.sort((a,b)=>a.d-b.d);
}
function clearPreview() {
  $("wire-preview")?.remove();
  $("snap-label")?.remove();
  $("port-options")?.remove();
  $("canvas-world").querySelector(".snap-target")?.classList.remove("snap-target");
}
function previewConnection(event) {
  if (!pending) return;
  const match=nearestPorts(event)[0];
  const from=portPosition(pending), to=match || canvasPoint(event.clientX,event.clientY);
  if (!from) return;
  const previous=$("canvas-world").querySelector(".snap-target");
  if (previous!==match?.button) {
    previous?.classList.remove("snap-target");
    match?.button.classList.add("snap-target");
  }
  let line=$("wire-preview");
  if (!line) {
    line=document.createElementNS("http://www.w3.org/2000/svg","path");
    line.id="wire-preview";
    $("wires").append(line);
  }
  line.setAttribute("d","M "+from.x+" "+from.y+" H "+to.x+" V "+to.y);
  if (match) {
    let hint=$("snap-label");
    if (!hint) {
      hint=document.createElement("div");
      hint.id="snap-label";
      document.body.append(hint);
    }
    if (previous!==match.button || !hint.textContent) hint.textContent=portDescription(match.button);
    hint.style.left=Math.max(4,Math.min(event.clientX+16,innerWidth-hint.offsetWidth-8))+"px";
    hint.style.top=Math.max(4,event.clientY-hint.offsetHeight-16)+"px";
  } else $("snap-label")?.remove();
  $("wire-hint").textContent=match ? "點選接點確認 · Esc 取消" :
    (reconnect ? "選擇新接點" : "選擇接點或線段")+" · Esc 取消";
}
function resolveSnap(event,matches) {
  const near=matches.filter(p=>p.d-matches[0].d<3);
  if (near.length===1) return near[0].button.click();
  $("port-options")?.remove();
  const options=document.createElement("div");
  options.id="port-options";
  options.onkeydown=e=>{ if (e.key==="Escape") options.remove(); };
  options.setAttribute("role","menu");
  for (const {button} of near) {
    const choice=document.createElement("button");
    choice.textContent=portDescription(button);
    choice.onclick=()=>{ options.remove(); button.click(); };
    options.append(choice);
  }
  document.body.append(options);
  positionMenu(options,event.clientX,event.clientY);
}
$("canvas").addEventListener("pointermove",previewConnection);
$("canvas").addEventListener("pointerleave",()=>{
  $("wire-preview")?.remove();
  $("snap-label")?.remove();
  $("canvas-world").querySelector(".snap-target")?.classList.remove("snap-target");
});
document.addEventListener("pointerdown",event=>{
  if (!event.target.closest("#port-options")) $("port-options")?.remove();
},true);
// Hit testing in screen pixels keeps small ports usable at low zoom.
$("canvas").addEventListener("pointerdown",event=>{
  if (event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const direct=event.target.closest(".port");
  if (direct?.matches(".wire-end,.active,.incompatible")) return;
  const matches=nearestPorts(event);
  if (!matches.length || (direct && matches.length===1 && matches[0].button===direct)) return;
  if (!pending && !direct && event.target.closest(".node") && matches[0].d>6) return;
  if (!pending && !direct && event.target.closest(".wire-hit")) return;
  event.stopPropagation();
  const canvas=$("canvas");
  const done=e=>{
    canvas.removeEventListener("pointerup",done);
    canvas.removeEventListener("pointercancel",done);
    if (e.type==="pointercancel" || Math.hypot(e.clientX-event.clientX,e.clientY-event.clientY)>6) return;
    resolveSnap(e,matches);
    suppressNextClick();
  };
  canvas.setPointerCapture(event.pointerId);
  canvas.addEventListener("pointerup",done);
  canvas.addEventListener("pointercancel",done);
},true);
function suppressNextClick() {
  const cancel=e=>{ if (e.isTrusted) e.stopImmediatePropagation(); };
  $("canvas").addEventListener("click",cancel,true);
  setTimeout(()=>$("canvas").removeEventListener("click",cancel,true),100);
}
function addHandles(wire) {
  for (const side of ["from","to"]) {
    if (side==="to" && wire.branch) continue;
    const b=$("canvas-world").querySelectorAll(".port");
    const button=[...b].find(el=>el.endpoint && samePort(el.endpoint,wire[side]));
    if (!button) continue;
    button.classList.add("wire-end");
    button.title+=" · 拖曳重新連線";
    button.onpointerdown=event=>{
      if (event.button!==0) return;
      event.stopPropagation();
      let moving=false;
      const move=e=>{
        if (!moving && Math.hypot(e.clientX-event.clientX,e.clientY-event.clientY)>4) {
          moving=true;
          startReconnect(side);
        }
        if (moving) previewConnection(e);
      };
      const end=e=>{
        document.removeEventListener("pointermove",move);
        document.removeEventListener("pointerup",end);
        document.removeEventListener("pointercancel",end);
        if (!moving) return;
        suppressNextClick();
        const matches=nearestPorts(e);
        if (e.type==="pointerup" && matches.length) resolveSnap(e,matches);
        else { resetTools(); render(); }
      };
      document.addEventListener("pointermove",move);
      document.addEventListener("pointerup",end);
      document.addEventListener("pointercancel",end);
    };
  }
}

function drawWires() {
  for (const b of $("canvas-world").querySelectorAll(".wire-end")) {
    b.classList.remove("wire-end"); b.onpointerdown=null;
    b.title=b.title.replace(" · 拖曳重新連線","");
  }
  const activeIndex=model.wires.indexOf(wireSelection);
  const related=activeIndex<0 ? new Set() : dependentWires([activeIndex]);
  if (activeIndex>=0 && !pending) addHandles(wireSelection);
  const svg = $("wires");
  svg.replaceChildren();
  function wirePoint(event) {
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
  }
  const router = WireRouter.create(model.components, model.wires);
  const failed = [], adjusted = [];
  const folded=foldedCanvas();
  const routes = folded ? displayRoutes(folded) : model.wires.map((wire, index) => {
    const route = router.route(index);
    if (wire.route && !router.validManual(index, wire.route))
      adjusted.push(`${wire.from.id}.${wire.from.port} ↔ ${wire.to.id}.${wire.to.port}`);
    return route;
  });
  const geometry = WireRouter.crossings(model.wires, routes);
  placeLabels(routes, geometry);
  const ns = "http://www.w3.org/2000/svg";
  const media = CircuitEngine.resolveMedia(model);
  for (const fluidPart of folded?.components || model.components) {
    const links = media.get(fluidPart.id);
    if (!links) continue;
    const ids = [...new Set(Object.values(links))];
    for (const id of ids) {
      const medium = model.components.find(part => part.id === id);
      const start = {x: medium.x + 60, y: medium.y + 72};
      const end = {x: fluidPart.x + 60 + ((ids.indexOf(id)-(ids.length-1)/2)*(ids.length===2?24:12)), y: fluidPart.y};
      const middleY = WireRouter.snap((start.y + end.y) / 2);
      const path = document.createElementNS(ns, "path");
      path.setAttribute("d", `M ${start.x} ${start.y} L ${start.x} ${middleY} L ${end.x} ${middleY} L ${end.x} ${end.y}`);
      path.setAttribute("class", "medium-link");
      const title = document.createElementNS(ns, "title");
      path.dataset.medium = id;
      path.dataset.component = fluidPart.id;
      title.textContent = id + " → " + fluidPart.id;
      path.append(title);
      svg.append(path);
    }
  }
  const pathData = (...args) => wirePathData(geometry, ...args);
  const hitGroups = [];
  const wireDomain = wire => {
    const part = model.components.find(item => item.id === wire.from.id);
    return CircuitEngine.connectorDomain(part.type, wire.from.port);
  };
  for (const [index, wire] of model.wires.entries()) {
    if (folded && !folded.indices.includes(index)) continue;
    const a = portPosition(wire.from), b = portPosition(wire.to);
    if (!a || !b) continue;
    const path = document.createElementNS(ns, "path");
    const points = routes[index];
    if (!points) failed.push(`${wire.from.id}.${wire.from.port} ↔ ${wire.to.id}.${wire.to.port}`);
    const branchEnd = wire.branch && routes[wire.branch.parent] &&
      WireRouter.pointAt(routes[wire.branch.parent], wire.branch.fraction);
    if (!points && wire.branch && !branchEnd) continue;
    const end = branchEnd || b;
    const middle = WireRouter.snap((a.x + end.x) / 2);
    const route = points || [a, {x: middle, y: a.y}, {x: middle, y: end.y}, end];
    path.setAttribute("d", pathData(route, index));
    path.setAttribute("class", `wire wire-domain-${wireDomain(wire)}${points ? "" : " wire-unrouted"}`);
    const title = document.createElementNS(ns, "title");
    title.textContent = "點選連線，拖曳調整線段，右鍵重新接線或刪除";
    if (related.has(index)) path.classList.add(index===activeIndex ? "selected-wire" : "related-wire");
    path.append(title);
    const hitGroup = document.createElementNS(ns, "g");
    const hitTitle = document.createElementNS(ns, "title");
    hitTitle.textContent = title.textContent;
    hitGroup.append(hitTitle);
    for (let i = 1; i < route.length; i++) {
      const start = route[i - 1], end = route[i];
      const horizontal = start.y === end.y;
      const axis = horizontal ? "x" : "y";
      const cuts = geometry.junctions.filter(p =>
        (horizontal ? p.y === start.y : p.x === start.x) &&
        p[axis] > Math.min(start[axis], end[axis]) && p[axis] < Math.max(start[axis], end[axis]))
        .sort((a, b) => Math.sign(end[axis] - start[axis]) * (a[axis] - b[axis]));
      const pieces = [start, ...cuts, end];
      for (let j = 1; j < pieces.length; j++) {
        const hit = document.createElementNS(ns, "path");
        hit.setAttribute("d", pathData([pieces[j - 1], pieces[j]], index, i - 1));
        hit.setAttribute("class", "wire-hit");
        hitGroup.append(hit);
      }
    }
    hitGroups.push(hitGroup);
    let dragged = false;
    const pointerDown = event => {
      if (event.button !== 0) return;
      event.stopPropagation();
      if (pending) return;
      const start = wirePoint(event);
      let segment = 0, distance = Infinity;
      for (let i = 0; i < points.length - 1; i++) {
        const p = points[i], q = points[i + 1];
        const x = Math.max(Math.min(p.x, q.x), Math.min(Math.max(p.x, q.x), start.x));
        const y = Math.max(Math.min(p.y, q.y), Math.min(Math.max(p.y, q.y), start.y));
        const d = Math.hypot(start.x - x, start.y - y);
        if (d < distance) { distance = d; segment = i; }
      }
      const horizontal = points[segment].y === points[segment + 1].y;
      const parent = wire.branch && segment === points.length - 2 ? routes[wire.branch.parent] : null;
      const endPoint = points.at(-1);
      const parentIndex = parent && parent.findIndex((point, i) => {
        const next = parent[i + 1];
        if (!next || ((point.y === next.y) === horizontal)) return false;
        return endPoint.x >= Math.min(point.x, next.x) && endPoint.x <= Math.max(point.x, next.x) &&
          endPoint.y >= Math.min(point.y, next.y) && endPoint.y <= Math.max(point.y, next.y);
      });
      const parentSegment = parent && parentIndex >= 0 ?
        [parent[parentIndex], parent[parentIndex + 1]] : null;
      const slidesOnParent = !!parentSegment;
      const oldJunction = slidesOnParent && points.at(-1);
      const junctionDot = oldJunction && [...svg.querySelectorAll(".wire-junction")].find(dot =>
        Number(dot.getAttribute("cx")) === oldJunction.x && Number(dot.getAttribute("cy")) === oldJunction.y);
      const sharedJunction = oldJunction && routes.some((route, i) => i !== index && i !== wire.branch.parent &&
        route && [route[0], route.at(-1)].some(point => point.x === oldJunction.x && point.y === oldJunction.y));
      let previewDot = null;
      let candidate = null, candidateFraction = null;
      dragged = false;
      const target = event.currentTarget;
      target.setPointerCapture(event.pointerId);
      function validCandidate() {
        if (!candidate) return false;
        if (!slidesOnParent) return router.validManual(index, candidate);
        if (candidateFraction === null) return false;
        const trial = model.wires.map((item, i) => i === index ?
          {...item, branch: {...item.branch, fraction: candidateFraction}} : item);
        return WireRouter.create(model.components, trial).validManual(index, candidate);
      }
      function move(e) {
        if (e.pointerId !== event.pointerId) return;
        const delta = horizontal ? (e.clientY - event.clientY) / view.scale : (e.clientX - event.clientX) / view.scale;
        if (Math.abs(delta * view.scale) <= 3 && !dragged) return;
        dragged = true;
        hitGroup.style.opacity = "0";
        const offset = WireRouter.snap(delta);
        candidate = WireRouter.shiftSegment(points, segment, offset, !!slidesOnParent);
        candidateFraction = null;
        if (candidate && slidesOnParent) {
          const end = candidate.at(-1);
          const axis = horizontal ? "y" : "x";
          const low = Math.min(parentSegment[0][axis], parentSegment[1][axis]);
          const high = Math.max(parentSegment[0][axis], parentSegment[1][axis]);
          const nearest = WireRouter.nearest(parent, end);
          if (end[axis] >= low && end[axis] <= high && nearest && nearest.distance < 1e-8 &&
              nearest.fraction > 0 && nearest.fraction < 1) {
            const point = WireRouter.pointAt(parent, nearest.fraction);
            if (point && Math.hypot(point.x - end.x, point.y - end.y) < 1e-8)
              candidateFraction = nearest.fraction;
          }
        }
        const valid = validCandidate();
        path.classList.toggle("wire-drag-invalid", !valid);
        if (valid) {
          path.setAttribute("d", candidate.map((point, i) => `${i ? "L" : "M"} ${point.x} ${point.y}`).join(" "));
          if (slidesOnParent && junctionDot) {
            if (!previewDot) {
              previewDot = junctionDot.cloneNode();
              svg.append(previewDot);
            }
            if (!sharedJunction) junctionDot.style.visibility = "hidden";
            previewDot.setAttribute("cx", candidate.at(-1).x);
            previewDot.setAttribute("cy", candidate.at(-1).y);
          }
        } else {
          path.setAttribute("d", pathData(points, index));
          if (previewDot) { previewDot.remove(); previewDot = null; }
          if (junctionDot) junctionDot.style.visibility = "";
        }
      }
      function end(e) {
        if (e.pointerId !== event.pointerId) return;
        target.removeEventListener("pointermove", move);
        target.removeEventListener("pointerup", end);
        target.removeEventListener("pointercancel", end);
        if (dragged) {
          if (e.type !== "pointercancel" && validCandidate()) {
            for (const child of model.wires) {
              if (!child.branch || child.branch.parent !== index) continue;
              const oldPoint = WireRouter.pointAt(points, child.branch.fraction);
              const closest = WireRouter.nearest(points, oldPoint);
              if (closest.segment === segment) {
                if (horizontal) oldPoint.y += WireRouter.snap((e.clientY - event.clientY) / view.scale);
                else oldPoint.x += WireRouter.snap((e.clientX - event.clientX) / view.scale);
              }
              child.branch.fraction = Math.max(0.000001, Math.min(0.999999, WireRouter.nearest(candidate, oldPoint).fraction));
            }
            if (slidesOnParent) wire.branch.fraction = candidateFraction;
            wire.route = candidate;
            remember("geometry");
          }
          else if (e.type !== "pointercancel") notify("無法在此位置放置線段，請避開元件並保留端點連接。", true);
          drawWires();
        }
      }
      target.addEventListener("pointermove", move);
      target.addEventListener("pointerup", end);
      target.addEventListener("pointercancel", end);
    };
    const click = event => {
      event.stopPropagation();
      if (dragged) { dragged = false; return; }
      if (pending) {
        if (!points) { notify("無法連接未成功繞線的線段。", true); return; }
        if (reconnect) { notify("重新接線時請選擇元件接點。"); return; }
        connectToWire(index, points, wirePoint(event));
        return;
      }
      selectWire(wire);
    };
    for (const target of [path, hitGroup]) {
      if (points) target.addEventListener("pointerdown", pointerDown);
      target.addEventListener("click", click);
      target.addEventListener("contextmenu",event=>{
        event.preventDefault();
        event.stopPropagation();
        selectWire(wire);
        positionMenu($("wire-menu"),event.clientX,event.clientY);
      });
    }
    svg.append(path);
  }
  for (const [id, positions] of geometry.bridges) {
    const [wireIndex, segmentIndex] = id.split(":").map(Number);
    const route = routes[wireIndex], a = route[segmentIndex], b = route[segmentIndex + 1];
    const direction = Math.sign(b.x - a.x);
    for (const x of new Set(positions)) {
      const data = `M ${x - direction * 5} ${a.y} Q ${x} ${a.y - 10} ${x + direction * 5} ${a.y}`;
      for (const className of ["wire-bridge-halo", "wire-bridge"]) {
        const bridge = document.createElementNS(ns, "path");
        bridge.setAttribute("d", data);
        bridge.setAttribute("class", `${className} wire-domain-${wireDomain(model.wires[wireIndex])}`);
        svg.append(bridge);
      }
    }
  }
  svg.append(...hitGroups);
  for (const point of geometry.junctions) {
    const dot = document.createElementNS(ns, "circle");
    dot.setAttribute("cx", point.x); dot.setAttribute("cy", point.y); dot.setAttribute("r", "4");
    dot.setAttribute("class", `wire-junction wire-domain-${wireDomain(model.wires[point.wire])}`);
    svg.append(dot);
  }
  const warnings = [];
  if (failed.length) warnings.push(`連線無法繞開重疊元件或到達接點：${failed.join("、")}。請移開重疊元件。`);
  if (adjusted.length) warnings.push(`手動線路受元件位置影響，暫以自動繞線顯示：${adjusted.join("、")}。`);
  if (geometry.ambiguous) warnings.push("不同熱傳網路的線段重疊，或跨線位置太靠近線段端點，請拖曳線段分開，以免誤認為連接。");
  $("wire-warning").hidden = !warnings.length;
  $("wire-warning").textContent = warnings.join(" ");
}

const mediumDialog = $("medium-conflict-dialog");
mediumDialog.addEventListener("keydown", event => event.stopPropagation());
mediumDialog.addEventListener("close", () => {
  if (!mediumDialog.open) $("medium-conflict-options").replaceChildren();
});
$("medium-conflict-cancel").onclick = () => mediumDialog.close();

// A direct reconnection on an unchanged canvas should preserve the original
// connect() order, manual bends and branch taps. Never infer a new connection.
const disconnected = new WeakMap();

function disconnectedLayout() {
  const saved = disconnected.get(model.wires);
  return saved && saved.geometry === JSON.stringify(layoutSnapshot()) ? saved : null;
}

function reconnectedLayout(wire) {
  const saved = disconnectedLayout();
  if (!saved) return null;
  const same = (a,b) => a.id === b.id && a.port === b.port;
  const index = [...saved.missing].find(i => {
    const {from,to} = saved.original[i];
    return (same(from,wire.from) && same(to,wire.to)) ||
      (same(from,wire.to) && same(to,wire.from));
  });
  if (index === undefined) return null;
  const missing = new Set(saved.missing);
  missing.delete(index);
  // A branch reconnected before its parent is temporarily a direct wire.
  const original = saved.original.map(w => w.branch && missing.has(w.branch.parent)
    ? {from:w.from,to:w.to} : w);
  return {wires:remainingWires(original,missing), original:saved.original, missing};
}

function submitWire(wire, addedPortCount) {
  const change=reconnect;
  const restored = !change && !wire.branch && !addedPortCount && reconnectedLayout(wire);
  const wires = change ? reconnectWires(change,wire.to) : restored ? restored.wires : [...model.wires, wire];
  const components = model.components.map(part => ({...part}));
  if (addedPortCount) components.find(part => part.id === wire.to.id).nPorts = addedPortCount;
  const candidate = {...model, components, wires};
  // Compare the effective packages before joining the circuits, including
  // inherited defaults. A merged graph alone would silently change those.
  const before = CircuitEngine.resolveMedia(model);
  const previous = node => before.get(node.part.id)[node.field.key];
  const conflict = CircuitEngine.mediumCircuits(candidate).find(group =>
    group.some(node => previous(node) !== previous(group[0])));

  function commit(medium) {
    if (conflict) {
      for (const {part, field, id} of conflict) {
        if (id !== undefined) part[field.key] = medium;
      }
    }
    try {
      CircuitEngine.generate(candidate);
      if (wire.branch && !WireRouter.create(components, wires).route(wires.length - 1))
        throw new Error("無法從元件端點繞線至此位置，請移開元件或選擇其他位置。");
    } catch (error) {
      notify(error.message, true);
      return;
    }
    resetTools();
    model.components = components;
    model.wires = wires;
    if (restored && restored.missing.size)
      disconnected.set(wires, {...restored, geometry:JSON.stringify(layoutSnapshot())});
    invalidate();
  }

  if (!conflict) {
    commit();
    return;
  }
  const options = $("medium-conflict-options");
  options.replaceChildren();
  for (const medium of new Set(conflict.map(previous))) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button subtle";
    button.value = medium;
    const title = document.createElement("strong");
    title.textContent = "使用 " + medium;
    const users = document.createElement("span");
    users.textContent = "目前使用：" + conflict.filter(node => previous(node) === medium)
      .map(({part, field}) => field.key === "mediumId" ? part.id : part.id + " " + field.label).join("、");
    button.append(title, users);
    button.onclick = () => {
      mediumDialog.close();
      commit(medium);
      render();
    };
    options.append(button);
  }
  mediumDialog.showModal();
}

function connect(endpoint, addedPortCount) {
  if (!pending) {
    resetTools();
    pending = endpoint;
    $("wire-hint").textContent = "選擇接點或線段 · Esc 取消";
  } else {
    const a = `${pending.id}.${pending.port}`, b = `${endpoint.id}.${endpoint.port}`;
    const exists = model.wires.some((w,i) => {
      if (reconnect?.index===i) return false;
      const from = `${w.from.id}.${w.from.port}`, to = `${w.to.id}.${w.to.port}`;
      return (from === a && to === b) || (from === b && to === a);
    });
    if (a === b) notify("請選擇不同的端點。", true);
    else if (exists) notify("這條連線已存在。", true);
    else {
      submitWire({from:pending, to:endpoint}, addedPortCount);
    }
    resetTools();
  }
  render();
}

function chooseConnection(item, port) {
  const endpoint = {id:item.id, port};
  if (item.type !== "weatherBus" || port !== "n" ||
      model.wires.some(wire => [wire.from, wire.to].some(end => end.id === item.id && end.port === port))) {
    connect(endpoint);
    return;
  }
  weatherTapEndpoint = endpoint;
  $("weather-tap-select").value = item.weatherSignal ?? "TDryBul";
  $("weather-tap-dialog").showModal();
}

for (const signal of CircuitEngine.weatherSignals) {
  const option = document.createElement("option");
  option.value = signal; option.textContent = signal;
  $("weather-tap-select").append(option);
}
$("weather-tap-confirm").addEventListener("click", () => {
  const endpoint = weatherTapEndpoint;
  weatherTapEndpoint = null;
  const item = endpoint && model.components.find(part => part.id === endpoint.id && part.type === "weatherBus");
  if (!item) { $("weather-tap-dialog").close(); notify("氣象匯流排已不存在。", true); return; }
  const signal = $("weather-tap-select").value;
  if (signal !== (item.weatherSignal ?? "TDryBul")) {
    item.weatherSignal = signal;
    invalidate();
  }
  $("weather-tap-dialog").close();
  connect(endpoint);
});
$("weather-tap-cancel").addEventListener("click", () => { weatherTapEndpoint = null; $("weather-tap-dialog").close(); });
$("weather-tap-dialog").addEventListener("cancel", () => { weatherTapEndpoint = null; });
$("weather-tap-dialog").addEventListener("keydown", event => event.stopPropagation());

function dependentWires(indices) {
  const removed = new Set(indices);
  for (let i = 0; i < model.wires.length; i++) {
    const branch = model.wires[i].branch;
    if (branch && removed.has(branch.parent)) removed.add(i);
  }
  return removed;
}

function removeWires(removed) {
  const saved = disconnectedLayout();
  const original = saved?.original ?? structuredClone(model.wires);
  const missing = new Set(saved?.missing);
  let current = 0;
  for (let i = 0; i < original.length; i++) {
    if (!missing.has(i) && removed.has(current++)) missing.add(i);
  }
  model.wires = remainingWires(model.wires, removed);
  disconnected.set(model.wires, {original, missing, geometry:JSON.stringify(layoutSnapshot())});
}

function remainingWires(wires, removed) {
  const indices = new Map(), kept = [];
  wires.forEach((wire, index) => {
    if (!removed.has(index)) {
      indices.set(index, kept.length);
      kept.push({...wire, ...(wire.branch && {branch:{...wire.branch}})});
    }
  });
  for (const wire of kept) if (wire.branch) wire.branch.parent = indices.get(wire.branch.parent);
  return kept;
}

function connectToWire(index, route, point) {
  const parent = model.wires[index];
  const fromPart = model.components.find(part => part.id === parent.from.id);
  const toPart = model.components.find(part => part.id === parent.to.id);
  const source = end => {
    const part = end === parent.from ? fromPart : toPart;
    return CircuitEngine.connectorDirection(part.type, end.port) === "output" ||
      part.type === "weatherReader" && end.port === "p";
  };
  const target = source(parent.from) ? parent.from : parent.to;
  const key = end => `${end.id}.${end.port}`;
  const connected = new Set([key(pending)]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const wire of model.wires) {
      const a = key(wire.from), b = key(wire.to);
      if (connected.has(a) && !connected.has(b)) { connected.add(b); changed = true; }
      if (connected.has(b) && !connected.has(a)) { connected.add(a); changed = true; }
    }
  }
  if (connected.has(key(target))) { notify("此端點已與該線路電氣連接。", true); return; }
  if (model.wires.length >= 300) { notify("連線數量已達上限。", true); return; }
  const nearest = WireRouter.nearest(route, {x: WireRouter.snap(point.x), y: WireRouter.snap(point.y)});
  if (!nearest || nearest.fraction <= 0 || nearest.fraction >= 1) {
    notify("請點選線段內部；若要連接端點請直接點選元件端點。", true); return;
  }
  const wire = {from: pending, to: {...target}, branch: {parent: index, fraction: nearest.fraction}};
  submitWire(wire);
  pending = null; $("wire-hint").textContent = "就緒";
  render();
}

function moveComponentRoutes(item, originalRoutes, originalWires) {
  for (const [index, wire] of model.wires.entries()) {
    const original = originalWires[index], oldRoute = originalRoutes[index];
    if (wire.branch) {
      wire.branch.fraction = original.branch.fraction;
      const oldParent = originalRoutes[wire.branch.parent];
      const parent = WireRouter.create(model.components, model.wires).route(wire.branch.parent);
      if (oldParent && parent) {
        const oldJunction = WireRouter.pointAt(oldParent, original.branch.fraction);
        const source = wire.from.id === item.id && portNames(item).length === 1 ?
          portPosition(wire.from) : oldJunction;
        const nearest = WireRouter.nearest(parent, source);
        if (nearest) wire.branch.fraction = Math.max(0.000001, Math.min(0.999999, nearest.fraction));
      }
    }
    if (!oldRoute) continue;
    let candidate = oldRoute;
    if (wire.from.id === item.id)
      candidate = WireRouter.moveEndpoint(candidate, portPosition(wire.from), true);
    if (!wire.branch && wire.to.id === item.id && candidate)
      candidate = WireRouter.moveEndpoint(candidate, portPosition(wire.to), false);
    if (wire.branch && candidate) {
      const parent = WireRouter.create(model.components, model.wires).route(wire.branch.parent);
      const junction = parent && WireRouter.pointAt(parent, wire.branch.fraction);
      if (junction && (candidate.at(-1).x !== junction.x || candidate.at(-1).y !== junction.y))
        candidate = WireRouter.moveEndpoint(candidate, junction, false);
    }
    if (wire.branch && wire.from.id === item.id && portNames(item).length === 1) candidate = null;
    const router = WireRouter.create(model.components, model.wires);
    if (candidate && router.validManual(index, candidate)) {
      wire.route = candidate.map(point => ({...point}));
    } else {
      delete wire.route;
      const route = WireRouter.create(model.components, model.wires).route(index);
      if (route) wire.route = route.map(point => ({...point}));
      else if (original.route) wire.route = original.route.map(point => ({...point}));
    }
  }
}

let wireSelection=null, reconnect=null, clipboardParts=null;
const groupIds=new Set();
function resetTools() {
  wireSelection=null;
  reconnect=null;
  pending=null;
  groupIds.clear();
  $("wire-hint").textContent="就緒";
  $("wire-menu").hidden=true;
  $("component-menu").hidden=true;
  hideCanvasMenu();
  clearPreview();
}
function pickedParts() {
  return model.components.filter(p=>p.id===selected || groupIds.has(p.id));
}
function selectNode(item,toggle=false,keep=false) {
  pending=null; reconnect=null;
  clearPreview();
  if (wireSelection) { wireSelection=null; drawWires(); }
  for (const button of $("canvas-world").querySelectorAll(".port")) button.classList.remove("active","compatible","incompatible");
  if (toggle) {
    if (selected) groupIds.add(selected);
    if (groupIds.has(item.id)) groupIds.delete(item.id);
    else groupIds.add(item.id);
    selected=[...groupIds].at(-1) ?? null;
  } else {
    if (!keep || !groupIds.has(item.id)) groupIds.clear();
    selected=item.id;
  }
  paintSelection();
}
function selectionState() {
  return {selected,group:[...groupIds]};
}
function restoreSelection(saved) {
  selected=saved?.selected ?? null;
  groupIds.clear();
  for (const id of saved?.group || []) groupIds.add(id);
  if (groupIds.size>1) $("wire-hint").textContent="已選取 "+groupIds.size+" 個元件";
}
function paintSelection() {
  // Selection changes belong to the next edit, without modifying earlier undo entries.
  if (checkpoint) checkpoint={...checkpoint,...selectionState()};
  renderProperties();
  for (const node of $("canvas-world").querySelectorAll(".node")) {
    const id=node.dataset.componentId;
    node.classList.toggle("selected",id===selected || groupIds.has(id));
  }
  const n=pickedParts().length;
  $("wire-hint").textContent=n>1 ? "已選取 "+n+" 個元件" : "就緒";
}
function pickedWithContents() {
  const folded=foldedCanvas();
  const parts=pickedParts();
  if (!folded) return parts;
  const ids=new Set(parts.flatMap(p=>folded.groups.get(p.id)?.ids || [p.id]));
  return model.components.filter(p=>ids.has(p.id));
}
function copyParts() {
  const components=pickedWithContents();
  if (!components.length) return false;
  const ids=new Set(components.map(p=>p.id)), wires=[], indices=new Map();
  model.wires.forEach((w,i)=>{
    if (!ids.has(w.from.id) || !ids.has(w.to.id)) return;
    const wire=structuredClone(w);
    if (wire.branch) {
      if (indices.has(wire.branch.parent)) wire.branch.parent=indices.get(wire.branch.parent);
      else { delete wire.branch; delete wire.route; }
    }
    indices.set(i,wires.length);
    wires.push(wire);
  });
  // A device may inherit its medium from outside the selection.
  let media,parameters;
  try {
    media=CircuitEngine.resolveMedia(model);
    parameters=CircuitEngine.parameterDefinitions(model);
  } catch (e) { return notify("無法複製。"+e.message,true); }
  const bindings=components.map(p=>media.get(p.id));
  const required=new Set(bindings.flatMap(b=>Object.values(b || {})));
  const packages=model.components.filter(p=>required.has(p.id) && !ids.has(p.id));
  clipboardParts={source:activeSheet.token,data:structuredClone({components,wires,bindings,media:packages,
    parameters,descriptions:model.parameterDescriptions || {}})};
  notify("已複製 "+components.length+" 個元件");
  return true;
}
// Match expression identifiers without touching units, exponents, functions or property links.
function mapExpression(value,parameter,component) {
  if (typeof value!=="string") return value;
  return value.replace(/\[[^\]]*\]|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|Modelica\s*\.\s*Constants\s*\.\s*(?:pi|e)\b|@\s*([A-Za-z]\w*)\s*\.\s*(\w+)|@?[A-Za-z]\w*\s*(?=\()|[A-Za-z]\w*/g,
    (token,id,field)=>id ? "@"+component(id)+"."+field :
      /^[A-Za-z]\w*$/.test(token) ? parameter(token) : token);
}

function* pasteNames(name,reserved) {
  yield name;
  for (let i=2; ; i++) {
    const next=name.slice(0,35)+"_"+i;
    if (!reserved.has(next)) yield next;
  }
}

function transferDependencies(candidate,clip,rename) {
  const {components,parameters,descriptions,media}=clip;
  const reserved=new Set([...parameters.keys(),...components.concat(media).map(p=>p.id)]);
  const mapped=new Map(), changes=[];
  const existing=CircuitEngine.parameterDefinitions(candidate);
  function parameter(name) {
    if (!parameters.has(name)) return name;
    if (mapped.has(name)) return mapped.get(name);
    const value=mapExpression(parameters.get(name),parameter,component);
    for (const target of pasteNames(name,reserved)) {
      if (!Object.hasOwn(candidate.parameters || {},target) || candidate.parameters[target]!==value) {
        if (existing.has(target) || identifierInUse(candidate,target)) continue;
        (candidate.parameters ??= {})[target]=value;
        if (Object.hasOwn(descriptions,name)) (candidate.parameterDescriptions ??= {})[target]=descriptions[name];
      }
      if (target!==name) changes.push(name+" → "+target);
      mapped.set(name,target);
      return target;
    }
  }
  function component(id) {
    if (!components.some(p=>p.id===id)) throw Error("請一併複製公式引用的元件 "+id+"。");
    return id;
  }
  for (const part of components.concat(media)) {
    for (const key of Object.keys(part)) if (CircuitEngine.inputSpec(part,key))
      part[key]=mapExpression(part[key],parameter,component);
  }
  // Automatically supplied packages sit above the group, outside its internal wiring.
  let x=Math.min(...components.map(p=>p.x));
  const y=Math.min(...components.map(p=>p.y),...clip.wires.flatMap(w=>w.route?.map(pt=>pt.y) || []))-192;
  for (const p of media) {
    for (const id of pasteNames(p.id,reserved)) {
      if (!identifierInUse(candidate,id)) break;
      const match=candidate.components.find(q=>q.id===id && q.type===p.type);
      if (!match) continue;
      const same=p.type==="waterMedium" ?
        (p.mediumClass ?? CircuitEngine.waterMediumClasses[0])===(match.mediumClass ?? CircuitEngine.waterMediumClasses[0]) :
        ["pDefault","tDefault","xWater"].every(k=>p[k]===match[k]);
      if (same) {
        rename.set(p.id,id);
        if (p.id!==id) changes.push(p.id+" → "+id);
        break;
      }
    }
    if (rename.has(p.id)) continue;
    p.x=x; p.y=y; x+=216;
    components.push(p);
  }
  return changes;
}

function pasteOffset(components,wires) {
  // Keep connected groups clear of existing equipment and hand-routed segments.
  if (wires.length && model.components.length) {
    function bounds(parts,lines) {
      const points=parts.concat(lines.flatMap(w=>w.route || []));
      const xs=points.map(p=>p.x), ys=points.map(p=>p.y);
      return {left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys)};
    }
    const src=bounds(components,wires), dst=bounds(model.components,model.wires);
    const offsets=[
      {x:0,y:dst.bottom-src.top+192}, {x:dst.right-src.left+240,y:0},
      {x:0,y:dst.top-src.bottom-192}, {x:dst.left-src.right-240,y:0}
    ];
    // Port locations can be between grid lines. Keep copied nodes on their original grid.
    const best=offsets.map(({x,y})=>({x:WireRouter.snap(x),y:WireRouter.snap(y)})).filter(({x,y})=>Math.max(Math.abs(src.left+x),Math.abs(src.right+x),
      Math.abs(src.top+y),Math.abs(src.bottom+y))<=positionLimit)
      .sort((a,b)=>Math.hypot(a.x,a.y)-Math.hypot(b.x,b.y))[0];
    if (best) return best;
  }
  let offset=120;
  while (components.some(p=>model.components.some(q=>Math.abs(p.x+offset-q.x)<120 && Math.abs(p.y+offset-q.y)<84))) offset+=120;
  return {x:offset,y:offset};
}
function pasteParts(point=null) {
  if (!clipboardParts) return;
  const candidate=structuredClone(model), clip=structuredClone(clipboardParts.data);
  const {components,wires,bindings}=clip, rename=new Map();
  const cross=clipboardParts.source!==activeSheet.token;
  let changes=[];
  if (cross) {
    try { changes=transferDependencies(candidate,clip,rename); }
    catch (e) { return notify("無法貼上。"+e.message,true); }
  }
  if (components.length+candidate.components.length>100 || wires.length+candidate.wires.length>300)
    return notify("貼上後將超過模型大小限制。",true);
  let offset=point && {x:WireRouter.snap(point.x-60-components[0].x),y:WireRouter.snap(point.y-36-components[0].y)};
  if (!offset || components.some(p=>model.components.some(q=>Math.abs(p.x+offset.x-q.x)<120 && Math.abs(p.y+offset.y-q.y)<96)))
    offset=pasteOffset(components,wires);
  const reserved=new Set(components.map(p=>p.id));
  for (const p of components) {
    let id;
    for (const name of pasteNames(p.id,reserved)) {
      if ((cross || name!==p.id) && !identifierInUse(candidate,name)) { id=name; break; }
    }
    if (cross && id!==p.id && ["medium","waterMedium"].includes(p.type)) changes.push(p.id+" → "+id);
    rename.set(p.id,id);
    p.id=id; p.x+=offset.x; p.y+=offset.y;
    if (Math.max(Math.abs(p.x),Math.abs(p.y))>positionLimit) return notify("貼上位置超出畫布範圍。",true);
    candidate.components.push(p);
  }
  for (const p of components) {
    for (const {key} of CircuitEngine.mediumFields[p.type] || [])
      if (rename.has(p[key])) p[key]=rename.get(p[key]);
    for (const key of Object.keys(p)) if (typeof p[key]==="string" && p[key].includes("@"))
      p[key]=p[key].replace(/@(\w+)\./g,(match,id)=>rename.has(id) ? "@"+rename.get(id)+"." : match);
  }
  const base=candidate.wires.length;
  for (const w of wires) {
    for (const e of [w.from,w.to]) e.id=rename.get(e.id);
    if (w.branch) w.branch.parent+=base;
    if (w.route) for (const point of w.route) { point.x+=offset.x; point.y+=offset.y; }
    candidate.wires.push(w);
  }
  try {
    // Pin only one device per copied circuit if its automatic association would change.
    const byPart=new Map(components.map((p,i)=>[p,bindings[i]]));
    for (const circuit of CircuitEngine.mediumCircuits(candidate)) {
      const {part,field}=circuit[0];
      const source=byPart.get(part)?.[field.key];
      if (!source || circuit.some(n=>n.id!==undefined)) continue;
      const desired=rename.get(source) ?? source;
      if (candidate.components.find(p=>p.type===field.type)?.id!==desired) part[field.key]=desired;
    }
    CircuitEngine.generate(candidate);
  }
  catch(e) { return notify("無法貼上，請確認介質與參數。"+e.message,true); }
  resetTools();
  model.components=candidate.components;
  model.wires=candidate.wires;
  if (candidate.parameters) model.parameters=candidate.parameters;
  if (candidate.parameterDescriptions) model.parameterDescriptions=candidate.parameterDescriptions;
  if (cross) notify("已貼上 "+components.length+" 個元件"+(changes.length ?
    "，保留目標 Case 的設定。參數與介質對應如下。"+changes.join("、") : "。"));
  selected=components[0].id;
  if (components.length>1) for (const p of components) groupIds.add(p.id);
  render(false); invalidate();
  paintSelection();
  const canvas=$("canvas");
  if (components.some(p=>p.x*view.scale+view.x<0 || (p.x+120)*view.scale+view.x>canvas.clientWidth ||
      p.y*view.scale+view.y<0 || (p.y+72)*view.scale+view.y>canvas.clientHeight)) fitView();
}
function renamePart() {
  const input=$("property-id");
  if (input && !input.readOnly) { input.focus(); input.select(); }
}
function rotateParts(delta) {
  for (const part of pickedParts()) {
    if (!["medium","waterMedium"].includes(part.type))
      part.rotation=((part.rotation || 0)+delta+360)%360;
  }
  render(); remember("geometry");
}
function boxSelect(event) {
  const canvas=$("canvas"), box=document.createElement("div");
  const rect=canvas.getBoundingClientRect();
  box.className="selection-box";
  canvas.append(box);
  canvas.setPointerCapture(event.pointerId);
  resetTools();
  const move=e=>{
    const left=Math.min(event.clientX,e.clientX), top=Math.min(event.clientY,e.clientY);
    const w=Math.abs(event.clientX-e.clientX), h=Math.abs(event.clientY-e.clientY);
    Object.assign(box.style,{left:left-rect.left+"px",top:top-rect.top+"px",width:w+"px",height:h+"px"});
    groupIds.clear();
    for (const p of foldedCanvas()?.components || model.components) {
      const x=(p.x+60)*view.scale+view.x+rect.left, y=(p.y+36)*view.scale+view.y+rect.top;
      if (x>=left && x<=left+w && y>=top && y<=top+h) groupIds.add(p.id);
    }
    for (const node of canvas.querySelectorAll(".node")) node.classList.toggle("selected",groupIds.has(node.dataset.componentId));
  };
  const end=e=>{
    move(e);
    panned=true;
    selected=[...groupIds].at(-1) ?? null;
    box.remove();
    canvas.removeEventListener("pointermove",move);
    canvas.removeEventListener("pointerup",end);
    canvas.removeEventListener("pointercancel",end);
    paintSelection();
  };
  canvas.addEventListener("pointermove",move);
  canvas.addEventListener("pointerup",end);
  canvas.addEventListener("pointercancel",end);
}

function makeNode(item) {
  const def = definitions[item.type];
  const node = document.createElement("div");
  node.className = "node" + (item.id === selected || groupIds.has(item.id) ? " selected" : "");
  node.dataset.componentId = item.id;
  {
    node.setAttribute("aria-haspopup","menu");
    node.setAttribute("aria-controls","component-menu");
    node.tabIndex=0;
    node.addEventListener("contextmenu",event=>openComponentMenu(event,item,node));
  }
  node.style.left = item.x + "px";
  node.style.top = item.y + "px";
  node.setAttribute("aria-label", `${def.name} ${item.id}`);
  const icon = symbol(item.type, item.rotation || 0);
  const details = document.createElement("div");
  details.className = "node-label";
  const name = document.createElement("strong");
  name.textContent = item.id;
  const value = document.createElement("small");
  value.textContent = CircuitEngine.componentAnnotation(model, item);
  // Long design expressions crowd the duct branches after automatic layout.
  if (item.type.startsWith("dd_") && value.textContent.length > 14) {
    details.title = value.textContent;
    value.textContent = "";
  }
  if (item.type === "medium")
    value.textContent = typeof item.pDefault === "number" ?
      `${Number((item.pDefault / 1000).toPrecision(4))} kPa · ${item.tDefault} K` :
      `${item.pDefault} Pa · ${item.tDefault} K`;
  if (["medium", "waterMedium"].includes(item.type)) node.classList.add("node-medium");
  details.append(name, value);
  node.append(icon, details);
  for (const port of portNames(item)) {
    const button = document.createElement("button");
    button.className = `port ${port} domain-${CircuitEngine.connectorDomain(item.type, port)}` +
      (pending && pending.id === item.id && pending.port === port ? " active" : "");
    const position = WireRouter.port(item, port);
    button.style.left = `${position.x - item.x}px`;
    button.style.top = `${position.y - item.y}px`;
    const direction = CircuitEngine.connectorDirection(item.type, port);
    if (direction) {
      button.dataset.direction = direction;
      const angle = Math.atan2(position.dy, position.dx) * 180 / Math.PI;
      button.style.setProperty("--port-angle", `${angle + (direction === "input" ? 180 : 0)}deg`);
    }
    const connector = CircuitEngine.connectorName(item.type, port, item);
    const fullName = connector ? `${item.id}.${connector}` : item.id;
    button.title = fullName;
    button.setAttribute("aria-label", `連接 ${fullName}`);
    const label = document.createElement("span");
    label.className = "port-name";
    label.dataset.port = port;
    label.textContent = connector || item.id;
    button.append(label);
    button.addEventListener("pointerdown", event => event.stopPropagation());
    button.addEventListener("click", event => { event.stopPropagation(); chooseConnection(item, port); });
    decoratePort(button,item,port);
    node.append(button);
  }
  const pendingPart = pending && model.components.find(part => part.id === pending.id);
  const array = CircuitEngine.arrayPorts[item.type], count = array && (item.nPorts ?? array.defaultCount);
  if (array && count < array.names.length && pendingPart &&
      CircuitEngine.connectorDomain(pendingPart.type, pending.port) === array.domain) {
    const next = array.names[count], position = WireRouter.port(item, next);
    const button = document.createElement("button");
    button.className = `port ${next} domain-${array.domain} port-add`;
    button.style.left = `${position.x - item.x}px`;
    button.style.top = `${position.y - item.y}px`;
    button.title = "新增並連接流體端口";
    button.setAttribute("aria-label", `新增並連接 ${item.id}.ports[${count + 1}]`);
    button.addEventListener("pointerdown", event => event.stopPropagation());
    button.addEventListener("click", event => {
      event.stopPropagation();
      connect({id:item.id, port:next}, count + 1);
    });
    decoratePort(button,item,next);
    node.append(button);
  }
  node.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    event.stopPropagation();
    if (event.ctrlKey || event.metaKey) { selectNode(item,true); return; }
    selectNode(item,false,true);
    const others=pickedWithContents().filter(p=>p!==item).map(p=>({p,x:p.x,y:p.y}));
    const startX = event.clientX, startY = event.clientY, x = item.x, y = item.y;
    let originalRoutes, originalWires;
    let moved = false;
    node.setPointerCapture(event.pointerId);
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerup", end, {once: true});
    node.addEventListener("pointercancel", end, {once: true});
    function move(e) {
      const dx = e.clientX - startX, dy = e.clientY - startY;
      if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
      if (!moved) return;
      if (!originalRoutes) {
        const router = WireRouter.create(model.components, model.wires);
        originalRoutes = model.wires.map((wire, index) => router.route(index));
        originalWires = model.wires.map(wire => ({...wire, branch: wire.branch && {...wire.branch}}));
      }
      const limit = Math.floor(positionLimit / WireRouter.gridSize) * WireRouter.gridSize;
      const nextX = Math.max(-limit, Math.min(limit, WireRouter.snap(x + dx / view.scale)));
      const nextY = Math.max(-limit, Math.min(limit, WireRouter.snap(y + dy / view.scale)));
      if (item.x === nextX && item.y === nextY) return;
      item.x = nextX;
      item.y = nextY;
      if (others.length) {
        const moving=new Set([item.id,...others.map(o=>o.p.id)]);
        for (const other of others) {
          other.p.x=other.x+nextX-x;
          other.p.y=other.y+nextY-y;
          const el=[...$("canvas-world").querySelectorAll(".node")].find(n=>n.dataset.componentId===other.p.id);
          el.style.left=other.p.x+"px"; el.style.top=other.p.y+"px";
        }
        model.wires.forEach((w,i)=>{
          const a=moving.has(w.from.id), b=moving.has(w.to.id);
          if (a && b && originalWires[i].route)
            w.route=originalWires[i].route.map(p=>({x:p.x+nextX-x,y:p.y+nextY-y}));
          else if (a || b) delete w.route;
        });
      } else moveComponentRoutes(item, originalRoutes, originalWires);
      node.style.left = item.x + "px";
      node.style.top = item.y + "px";
      drawWires();
    }
    function end() {
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerup", end);
      node.removeEventListener("pointercancel", end);
      if (Math.abs(item.x) >= positionLimit - WireRouter.gridSize || Math.abs(item.y) >= positionLimit - WireRouter.gridSize) notify("元件已達畫布座標上限。", true);
      if (moved) remember("geometry");
    }
  });
  return node;
}

function parameterInputValue(text) {
  const trimmed = text.trim();
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(trimmed) ? Number(trimmed) : trimmed;
}

function attachParameterPicker(input, item, field) {
  const menu = $("parameter-picker");
  input.autocomplete = "off";
  input.spellcheck = false;
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-controls", menu.id);
  let active = -1;
  function close() {
    active = -1;
    menu.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }
  function show() {
    close();
    menu.replaceChildren();
    let source;
    try { source = $("parameters").hidden ? model : parameterCandidate(); }
    catch (error) { showParameterError(error); return; }
    const names = new Set(Object.keys(source.parameters || {}));
    let results;
    try { results=CircuitEngine.parameterResults(source); }
    catch { return; }
    for (const [name,type,key] of [["V","mixingVolume","value"],["mA_flow_nominal","mixingVolume","mFlow"],["QRooInt_flow","fixedHeatFlow","value"]]) {
      if (item.type !== type || field !== key) names.add(name);
    }
    for (const name of names) {
      let value;
      try {
        value = CircuitEngine.evaluateParameter(source,name);
        if (!Object.hasOwn(source.parameters || {}, name)) {
          const trial = {...source, components:source.components.map(part => part.id === item.id ? {...part,[field]:name} : part)};
          CircuitEngine.evaluateParameter(trial,name);
        }
      } catch { continue; }
      const option = document.createElement("button");
      option.type = "button";
      option.tabIndex = -1;
      option.id = "parameter-option-" + name;
      option.setAttribute("role","option");
      const number = document.createElement("span");
      const unit=results.get(name)?.unit;
      number.textContent = unit ? displayParameter(value)+" "+unit : displayParameter(value);
      option.append(name, number);
      option.onpointerdown = event => event.preventDefault();
      option.onclick = () => {
        close();
        input.value = name;
        input.dispatchEvent(new Event("change", {bubbles:true}));
      };
      menu.append(option);
    }
    if (!menu.childElementCount) return;
    const rect = input.getBoundingClientRect();
    const width = Math.min(innerWidth - 16, Math.max(rect.width, 245));
    menu.style.width = width + "px";
    menu.style.left = Math.max(8, Math.min(rect.left, innerWidth - width - 8)) + "px";
    menu.hidden = false;
    menu.scrollTop=0;
    menu.style.top = (rect.bottom + menu.offsetHeight + 8 < innerHeight ? rect.bottom + 4 :
      Math.max(4, rect.top - menu.offsetHeight - 4)) + "px";
    input.setAttribute("aria-expanded","true");
  }
  input.setAttribute("aria-expanded","false");
  input.addEventListener("focus", show);
  input.addEventListener("refresh-options", show);
  input.addEventListener("click", () => { if (menu.hidden) show(); });
  input.addEventListener("blur", close);
  input.addEventListener("input", close);
  input.addEventListener("keydown", event => {
    if (event.key === "Escape") { close(); event.stopPropagation(); return; }
    if (event.key === "Enter" && active >= 0) {
      event.preventDefault(); menu.children[active].click(); return;
    }
    if (!["ArrowDown","ArrowUp"].includes(event.key)) return;
    if (menu.hidden) show();
    const count = menu.childElementCount;
    if (!count) return;
    event.preventDefault();
    active = event.key === "ArrowDown" ? (active + 1) % count : active <= 0 ? count - 1 : active - 1;
    [...menu.children].forEach((option,i) => option.setAttribute("aria-selected",String(i === active)));
    input.setAttribute("aria-activedescendant",menu.children[active].id);
    menu.children[active].scrollIntoView({block:"nearest"});
  });
}

// Display conversions only. Model literals, expressions and defaults stay in native units.
const propertyUnits = new WeakMap();
function engineeringUnits(item, key, unit) {
  const choices = [{name:unit,scale:1,offset:0}];
  const add = (name,scale,offset=0,note="") => choices.push({name,scale,offset,note});
  if (unit==="K") {
    const difference = ["dTChi","dTOff","dTW","deaBan"].includes(key);
    add(difference ? "Δ°C" : "°C",1,difference ? 0 : 273.15);
  } else if (unit==="kg/s") {
    add("kg/h",1/3600);
    const fields = CircuitEngine.mediumFields[item.type];
    const side = key==="m2_flow_nominal" || (item.type==="coolingCoil" && key==="value") ? 1 : 0;
    const medium = fields?.[side]?.type;
    if (medium) {
      const density = medium==="medium" ? 1.2 : 1000;
      const note = "依參考密度 "+density+" kg/m³ 換算，未校正溫壓。";
      add("L/min",density/60000,0,note);
      add("m³/h",density/3600,0,note);
      if (medium==="medium") add("CFM",density*0.3048**3/60,0,note);
    }
  } else if (unit==="Pa") {
    add("kPa",1000); add("bar",100000);
    if (key.startsWith("dp")) add("mH₂O",9806.65);
  } else if (unit==="W") {
    add("kW",1000); add("MW",1e6); add("RT",3516.8528420667);
  } else if (unit==="s") {
    add("min",60); add("h",3600);
  } else if (unit==="J") {
    add("kJ",1000); add("kWh",3600000);
  } else if (unit==="kg/kg") add("g/kg",0.001);
  else if (unit==="m³") add("L",0.001);
  else if (unit==="m") add("mm",0.001);
  else if (unit==="rad") add("°",Math.PI/180);
  else if (unit==="W/K" || unit==="J/K") add("k"+unit,1000);
  else if (["effectiveness","eps","eta","leak1","leak2","PFan_Q_flow_nominal"].includes(key)) add("%",0.01);
  return choices;
}
function displayProperty(input,value) {
  const u = input.displayUnit;
  if (!u || typeof value!=="number") return value ?? "";
  return +((value-u.offset)/u.scale).toPrecision(13);
}
function setupPropertyUnits(item,key,label,input,heading,wrapper) {
  const suffix = /\s*[(（]([^()（）]+)[)）]$/.exec(label.textContent);
  const choices = engineeringUnits(item,key,suffix?.[1] || "1");
  if (choices.length===1) return;
  const title = label.textContent.slice(0,suffix?.index ?? label.textContent.length);
  label.textContent = title;
  const select = document.createElement("select");
  select.className = "property-unit";
  for (const u of choices) select.add(new Option(u.name,u.name));
  heading.append(select);
  const note = document.createElement("small");
  note.className = "unit-note";
  wrapper.append(note);
  if (!propertyUnits.has(item)) propertyUnits.set(item,new Map());
  const preferences = propertyUnits.get(item);
  select.value = preferences.get(key) || choices[0].name;
  const update = () => {
    const u = choices[select.selectedIndex];
    input.displayUnit = u===choices[0] ? null : u;
    const volume=["m³/h","L/min","CFM"].includes(u.name);
    let caption=title;
    if (volume) {
      caption=title.replace("空氣質量流率","風量").replace("質量流率","體積流量").replace("流率","流量");
      if (["airFan","pressureFan","plantFan"].includes(item.type)) caption="額定風量";
      if (["waterPump","presetPump","pressurePump","condenserPump"].includes(item.type)) caption="額定流量";
    } else if (key==="dp_nominal" && u.name==="mH₂O" && ["pressurePump","condenserPump"].includes(item.type)) {
      caption="額定揚程";
    }
    label.textContent=caption;
    select.setAttribute("aria-label",caption+"單位");
    input.setAttribute("aria-label",caption+" ("+u.name+")");
    note.textContent = u.note || "";
    note.hidden = !u.note;
    input.title = input.unitHint = input.displayUnit ? "直接輸入使用 "+u.name+"，參數與公式依原始單位 "+choices[0].name+" 計算。" : "";
    const draft = inspectorDraft.get(item);
    const current = !$("parameters").hidden && draft?.has(key) ? draft.get(key) : item[key];
    input.value = displayProperty(input,current);
    const setting = CircuitEngine.editableParameters[item.type]?.find(s=>s.field===key);
    if (input.required) return;
    if (setting?.fallback) input.placeholder = "預設：同第一側流率";
    else if (typeof setting?.default==="number") input.placeholder = "預設："+displayProperty(input,setting.default);
  };
  update();
  select.onchange = () => {
    preferences.set(key,select.value);
    update();
    if (!$("parameters").hidden) refreshParameterPreview();
    else updateBoundValues(model,item);
  };
}

function bindNumber(input, item, field, valid, message, optional = false) {
  const design = CircuitEngine.designFields(item.type).includes(field) && (!optional || Object.hasOwn(item,field));
  if (design) {
    input.required = true;
    input.placeholder = "必填";
  }
  attachParameterPicker(input, item, field);
  input.dataset.field = field;
  const update = event => {
    const empty = input.value.trim() === "";
    let value = parameterInputValue(input.value);
    const unit = input.displayUnit;
    if (unit && typeof value==="number") value = value*unit.scale+unit.offset;
    let problem = "";
    const editing = !$("parameters").hidden;
    let candidate, previousValue;
    try {
      if (empty && !optional && !design) throw new Error(message);
      candidate = editing ? parameterCandidate() : structuredClone(model);
      const target = candidate.components.find(part => part.id === item.id);
      previousValue = target[field];
      if (typeof value==="string" && value.includes("@") && previousValue!==value)
        throw new Error("請輸入數值或選擇參數表中的名稱。");
      if (empty && design) target[field] = "";
      else if (empty) delete target[field];
      else {
        target[field] = value;
        if (!valid(CircuitEngine.evaluateParameter(candidate, value))) throw new Error(message);
      }
      CircuitEngine.generate(candidate);
    } catch (error) { problem = error.message; }
    if (problem) {
      if (unit) problem+="（數值以 "+unit.name+" 輸入，限制依原始單位判定。）";
      input.setCustomValidity(problem);
      input.setAttribute("aria-invalid", "true");
      input.title = problem;
      if (event.type === "change") {
        notify(problem, true);
        input.value = displayProperty(input,candidate ? previousValue : item[field]);
        input.setCustomValidity("");
        input.removeAttribute("aria-invalid");
        input.title = input.unitHint || "";
      }
      return;
    }
    input.setCustomValidity("");
    input.removeAttribute("aria-invalid");
    input.title = input.unitHint || "";
    if (editing) {
      if (!inspectorDraft.has(item)) inspectorDraft.set(item, new Map());
      inspectorDraft.get(item).set(field, empty && !design ? undefined : value);
      refreshParameterPreview();
      return;
    }
    if (item[field] === (empty && !design ? undefined : value)) return;
    if (empty && !design) delete item[field];
    else item[field] = value;
    updateBoundValues(model, item);
    render(false);
    invalidate(event.type==="input" ? input : null);
  };
  input.addEventListener("input", update);
  input.addEventListener("change", update);
  input.addEventListener("blur",()=>{ editingField=null; });
}

function renderProperties() {
  buildPropertyFields();
  if (!$("parameters").hidden) {
    updateComponentChoices();
    refreshParameterPreview();
  } else updateBoundValues(model, model.components.find(item => item.id === selected));
}

const propertyHeadings = {
  fixedTemperature:"溫度設定", thermalConductor:"熱傳參數", mixingVolume:"房間參數",
  fixedHeatFlow:"熱源參數", prescribedTemperature:"溫度來源", realConstant:"訊號設定",
  temperatureSensor:"感測器參數", airFan:"風機參數", heatRecovery:"熱回收參數",
  coolingCoil:"設計參數", outside:"室外空氣邊界", waterSource:"供水參數",
  waterSink:"水側邊界", weatherReader:"環境條件", weatherBus:"氣象訊號",
  medium:"空氣介質參數", waterMedium:"水介質參數"
};
const propertySections = {
  dp1:"壓力損失", dp2:"壓力損失", nominalValuesDefineDefaultPressureCurve:"壓力特性",
  pressureSource:"資料來源", dryBulbSource:"資料來源", weatherFile:"資料來源",
  showTemperature:"顯示設定"
};
const propertyOptions = {
  DynamicFreeInitial:"動態（自由初始值）", FixedInitial:"動態（固定初始值）",
  SteadyStateInitial:"動態（穩態起始）", SteadyState:"穩態",
  Parameter:"指定數值", File:"氣象資料檔", Input:"外部訊號"
};
const weatherSignalNames = {
  TDryBul:"乾球溫度", TWetBul:"濕球溫度", TDewPoi:"露點溫度", TBlaSky:"天空黑體溫度",
  relHum:"相對濕度", HDirNor:"法向直射輻射", HGloHor:"水平總輻射", HDifHor:"水平散射輻射",
  HHorIR:"水平紅外輻射", winDir:"風向", winSpe:"風速", ceiHei:"雲底高度",
  nOpa:"不透明雲量", nTot:"總雲量", lat:"緯度", lon:"經度", alt:"海拔",
  pAtm:"大氣壓力", solAlt:"太陽高度角", solDec:"太陽赤緯角", solHouAng:"太陽時角",
  solZen:"太陽天頂角", solTim:"太陽時", cloTim:"時鐘時間"
};
const mainFieldHelp = {
  fixedTemperature:"T · 熱端口維持的絕對溫度。", thermalConductor:"G · 兩端每相差 1 K 時的傳熱功率。",
  mixingVolume:"V · 房間內空氣所占的體積。", fixedHeatFlow:"Q_flow · 正值供熱，負值移除熱量。",
  realConstant:"k · 持續輸出的訊號值，單位依接收端而定。",
  temperatureSensor:"m_flow_nominal · 感測器的設計流率。",
  airFan:"m_flow_nominal · 風機的設計流率。運轉流率由訊號控制。",
  heatRecovery:"m1_flow_nominal · 第一側的設計質量流率。",
  coolingCoil:"m2_flow_nominal · 盤管空氣側的設計質量流率。",
  waterSource:"T · 流出水源的水溫。", weatherReader:"TDryBul · 資料來源設為指定數值時使用。"
};
const propertyHelp = {
  tau:"tau · 感測器時間常數（秒）。設為 0 時直接輸出流體溫度。",
  boundaryT:"T · 流體由邊界流入系統時的溫度。留空沿用介質的預設溫度。",
  fixedT:"T.fixed · 啟用時將熱容量元件的初始溫度固定為其起始值。",
  enableTimer:"enableTimer · 條件持續滿足等待時間後才轉移至下一步。",
  uLow:"uLow · 低於此值時切換為假，必須小於上限。",
  uHigh:"uHigh · 高於此值時切換為真，必須大於下限。",
  waitTime:"waitTime · 啟用計時器後，轉移條件必須連續成立的秒數。",
  mFlow:"m_flow_nominal · 留空時依房間體積估算額定流率。",
  mSenFac:"mSenFac · 數值越大，房間溫度對熱量變化的反應越慢。",
  energyDynamics:"energyDynamics · 動態模式計算能量累積。穩態模式假設能量隨時平衡。",
  startTemperature:"T_start · 模擬開始時的溫度，留空沿用介質設定。",
  allowFlowReversal:"allowFlowReversal · 選「是」允許流體從 port_b 流向 port_a。只有在確定不會逆流時才選「否」。",
  startPressure:"p_start · 模擬開始時的壓力，留空沿用介質設定。",
  nominalValuesDefineDefaultPressureCurve:"依額定流量與壓差建立預設性能曲線。",
  effectiveness:"eps · 實際熱交換量與理論最大值的比值，範圍為 0 到 1。",
  secondAirFlow:"m2_flow_nominal · 留空時跟隨第一側流率。",
  dp1:"dp1_nominal · 第一側在額定流率下的壓力損失。",
  dp2:"dp2_nominal · 第二側在額定流率下的壓力損失。",
  waterFlow:"m1_flow_nominal · 盤管水側的設計質量流率。",
  useQFlowNominal:"use_Q_flow_nominal · 可依額定冷卻能力及入口條件，或直接依熱導度設定盤管。",
  coolingCapacity:"Q_flow_nominal · 冷卻時從空氣移除熱量，請輸入負值。",
  uaNominal:"UA_nominal · 總熱傳係數與熱交換面積的乘積。",
  waterTemperature:"T_a1_nominal · 設計條件下進入盤管的水溫。",
  airTemperature:"T_a2_nominal · 設計條件下進入盤管的空氣溫度。",
  airHumidity:"w_a2_nominal · 每公斤乾空氣含有的水蒸氣質量。",
  showTemperature:"show_T · 在模型中加入端口溫度變數。",
  nPorts:"nPorts · 減少端口前，請先移除對應的連線。",
  useMassFlowInput:"use_m_flow_in · 選擇由外部訊號控制或直接指定水流率。",
  massFlow:"m_flow · 固定流率模式下的供水質量流率。",
  atmosphericPressure:"pAtm · 資料來源設為指定數值時使用。",
  pressureSource:"pAtmSou · 選擇大氣壓力的來源。外部訊號需要連線。",
  dryBulbSource:"TDryBulSou · 選擇室外溫度的來源。外部訊號需要連線。",
  weatherFile:"filNam · 填寫 Buildings 氣象資源檔路徑，留空使用預設檔案。",
  weatherSignal:"從氣象匯流排選取一個訊號，傳給相連的元件。",
  mediumId:"同一流體迴路共用介質。變更前會提示受影響的元件。",
  medium1Id:"對應 port_a1、port_b1。變更前會提示此側迴路中受影響的元件。",
  medium2Id:"對應 port_a2、port_b2。變更前會提示此側迴路中受影響的元件。",
  mediumClass:"選擇使用此介質的元件是否依溫度計算水的密度。",
  pDefault:"p_default · 空氣介質的預設絕對壓力。",
  tDefault:"T_default · 空氣介質的預設絕對溫度。",
  xWater:"X_default[1] · 每公斤濕空氣中水蒸氣的質量。"
};

function propertyField(item, label, control) {
  const key = control.dataset.field;
  let help = key === "value" ? mainFieldHelp[item.type] : propertyHelp[key];
  if (StudioParts.parts[item.type]?.fcu && /^medium[123]Id$/.test(key)) {
    const side={medium1Id:"空氣 port_air",medium2Id:"冰水 port_CHW",medium3Id:"熱水 port_HW"}[key];
    help=side+" 迴路的介質。切換前會提示此側受影響的元件。";
  }
  if (!help && StudioParts.parts[item.type]?.fields && Object.hasOwn(StudioParts.parts[item.type].fields,key)) {
    help = key + " · " + label.textContent + "。留空使用預設值 " + StudioParts.parts[item.type].fields[key] + "。";
  }
  if (control.required) help = (help || label.textContent).replace(/留空.*$/, "") + "請輸入設計值或選擇參數。";
  if (key === "nPorts" && CircuitEngine.arrayPorts[item.type].domain === "air") {
    help = "nPorts · 可連接的空氣管路數量。例如 System2 的房間有兩個連接口，分別接送風和回風。減少連接口前，請先移除對應的連線。";
  }
  const wrapper = document.createElement("div");
  wrapper.className = "property-field";
  if (item.type === "coolingCoil") {
    const useLoad = item.useQFlowNominal ?? true;
    if (key === "uaNominal") wrapper.hidden = useLoad;
    if (["coolingCapacity", "waterTemperature", "airTemperature", "airHumidity"].includes(key)) wrapper.hidden = !useLoad;
  }
  if (item.type==="weatherReader" && key==="value") wrapper.hidden = (item.dryBulbSource ?? "Parameter")!=="Parameter";
  if (key==="atmosphericPressure") wrapper.hidden = (item.pressureSource ?? "Parameter")!=="Parameter";
  if (key === "massFlow") wrapper.hidden = item.useMassFlowInput ?? true;
  control.id = "property-" + key;
  label.htmlFor = control.id;
  label.textContent = label.textContent.replace(/ [A-Za-z]\w*(?:\[1\])?(?= |（|$)/, "");
  control.setAttribute("aria-label", label.textContent);
  const heading = document.createElement("div");
  heading.className = "property-label";
  heading.append(label);
  wrapper.append(heading);
  if (help) {
    const button = document.createElement("button"), note = document.createElement("div");
    button.type = "button";
    button.className = "property-help";
    button.textContent = "ⓘ";
    button.title = help;
    button.setAttribute("aria-label", label.textContent + "說明");
    button.setAttribute("aria-expanded", "false");
    note.id = control.id + "-help";
    note.className = "property-note";
    note.textContent = help;
    note.hidden = true;
    if (control.getAttribute("role")==="combobox" && CircuitEngine.editableParameters[item.type]?.some(s=>s.field===key)) {
      const reset=document.createElement("button");
      reset.type="button";
      reset.className="button subtle property-reset";
      reset.textContent=control.required ? "清空設計值" : "還原預設值";
      reset.onclick=()=>{
        control.value="";
        control.dispatchEvent(new Event("change",{bubbles:true}));
      };
      note.append(reset);
    }
    button.setAttribute("aria-controls", note.id);
    control.setAttribute("aria-describedby", note.id);
    button.onclick = () => {
      note.hidden = !note.hidden;
      button.setAttribute("aria-expanded", String(!note.hidden));
    };
    heading.append(button);
    wrapper.append(note);
  }
  if (control.getAttribute("role")==="combobox")
    setupPropertyUnits(item,key,label,control,heading,wrapper);
  wrapper.append(control);
  return wrapper;
}

function buildPropertyFields() {
  $("parameter-picker").hidden = true;
  const container = $("properties");
  if (!propertyStates.has(model)) propertyStates.set(model, new Map());
  const states = propertyStates.get(model);
  if (container.dataset.component && container.propertyModel === model &&
      model.components.some(part => part.id === container.dataset.component)) {
    states.set(container.dataset.component, new Set([...container.querySelectorAll("details[open] summary")].map(node => node.textContent)));
  }
  container.propertyModel = model;
  const openGroups = states.get(selected);
  if (container.dataset.component !== selected) $("inspector-panel").scrollTop = 0;
  container.dataset.component = selected || "";
  container.replaceChildren();
  const item = model.components.find(part => part.id === selected);
  if (!item) {
    container.className = "properties-empty";
    const icon = document.createElement("span"); icon.textContent = "◇";
    const title = document.createElement("strong"); title.textContent = "尚未選取元件";
    const hint = document.createElement("p"); hint.textContent = "點擊元件查看其屬性";
    if (!$("parameters").hidden) {
      hint.textContent = model.components.length ? "從上方選擇元件，再點選數值欄位。" : "請先加入元件或載入範例。";
      container.append(hint);
    } else container.append(icon, title, hint);
    return;
  }
  container.className = "properties-form";
  const def = definitions[item.type];
  const label = document.createElement("label"); label.textContent = "元件名稱";
  const detail = document.createElement("input");
  detail.type = "text";
  detail.value = item.id;
  detail.readOnly = item.type === "stateGraphRoot";
  detail.dataset.field = "id";
  detail.setAttribute("aria-label", "元件名稱");
  detail.addEventListener("change", () => {
    const previous = item.id, next = detail.value.trim();
    if (next === previous) { detail.value = previous; return; }
    const candidate = structuredClone(model);
    function rename(data) {
      data.components.find(part => part.id === previous).id = next;
      for (const part of data.components) {
        for (const [key,value] of Object.entries(part)) {
          if (typeof value==="string" && value.includes("@"+previous+".") &&
              CircuitEngine.inputSpec(part,key))
            part[key]=value.replaceAll("@"+previous+".",()=>"@"+next+".");
        }
        for (const {key} of CircuitEngine.mediumFields[part.type] || []) {
          if (part[key] === previous) part[key] = next;
        }
      }
      for (const wire of data.wires) {
        if (wire.from.id === previous) wire.from.id = next;
        if (wire.to.id === previous) wire.to.id = next;
      }
    }
    rename(candidate);
    try { CircuitEngine.generate(candidate); }
    catch (error) {
      detail.value = previous;
      notify(`無法變更元件名稱：${error.message}`, true);
      return;
    }
    container.dataset.component = next;
    states.delete(previous);
    rename(model);
    if (pending?.id === previous) pending.id = next;
    selected = next;
    render();
    invalidate();
  });
  const kind = document.createElement("div"); kind.className = "detail modelica-class";
  kind.textContent = item.type === "waterMedium" ? item.mediumClass ?? def.modelicaClass : def.modelicaClass;
  kind.title = kind.textContent;
  const infoButton = document.createElement("button");
  infoButton.type = "button";
  infoButton.className = "button subtle component-info-button";
  infoButton.setAttribute("aria-label", "元件說明");
  infoButton.title = "元件說明";
  infoButton.textContent = "ⓘ";
  infoButton.addEventListener("click", () => showComponentPreview(item.type));
  const heading = document.createElement("div");
  heading.className = "property-heading";
  const title = document.createElement("h2");
  title.textContent = def.name;
  heading.append(title, infoButton);
  label.htmlFor = detail.id = "property-id";
  container.append(heading, label, detail);
  const primary = propertyHeadings[item.type] || (CircuitEngine.mediumFields[item.type] ? "設計參數" : "元件參數");
  const groups = new Map([primary, "介質設定", "資料來源", "壓力損失", "壓力特性", "初始條件", "模擬模式", "顯示設定", "Modelica 資訊"]
    .map(name => [name, []]));
  groups.get("Modelica 資訊").push(kind);
  function appendProperty(group, label, control) {
    const key = control?.dataset.field;
    const section = propertySections[key] || (/^dp/.test(key) ? "壓力特性" :
      ["T_start","V_start","y_start","fixedT"].includes(key) ? "初始條件" :
      ["allowFlowReversal","from_dp","use_riseTime","use_strokeTime"].includes(key) ? "模擬模式" :
      key==="show_T" ? "顯示設定" : group === "Initialization" ? "初始條件" :
      group === "Dynamics" ? "模擬模式" : primary);
    const fields = groups.get(section);
    const node = control ? propertyField(item, label, control) : label;
    if (key === "useQFlowNominal") fields.splice(2, 0, node);
    else fields.push(node);
  }
  function finishPropertyGroups() {
    if (!groups.get(primary).length) {
      const overview = document.createElement("p");
      const ports = portNames(item).map(port => CircuitEngine.connectorName(item.type, port, item) || port);
      overview.textContent = ports.length ? "連接端口　" + ports.join("、") : "提供狀態機共用的初始化設定，無需接線。";
      groups.get(primary).push(overview);
    }
    for (const [name, fields] of groups) {
      if (!fields.length) continue;
      const section = document.createElement("details");
      section.className = "property-section";
      const summary = document.createElement("summary");
      summary.textContent = name;
      section.append(summary, ...fields);
      section.open = openGroups ? openGroups.has(name) : name === primary || name === "介質設定";
      container.append(section);
    }
  }
  for (const {key, type, label: caption} of CircuitEngine.mediumFields[item.type] || []) {
    const label = document.createElement("label");
    label.textContent = caption;
    const choices = model.components.filter(part => part.type === type);
    const select = document.createElement("select");
    select.dataset.field = key;
    groups.get("介質設定").push(propertyField(item, label, select));

    const current = CircuitEngine.resolveMedia(model).get(item.id)[key];
    for (const medium of choices) select.add(new Option(medium.id, medium.id));
    select.value = current;
    select.addEventListener("change", () => {
      const next = select.value;
      if (!next || next === current) return;
      const circuit = CircuitEngine.mediumCircuits(model).find(group =>
        group.some(node => node.part === item && node.field.key === key));
      const affected = circuit.filter(node => node.part !== item || node.field.key !== key);
      if (affected.length) {
        const names = affected.map(({part, field}) => field.key === "mediumId" ? part.id :
          part.id + " " + field.label).join("、");
        if (!confirm(`介質衝突：${item.id} 改用 ${next} 後，將與同一流體迴路使用的 ${current} 不一致。\n\n受影響的元件：${names}\n\n要將這些元件一併切換為 ${next} 嗎？`)) {
          select.value = current;
          return;
        }
      }
      // Keep inherited bindings implicit so they still follow their circuit after rewiring.
      const updates = circuit.filter(node => node.id !== undefined ||
        (node.part === item && node.field.key === key));
      const candidate = structuredClone(model);
      for (const {part, field} of updates)
        candidate.components.find(entry => entry.id === part.id)[field.key] = next;
      try { CircuitEngine.generate(candidate); }
      catch (error) {
        select.value = current;
        notify(error.message, true);
        return;
      }
      for (const {part, field} of updates) part[field.key] = next;
      render();
      invalidate();
    });
  }
  if (item.type === "prescribedTemperature") {
    const note = document.createElement("p");
    note.className = "property-note";
    note.textContent = "溫度由連接的輸入訊號指定，單位為 K。";
    appendProperty("General", note);
  }
  if (item.type === "medium") {
    const note = document.createElement("p");
    note.className = "detail medium-description";
    note.textContent = "使用此空氣介質的元件共用以下預設值。";
    appendProperty("General", note);
    for (const [field, title, unit, min, max] of [
      ["pDefault", "預設壓力 p_default", "Pa", 0.000001, 1e8],
      ["tDefault", "預設溫度 T_default", "K", 0.000001, 1e4],
      ["xWater", "水蒸氣質量分率 X_default[1]", "kg/kg", 0, 1]
    ]) {
      const fieldLabel = document.createElement("label");
      fieldLabel.textContent = `${title} (${unit})`;
      const input = document.createElement("input");
      input.type = "text"; input.value = item[field];
      bindNumber(input, item, field, value => value >= min && value <= max,
        `${title} 必須介於 ${min} 與 ${max}。`);
      appendProperty("General", fieldLabel, input);
    }
    finishPropertyGroups();
    return;
  }
  if (item.type === "waterMedium") {
    const note = document.createElement("p");
    note.className = "detail medium-description";
    note.textContent = "此設定適用於選用本介質的水側元件。";
    const label = document.createElement("label");
    label.textContent = "水介質模型";
    const select = document.createElement("select");
    select.dataset.field = "mediumClass";
    select.setAttribute("aria-label", label.textContent);
    for (const [index, mediumClass] of CircuitEngine.waterMediumClasses.entries()) {
      const option = document.createElement("option");
      option.value = mediumClass;
      option.textContent = index === 0 ? "固定密度" : "溫度相關密度";
      select.append(option);
    }
    select.value = item.mediumClass ?? CircuitEngine.waterMediumClasses[0];
    select.addEventListener("change", () => {
      const candidate = structuredClone(model);
      candidate.components.find(part => part.id === item.id).mediumClass = select.value;
      try { CircuitEngine.generate(candidate); }
      catch (error) {
        select.value = item.mediumClass ?? CircuitEngine.waterMediumClasses[0];
        notify(error.message, true);
        return;
      }
      item.mediumClass = select.value;
      render(); invalidate();
    });
    appendProperty("General", note);
    appendProperty("General", label, select);
    finishPropertyGroups();
    return;
  }
  if (item.type === "weatherBus") {
    const label = document.createElement("label");
    label.textContent = "氣象匯流排抽取訊號";
    const select = document.createElement("select");
    select.dataset.field = "weatherSignal";
    select.setAttribute("aria-label", label.textContent);
    for (const signal of CircuitEngine.weatherSignals) {
      const option = document.createElement("option");
      option.value = signal; option.textContent = weatherSignalNames[signal] || signal; option.title = signal; select.append(option);
    }
    select.value = item.weatherSignal ?? "TDryBul";
    select.addEventListener("change", () => {
      item.weatherSignal = select.value;
      render(); invalidate();
    });
    appendProperty("General", label, select);
  }
  if (item.type === "weatherReader") {
    const label = document.createElement("label");
    label.textContent = "氣象資源檔案";
    const input = document.createElement("input");
    input.type = "text";
    input.dataset.field = "weatherFile";
    input.setAttribute("aria-label", label.textContent);
    input.value = item.weatherFile ?? "";
    input.placeholder = CircuitEngine.defaultWeatherFile;
    input.addEventListener("change", () => {
      const file = input.value.trim(), candidate = structuredClone(model);
      const target = candidate.components.find(part => part.id === item.id);
      if (file) target.weatherFile = file;
      else delete target.weatherFile;
      try { CircuitEngine.generate(candidate); }
      catch (error) {
        input.value = item.weatherFile ?? "";
        notify(error.message, true);
        return;
      }
      if (file) item.weatherFile = file;
      else delete item.weatherFile;
      render(false); invalidate();
    });
    appendProperty("General", label, input);
  }
  if (def.parameter) {
    const valueLabel = document.createElement("label");
    const caption = item.type === "heatRecovery" ? "第一側額定質量流率" : def.parameter;
    valueLabel.textContent = caption + " (" + def.unit + ")";
    const input = document.createElement("input"); input.type = "text"; input.value = item.value;
    bindNumber(input, item, "value", value => Math.abs(value) <= 1e12 &&
      (!["fixedTemperature", "thermalConductor", "mixingVolume", "temperatureSensor", "airFan", "heatRecovery", "coolingCoil", "waterSource", "weatherReader"].includes(item.type) || value > 0) &&
      (!["waterSource", "weatherReader"].includes(item.type) || value <= 1e4),
    "請輸入絕對值不超過 10¹² 的數值；溫度、熱導度、房間體積與額定流率必須大於零。");
    appendProperty(def.parameterGroup, valueLabel, input);
  }
  const extra = [...(def.extra || [])];
  if (item.type === "mixingVolume")
    extra.push({field:"mFlow", label:"額定空氣質量流率", unit:"kg/s", group:"Nominal", min:1e-12, max:1e12, optional:true});
  for (const field of extra) {
    const label = document.createElement("label");
    label.textContent = field.label + " (" + field.unit + ")";
    const input = document.createElement("input");
    input.type = "text"; input.value = item[field.field] ?? "";
    if (field.optional) input.placeholder = "自動依房間體積計算";
    bindNumber(input, item, field.field, value => value >= field.min && value <= field.max,
      `${field.label} 必須介於 ${field.min} 與 ${field.max}。`, field.optional);
    appendProperty(field.group, label, input);
  }
  if (CircuitEngine.arrayPorts[item.type]) {
    const label = document.createElement("label");
    const array = CircuitEngine.arrayPorts[item.type];
    label.textContent = array.domain === "air" ? "空氣管路連接口數" : "水流體端口數";
    const select = document.createElement("select");
    select.dataset.field = "nPorts";
    select.setAttribute("aria-label", label.textContent);
    for (const count of [0, 1, 2, 3]) {
      const option = document.createElement("option");
      option.value = String(count); option.textContent = String(count); select.append(option);
    }
    select.value = String(item.nPorts ?? array.defaultCount);
    select.addEventListener("change", () => {
      const count = Number(select.value);
      if (model.wires.some(wire => [wire.from, wire.to].some(end => end.id === item.id &&
        array.names.indexOf(end.port) >= count))) {
        select.value = String(item.nPorts ?? array.defaultCount);
        notify("請先移除要關閉的流體端口上的連線。", true);
        return;
      }
      item.nPorts = count;
      if (pending?.id === item.id && !portNames(item).includes(pending.port)) {
        pending = null;
        $("wire-hint").textContent = "就緒";
      }
      render();
      invalidate();
    });
    appendProperty("General", label, select);
  }
  for (const setting of CircuitEngine.editableParameters[item.type] || []) {
    const label = document.createElement("label");
    const caption = {
      useQFlowNominal:"盤管設定方式", uaNominal:"額定熱導度", useMassFlowInput:"供水流量來源",
      massFlow:"固定供水質量流率", energyDynamics:"能量平衡方式", nominalValuesDefineDefaultPressureCurve:"依額定值建立壓力曲線"
    }[setting.field] || setting.label;
    label.textContent = caption + (setting.unit ? " (" + setting.unit + ")" : "");
    if (setting.type === "real") {
      const input = document.createElement("input");
      input.type = "text";
      input.value = item[setting.field] ?? "";
      input.placeholder = `預設：${setting.defaultLabel || (setting.fallback ? item[setting.fallback] : setting.default ?? "依函式庫設定")}`;
      bindNumber(input, item, setting.field, value => value >= setting.min && value <= setting.max,
        `${setting.label} 必須介於 ${setting.min} 與 ${setting.max}。`, true);
      appendProperty(setting.group, label, input);
    } else {
      const select = document.createElement("select");
      select.dataset.field = setting.field;
      select.setAttribute("aria-label", setting.label);
      const options = setting.type === "boolean" ? [true, false] : setting.options;
      for (const value of options) {
        const option = document.createElement("option");
        option.value = String(value);
        if (setting.field === "useQFlowNominal") option.textContent = value ? "額定冷卻能力" : "額定熱導度（UA）";
        else if (setting.field === "useMassFlowInput") option.textContent = value ? "外部訊號" : "固定流率";
        else option.textContent = setting.type === "boolean" ? (value ? "是" : "否") : propertyOptions[value] || value;
        option.title = String(value);
        select.append(option);
      }
      select.value = String(CircuitEngine.parameterSetting(item, setting));
      select.addEventListener("change", () => {
        const value = setting.type === "boolean" ? select.value === "true" : select.value;
        const candidate = structuredClone(model);
        const next = candidate.components.find(part => part.id === item.id);
        next[setting.field] = value;
        for (const key of CircuitEngine.designFields(item.type)) {
          if (!CircuitEngine.activeInput(item,key) && CircuitEngine.activeInput(next,key) && next[key]===undefined) next[key]="";
        }
        try { CircuitEngine.generate(candidate); }
        catch (error) {
          select.value = String(CircuitEngine.parameterSetting(item, setting));
          notify(error.message, true);
          return;
        }
        Object.assign(item,next);
        if (pending?.id === item.id && !portNames(item).includes(pending.port)) {
          pending = null;
          $("wire-hint").textContent = "就緒";
        }
        render(); invalidate();
      });
      appendProperty(setting.group, label, select);
    }
  }
  finishPropertyGroups();
}

const foldedModels=new WeakSet();
function foldedCanvas() {
  return foldedModels.has(model) ? TutorialView.hierarchy(model) : null;
}
function setFolded(enabled) {
  resetTools();
  if (enabled) foldedModels.add(model);
  else foldedModels.delete(model);
  render();
  fitView();
}
$("toggle-subsystems").onclick=()=>setFolded(!foldedCanvas());
function displayRoutes(folded) {
  const {components,wires}=folded;
  const router=WireRouter.create(components,wires);
  const routes=model.wires.map(()=>null);
  folded.indices.forEach((original,i)=>{routes[original]=router.route(i);});
  return routes;
}
function decorateSubsystem(node,item,folded) {
  if (!folded.visible(item)) { node.hidden=true; return; }
  const group=folded.groups.get(item.id);
  if (!group) return;
  node.classList.add("subsystem-node");
  node.querySelector(".node-label small").textContent=group.title;
  for (const button of node.querySelectorAll(".port")) {
    const port=button.querySelector(".port-name").dataset.port;
    const key=item.id+"."+port;
    button.hidden=!folded.exposed.has(key);
    const proxy=folded.proxies.get(key);
    if (proxy) {
      const source=model.components.find(p=>p.id===proxy.id);
      const label=proxy.id+"."+CircuitEngine.connectorName(source.type,proxy.port,source);
      button.title=label+" · 展開全部後可編輯";
      button.setAttribute("aria-label",button.title);
      button.querySelector(".port-name").textContent=label;
      button.dataset.direction="output";
      button.style.setProperty("--port-angle",Math.atan2(WireRouter.port(item,port).dy,WireRouter.port(item,port).dx)*180/Math.PI+"deg");
      button.addEventListener("click",e=>{e.stopImmediatePropagation();setFolded(false);selectNode(source);},true);
    }
  }
  const open=()=>TutorialView.inspect(model,group);
  node.title="雙擊查看"+group.title+"的內部接線與程式碼";
  node.addEventListener("dblclick",e=>{if (!e.target.closest("button")) open();});
  const enter=document.createElement("button");
  enter.className="enter-subsystem";
  enter.textContent="↳";
  enter.title="進入子系統 · "+group.title;
  enter.setAttribute("aria-label",enter.title);
  enter.onpointerdown=e=>e.stopPropagation();
  enter.onclick=e=>{e.stopPropagation();open();};
  node.append(enter);
}
function render(refreshProperties = true) {
  const folded=foldedCanvas();
  $("toggle-subsystems").hidden=!folded && !TutorialView.hierarchy(model);
  $("toggle-subsystems").title="雙擊藍框方塊可查看內部元件、接線與程式碼";
  $("toggle-subsystems").textContent=folded?"展開全部":"收合子系統";
  const canvas = $("canvas-world");
  $("snap-label")?.remove();
  isTarget=pending ? CircuitEngine.connectionTargets(model,pending,reconnect?.index) : null;
  if (wireSelection && !model.wires.includes(wireSelection)) resetTools();
  canvas.querySelectorAll(".node").forEach(node => node.remove());
  const spec = CircuitEngine.tutorials.get(model.tutorial);
  for (const item of model.components) {
    const node=makeNode(item);
    if (folded) decorateSubsystem(node,item,folded);
    canvas.append(node);
  }
  $("empty").hidden = model.components.length > 0;
  $("count").textContent = `${model.components.length} 個元件 · ${model.wires.length} 條連線`;
  if (spec) $("count").textContent = spec.key + " · " + $("count").textContent;
  drawWires();
  if (refreshProperties) renderProperties();
  updateCode();
}

function appendComponent(candidate,type,x,y) {
  const baseId = type === "medium" ? "MediumA" : type === "waterMedium" ? "MediumW" : type;
  let index = 1;
  if (type === "stateGraphRoot" && identifierInUse(candidate, type)) {
    notify("狀態機根節點需使用專用名稱 stateGraphRoot，這個名稱已存在。", true);
    return;
  }
  let id = ["medium", "waterMedium", "stateGraphRoot"].includes(type) ? baseId : `${type}${index}`;
  while (identifierInUse(candidate, id)) id = `${baseId}${++index}`;
  if (Math.abs(x) > positionLimit || Math.abs(y) > positionLimit) {
    notify("元件位置超出畫布座標範圍，請先平移或填滿視窗。", true);
    return;
  }
  const limit = Math.floor(positionLimit / WireRouter.gridSize) * WireRouter.gridSize;
  const component = {id, type, rotation: defaultRotation(type),
    x: Math.max(-limit, Math.min(limit, WireRouter.snap(x))),
    y: Math.max(-limit, Math.min(limit, WireRouter.snap(y)))};
  for (const field of CircuitEngine.designFields(type)) {
    if (CircuitEngine.activeInput(component,field)) component[field] = "";
  }
  if (type === "medium") {
    component.pDefault = 101325;
    component.tDefault = 293.15;
    component.xWater = 0.01;
  }
  for (const {type:mediumType} of CircuitEngine.mediumFields[type] || []) {
    if (!candidate.components.some(item => item.type === mediumType)) {
      const mediumKind = mediumType === "medium" ? "air" : "water";
      const mediumBase = mediumKind === "air" ? "MediumA" : "MediumW";
      let mediumId = mediumBase, suffix = 1;
      while (identifierInUse(candidate, mediumId) || mediumId === component.id) mediumId = `${mediumBase}${++suffix}`;
      const medium = {id: mediumId, type: mediumType, rotation: 0,
        x: component.x + (mediumKind === "water" ? 144 : 0), y: component.y - 120};
      if (mediumKind === "air") Object.assign(medium, {pDefault:101325, tDefault:293.15, xWater:0.01});
      candidate.components.push(medium);
    }
  }
  candidate.components.push(component);
  return component;
}

function addComponent(type, x, y) {
  const candidate = structuredClone(model);
  const component = appendComponent(candidate,type,x,y);
  if (!component) return;
  try { CircuitEngine.generate(candidate); }
  catch (error) {
    notify(`無法新增元件：${error.message}`, true);
    return;
  }
  resetTools();
  model.components = candidate.components;
  selected = component.id;
  render();
  invalidate();
}

function identifierInUse(data, id) {
  return data.components.some(item => item && item.id === id) || Object.hasOwn(data.parameters || {}, id);
}

function alignImportedModel(candidate) {
  const oldRouter = WireRouter.create(candidate.components, candidate.wires);
  const oldRoutes = candidate.wires.map((wire, index) => oldRouter.route(index));
  const oldJunctions = candidate.wires.map(wire => wire.branch && oldRoutes[wire.branch.parent] ?
    WireRouter.pointAt(oldRoutes[wire.branch.parent], wire.branch.fraction) : null);
  let adjusted = false, rerouted = false;
  const limit = Math.floor(positionLimit / WireRouter.gridSize) * WireRouter.gridSize;
  const align = value => Math.max(-limit, Math.min(limit, WireRouter.snap(value)));
  for (const part of candidate.components) {
    const x = align(part.x), y = align(part.y);
    if (x !== part.x || y !== part.y) adjusted = true;
    part.x = x; part.y = y;
  }
  for (const [index, wire] of candidate.wires.entries()) {
    if (wire.route) {
      const points = wire.route.map(p => ({x: align(p.x), y: align(p.y)}));
      if (points.some((p, i) => p.x !== wire.route[i].x || p.y !== wire.route[i].y)) adjusted = true;
      wire.route = WireRouter.simplify(points);
      if (wire.route.length < 2) { delete wire.route; rerouted = true; }
    }
    if (wire.branch && oldJunctions[index]) {
      const parent = WireRouter.create(candidate.components, candidate.wires).route(wire.branch.parent);
      if (parent) {
        const junction = oldJunctions[index];
        const nearest = WireRouter.nearest(parent, {x: align(junction.x), y: align(junction.y)});
        if (nearest && nearest.fraction > 0 && nearest.fraction < 1) {
          wire.branch.fraction = nearest.fraction;
        } else {
          wire.branch.fraction = 0.5;
        }
        const point = WireRouter.pointAt(parent, wire.branch.fraction);
        if ((point.x === parent[0].x && point.y === parent[0].y) ||
            (point.x === parent.at(-1).x && point.y === parent.at(-1).y))
          throw new Error("主線太短，無法在格點上保留分支接點。請先延長主線。");
        if (point.x !== junction.x || point.y !== junction.y) adjusted = true;
      }
    }
    if (wire.route && !WireRouter.create(candidate.components, candidate.wires).validManual(index, wire.route)) {
      delete wire.route;
      rerouted = true;
    }
  }
  return {adjusted, rerouted};
}

function system1Model() {
  return {
    diagramVersion: 2,
    parameters: {V:"6*10*3[m^3]", mA_flow_nominal:"V*1.2[kg/m^3]*6/3600[s]", QRooInt_flow:"1000[W]"},
    components: [
      {id: "MediumA", type: "medium", pDefault: 101325, tDefault: 293.15, xWater: 0.01, x: 480, y: -48},
      {id: "TOut", type: "fixedTemperature", value: 263.15, rotation: 90, x: 0, y: 120},
      {id: "theCon", type: "thermalConductor", value: 10000 / 30, rotation: 270, x: 240, y: 120},
      {id: "vol", type: "mixingVolume", value: "V", mFlow: "mA_flow_nominal", mSenFac:3, rotation: 270, x: 480, y: 120},
      {id: "preHea", type: "fixedHeatFlow", value: "QRooInt_flow", rotation: 0, x: 360, y: 288}
    ],
    wires: [
      {from: {id: "TOut", port: "p"}, to: {id: "theCon", port: "p"}},
      {from: {id: "theCon", port: "n"}, to: {id: "vol", port: "p"}},
      {from: {id: "preHea", port: "p"}, to: {id: "vol", port: "p"}, branch: {parent: 1, fraction: 0.5}}
    ],
    stopTime: 10800
  };
}

function loadSystem1() {
  installModel(system1Model());
}

function system2Model() {
  const component = (id, type, extra = {}) => ({
    id, type, ...extra
  });
  const wire = (a, ap, b, bp) => ({from:{id:a, port:ap}, to:{id:b, port:bp}});
  const sample = {
    diagramVersion: 2,
    parameters: {
      V: "6*10*3[m^3]",
      eps: "0.8[1]",
      TASup_nominal: "291.15[K]",
      wASup_nominal: "0.012[kg/kg]",
      TRooSet: "297.15[K]",
      TOut_nominal: "303.15[K]",
      THeaRecLvg: "TOut_nominal - eps*(TOut_nominal - TRooSet)",
      wHeaRecLvg: "0.0135[kg/kg]",
      QRooInt_flow: "1000[W]",
      QRooC_flow_nominal: "-QRooInt_flow - 10E3[W/K]/30*(TOut_nominal - TRooSet)",
      mA_flow_nominal: "1.3*QRooC_flow_nominal/1006[J/kg/K]/(TASup_nominal - TRooSet)",
      dTFan: "2[K]",
      QCoiC_flow_nominal: "mA_flow_nominal*(TASup_nominal - THeaRecLvg - dTFan)*1006[J/kg/K] + mA_flow_nominal*(wASup_nominal - wHeaRecLvg)*2458.3e3[J/kg]",
      TWSup_nominal: "285.15[K]",
      TWRet_nominal: "289.15[K]",
      mW_flow_nominal: "-QCoiC_flow_nominal/(TWRet_nominal - TWSup_nominal)/4200[J/kg/K]"
    },
    components: [
      component("MediumA", "medium", {pDefault:101325, tDefault:293.15, xWater:0.01}),
      component("MediumW", "waterMedium"),
      component("weaDat", "weatherReader", {value:"TOut_nominal"}),
      component("weaBus", "weatherBus"),
      component("TOut", "prescribedTemperature"),
      component("theCon", "thermalConductor", {value:10000/30}),
      component("vol", "mixingVolume", {value:"V", nPorts:2, mFlow:"mA_flow_nominal", mSenFac:3}),
      component("preHea", "fixedHeatFlow", {value:"QRooInt_flow"}),
      component("out", "outside"),
      component("hex", "heatRecovery", {value:"mA_flow_nominal", effectiveness:"eps", dp1:200, dp2:200}),
      component("senTemHXOut", "temperatureSensor", {value:"mA_flow_nominal"}),
      component("cooCoi", "coolingCoil", {value:"mA_flow_nominal", waterFlow:"mW_flow_nominal", dp1:6000, dp2:200,
        coolingCapacity:"QCoiC_flow_nominal", waterTemperature:"TWSup_nominal", airTemperature:"THeaRecLvg", airHumidity:"wHeaRecLvg"}),
      component("senTemSupAir", "temperatureSensor", {value:"mA_flow_nominal"}),
      component("fan", "airFan", {value:"mA_flow_nominal"}),
      component("souWat", "waterSource", {value:"TWSup_nominal"}),
      component("sinWat", "waterSink"),
      component("mAir_flow", "realConstant", {value:"mA_flow_nominal"}),
      component("mWat_flow", "realConstant", {value:"mW_flow_nominal"})
    ],
    wires: [
      wire("weaDat","p","weaBus","p"),
      {...wire("out","signal","weaDat","p"), branch:{parent:0,fraction:0.5}},
      wire("weaBus","n","TOut","n"), wire("TOut","p","theCon","p"),
      wire("theCon","n","vol","p"),
      {...wire("preHea","p","vol","p"), branch:{parent:4,fraction:61/70}},
      wire("fan","n","vol","fluid1"),
      wire("vol","fluid2","hex","fluid1"),
      wire("out","p","hex","p"), wire("out","n","hex","fluid2"),
      wire("souWat","p","cooCoi","p"),
      wire("cooCoi","n","sinWat","p"),
      wire("mAir_flow","p","fan","signal"), wire("mWat_flow","p","souWat","n"),
      wire("hex","n","senTemHXOut","p"), wire("senTemHXOut","n","cooCoi","fluid1"),
      wire("cooCoi","fluid2","senTemSupAir","p"), wire("senTemSupAir","n","fan","p")
    ],
    stopTime: 10800
  };
  return coolingLayout(sample);
}

function loadSystem2() {
  installModel(system2Model());
}

// Align the actual exchanger ports, which are offset from their symbol centres.
function coolingLayout(sample) {
  const closedLoop = !!sample.tutorial;
  const positions = {
    MediumA:[192,168,0], MediumW:[384,168,0],
    weaDat:[-192,0,90], weaBus:[0,0,270], TOut:[192,0,90], theCon:[384,0,270],
    preHea:[1152,-156,180], vol:[1152,144,0], senTemRoo:[1344,0,270],
    out:[0,360,90], hex:[192,360,270], senTemHXOut:[384,348,270],
    cooCoi:[576,360,90], senTemSupAir:[768,348,270], fan:[960,348,270],
    mAir_flow:[960,168,180], sinWat:[384,540,90],
    souWat:closedLoop ? [960,708,90] : [768,540,270], mWat_flow:closedLoop ? [768,708,270] : [960,540,270],
    TRooSetPoi:[192,708,90], sub:[384,708,270], con:[576,708,270]
  };
  for (const p of sample.components) [p.x,p.y,p.rotation] = positions[p.id];
  const {components,wires} = sample;
  // Keep the return duct below the supply row and away from the fan control.
  const duct = wires.find(w => w.from.id === "vol" && w.to.id === "hex");
  duct.route = [[1224,216],[1224,492],[336,492],[336,408],[288,408]].map(([x,y])=>({x,y}));
  if (closedLoop) {
    const supply = wires.find(w => w.from.id === "souWat" && w.to.id === "cooCoi");
    supply.route = [{x:1056,y:744},{x:1092,y:744},{x:1092,y:444},{x:720,y:444},{x:720,y:408},{x:672,y:408}];
  }
  const router = WireRouter.create(components,wires);
  for (const [i,w] of wires.entries()) w.route = router.route(i);
  return sample;
}

function exampleLayout(sample) {
  if (sample.tutorial === "SpaceCooling.System3") return coolingLayout(sample);
  if (!sample.tutorial && sample.wires.every(w => w.route)) return sample;
  if (sample.tutorial) return CircuitLayout.tutorial(sample) ||
    WireRouter.prepareTutorial(sample,CircuitEngine.tutorialGraph(sample.tutorial));
  return CircuitLayout.optimize(sample.components, sample.wires);
}

function installModel(sample) {
  const layout = exampleLayout(sample);
  if (!layout) {
    notify("無法建立範例的優化布局，原模型未變更。", true);
    return;
  }
  resetTools();
  model = {...sample, components: layout.components, wires: layout.wires};
  exampleLayouts.set(model, JSON.stringify(layoutSnapshot()));
  if (sample.parameters && !sample.parameterDescriptions) {
    model.parameterDescriptions = Object.fromEntries(Object.keys(sample.parameters)
      .filter(name => Object.hasOwn(exampleDescriptions,name)).map(name => [name, exampleDescriptions[name]]));
  }
  syncSimulationTime();
  selected = null; pending = null; $("wire-hint").textContent = "就緒";
  inspectorDraft.clear();
  openParameters();
  render(); fitView(); invalidate();
}

// CSV has no units. Match the fields emitted by the supported Buildings models
// against OpenModelica's ScalarVariable units, keeping unknown fields unlabelled.
const resultFields = [
  ["溫度","K","TAirSup TSupSet TZonCooSet TZonHeaSet TOccCooSet TOccHeaSet TSup TUnoCooSet TUnoHeaSet TZon"],
  ["溫差","K","setAdj TRan TAppAct"], ["溫度","K","TLvg TEvaLvg TConLvg TRoo TSet TOut"],
  ["部分負載率","1","PLR1 PLR2"], ["性能係數","1","COP"], ["轉速比","1","speRat"],
  ["加入水分流率","kg/s","mWat_flow"], ["水蒸氣質量分率","kg/kg","X_w"],
  ["熱傳率","W","QEva_flow QCon_flow"], ["時間","s","tNexOcc warUpTim cooDowTim"],
  ["風機轉速比","1","yFan_actual yFan uFan"], ["盤管控制訊號","1","yCooCoi yHeaCoi uCoo uHea"],
  ["室內熱得密度","W/m²","qGai_flow[1] qGai_flow[2] qGai_flow[3]"],
  ["溫度","K","T T_in1 T_in2"], ["壓力","Pa","p"], ["壓差","Pa","dp dp1 dp2 dpMachine p_rel dPRoo"],
  ["質量流率","kg/s","m_flow m_flow_in m_flow_actual m1_flow m2_flow mWat_flow mWat1_flow mWat2_flow"],
  ["體積流率","m³/s","VMachine_flow"], ["功率","W","P PFan"],
  ["熱傳率","W","Q_flow QFue_flow QWat_flow Q1_flow Q2_flow QLat2_flow QSen2_flow QMax_flow"],
  ["熱容量流率","W/K","C1_flow C2_flow CMin_flow"], ["比焓","J/kg","h_outflow"],
  ["內能","J","U"], ["質量","kg","m mXi[1]"], ["質量分率","1","Xi[1]"],
  ["質量分率","kg/kg","X[1] X[2] Xi_outflow[1]"], ["效率","1","eta etaHyd etaMot eff.etaMot eff.eta_internal"],
  ["比例","1","SHR dryFra eff.r_N y_actual"], ["熱導度","W/K","G"], ["溫差","K","dT"], ["房間體積","m³","V"],
  ["電池荷電狀態","1","SOC"], ["電功率","W","PAC PDC Pow"],
  ["溫度","K","TDryBul TBlaSky TDewPoi TWetBul"], ["輻射","W/m²","HDifHor HDirNor HGloHor HHorIR"],
  ["比例","1","nOpa nTot relHum"], ["高度","m","ceiHei alt"], ["大氣壓力","Pa","pAtm"],
  ["角度","rad","solAlt solDec solHouAng solZen winDir lat lon"], ["風速","m/s","winSpe"],
  ["時間","s","solTim cloTim locTim.modTimAux"]
];
const resultMetadata = new Map(resultFields.flatMap(([quantity,unit,fields]) =>
  fields.split(" ").map(field => [field, {quantity,unit}])));

const quantityByUnit = new Map(resultFields.map(([quantity,unit]) => [unit,quantity]));
for (const [unit, quantity] of [["K","溫度"],["Pa","壓力"],["W","功率"],["J","能量"],["1","無因次"],["K/s","溫度變化率"]])
  quantityByUnit.set(unit,quantity);

const plantDemandField = "chiPlaCon.staSetCon.yCapReq";
const plantRatioField = "chiPlaCon.towCon.towFanSpe.fanSpeRetTem.parLoaRat.y";
const plantReadings = new Map([
  [plantDemandField, {unit:"W", quantity:"機房冷房需求"}],
  [plantRatioField, {unit:"1", quantity:"機房需求與控制設計容量比"}],
  ["conWatSupTem.T", {unit:"K", quantity:"冷卻水供水溫度"}],
  ["conWatRetTem.T", {unit:"K", quantity:"冷卻水回水溫度"}]
]);
for (const i of [1,2]) {
  plantReadings.set(`chi${i}.PLR1`, {unit:"1", quantity:"主機部分負載率"});
  plantReadings.set(`chi${i}.QEva_flow`, {unit:"W", quantity:"蒸發器熱傳率"});
  plantReadings.set(`chi${i}.QCon_flow`, {unit:"W", quantity:"冷凝器熱傳率"});
  plantReadings.set(`cooTow${i}.Q_flow`, {unit:"W", quantity:"冷卻水塔熱傳率"});
  plantReadings.set(`cooTow${i}.PFan`, {unit:"W", quantity:"冷卻水塔風機功率"});
}

function plantDemandNote(result) {
  const column = name => result.columns[result.names.indexOf(name)];
  const ratio = column("chiPla."+plantRatioField);
  const demand = column("chiPla."+plantDemandField);
  if (!ratio?.length || !demand) return "";
  let peak = 0;
  for (let i=1; i<ratio.length; i++) if (ratio[i]>ratio[peak]) peak=i;
  if (!(ratio[peak]>1)) return "";
  const times = result.columns[result.timeIndex];
  const kw = demand[peak]/1000;
  const elapsed = Math.round(times[peak]-times[0]);
  const loads = [1,2].map(i=>column(`chiPla.chi${i}.PLR1`)?.[peak]);
  const detail = loads.every(Number.isFinite) ?
    `當時兩台主機的負載率分別為 ${loads.map(v=>(100*v).toFixed(2)+"%").join("、")}。` : "";
  return ` 啟動後 ${elapsed} 秒，機房需求峰值 ${kw.toFixed(2)} kW，達控制設計容量 ${(kw/ratio[peak]).toFixed(2)} kW 的 ${(ratio[peak]*100).toFixed(2)}%。此比例不代表冷卻水塔負載率。${detail}`;
}

const resultLabels=new Map([
    ["TRoo","室內溫度"],["TOut","室外溫度"],["TSup","送風溫度"],["TSupSet","送風溫度設定值"],
    ["TSet","溫度設定值"],["QEva_flow","蒸發器熱傳率"],["QCon_flow","冷凝器熱傳率"],
    ["m_flow_nominal","額定質量流率"],["dp_nominal","額定壓差"]
  ]);
function resultDescription(name, metadata) {
  const note=model.parameterDescriptions?.[name];
  if (typeof note==="string" && note.trim()) return note;
  if (name==="time") return "模擬時間";
  const field=name.slice(name.indexOf(".")+1);
  const label=resultLabels.get(field);
  if (label) return label;
  const quantity=metadata?.quantity;
  if (!quantity || quantity===metadata.unit) {
    if (field==="I.y") return "積分項輸出";
    if (field==="P.y") return "比例項輸出";
    if (field==="D.y") return "微分項輸出";
    if (field==="y" || field.endsWith(".y")) return "輸出訊號";
    if (field==="u" || field.endsWith(".u")) return "輸入訊號";
    return "—";
  }
  const port=field.match(/^(port_[ab][12]?|ports\[\d+\])\./);
  return port ? port[1]+" 端口"+quantity : quantity;
}

const psychrometricSignals = new Map([
  ["condensate.y",{quantity:"凝結水流率",unit:"kg/s"}],
  ["netCooling.y",{quantity:"淨冷卻量",unit:"W"}],
  ["drainHeat.y",{quantity:"凝結水帶走的熱量",unit:"W"}],
  ["steamHeat.y",{quantity:"蒸氣帶入的熱量",unit:"W"}],
  ["massFlow.y",{quantity:"濕空氣質量流率",unit:"kg/s"}]
]);

function variableQuantity(name) {
  if (name === "time") return {quantity: "時間", unit: "s"};
  const derivative = /^der\((.+)\)$/.exec(name);
  const parts = (derivative ? derivative[1] : name).split(".");
  const component = model.components.find(item => item.id === parts[0]);
  if (!component) return null;
  const field = parts.slice(1).join(".")
    .replace(/^(?:port(?:_(?:air_|HW_|CHW_)?[ab][12]?|s\[\d+\])?|heatPort|sta_[ab][12]?|weaBus|(?:heaCooHum_u\.vol\.)?dynBal(?:\.medium)?)\./, "");
  const meterUnit = field==="y" && ({
    hvacPower:"W",itPower:"W",towerApproach:"K",energyIntegral:"J",dxEnergy:"J",tempRamp:"K",supplySchedule:"K",batteryControl:"W"
  })[component.type];
  const xmlUnit = meterUnit || resultUnits.get(component.type + "." + parts.slice(1).join("."));
  const unit = xmlUnit?.replace("m3", "m³").replace("m2", "m²");
  // The mover's ramp output inherits the control signal's physical quantity.
  const mover = field==="motSpe.y" && definitions[component.type]?.modelicaClass.split(".").at(-1);
  const moverSignal = mover && ({
    SpeedControlled_y:{quantity:"轉速比",unit:"1"},
    FlowControlled_dp:resultMetadata.get("dp"),
    FlowControlled_m_flow:resultMetadata.get("m_flow")
  })[mover];
  const signal = /^McQuiston\.Example3_[56]$/.test(model.tutorial) && psychrometricSignals.get(parts.join("."));
  const metadata = signal || (component.type==="dryAirRatio" && field==="XiDry" && {quantity:"乾基含濕比",unit:"kg/kg"}) ||
    (component.type==="waterFractionProbe" && field==="X" && {quantity:"水蒸氣質量分率",unit:"kg/kg"}) || moverSignal || (component.type==="humidityProbe" && field==="phi" && {quantity:"相對濕度",unit:"1"}) ||
    (component.type==="co2Suite" && /^roo\d+\.volFraCO2\.V$/.test(field) && {quantity:"CO₂ 體積分率",unit:"1"}) ||
    (component.type==="g36Plant" && plantReadings.get(field)) ||
    resultMetadata.get(field) || (unit ? {unit,quantity:quantityByUnit.get(unit) || unit} : null) || (/\.m_flow$/.test(field) ? resultMetadata.get("m_flow") : null);
  if (!metadata) return null;
  const quantity = {unit:metadata.unit, quantity:weatherSignalNames[field] || metadata.quantity};
  if (!derivative) return quantity;
  return {quantity: `${quantity.quantity}變化率`, unit: `${quantity.unit}/s`};
}


// A Case shares one result table and replay clock across all its plots.
function newPlot(id, x) {
  return {id, x, y:new Set(), colors:new Map(), styles:new Map(), widths:new Map(), custom:new Set()};
}
let editingX=false;
let currentPlot=newPlot(1,null);
let plots=[currentPlot], nextPlot=2;

const lineStyles = new Map([
  ["solid", ["實線", ""]],
  ["dash", ["虛線", "9 5"]],
  ["dot", ["點線", "1 5"]],
  ["dashdot", ["點畫線", "10 4 2 4"]]
]);

function openCurveEditor(picker,series,apply) {
  const panel=$("curve-editor");
  if (panel.matches(":popover-open")) panel.hidePopover();
  const plot=currentPlot, name=series.name;
  const color=$("curve-color"), style=$("curve-style"), width=$("curve-width");
  $("curve-name").textContent=name;
  color.value=series.color;
  style.replaceChildren(...Array.from(lineStyles,([key,[text]])=>new Option(text,key)));
  style.value=series.style;
  width.value=series.width;
  $("curve-size").textContent=width.value+" px";
  color.oninput=color.onchange=()=>{
    series.color=color.value;
    plot.colors.set(series.index,color.value);
    plot.custom.add(name);
    apply();
  };
  style.onchange=()=>{
    series.style=style.value;
    plot.styles.set(name,style.value);
    apply();
  };
  width.oninput=width.onchange=()=>{
    series.width=Number(width.value);
    plot.widths.set(name,series.width);
    $("curve-size").textContent=width.value+" px";
    apply();
  };
  panel.showPopover({source:picker});
  const rect=picker.getBoundingClientRect();
  panel.style.left=Math.max(6,Math.min(rect.left,innerWidth-panel.offsetWidth-6))+"px";
  panel.style.top=Math.max(6,rect.bottom+panel.offsetHeight+10<innerHeight ? rect.bottom+5 : rect.top-panel.offsetHeight-5)+"px";
  color.focus({preventScroll:true});
}
$("curve-editor").ontoggle=event=>{
  if (event.newState==="closed") {
    $("curve-color").oninput=$("curve-color").onchange=null;
    $("curve-width").oninput=$("curve-width").onchange=null;
    $("curve-style").onchange=null;
  }
};

function plotColor(index) {
  return currentPlot.colors.get(index) || curvePalette[index % curvePalette.length];
}

// Save names rather than column positions. A new solve can reorder the columns.
function savePlots() {
  const names=simulationResult.names;
  return {
    active:currentPlot.id, nextPlot,
    items:plots.map(p=>({
      id:p.id,x:names[p.x],y:[...p.y].map(i=>names[i]),
      styles:[...p.styles], widths:[...p.widths],
      colors:[...p.colors].map(([i,color])=>[names[i],color]), custom:[...p.custom]
    }))
  };
}

function restorePlots(saved) {
  const time=simulationResult?.timeIndex ?? null;
  if (saved) {
    const indices=new Map(simulationResult.names.map((name,i)=>[name,i]));
    plots=saved.items.map(item=>{
      const p=newPlot(item.id,indices.get(item.x) ?? time);
      for (const name of item.y) if (indices.has(name)) p.y.add(indices.get(name));
      for (const [name,color] of item.colors) if (indices.has(name)) p.colors.set(indices.get(name),color);
      p.widths=new Map((item.widths || []).filter(([name])=>indices.has(name)));
      p.styles=new Map((item.styles || []).filter(([name,key])=>indices.has(name) && lineStyles.has(key)));
      p.custom=new Set(item.custom.filter(name=>indices.has(name)));
      return p;
    });
    nextPlot=saved.nextPlot;
    currentPlot=plots.find(p=>p.id===saved.active);
  } else {
    currentPlot=newPlot(1,time);
    plots=[currentPlot];
    nextPlot=2;
  }
  renderPlotTabs();
}

const stack=$("plot-tabs");
let draggedPlot;
function activatePlot(plot) {
  if (currentPlot===plot) return;
  currentPlot=plot;
  markActivePlot();
  syncVariableSelection();
}

function markActivePlot() {
  editingX=false;
  for (const p of plots) {
    const active=p===currentPlot;
    p.card.classList.toggle("selected",active);
    p.card.querySelector(".plot-tab").setAttribute("aria-pressed",String(active));
    p.card.querySelector(".plot-close").hidden=!active || plots.length===1;
    for (const field of p.card.querySelectorAll("[data-field]")) {
      if (active) field.id=field.dataset.field;
      else field.removeAttribute("id");
    }
  }
}

function movePlot(plot,index) {
  const from=plots.indexOf(plot);
  if (index<0 || index>=plots.length || from===index) return;
  plots.splice(from,1);
  plots.splice(index,0,plot);
  stack.insertBefore(plot.card,plots[index+1]?.card ?? null);
  plot.card.querySelector(".plot-tab").focus({preventScroll:true});
  plot.card.scrollIntoView({block:"nearest"});
}

function createPlotCard(plot) {
  const card=plot.card=$("plot-template").content.firstElementChild.cloneNode(true);
  const tab=card.querySelector(".plot-tab");
  tab.textContent="Plot"+plot.id;
  tab.title="上下拖曳排序，或按 Alt ＋ ↑ / ↓";
  tab.draggable=true;
  tab.onkeydown=e=>{
    if (!e.altKey || !["ArrowUp","ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    movePlot(plot,plots.indexOf(plot)+(e.key==="ArrowUp"?-1:1));
  };
  tab.ondragstart=e=>{
    draggedPlot=plot;
    e.dataTransfer.setData("text/plain",tab.textContent);
    e.dataTransfer.effectAllowed="move";
  };
  const clear=()=>card.classList.remove("before","after");
  tab.ondragend=()=>{draggedPlot=null;plots.forEach(p=>p.card.classList.remove("before","after"));};
  const below=e=>e.clientY>card.getBoundingClientRect().top+card.offsetHeight/2;
  card.ondragover=e=>{
    if (!draggedPlot || draggedPlot===plot) return;
    e.preventDefault();
    clear();
    card.classList.add(below(e)?"after":"before");
  };
  card.ondragleave=clear;
  card.ondrop=e=>{
    clear();
    if (!draggedPlot) return;
    e.preventDefault();
    const i=plots.indexOf(plot), from=plots.indexOf(draggedPlot);
    movePlot(draggedPlot,i+Number(below(e))-Number(from<i));
    draggedPlot=null;
  };
  const close=card.querySelector(".plot-close");
  close.title="移除 "+tab.textContent;
  close.setAttribute("aria-label",close.title);
  close.onclick=()=>{
    if (plot.y.size && !confirm("移除 "+tab.textContent+"？模擬資料和其他圖表會保留。")) return;
    const i=plots.indexOf(plot);
    plots.splice(i,1);
    card.remove();
    activatePlot(plots[Math.min(i,plots.length-1)]);
    revealPlot();
  };
  card.addEventListener("click",()=>activatePlot(plot),true);
  card.addEventListener("change",()=>activatePlot(plot),true);
  const field=name=>card.querySelector('[data-field="'+name+'"]');
  bindPlotControls(field);
  stack.append(card);
}

function renderPlotTabs() {
  stack.replaceChildren();
  $("add-plot").disabled=!simulationResult;
  for (const plot of plots) createPlotCard(plot);
  markActivePlot();
}

function revealPlot() {
  currentPlot.card?.scrollIntoView({block:"nearest"});
}
$("add-plot").onclick=()=>{
  const plot=newPlot(nextPlot++,simulationResult.timeIndex);
  plots.push(plot);
  createPlotCard(plot);
  activatePlot(plot);
  drawSelectedVariables();
  revealPlot();
};
renderPlotTabs();
function axisLabel(index) {
  const name = simulationResult.names[index];
  if (index === simulationResult.timeIndex) return "時間 (s)";
  const unit = variableQuantity(name)?.unit || simulationResult.units.get(name);
  return unit ? name+" ("+unit+")" : name;
}

function syncAxes() {
  const ready = !!simulationResult;
  const empty = $("plot-empty");
  empty.querySelector("strong").textContent = ready ? "選擇 Y 軸變數" : "尚無繪圖資料";
  empty.querySelector("p").textContent = ready ? "請在右側變數工作區展開元件，勾選要繪製的變數。" : "模擬完成後，即可自訂 X、Y 軸。";
  const y = [...currentPlot.y];
  const yLabel = y.length ? axisLabel(y[0])+(y.length>1 ? " 等 "+y.length+" 項" : "") : "選擇變數";
  for (const [id,label] of [["plot-x",ready ? axisLabel(currentPlot.x) : "時間 (s)"],["plot-y",yLabel]]) {
    $(id).disabled = !ready;
    $(id).querySelector("span").textContent = label;
    $(id).title = label;
  }
  $("plot-swap").disabled = !ready || y.length!==1 || currentPlot.x===y[0];
  $("plot-swap").title = y.length===1 ? "交換 X 軸與 Y 軸" : "選取一個 Y 軸變數即可交換";
}

function selectAxis(x) {
  editingX=x;
  syncVariableSelection();
  if (x) {
    const wrap=$("workspace-table-wrap");
    const row=wrap.querySelector(".workspace-check:checked")?.closest("tr");
    if (row?.hidden) expandGroup(variableGroups.get(row.dataset.group),true);
    if (row) wrap.scrollTop+=row.getBoundingClientRect().top-wrap.getBoundingClientRect().top-wrap.clientHeight/2;
  }
}

function bindPlotControls(field) {
  field("plot-x").onclick=()=>selectAxis(true);
  field("plot-y").onclick=()=>selectAxis(false);
  field("plot-swap").onclick=()=>{
    const y=[...currentPlot.y][0];
    currentPlot.y=new Set([currentPlot.x]);
    currentPlot.x=y;
    syncVariableSelection();
    drawSelectedVariables();
  };
}

// Both coordinates use the same output row, including repeated event times.
// Playback always advances in simulation time, even when X reverses direction.
function sampleBounds(values, mask) {
  let min=Infinity, max=-Infinity;
  for (let i=0;i<values.length;i++) {
    if (mask?.[i]) continue;
    const value=values[i];
    min=Math.min(min,value);
    max=Math.max(max,value);
  }
  return {min,max};
}

function axisTicks(values) {
  for (let precision=5; precision<=17; precision++) {
    const labels=values.map(value=>Number(value.toPrecision(precision)).toString());
    if (new Set(labels).size===values.length || precision===17) return labels;
  }
}

function drawPlot(result, times, horizontal) {
  const svg = $("plot");
  svg.replaceChildren();
  const isTime=currentPlot.x===simulationResult.timeIndex;
  const hover = $("plot-hover");
  hover.hidden = true;
  svg.onpointerleave = () => { hover.hidden = true; };
  const minX=Number.isFinite(horizontal.min) ? horizontal.min : 0;
  const maxX=Number.isFinite(horizontal.max) ? horizontal.max : 1;
  const padX=minX===maxX ? Math.max(Math.abs(minX)*0.05,1) : 0;
  const left=minX-padX, right=maxX+padX;
  const visible = result.filter(series => Number.isFinite(series.min));
  const minV = visible.length ? Math.min(...visible.map(series => series.min)) : 0;
  const maxV = visible.length ? Math.max(...visible.map(series => series.max)) : 1;
  const padding = minV === maxV ? Math.max(Math.abs(minV) * 0.05, 1) : 0;
  const bottomV = minV - padding, topV = maxV + padding;
  const spanV = topV - bottomV;
  $("plot-y-ticks").replaceChildren();
  const tickValues = Array.from({length: 5}, (_, i) => topV - i * spanV / 4);
  const tickLabels=axisTicks(tickValues);
  for (let i = 0; i <= 4; i++) {
    const y = 10 + i * 42.5;
    const tick = document.createElement("span");
    tick.style.top = `${y / 190 * 100}%`;
    tick.textContent = tickLabels[i];
    $("plot-y-ticks").append(tick);
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("x1", "0"); line.setAttribute("x2", "600");
    line.setAttribute("y1", String(y)); line.setAttribute("y2", String(y));
    line.setAttribute("stroke", "#eef1f6"); svg.append(line);
  }
  $("plot-label").replaceChildren();
  const x = value => (value-left)/(right-left)*590+5;
  const y = v => 180 - (v - bottomV) / spanV * 170;
  const xs = Array.from(horizontal.values,x);
  const curves = result.map((series, index) => {
    const line = document.createElementNS(svg.namespaceURI, series.mask ? "path" : "polyline");
    line.setAttribute("fill","none");
    line.setAttribute("vector-effect","non-scaling-stroke");
    const marker=document.createElementNS(svg.namespaceURI,"circle");
    const legend=document.createElement("span");
    legend.className="plot-series";
    legend.setAttribute("role","listitem");
    const reading=document.createElement("strong");
    reading.className="plot-reading";
    const picker=document.createElement("button");
    picker.type="button";
    picker.className="plot-style-picker";
    picker.setAttribute("aria-label","設定 "+series.name+" 顏色、線型及粗細");
    picker.setAttribute("aria-controls","curve-editor");
    picker.setAttribute("aria-haspopup","dialog");
    const swatch=document.createElement("span");
    swatch.className="plot-series-swatch";
    picker.append(swatch);
    function applyAppearance() {
      const [label,dash]=lineStyles.get(series.style);
      line.setAttribute("stroke",series.color);
      line.setAttribute("stroke-width",series.width);
      line.setAttribute("stroke-linecap",series.style==="dot" ? "round" : "butt");
      if (dash) line.setAttribute("stroke-dasharray",series.style==="dot" ? "1 "+Math.max(5,series.width+2) : dash);
      else line.removeAttribute("stroke-dasharray");
      marker.setAttribute("fill",series.color);
      marker.setAttribute("r",Math.max(3,series.width/2+1));
      swatch.style.backgroundColor=series.color;
      swatch.style.height=series.width+"px";
      swatch.dataset.style=series.style;
      picker.title=series.name+" · "+label+" · "+series.width+" px（點選設定）";
      // Keep solid lines behind coincident broken strokes.
      const firstDashed=svg.querySelector("polyline[stroke-dasharray],path[stroke-dasharray]");
      if (!dash && firstDashed) svg.insertBefore(line,firstDashed);
      else if (!line.parentNode || (dash && line.matches(":has(~ polyline:not([stroke-dasharray]), ~ path:not([stroke-dasharray]))"))) svg.append(line);
    }
    applyAppearance();
    svg.append(marker);
    picker.onclick=()=>openCurveEditor(picker,series,applyAppearance);
    legend.append(picker, document.createTextNode(series.name), reading);
    $("plot-label").append(legend);
    const ys = Array.from(series.values,y);
    const points = ys.map((v,i)=>{
      if (series.mask?.[i]) return "";
      const point=xs[i]+","+v;
      const start = !i || series.mask?.[i-1];
      let edge="";
      if (!start && (horizontal.step || series.step)) {
        const px=horizontal.step ? xs[i-1] : xs[i];
        const py=series.step ? ys[i-1] : ys[i];
        if (px!==xs[i-1] || py!==ys[i-1]) edge=px+","+py+" ";
      }
      return (series.mask ? start ? "M" : "L" : "")+edge+point;
    });
    return {line, marker, ys, points, reading, entry:series.entry, step:series.step, mask:series.mask};
  });
  let shown=0;
  svg.onpointermove=event=>{
    const rect=svg.getBoundingClientRect();
    const px=event.clientX-rect.left, py=event.clientY-rect.top;
    const sx=rect.width/600, sy=rect.height/190;
    let closest=24**2, text="";
    for (const [k,curve] of curves.entries()) {
      for (let i=shown-1;i>=0;i--) {
        if (curve.mask?.[i]) continue;
        const dx=xs[i]*sx-px;
        if (dx*dx>=closest) continue;
        const distance=dx*dx+(curve.ys[i]*sy-py)**2;
        if (distance>=closest) continue;
        closest=distance;
        text=horizontal.label+" = "+Number(horizontal.values[i].toPrecision(7))+" · "+
          result[k].variable+" = "+Number(result[k].values[i].toPrecision(7))+
          (isTime ? "" : " · t = "+Number(times[i].toPrecision(7))+" s");
      }
    }
    if (isTime) {
      const t=left+(px/sx-5)/590*(right-left);
      const next=times.findIndex(time=>time>t);
      const i=next<0 ? times.length-1 : next-1;
      const stopped=result.filter(s=>s.mask && (s.mask[i] || (t>times[i] && s.mask[next])));
      if (t>=times[0] && t<=replayTime && stopped.length) text=stopped.map(s=>s.variable).join("、")+" 停流，端口溫度與衍生溫差不具代表性。";
    }
    hover.textContent=text;
    hover.hidden=!text;
  };
  currentPlot.progress = () => {
    hover.hidden=true;
    const {low,last,ratio,atCursor}=replayCursor(times);
    shown=low;
    const cx=atCursor(xs,horizontal.step);
    for (const curve of curves) {
      const {line,marker,ys,points,mask}=curve;
      if (curve.count!==low) {
        curve.count=low;
        curve.prefix=points.slice(0,low).join(" ");
      }
      const stopped=mask && (mask[last] || (ratio>0 && mask[low]));
      const cy=atCursor(ys,curve.step);
      const extra=stopped || low===times.length || (mask && !ratio) ? "" : (mask ? " L" : " ")+cx+","+cy;
      line.setAttribute(mask ? "d" : "points",curve.prefix+extra);
      marker.style.display=stopped ? "none" : "";
      marker.setAttribute("cx",cx);
      marker.setAttribute("cy",cy);
      const {reading,entry}=curve;
      if (reading.textContent!==entry.display) {
        reading.textContent=entry.display;
        reading.classList.toggle("stopped",entry.value===null);
      }
    }
  };
  currentPlot.progress();
  svg.setAttribute("aria-label",result.map(s=>s.variable).join("、")+" 對 "+horizontal.label+" 折線圖");
  $("plot-range").replaceChildren();
  const horizontalTicks=Array.from({length:5},(_,i)=>left+(right-left)*i/4);
  const labels=axisTicks(horizontalTicks);
  for (const text of labels) {
    const tick=document.createElement("span");
    tick.textContent=text;
    $("plot-range").append(tick);
  }
  $("plot-x-caption").textContent=horizontal.label;
  $("plot-empty").hidden = true; $("plot-area").hidden = false;
}

function showVariable(index, openPlotting = true) {
  if (!simulationResult) return;
  if (editingX) currentPlot.x=index;
  else if (currentPlot.y.has(index)) currentPlot.y.delete(index);
  else currentPlot.y.add(index);
  syncVariableSelection();
  drawSelectedVariables();
  if (openPlotting) activateTab("tab-plotting", primaryTabs);
}

function syncVariableSelection() {
  $("plot-x").setAttribute("aria-pressed",String(editingX));
  $("plot-y").setAttribute("aria-pressed",String(!editingX));
  $("workspace-axis").hidden=false;
  $("workspace-axis").textContent="Plot"+currentPlot.id+(editingX ? " · X 軸（單選）" : " · Y 軸（可複選）");
  // Related outputs often repeat at the same offset in the palette.
  // Keep explicit color choices and separate automatic colors where possible.
  const used=new Set();
  for (const i of currentPlot.y) {
    if (currentPlot.custom.has(simulationResult.names[i])) used.add(plotColor(i));
  }
  for (const i of currentPlot.y) {
    if (currentPlot.custom.has(simulationResult.names[i])) continue;
    let color=plotColor(i);
    if (used.has(color)) {
      color=curvePalette.find(c=>!used.has(c)) || color;
      currentPlot.colors.set(i,color);
    }
    used.add(color);
  }
  const usedStyles=new Set([...currentPlot.y].map(i=>currentPlot.styles.get(simulationResult.names[i])));
  for (const i of currentPlot.y) {
    const name=simulationResult.names[i];
    if (currentPlot.styles.has(name)) continue;
    const keys=[...lineStyles.keys()];
    const key=keys.find(k=>!usedStyles.has(k)) || keys[currentPlot.styles.size%keys.length];
    currentPlot.styles.set(name,key);
    usedStyles.add(key);
  }
  document.querySelectorAll(".workspace-variable").forEach(button => {
    const index=Number(button.dataset.index);
    const selected=editingX ? currentPlot.x===index : currentPlot.y.has(index);
    const check=button.parentElement.querySelector(".workspace-check");
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
    button.title = editingX ? "設為 X 軸："+simulationResult.names[index] : `${selected ? "隱藏" : "顯示"} ${simulationResult.names[Number(button.dataset.index)]} 曲線`;
    check.setAttribute("aria-label",button.title);
    check.checked=selected;
  });
  const all = $("select-all-variables");
  for (const group of variableGroups.values()) {
    const selected=group.rows.filter(row=>editingX ? Number(row.dataset.variableRow)===currentPlot.x : currentPlot.y.has(Number(row.dataset.variableRow))).length;
    group.count.textContent=selected ? selected+" / "+group.rows.length : String(group.rows.length);
    group.count.classList.toggle("active",selected>0);
  }
  const count = simulationResult.names.length, checked = currentPlot.y.size;
  all.hidden=editingX;
  all.disabled = editingX || count === 0;
  all.checked = count > 0 && checked === count;
  all.indeterminate = checked > 0 && checked < count;
}

$("select-all-variables").addEventListener("change", event => {
  for (const row of $("workspace-variables").querySelectorAll("[data-variable-row]")) {
    const index = Number(row.dataset.variableRow);
    if (event.target.checked) currentPlot.y.add(index);
    else currentPlot.y.delete(index);
  }
  syncVariableSelection();
  drawSelectedVariables();
});

function drawSelectedVariables() {
  syncAxes();
  $("plot-hover").hidden=true;
  currentPlot.progress = null;
  if (!simulationResult || currentPlot.y.size === 0) {
    $("plot-label").replaceChildren();
    $("plot").replaceChildren();
    $("plot").onpointermove=null;
    $("plot-empty").hidden = false;
    $("plot-area").hidden = true;
    return;
  }
  const {columns,names,timeIndex,steps,stopped}=simulationResult;
  const xMask=stopped.get(currentPlot.x)?.mask;
  const horizontal={values:columns[currentPlot.x],label:axisLabel(currentPlot.x),step:steps?.has(names[currentPlot.x]),
    ...sampleBounds(columns[currentPlot.x],xMask)};
  const series = [...currentPlot.y].map(index => {
    const values=columns[index], yMask=stopped.get(index)?.mask;
    const mask=xMask && yMask ? xMask.map((v,i)=>v || yMask[i]) : xMask || yMask;
    return {index,values,mask,name:names[index],width:currentPlot.widths.get(names[index]) ?? 2.5,style:currentPlot.styles.get(names[index]) || "solid",entry:workspaceValues[index],variable:axisLabel(index),color:plotColor(index),
      step:steps?.has(names[index]),...sampleBounds(values,mask)};
  });
  drawPlot(series, columns[timeIndex], horizontal);
}

function replayRate(span, mode) {
  if (mode !== "auto") return Number(mode);
  if (span <= 0) return 1;
  const seconds = Math.max(12, Math.min(25, span));
  return span / seconds;
}

function updateAutoSpeedLabel() {
  const times = simulationResult?.columns[simulationResult.timeIndex];
  const span = times ? times.at(-1) - times[0] : 0;
  const option = $("replay-speed").querySelector('option[value="auto"]');
  option.textContent = span > 0
    ? "自動（" + Number(replayRate(span, "auto").toPrecision(6)) + " 倍）"
    : "自動";
}

function updateReplayControls() {
  const available = !!simulationResult;
  $("replay-play").disabled = !available || replayFrame !== null;
  $("replay-pause").disabled = !available || replayFrame === null;
  $("replay-speed").disabled = !available;
  $("replay-progress").disabled = !available;
  if (!available) {
    $("replay-progress").value = "0";
    $("replay-time").textContent = "尚無資料";
    return;
  }
  const times = simulationResult.columns[simulationResult.timeIndex];
  const first = times[0], last = times.at(-1), span = last - first;
  $("replay-progress").value = String(span ? Math.round((replayTime - first) / span * 10000) : 0);
  $("replay-time").textContent = `${Number(replayTime.toPrecision(6))} / ${Number(last.toPrecision(6))} 秒`;
}

function pauseReplay() {
  if (replayFrame !== null) cancelAnimationFrame(replayFrame);
  replayFrame = null;
  replayLastFrame = null;
  updateReplayControls();
}

// Use the last sample at an event timestamp, just like the plotted marker.
function replayCursor(times) {
  let low = 0, high = times.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (times[mid] <= replayTime) low = mid + 1;
    else high = mid;
  }
  const last = Math.max(0, low - 1);
  const ratio = low < times.length ? (replayTime - times[last]) / (times[low] - times[last]) : 0;
  const atCursor=(values,step)=>ratio && !step ? values[last]+ratio*(values[low]-values[last]) : values[last];
  return {low,last,ratio,atCursor};
}

let workspaceValues = [];
function updateWorkspaceValues() {
  const {columns,timeIndex}=simulationResult;
  const {low,last,ratio,atCursor}=replayCursor(columns[timeIndex]);
  for (const entry of workspaceValues) {
    const {cell,values,step,stop}=entry;
    const stopped=!!stop && (stop.mask[last] || (ratio>0 && stop.mask[low]));
    const value=stopped ? null : atCursor(values,step);
    if (entry.value===value) continue;
    entry.value=value;
    const text=stopped ? "停流" : String(Number(value.toPrecision(7)));
    entry.display=stopped || !entry.unit ? text : text+" "+entry.unit;
    if (cell.textContent!==text) cell.textContent=text;
    cell.classList.toggle("stopped",!!stopped);
    cell.title=stopped ? stop.rate+" 接近零，無有效讀值" : String(value);
  }
}

function redrawReplay() {
  updateWorkspaceValues();
  updateReplayControls();
  if (replayFrame===null && variableSort?.field==="value") sortWorkspace();
  for (const plot of plots) plot.progress?.();
}

$("replay-play").addEventListener("click", () => {
  if (!simulationResult || replayFrame !== null) return;
  const times = simulationResult.columns[simulationResult.timeIndex];
  const first = times[0], last = times.at(-1);
  if (replayTime >= last) replayTime = first;
  replayLastFrame = null;
  const tick = timestamp => {
    if (replayLastFrame !== null) {
      replayTime = Math.min(last, replayTime + (timestamp - replayLastFrame) / 1000 * replayRate(last - first, $("replay-speed").value));
    }
    replayLastFrame = timestamp;
    if (replayTime >= last) {
      replayFrame = null;
      replayLastFrame = null;
      redrawReplay();
      return;
    }
    replayFrame = requestAnimationFrame(tick);
    redrawReplay();
  };
  replayFrame = requestAnimationFrame(tick);
  redrawReplay();
});
$("replay-pause").addEventListener("click", () => {
  pauseReplay();
  if (variableSort?.field==="value") sortWorkspace();
});
$("replay-progress").addEventListener("input", event => {
  if (!simulationResult) return;
  const times = simulationResult.columns[simulationResult.timeIndex];
  replayTime = times[0] + (times.at(-1) - times[0]) * Number(event.target.value) / 10000;
  replayLastFrame = null;
  redrawReplay();
});
$("replay-speed").addEventListener("change", () => { replayLastFrame = null; });

function showResults(raw, saved = null) {
  const result = ResultView.prepare(raw, model);
  simulationResult = result;
  updateAutoSpeedLabel();
  restorePlots(saved?.plots);
  $("solver-messages").textContent = raw.diagnostics || "";
  $("alias-help").hidden = !/alias (?:set|variables)|aliasConflicts/i.test(raw.diagnostics || "");
  $("solver-diagnostics").open = saved?.diagnostics ?? false;
  $("solver-diagnostics").hidden = !raw.diagnostics;
  $("result-notes").textContent = "數值隨重播進度更新。" +
    (result.stopped.size ? "端口流率絕對值 ≤ 10⁻⁸ kg/s 時標為停流，曲線留空。" : "") +
    (result.sources.size ? "標記可查看欄位來源。" : "");
  if (model.tutorial==="ChillerPlant.Guideline36.ClosedLoop") $("result-notes").textContent += plantDemandNote(raw);
  $("workspace-table-wrap").scrollTop = 0;
  workspaceValues = [];
  replayTime = saved?.time ?? result.columns[result.timeIndex].at(-1);
  updateReplayControls();
  const body = $("workspace-variables");
  body.replaceChildren();
  result.names.forEach((name, index) => {
    const row = document.createElement("tr"), nameCell = document.createElement("td"), valueCell = document.createElement("td");
    row.dataset.variableRow = String(index);
    const button = document.createElement("button");
    button.type = "button"; button.className = "workspace-variable"; button.dataset.index = String(index);
    button.textContent = name; button.title = `繪製 ${name}`; button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => showVariable(index));
    const controls = document.createElement("div");
    controls.className = "workspace-name";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox"; checkbox.className = "workspace-check";
    checkbox.dataset.variableIndex = String(index);
    checkbox.setAttribute("aria-label", `顯示 ${name} 曲線`);
    checkbox.addEventListener("change", () => {
      if (editingX || checkbox.checked !== currentPlot.y.has(index)) showVariable(index, false);
    });
    controls.append(checkbox, button);
    const source = result.sources.get(name);
    if (source) {
      const tag = document.createElement("span");
      tag.className = "result-source";
      tag.textContent = index >= raw.names.length ? "補充" : "原始";
      tag.title = source;
      tag.setAttribute("aria-label",source);
      controls.append(tag);
    }
    nameCell.append(controls);
    const stop = result.stopped.get(index);
    workspaceValues[index]={cell:valueCell,values:result.columns[index],step:result.steps?.has(name),stop};
    const unitCell = document.createElement("td");
    const extraUnit = result.units.get(name);
    const metadata = variableQuantity(name) || (extraUnit ? {unit:extraUnit,
      quantity:extraUnit === "kg/m³" ? "密度" : quantityByUnit.get(extraUnit) || extraUnit} : null);
    workspaceValues[index].unit=metadata?.unit;
    unitCell.textContent = metadata ? metadata.unit : "—";
    unitCell.title = metadata ? metadata.quantity + "（" + metadata.unit + "）" : "未知單位";
    const descriptionCell = document.createElement("td");
    descriptionCell.textContent = resultDescription(name,metadata);
    row.append(nameCell, valueCell, unitCell, descriptionCell); body.append(row);
  });
  $("workspace-count").textContent = String(result.names.length);
  $("workspace-empty").hidden = true;
  document.querySelectorAll(".workspace-sort").forEach(button => { button.disabled = false; });
  if (result.order) {
    const rows = [...body.rows];
    body.append(...result.order.map(i => rows[i]));
    if (result.order.length !== rows.length) {
      const included = new Set(result.order);
      body.append(...rows.filter((_,i) => !included.has(i)));
      $("result-notes").textContent += "網頁獨有欄位列於最後。";
    }
  }
  buildVariableGroups(body,saved?.expanded);
  updateWorkspaceValues();
  sortWorkspace();
  if (saved) {
    const selected=currentPlot;
    for (const plot of plots) {
      if (plot===selected) continue;
      activatePlot(plot);
      drawSelectedVariables();
    }
    activatePlot(selected);
    revealPlot();
  }
  syncVariableSelection();
  drawSelectedVariables();
  updateReplayControls();
  $("result-state").textContent = "模擬完成";
}

// Group by the outer component. Keep the original column index for all selections.
let variableGroups=new Map();

function expandGroup(group,open) {
  group.toggle.setAttribute("aria-expanded",String(open));
  for (const row of group.rows) row.hidden=!open;
}

function revealExpandedGroup(group) {
  const wrap=$("workspace-table-wrap");
  const panel=$("inspector-panel");
  const top=wrap.getBoundingClientRect().top;
  const bottom=Math.min(innerHeight,panel.getBoundingClientRect().bottom);
  const available=bottom-top-$("workspace-height-resizer").offsetHeight-12;
  const height=Math.min(available,wrap.scrollHeight+wrap.offsetHeight-wrap.clientHeight);
  if (height>wrap.offsetHeight) resizeWorkspaceHeight(height);

  // Keep the group heading below the sticky time row, even for very long groups.
  const bounds=wrap.getBoundingClientRect();
  const pinned=wrap.querySelector(".workspace-time").getBoundingClientRect().bottom;
  const start=group.header.getBoundingClientRect().top;
  const end=group.rows.at(-1).getBoundingClientRect().bottom;
  const overflow=end-Math.min(bottom,bounds.top+wrap.clientTop+wrap.clientHeight);
  const delta=Math.min(start-pinned,Math.max(0,overflow));
  if (delta) wrap.scrollTop+=Math.ceil(delta);
}

function buildVariableGroups(body,expanded) {
  variableGroups=new Map();
  const types=new Map(model.components.map(c=>[c.id,definitions[c.type]?.name]));
  const opened=new Set(expanded);
  for (const row of body.rows) {
    const index=Number(row.dataset.variableRow);
    if (index===simulationResult.timeIndex) {
      row.classList.add("workspace-time");
      continue;
    }
    const name=simulationResult.names[index];
    const path=name.replace(/^der\((.+)\)$/,"$1");
    const dot=path.indexOf(".");
    if (dot<1) continue;
    const id=path.slice(0,dot);
    if (!variableGroups.has(id)) {
      const header=document.createElement("tr");
      header.className="workspace-group";
      const cell=header.insertCell();
      cell.colSpan=4;
      const toggle=document.createElement("button");
      toggle.type="button";
      const detail=document.createElement("span"), count=document.createElement("span");
      detail.textContent=types.get(id)||"";
      toggle.append(document.createTextNode(id),detail,count);
      cell.append(toggle);
      const group={header,toggle,count,rows:[]};
      toggle.onclick=()=>{
        const open=toggle.getAttribute("aria-expanded")!=="true";
        expandGroup(group,open);
        if (open) revealExpandedGroup(group);
      };
      variableGroups.set(id,group);
    }
    row.dataset.group=id;
    const leaf=path.slice(dot+1);
    row.querySelector(".workspace-variable").textContent=path===name ? leaf : "der("+leaf+")";
    variableGroups.get(id).rows.push(row);
  }
  for (const [id,group] of variableGroups) expandGroup(group,opened.has(id));
}

function placeVariableRows(body,rows) {
  const output=[], seen=new Set();
  for (const row of rows) {
    if (row.classList.contains("workspace-time")) {
      output.unshift(row);
      continue;
    }
    const group=variableGroups.get(row.dataset.group);
    if (!group) { output.push(row); continue; }
    if (!seen.has(group)) {
      seen.add(group);
      group.rows=[];
      output.push(group);
    }
    group.rows.push(row);
  }
  body.replaceChildren(...output.flatMap(item=>seen.has(item) ? [item.header,...item.rows] : item));
}

function sortWorkspace() {
  const body = $("workspace-variables");
  document.querySelectorAll(".workspace-sort").forEach(button => {
    const active = variableSort?.field === button.dataset.sort;
    button.querySelector("span").textContent = active ? (variableSort.direction === 1 ? "▲" : "▼") : "↕";
    if (active) button.closest("th").setAttribute("aria-sort", variableSort.direction === 1 ? "ascending" : "descending");
    else button.closest("th").removeAttribute("aria-sort");
  });
  if (!simulationResult) return;
  const rows = [...body.querySelectorAll("[data-variable-row]")];
  if (!variableSort) return placeVariableRows(body,rows);
  const {field, direction} = variableSort;
  const collator = new Intl.Collator(undefined, {sensitivity:"base"});
  rows.sort((a, b) => {
    const ai = Number(a.dataset.variableRow), bi = Number(b.dataset.variableRow);
    const av = field === "name" ? simulationResult.names[ai] :
      field === "description" ? a.cells[3].textContent : field === "unit" ? a.cells[2].textContent : workspaceValues[ai].value;
    const bv = field === "name" ? simulationResult.names[bi] :
      field === "description" ? b.cells[3].textContent : field === "unit" ? b.cells[2].textContent : workspaceValues[bi].value;
    if (field==="value" && (av===null || bv===null) && av!==bv) return av===null ? 1 : -1;
    if ((field === "unit" || field === "description") && (av === "—" || bv === "—") && av !== bv) return av === "—" ? 1 : -1;
    const comparison = field === "value" ? av - bv : collator.compare(av, bv);
    return comparison * direction || ai - bi;
  });
  placeVariableRows(body,rows);
}

document.querySelectorAll(".workspace-sort").forEach(button => button.addEventListener("click", () => {
  const field = button.dataset.sort;
  variableSort = {field, direction: variableSort?.field === field ? -variableSort.direction : 1};
  sortWorkspace();
}));

function resizeWorkspaceColumns(boundary, delta) {
  const columns = [$("workspace-name-column"), $("workspace-value-column"), $("workspace-unit-column"), $("workspace-description-column")];
  if (!Number.isInteger(boundary) || boundary < 0 || boundary >= columns.length - 1) return;
  const minimums = [96, 48, 44, 60];
  const leftWidth = columns[boundary].getBoundingClientRect().width;
  const rightWidth = columns[boundary + 1].getBoundingClientRect().width;
  if (leftWidth === 0 || rightWidth === 0) return;
  const change = Math.max(minimums[boundary] - leftWidth, Math.min(delta, rightWidth - minimums[boundary + 1]));
  columns[boundary].style.width = `${leftWidth + change}px`;
  columns[boundary + 1].style.width = `${rightWidth - change}px`;
  const handle = document.querySelector(`[data-column-boundary="${boundary}"]`);
  handle.setAttribute("aria-valuenow", String(Math.round((leftWidth + change) /
    (leftWidth + rightWidth) * 100)));
}

function setupWorkspaceColumnResize() {
  const table = $("workspace-table");
  table.addEventListener("pointerdown", event => {
    const handle = event.target.closest(".workspace-column-resizer");
    if (!handle) return;
    event.preventDefault();
    const boundary = Number(handle.dataset.columnBoundary);
    const pointerId = event.pointerId;
    let lastX = event.clientX;
    handle.setPointerCapture(pointerId);
    const move = moveEvent => {
      if (moveEvent.pointerId !== pointerId) return;
      resizeWorkspaceColumns(boundary, moveEvent.clientX - lastX);
      lastX = moveEvent.clientX;
    };
    const finish = finishEvent => {
      if (finishEvent.pointerId !== pointerId) return;
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", finish);
      handle.removeEventListener("pointercancel", finish);
      if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", finish);
    handle.addEventListener("pointercancel", finish);
  });
  table.addEventListener("keydown", event => {
    const handle = event.target.closest(".workspace-column-resizer");
    if (!handle || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    const delta = event.key === "ArrowRight" ? 10 : -10;
    resizeWorkspaceColumns(Number(handle.dataset.columnBoundary), delta);
  });
}

setupWorkspaceColumnResize();

function resizeWorkspaceHeight(height) {
  const clamped = Math.max(120, Math.min(1200, height));
  $("workspace-table-wrap").style.height = `${clamped}px`;
  $("workspace-height-resizer").setAttribute("aria-valuenow", String(Math.round(clamped)));
}

const workspaceHeightResizer = $("workspace-height-resizer");
workspaceHeightResizer.addEventListener("pointerdown", event => {
  if (event.button !== 0) return;
  event.preventDefault();
  const pointerId = event.pointerId;
  const startY = event.clientY, startHeight = $("workspace-table-wrap").getBoundingClientRect().height;
  workspaceHeightResizer.setPointerCapture(pointerId);
  const move = moveEvent => {
    if (moveEvent.pointerId === pointerId) resizeWorkspaceHeight(startHeight + moveEvent.clientY - startY);
  };
  const finish = finishEvent => {
    if (finishEvent.pointerId !== pointerId) return;
    workspaceHeightResizer.removeEventListener("pointermove", move);
    workspaceHeightResizer.removeEventListener("pointerup", finish);
    workspaceHeightResizer.removeEventListener("pointercancel", finish);
    workspaceHeightResizer.removeEventListener("lostpointercapture", finish);
    if (workspaceHeightResizer.hasPointerCapture(pointerId)) workspaceHeightResizer.releasePointerCapture(pointerId);
  };
  workspaceHeightResizer.addEventListener("pointermove", move);
  workspaceHeightResizer.addEventListener("pointerup", finish);
  workspaceHeightResizer.addEventListener("pointercancel", finish);
  workspaceHeightResizer.addEventListener("lostpointercapture", finish);
});
workspaceHeightResizer.addEventListener("keydown", event => {
  if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  const height = $("workspace-table-wrap").getBoundingClientRect().height;
  resizeWorkspaceHeight(event.key === "Home" ? 120 : event.key === "End" ? 1200 :
    height + (event.key === "ArrowDown" ? 20 : -20));
});

const panelWidths = new Map();
function resizeSidebar(delta) {
  const layout = document.querySelector(".layout");
  const sidebar = $("library-panel");
  const resizer = $("sidebar-resizer");
  const inspector = $("inspector-panel");
  const inspectorResizer = $("inspector-resizer");
  const currentWidth = sidebar.getBoundingClientRect().width;
  if (currentWidth === 0 || resizer.getBoundingClientRect().width === 0) return;
  const maxWidth = Math.max(180, Math.min(360,
    layout.clientWidth - inspector.getBoundingClientRect().width -
      inspectorResizer.getBoundingClientRect().width - resizer.getBoundingClientRect().width - 280));
  const width = Math.max(180, Math.min(maxWidth, currentWidth + delta));
  if (delta) panelWidths.set("--sidebar-width",width);
  layout.style.setProperty("--sidebar-width", `${width}px`);
  resizer.setAttribute("aria-valuemax", String(Math.round(maxWidth)));
  resizer.setAttribute("aria-valuenow", String(Math.round(width)));
  const maxInspectorWidth = Math.max(180, Math.min(480,
    layout.clientWidth - width - resizer.getBoundingClientRect().width -
      inspectorResizer.getBoundingClientRect().width - 280));
  inspectorResizer.setAttribute("aria-valuemax", String(Math.round(maxInspectorWidth)));
}

function setupSidebarResize() {
  const resizer = $("sidebar-resizer");
  resizer.addEventListener("pointerdown", event => {
    event.preventDefault();
    const pointerId = event.pointerId;
    let lastX = event.clientX;
    resizer.setPointerCapture(pointerId);
    const move = moveEvent => {
      if (moveEvent.pointerId !== pointerId) return;
      resizeSidebar(moveEvent.clientX - lastX);
      lastX = moveEvent.clientX;
    };
    const finish = finishEvent => {
      if (finishEvent.pointerId !== pointerId) return;
      resizer.removeEventListener("pointermove", move);
      resizer.removeEventListener("pointerup", finish);
      resizer.removeEventListener("pointercancel", finish);
      if (resizer.hasPointerCapture(pointerId)) resizer.releasePointerCapture(pointerId);
    };
    resizer.addEventListener("pointermove", move);
    resizer.addEventListener("pointerup", finish);
    resizer.addEventListener("pointercancel", finish);
  });
  resizer.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "Home") resizeSidebar(-10000);
    else if (event.key === "End") resizeSidebar(10000);
    else resizeSidebar(event.key === "ArrowRight" ? 16 : -16);
  });
}

setupSidebarResize();
resizeSidebar(0);

function resizeInspector(delta) {
  const layout = document.querySelector(".layout");
  const inspector = $("inspector-panel");
  const resizer = $("inspector-resizer");
  const leftSidebar = $("library-panel");
  const sidebarResizer = $("sidebar-resizer");
  const currentWidth = inspector.getBoundingClientRect().width;
  if (currentWidth === 0 || resizer.getBoundingClientRect().width === 0) return;
  const maxWidth = Math.max(180, Math.min(480,
    layout.clientWidth - leftSidebar.getBoundingClientRect().width -
      sidebarResizer.getBoundingClientRect().width - resizer.getBoundingClientRect().width - 280));
  const width = Math.max(180, Math.min(maxWidth, currentWidth + delta));
  if (delta) panelWidths.set("--inspector-width",width);
  layout.style.setProperty("--inspector-width", `${width}px`);
  resizer.setAttribute("aria-valuemax", String(Math.round(maxWidth)));
  resizer.setAttribute("aria-valuenow", String(Math.round(width)));
  const maxSidebarWidth = Math.max(180, Math.min(360,
    layout.clientWidth - width - sidebarResizer.getBoundingClientRect().width -
      resizer.getBoundingClientRect().width - 280));
  sidebarResizer.setAttribute("aria-valuemax", String(Math.round(maxSidebarWidth)));
}

function setupInspectorResize() {
  const resizer = $("inspector-resizer");
  resizer.addEventListener("pointerdown", event => {
    event.preventDefault();
    const pointerId = event.pointerId;
    let lastX = event.clientX;
    resizer.setPointerCapture(pointerId);
    const move = moveEvent => {
      if (moveEvent.pointerId !== pointerId) return;
      resizeInspector(lastX - moveEvent.clientX);
      lastX = moveEvent.clientX;
    };
    const finish = finishEvent => {
      if (finishEvent.pointerId !== pointerId) return;
      resizer.removeEventListener("pointermove", move);
      resizer.removeEventListener("pointerup", finish);
      resizer.removeEventListener("pointercancel", finish);
      if (resizer.hasPointerCapture(pointerId)) resizer.releasePointerCapture(pointerId);
    };
    resizer.addEventListener("pointermove", move);
    resizer.addEventListener("pointerup", finish);
    resizer.addEventListener("pointercancel", finish);
  });
  resizer.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "Home") resizeInspector(-10000);
    else if (event.key === "End") resizeInspector(10000);
    else resizeInspector(event.key === "ArrowLeft" ? 16 : -16);
  });
}

setupInspectorResize();
resizeInspector(0);
window.addEventListener("resize", () => {
  // Reapply responsive defaults or the user's preferred width before clamping.
  const layout=$("sheet-workspace");
  for (const key of ["--sidebar-width","--inspector-width"]) {
    if (panelWidths.has(key)) layout.style.setProperty(key,panelWidths.get(key)+"px");
    else layout.style.removeProperty(key);
  }
  resizeSidebar(0);
  resizeInspector(0);
});
for (const [id, className, invert] of [
  ["toggle-component-names", "hide-component-names", true],
  ["toggle-port-names", "show-port-names", false],
  ["toggle-medium-links", "show-medium-links", false]
]) {
  const toggle = $(id);
  const update = () => $("canvas-world").classList.toggle(className, invert ? !toggle.checked : toggle.checked);
  toggle.addEventListener("change", () => { update(); drawWires(); });
  update();
}

function componentThumbnail(type) {
  const icon = symbol(type, defaultRotation(type));
  // Crop the canvas margins so the symbol fills a square library slot.
  icon.setAttribute("viewBox", "20 -4 80 80");
  return icon;
}

let previewComponent = null;
function showComponentPreview(type,inspectOnly=false) {
  $("add-preview-component").hidden=inspectOnly;
  const def = definitions[type];
  previewComponent = type;
  $("component-heading").textContent = def.name;
  $("component-class").textContent = def.modelicaClass;
  $("component-description").textContent = componentInfo[type];
  $("component-doc-link").href = `https://build.openmodelica.org/Documentation/${def.modelicaClass}.html`;
  $("component-thumbnail").replaceChildren(componentThumbnail(type));
  $("component-dialog").showModal();
}

buildComponentLibrary(definitions, (type, def) => {
  const button = document.createElement("button");
  button.className = "library-item"; button.draggable = true; button.title = def.modelicaClass;
  const icon = document.createElement("span"); icon.className = "component-icon"; icon.append(componentThumbnail(type));
  const text = document.createElement("span"), name = document.createElement("strong");
  const className = document.createElement("small");
  name.textContent = def.name;
  const origin = def.modelicaClass.startsWith("Modelica.") ? "MSL" :
    def.modelicaClass.includes(".CDL.") ? "CDL" : "";
  className.textContent = (origin ? origin+" · " : "")+def.modelicaClass.split(".").at(-1);
  text.append(name, className); button.append(icon, text);
  button.addEventListener("dragstart", event => event.dataTransfer.setData("text/plain", type));
  button.addEventListener("click", () => showComponentPreview(type));
  return button;
});
$("close-component").addEventListener("click", () => $("component-dialog").close());
$("component-dialog").addEventListener("keydown", event => event.stopPropagation());
$("add-preview-component").addEventListener("click", () => {
  const type = previewComponent;
  $("component-dialog").close();
  if (!activateTab("tab-modeling", primaryTabs)) return;
  activateTab("tab-model-view", viewTabs);
  const canvas = $("canvas"), rect = canvas.getBoundingClientRect();
  const center = canvasPoint(rect.left + canvas.clientWidth / 2, rect.top + canvas.clientHeight / 2);
  addComponent(type, center.x - 60, center.y - 36);
});
$("canvas").addEventListener("dragover", event => event.preventDefault());
$("canvas").addEventListener("drop", event => {
  event.preventDefault();
  const type = event.dataTransfer.getData("text/plain");
  if (!Object.hasOwn(definitions, type)) return;
  const point = canvasPoint(event.clientX, event.clientY);
  addComponent(type, point.x - 60, point.y - 36);
});
let panned = false;
$("canvas").addEventListener("pointerdown", event => {
  if (event.button !== 0 || event.target !== $("canvas")) return;
  if (event.shiftKey) { boxSelect(event); return; }
  const canvas = $("canvas"), startX = event.clientX, startY = event.clientY, x = view.x, y = view.y;
  panned = false;
  canvas.setPointerCapture(event.pointerId);
  canvas.classList.add("panning");
  function move(e) {
    const dx = e.clientX - startX, dy = e.clientY - startY;
    if (Math.abs(dx) + Math.abs(dy) > 2) panned = true;
    if (!panned) return;
    view.x = x + dx; view.y = y + dy;
    updateView();
  }
  function end() {
    canvas.classList.remove("panning");
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointerup", end);
    canvas.removeEventListener("pointercancel", end);
  }
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
});
$("canvas").addEventListener("wheel", event => {
  event.preventDefault();
  const rect = $("canvas").getBoundingClientRect();
  zoomAt(view.scale * Math.exp(-Math.max(-200, Math.min(200, event.deltaY)) * 0.002),
    event.clientX - rect.left, event.clientY - rect.top);
}, {passive: false});
for (const [id, factor] of [["zoom-in", 1.25], ["zoom-out", 1 / 1.25]]) {
  $(id).addEventListener("click", () => {
    const canvas = $("canvas");
    zoomAt(view.scale * factor, canvas.clientWidth / 2, canvas.clientHeight / 2);
  });
}
$("fit-view").addEventListener("click", fitView);

function layoutSnapshot() { return geometryOf(model); }
function geometryOf(data) {
  return {
    components: data.components.map(({id, type, x, y, rotation}) => ({id, type, x, y, rotation})),
    wires: structuredClone(data.wires)
  };
}

// Only model data is retained. Solver output stays outside the history.
let checkpoint=null, restoringHistory=false, checkTimer, editingField=null;
function historyState() {
  return {data:structuredClone(model), ...selectionState(), geometry:exampleLayouts.get(model),
    detached:structuredClone(disconnectedLayout())};
}
function refreshHistory() {
  $("undo").disabled=!modelUndo.length;
  $("redo").disabled=!modelRedo.length;
}
function remember(kind="edit",field=null) {
  if (restoringHistory) return;
  if (checkpoint && JSON.stringify(checkpoint.data)===JSON.stringify(model)) return;
  const after=historyState();
  if (checkpoint) {
    if (field && editingField===field && modelUndo.length) modelUndo.at(-1).after=after;
    else modelUndo.push({before:checkpoint,after,kind});
    if (modelUndo.length>50) modelUndo.shift();
    modelRedo.length=0;
  }
  editingField=field;
  checkpoint=after;
  refreshHistory();
}
function changeModelHistory(redo=false) {
  if (simulationController || document.querySelector("dialog[open]")) return;
  const source=redo ? modelRedo : modelUndo, destination=redo ? modelUndo : modelRedo;
  const entry=source.at(-1);
  if (!entry) return;
  const saved=redo ? entry.after : entry.before;
  const previous=redo ? entry.before : entry.after;
  const visual=entry.kind==="geometry" || entry.kind==="layout";
  if (visual && JSON.stringify(layoutSnapshot())!==JSON.stringify(geometryOf(previous.data))) {
    notify("畫布已變更，無法安全復原。",true);
    return;
  }
  stopLayoutAnimation();
  editingField=null;
  resetTools();
  restoringHistory=true;
  try {
    if (visual) {
      const coords=new Map(saved.data.components.map(p=>[p.id,p]));
      for (const part of model.components) {
        const p=coords.get(part.id);
        part.x=p.x; part.y=p.y;
        if (p.rotation===undefined) delete part.rotation;
        else part.rotation=p.rotation;
      }
      model.wires=structuredClone(saved.data.wires);
    } else {
      model=structuredClone(saved.data);
      inspectorDraft.clear();
      syncSimulationTime(true);
    }
    if (saved.geometry) exampleLayouts.set(model,saved.geometry);
    if (saved.detached) disconnected.set(model.wires,structuredClone(saved.detached));
    restoreSelection(saved);
    if (!$("parameters").hidden) openParameters();
    render();
    if (entry.kind==="layout" || previous.data.tutorial!==saved.data.tutorial) fitView();
    if (!visual && entry.kind!=="description") invalidate();
    source.pop();
    destination.push(entry);
    checkpoint=historyState();
    refreshHistory();
  } finally { restoringHistory=false; }
}
$("undo").onclick=()=>changeModelHistory();
$("redo").onclick=()=>changeModelHistory(true);
function scheduleCheck() {
  clearTimeout(checkTimer);
  $("issue-count").hidden=true;
  checkTimer=setTimeout(()=>{
    if (!model.components.length) return;
    const issues=CircuitEngine.checkModel(model);
    const count=issues.filter(i=>i.level!=="info").length;
    $("issue-count").textContent=count;
    $("issue-count").hidden=!count;
    $("issue-count").classList.toggle("errors",issues.some(i=>i.level==="error"));
  },400);
}

function animateLayout(oldPositions, oldWires, oldTransform) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      typeof $("canvas-world").animate !== "function") return;
  const options = {duration: 250, easing: "ease-in-out"};
  const world = $("canvas-world"), svg = $("wires");
  layoutAnimations.push(world.animate([{transform: oldTransform}, {transform: world.style.transform}], options));
  for (const node of world.querySelectorAll(".node")) {
    const old = oldPositions.get(node.dataset.componentId);
    if (!old) continue;
    const part = model.components.find(item => item.id === node.dataset.componentId);
    layoutAnimations.push(node.animate([{transform: `translate(${old.x - part.x}px, ${old.y - part.y}px)`},
      {transform: "translate(0px, 0px)"}], options));
  }
  for (const child of svg.children) layoutAnimations.push(child.animate([{opacity: 0}, {opacity: 1}], options));
  const previous = document.createElementNS("http://www.w3.org/2000/svg", "g");
  previous.style.pointerEvents = "none";
  previous.setAttribute("aria-hidden", "true");
  previous.append(...oldWires);
  svg.append(previous);
  layoutOverlay = previous;
  layoutAnimations.push(previous.animate([{opacity: 1}, {opacity: 0}], options));
  setTimeout(() => {
    previous.remove();
    if (layoutOverlay === previous) { layoutOverlay = null; layoutAnimations = []; }
  }, options.duration + 50);
}

function stopLayoutAnimation() {
  for (const animation of layoutAnimations) animation.cancel();
  layoutAnimations = [];
  if (layoutOverlay) layoutOverlay.remove();
  layoutOverlay = null;
}

$("canvas").addEventListener("pointerdown", stopLayoutAnimation, true);

function optimizeLayout() {
  if (!model.components.length) { notify("請先新增元件再優化布局。"); return; }
  const before = layoutSnapshot();
  checkpoint=historyState();
  const oldPositions = new Map(model.components.map(part => [part.id, {x: part.x, y: part.y}]));
  const oldWires = [...$("wires").querySelectorAll(":scope > .wire, :scope > .medium-link, :scope > circle")]
    .map(child => child.cloneNode(true));
  const oldTransform = getComputedStyle($("canvas-world")).transform;
  const canvas = $("canvas");
  // Labels move around wires at render time. Plan for their preferred position,
  // then fit the final layout using the actual rendered offsets.
  const sizes = nodeSizes();
  for (const {label} of Object.values(sizes)) {
    label.x = 60;
    label.y = label.height ? 78 : 72;
  }
  const layout = CircuitLayout.optimize(model.components, model.wires, sizes,
    {width: canvas.clientWidth, height: canvas.clientHeight});
  if (!layout) {
    notify("無法為此模型找到完整的自動線路；原布局及手動線路未變更。", true);
    return;
  }
  if (layout.unchanged) {
    fitView();
    notify(layout.ambiguous ? "目前無法找到更清楚的布局；請依畫布警告手動調整線路。" :
      "目前布局已整理；未找到更合適的分層與繞線方式。", layout.ambiguous);
    return;
  }
  if (layout.ambiguous) {
    notify("無法找到不重疊的正交線路；原布局及手動線路未變更，請調整元件後重試。", true);
    return;
  }
  const previous = modelUndo.at(-1);
  const geometry = JSON.stringify(before);
  const autoRouted = exampleLayouts.get(model) === geometry ||
    (previous?.kind==="layout" && JSON.stringify(geometryOf(previous.after.data))===geometry);
  if (!autoRouted && model.wires.some(wire => wire.route) &&
      !confirm("一鍵優化布局會取代手動線路位置，可使用 Ctrl+Z 復原。確定繼續？")) return;
  const {components, wires} = layout;
  const routes = layout.routes;
  const ambiguous = WireRouter.crossings(wires, routes).ambiguous;
  resetTools();
  model.components = components;
  model.wires = wires.map((wire, index) => ({...wire, route: routes[index].map(point => ({...point}))}));
  pending = null; $("wire-hint").textContent = "就緒";
  render(); fitView();
  remember("layout");
  animateLayout(oldPositions, oldWires, oldTransform);
  notify(ambiguous ? "布局已更新；部分線路重疊或交叉位置過近，請依畫布警告手動調整。" :
    "布局已更新；模型連接與模擬結果保持不變。", ambiguous);
}
$("optimize-layout").addEventListener("click", optimizeLayout);
$("canvas").addEventListener("click", event => {
  if (panned) { panned = false; return; }
  if (event.target === $("canvas")) {
    selected=null; resetTools(); render();
  }
});
function removeSelected() {
  if (wireSelection) return deleteWire();
  if (!selected) return;
  const ids=new Set(pickedWithContents().map(p=>p.id));
  if (pickedParts().some(p=>["medium","waterMedium"].includes(p.type)) &&
      [...CircuitEngine.resolveMedia(model)].some(([id,links])=>!ids.has(id) && Object.values(links).some(m=>ids.has(m)))) {
    notify("此介質仍在使用中，請先在「介質設定」改用其他介質，或移除使用它的元件。", true);
    return;
  }
  const removed = dependentWires(model.wires.map((wire, index) =>
    ids.has(wire.from.id) || ids.has(wire.to.id) ? index : -1).filter(index => index >= 0));
  const candidate = {...model, components:model.components.filter(item => !ids.has(item.id)),
    wires:remainingWires(model.wires, removed)};
  try { CircuitEngine.generate(candidate); }
  catch (error) {
    notify(`無法刪除元件：${error.message}`, true);
    return;
  }
  for (const id of ids) propertyStates.get(model)?.delete(id);
  resetTools();
  model.components = candidate.components;
  model.wires = candidate.wires;
  selected = null; pending = null; $("wire-hint").textContent = "就緒"; render(); invalidate();
}
$("delete").addEventListener("click", removeSelected);
document.addEventListener("keydown", event => {
  if (simulationController) return;
  const editable = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName) ||
    document.activeElement.isContentEditable;
  const canvasActive = !$("modeling").hidden && !$("model-view").hidden && !document.querySelector("dialog[open]");
  if ((event.ctrlKey || event.metaKey) && !event.altKey && !editable && (canvasActive || !$("solver").hidden || !$("parameters").hidden) && !document.querySelector("dialog[open]") &&
      (event.key.toLowerCase() === "z" || (!event.shiftKey && event.key.toLowerCase() === "y"))) {
    event.preventDefault();
    if (!$("parameters").hidden) {
      if (!applyParameters()) return;
      inspectorDraft.clear();
      changeModelHistory(event.shiftKey || event.key.toLowerCase() === "y");
      openParameters();
      renderProperties();
    } else changeModelHistory(event.shiftKey || event.key.toLowerCase() === "y");
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "a" &&
      !event.altKey && !editable && canvasActive) {
    event.preventDefault();
    optimizeLayout();
    return;
  }
  if (canvasActive && !editable && !event.altKey) {
    const key=event.key.toLowerCase();
    const action=(event.ctrlKey || event.metaKey) ?
      ({c:copyParts,v:pasteParts,d:()=>copyParts() && pasteParts()})[key] :
      ({r:()=>rotateParts(event.shiftKey ? -90 : 90),f2:renamePart})[key];
    if (!wireSelection && action && (selected || key==="v" && clipboardParts)) {
      event.preventDefault(); action(); return;
    }
  }
  if (canvasActive && !editable && (event.key === "Delete" || event.key === "Backspace")) {
    event.preventDefault(); removeSelected();
  }
  if (event.key === "Escape" && canvasActive) { resetTools(); selected=null; render(); }
});
$("clear").addEventListener("click", () => {
  if (!confirm("確定要清空畫布？")) return;
  resetTools();
  propertyStates.delete(model);
  if (model.tutorial) { delete model.tutorial; model.stopTime = 1; syncSimulationTime(); }
  model.components = []; model.wires = []; delete model.parameters; delete model.parameterDescriptions;
  selected = null; pending = null; $("wire-hint").textContent = "就緒"; render(); invalidate();
});
function displayParameter(value) {
  return typeof value === "number" ? String(Number(value.toPrecision(7))) : value;
}

function fitParameterText(field) {
  if (CSS.supports("field-sizing", "content") || $("parameters").hidden) return;
  const fields = field ? [field] : $("parameter-rows").querySelectorAll("textarea");
  for (const input of fields) input.style.height = "auto";
  const heights = Array.from(fields, input => input.scrollHeight);
  fields.forEach((input,i) => { input.style.height = heights[i] + "px"; });
}

function setupParameterColumns() {
  const table = $("parameter-rows").closest("table");
  const headers = [...table.tHead.rows[0].cells];
  const minimum = [13, 18, 14, 16];
  const defaults = [23, 32, 20, 25];
  const freeShare = 100 - minimum.reduce((sum, size) => sum + size, 0);
  const storageKey = "modelica.parameterWidths";
  let shares = defaults;
  function apply(sizes) {
    shares = sizes;
    headers.forEach((header, i) => { header.style.width = sizes[i] + "%"; });
  }
  function save() {
    try {
      if (shares === defaults) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, JSON.stringify(shares));
    } catch { /* The current page still retains the widths when storage is disabled. */ }
  }
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved) && saved.length === headers.length &&
        saved.every(size => Number.isFinite(size) && size > 0 && size <= 8192)) {
      // Convert earlier pixel widths to proportions, reserving room for every column.
      const total = saved.reduce((sum, size) => sum + size, 0);
      const extra = saved.map((size,i) => Math.max(0, size * 100 / total - minimum[i]));
      const requested = extra.reduce((a,b) => a + b);
      shares = extra.map((size,i) => minimum[i] + freeShare * size / requested);
    }
  } catch { /* Use the responsive defaults. */ }
  apply(shares);

  const observer = new ResizeObserver(entries => {
    fitParameterText();
    for (const {target} of entries) {
      if (!target.offsetWidth) continue;
      const i = target.cellIndex;
      const handle = target.lastElementChild;
      const total = table.offsetWidth;
      handle.setAttribute("aria-valuemin", Math.floor(total * minimum[i] / 100));
      handle.setAttribute("aria-valuemax", Math.ceil(total * (freeShare + minimum[i]) / 100));
      handle.setAttribute("aria-valuenow", target.offsetWidth);
    }
  });
  headers.forEach((header, index) => {
    const handle = document.createElement("span");
    handle.className = "parameter-resizer";
    handle.tabIndex = 0;
    handle.title = "拖曳調整欄寬，按兩下配合內容，Shift＋按兩下還原全部欄寬";
    handle.setAttribute("role", "separator");
    handle.setAttribute("aria-orientation", "vertical");
    handle.setAttribute("aria-label", "調整 " + header.textContent + " 欄寬");
    header.append(handle);
    observer.observe(header);

    function resize(delta, initial = shares) {
      const sizes = initial.slice();
      let remaining = Math.max(minimum[index] - initial[index], delta * 100 / table.offsetWidth);
      // Move the adjacent boundary first. Once a column reaches its minimum,
      // borrow remaining space from the next available columns.
      const others = headers.map((_,i) => i).slice(index + 1);
      for (let i = index - 1; i >= 0; i--) others.push(i);
      for (const i of others) {
        const change = Math.min(remaining, sizes[i] - minimum[i]);
        sizes[i] -= change;
        sizes[index] += change;
        remaining -= change;
        if (!remaining) break;
      }
      apply(sizes);
    }
    function fit(reset) {
      if (reset) {
        apply(defaults);
      } else {
        const probe = document.createElement("div");
        probe.className = "parameter-measure";
        for (const row of $("parameter-rows").rows) {
          const field = row.cells[index].firstElementChild;
          const line = document.createElement("div");
          line.textContent = field.value || field.textContent;
          probe.append(line);
        }
        $("parameters").append(probe);
        const width = probe.offsetWidth;
        probe.remove();
        resize(width + (index === 3 ? 52 : 32) - header.offsetWidth);
      }
      save();
    }
    let drag;
    handle.onpointerdown = event => {
      if (event.button !== 0 || drag) return;
      event.preventDefault();
      handle.setPointerCapture(event.pointerId);
      drag = {id:event.pointerId, x:event.clientX, initial:shares};
    };
    handle.onpointermove = event => {
      if (drag?.id === event.pointerId) resize(event.clientX - drag.x, drag.initial);
    };
    handle.onlostpointercapture = () => {
      drag = null;
      save();
    };
    handle.ondblclick = event => fit(event.shiftKey);
    handle.onkeydown = event => {
      if (event.key === "Enter") fit(event.shiftKey);
      else if (["ArrowLeft","ArrowRight"].includes(event.key)) {
        resize(event.key === "ArrowRight" ? 16 : -16);
        save();
      } else return;
      event.preventDefault();
    };
  });
}
setupParameterColumns();

const exampleDescriptions = {
  towerHeatFlow:"冷卻水塔額定熱傳率（排熱為負）",coilUA:"乾式盤管額定熱導度",
  V:"房間體積", eps:"熱回收效率", TASup_nominal:"房間額定送風溫度",
  wASup_nominal:"額定送風含濕比（相對濕度 90%）", TRooSet:"室內設定溫度",
  TOut_nominal:"室外設計溫度", THeaRecLvg:"熱回收器出口空氣溫度",
  wHeaRecLvg:"熱回收器出口空氣含濕比", QRooInt_flow:"室內熱源功率",
  QRooC_flow_nominal:"房間設計冷房負載", mA_flow_nominal:"額定空氣質量流率",
  dTFan:"風機造成的空氣溫升", QCoiC_flow_nominal:"盤管額定冷卻能力（含顯熱與潛熱）",
  TWSup_nominal:"冰水供水溫度", TWRet_nominal:"冰水回水溫度", mW_flow_nominal:"額定冰水質量流率"
};

function addParameterRow(name = "", value = "", description = "") {
  const row = $("parameter-rows").insertRow();
  function inputCell(title, hint, initial) {
    const field = document.createElement("textarea");
    field.rows = 1;
    field.setAttribute("aria-label", title);
    field.spellcheck = false;
    field.placeholder = hint;
    field.value = initial;
    field.title = field.value;
    field.oninput = () => {
      field.title = field.value;
      fitParameterText(field);
      if (!row.nextElementSibling && field.value.trim()) addParameterRow();
    };
    row.insertCell().append(field);
    return field;
  }
  const nameField = inputCell("Name", "＋ 新增參數", name);
  nameField.onbeforeinput = event => {
    if (event.inputType === "insertLineBreak") event.preventDefault();
  };
  inputCell("Expression", "例如 10[W/m^2/K]", value);
  const output = document.createElement("output");
  output.setAttribute("aria-label","Value");
  row.insertCell().append(output);
  const note = inputCell("Description", "說明", description);
  note.maxLength = 500;
  const remove = document.createElement("button");
  remove.textContent = "×";
  remove.setAttribute("aria-label","刪除參數");
  remove.onclick = () => { row.remove(); refreshParameterPreview(); };
  note.after(remove);
  return row;
}

function updateParameterCells(candidate) {
  let results;
  try { if (candidate) results = CircuitEngine.parameterResults(candidate); }
  catch { /* The validation message is shown by refreshParameterPreview. */ }
  for (const row of $("parameter-rows").rows) {
    const name = row.cells[0].firstChild.value.trim();
    const result = results?.get(name);
    const output = row.cells[2].firstChild;
    output.value = result?.error ? "—" : result ? displayParameter(result.number) : "";
    if (result?.unit) {
      output.append(" ");
      for (const part of result.unit.split(/(_[A-Za-z0-9]+)/)) {
        if (!part.startsWith("_")) output.append(part);
        else {
          const sub = document.createElement("sub");
          sub.textContent = part.slice(1);
          output.append(sub);
        }
      }
    }
    output.title = result?.error || output.textContent;
    row.cells[1].firstChild.setAttribute("aria-invalid", String(Boolean(result?.error)));
  }
}

function updateComponentChoices() {
  const list = $("parameter-component");
  list.replaceChildren(new Option("選擇元件", ""));
  for (const part of model.components) {
    list.add(new Option(part.id + " · " + definitions[part.type].name, part.id));
  }
  list.value = selected || "";
  list.disabled = !model.components.length;
}
$("parameter-component").onchange = event => selectInspectorComponent(event.target.value || null);
function selectInspectorComponent(id) {
  selected = id;
  for (const node of $("canvas-world").querySelectorAll(".node"))
    node.classList.toggle("selected", node.dataset.componentId === selected);
  renderProperties();
}

function openParameters() {
  updateComponentChoices();
  $("parameter-rows").replaceChildren();
  for (const [name,value] of Object.entries(model.parameters || {})) addParameterRow(name,value,model.parameterDescriptions?.[name] ?? "");
  addParameterRow();
  fitParameterText();
  updateParameterCells(model);
  $("parameters-error").hidden = true;
  $("parameters").scrollTop = 0;
}
$("parameters").addEventListener("keydown", event => {
  if (event.key === "Escape") {
    inspectorDraft.clear();
    openParameters();
    renderProperties();
  }
});
// Keep numeric inspector edits on the same draft as the center panel until it is applied.
const inspectorDraft = new Map();
function parameterCandidate(preview = false) {
  const parameters = Object.create(null), descriptions = Object.create(null);
  for (const row of $("parameter-rows").rows) {
    const [name, value, description] = [...row.querySelectorAll("textarea")].map(field => field.value.trim());
    if (!name && !value && !description) continue;
    // Keep existing formulas visible while the user fills in a new row.
    if (preview && (!name || !value) && !Object.hasOwn(model.parameters || {}, name)) continue;
    if (!/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(name) || Object.hasOwn(parameters, name))
      throw new Error("請輸入不重複的參數名稱，以英文字母開頭，可包含數字與底線，最多 40 字。");
    if (!value) throw new Error("請填寫 " + name + " 的數值或公式。");
    parameters[name] = parameterInputValue(value);
    if (description) descriptions[name] = description;
  }
  const candidate = {...model, components:structuredClone(model.components), parameters, parameterDescriptions:descriptions};
  model.components.forEach((item,index) => {
    const changes = inspectorDraft.get(item);
    if (!changes) return;
    for (const [key,value] of changes) {
      if (value === undefined) delete candidate.components[index][key];
      else candidate.components[index][key] = value;
    }
  });
  return candidate;
}

function showParameterError(error) {
  $("parameters-error").textContent = error.message;
  $("parameters-error").hidden = false;
}

function refreshParameterPreview() {
  $("parameters-error").hidden = true;
  let candidate, part;
  try {
    candidate = parameterCandidate(true);
    part = candidate.components.find(entry => entry.id === selected);
  } catch (error) {
    showParameterError(error);
  }
  updateParameterCells(candidate);
  updateBoundValues(candidate, part);
  if (candidate) {
    try { CircuitEngine.generate(candidate); }
    catch (error) { showParameterError(error); }
  }
}

function updateBoundValues(candidate, part) {
  for (const input of $("properties").querySelectorAll('input[role="combobox"]')) {
    const key = input.dataset.field;
    const value = part?.[key];
    if (!$("parameters").hidden && part && input !== document.activeElement) input.value = displayProperty(input,value);
    let output = input.nextElementSibling;
    if (!output?.classList.contains("bound-value")) {
      output = document.createElement("output");
      output.className = "bound-value";
      input.after(output);
    }
    const fallback = value===undefined && part &&
      CircuitEngine.editableParameters[part.type]?.find(setting=>setting.field===key)?.fallback;
    const source = fallback ? part[fallback] : value;
    output.hidden = source==="" || typeof source!=="string" && !(fallback && typeof source==="number");
    if (!output.hidden) {
      try { output.textContent = "= " + displayParameter(displayProperty(input,CircuitEngine.evaluateParameter(candidate, source))); }
      catch { output.textContent = "參數待確認"; }
    }
    if (!$("parameters").hidden && input.getAttribute("aria-expanded") === "true") input.dispatchEvent(new Event("refresh-options"));
  }
}
$("parameters").addEventListener("input", refreshParameterPreview);

function applyParameters() {
  try {
    const candidate = parameterCandidate();
    const {parameters} = candidate;
    CircuitEngine.generate(candidate);
    if (Object.keys(candidate.parameterDescriptions).length) model.parameterDescriptions = candidate.parameterDescriptions;
    else delete model.parameterDescriptions;
    if (JSON.stringify(model.components) === JSON.stringify(candidate.components) &&
        Object.keys(parameters).length === Object.keys(model.parameters || {}).length &&
        Object.entries(parameters).every(([name,value]) => model.parameters?.[name] === value)) { remember("description"); return true; }
    model.components = candidate.components;
    if (Object.keys(parameters).length) model.parameters = parameters;
    else delete model.parameters;
    render(false); invalidate();
    return true;
  } catch (error) {
    showParameterError(error);
    $("parameters").scrollTop = 0;
    return false;
  }
}
TutorialView.init();
initLibrarySearch();
$("sample").addEventListener("click", () => {
  $("example-thumbnail").replaceChildren(TutorialView.draw("SpaceCooling.System1"));
  $("example-dialog").showModal();
});
$("close-example").addEventListener("click", () => $("example-dialog").close());
$("example-dialog").addEventListener("keydown", event => event.stopPropagation());
$("sample-system2").addEventListener("click", () => {
  $("system2-thumbnail").replaceChildren(TutorialView.draw("SpaceCooling.System2"));
  $("system2-dialog").showModal();
});
$("close-system2").addEventListener("click", () => $("system2-dialog").close());
$("system2-dialog").addEventListener("keydown", event => event.stopPropagation());
function loadExample(dialog, load) {
  const hasDraft = !$("parameters").hidden && $("parameter-rows").rows.length > 1;
  if ((model.components.length || Object.keys(model.parameters || {}).length || hasDraft) &&
      !confirm("載入範例會取代目前的模型，確定繼續？")) return;
  $(dialog).close();
  load();
}
$("load-system2").addEventListener("click", () => loadExample("system2-dialog", loadSystem2));
$("load-example").addEventListener("click", () => loadExample("example-dialog", loadSystem1));
function simulationStart() {
  return CircuitEngine.tutorials.get(model.tutorial)?.startTime ?? 0;
}
function syncSimulationTime(keepUnit=false) {
  const start=simulationStart(), seconds=model.stopTime-start;
  const unit=$("duration-unit");
  if (!keepUnit) unit.value=String([86400,3600,60].find(scale=>seconds>=scale && seconds%scale===0) || 1);
  const amount=seconds/Number(unit.value);
  $("simulation-duration").value=String(+amount.toPrecision(12));
  $("duration-label").textContent=+amount.toPrecision(7)+" "+unit.selectedOptions[0].textContent;
  $("tutorial-start").value=start;
  $("stop-time").value=model.stopTime;
  $("stop-time").max=start+1e6;
}
$("duration-unit").addEventListener("change",()=>syncSimulationTime(true));
for (const input of [$("simulation-duration"),$("stop-time")]) {
  input.addEventListener("change",()=>{
    const start=simulationStart(), duration=input.id==="simulation-duration";
    const value=duration ? start+input.valueAsNumber*Number($("duration-unit").value) : input.valueAsNumber;
    if (!Number.isFinite(value) || value<=start || value-start>1e6) {
      notify(duration?"模擬時長必須大於 0 且不超過 1,000,000 秒。":
        "結束時間必須大於 "+start+" 且不超過 "+(start+1e6)+" 秒。",true);
      syncSimulationTime(true);
      return;
    }
    if (model.stopTime!==value) {
      model.stopTime=value;
      if (model.tutorial) renderProperties();
      invalidate();
    }
    syncSimulationTime(duration);
  });
  input.addEventListener("keydown",event=>{
    if (event.key==="Enter") {event.preventDefault(); input.blur();}
  });
}
syncSimulationTime();
function locateIssue(issue) {
  $("check-dialog").close();
  activateTab("tab-modeling",primaryTabs);
  activateTab("tab-model-view",viewTabs);
  pending=null;
  $("wire-hint").textContent="就緒";
  selectInspectorComponent(issue.id);
  render();
  const node=[...$("canvas-world").querySelectorAll(".node")].find(n=>n.dataset.componentId===issue.id);
  if (!node) return;
  const label=[...node.querySelectorAll(".port-name")].find(n=>n.dataset.port===issue.port);
  const target=label?.parentElement || node;
  const canvas=$("canvas");
  zoomAt(Math.max(view.scale,1),0,0);
  const box=target.getBoundingClientRect(), area=canvas.getBoundingClientRect();
  view.x+=area.left+area.width/2-box.left-box.width/2;
  view.y+=area.top+area.height/2-box.top-box.height/2;
  updateView();
  if (label) target.focus({preventScroll:true});
}

function showModelCheck(issues) {
  const levels={error:"需修正",warning:"請確認",info:"設計參考"};
  $("close-check").textContent="關閉";
  $("check-note").textContent="本機檢查參數、端口、流體迴路與設備容量。";
  const list=$("check-items");
  list.replaceChildren();
  const errors=issues.filter(i=>i.level==="error").length;
  const warnings=issues.filter(i=>i.level==="warning").length;
  const count=`${model.components.length} 個元件 · ${model.wires.length} 條連線`;
  $("check-summary").textContent=count+"　"+(errors || warnings ?
    `${errors} 項需修正 · ${warnings} 項請確認` : "未發現阻擋模擬的問題");
  const sections=new Map();
  for (const [level,text] of Object.entries(levels)) for (const issue of issues) {
    if (issue.level!==level) continue;
    const row=document.createElement("div"), content=document.createElement("div");
    row.className="check-row";
    const tag=document.createElement("span"),title=document.createElement("strong"),detail=document.createElement("p");
    tag.className="check-tag "+level; tag.textContent=text;
    title.textContent=issue.title;
    detail.textContent=issue.detail;
    content.append(tag,title,detail); row.append(content);
    if (issue.paths) {
      const details=document.createElement("details"), summary=document.createElement("summary");
      summary.textContent="查看 "+issue.paths.length+" 條路徑";
      details.append(summary);
      for (const path of [...issue.paths,"箭頭依端口標示的設計方向。流率與壓降僅列已知設計值，未求解實際流向及工作點。"]) {
        const line=document.createElement("p");
        line.textContent=path;
        details.append(line);
      }
      content.append(details);
    }
    if (issue.id) {
      const button=document.createElement("button");
      button.className="button subtle";
      button.textContent=issue.port ? "定位端口" : "定位元件";
      button.setAttribute("aria-label",button.textContent+" "+issue.id+" "+issue.title);
      button.onclick=()=>locateIssue(issue);
      row.append(button);
    }
    const name=issue.paths && level==="info" ? "流體迴路分析" : text;
    if (!sections.has(name)) {
      const group=document.createElement("details");
      group.className="check-group";
      group.open=level!=="info";
      group.append(document.createElement("summary"));
      list.append(group);
      sections.set(name,group);
    }
    const group=sections.get(name);
    group.append(row);
    group.firstChild.textContent=name+"（"+(group.childElementCount-1)+"）";
    tag.hidden=true;
  }
  $("check-dialog").showModal();
  list.scrollTop=0;
}
$("check-dialog").addEventListener("keydown",event=>event.stopPropagation());
$("close-check").onclick=()=>$("check-dialog").close();
$("check-model").onclick=()=>showModelCheck(CircuitEngine.checkModel(model));
$("simulate").addEventListener("click",()=>startSimulation());
async function startSimulation() {
  if (simulationController) return;
  if (moduleOperation) { notify("請等待資源包下載或清除完成。", true); return; }
  if (!activateTab("tab-solver", primaryTabs)) return;
  const issues=CircuitEngine.checkModel(model);
  if (issues.some(i=>i.level==="error")) {
    showModelCheck(issues);
    return;
  }
  const warnings=issues.filter(i=>i.level==="warning");
  if (warnings.length && !confirm("請確認下列建模警告後再繼續。\n\n"+warnings.map(i=>i.title+"　"+i.detail).join("\n\n")+"\n\n仍要繼續求解嗎？")) return;
  const button = $("simulate"), current = revision;
  const controller = new AbortController();
  simulationController = controller;
  const previousPlots=simulationResult && savePlots();
  // A new solve starts with blank Y axes. Restoring a Case keeps manual selections.
  for (const plot of previousPlots?.items ?? []) plot.y=[];
  clearResults();
  document.querySelector("main").inert = true;
  document.querySelector(".topbar").inert = true;
  document.querySelector("main").setAttribute("aria-busy", "true");
  document.body.classList.add("simulation-running");
  updateSimulationProgress("正在檢查已下載的資源包…");
  $("simulation-dialog").showModal();
  const started = performance.now();
  const updateElapsed = () => {
    $("simulation-elapsed").textContent = `已耗時 ${Math.floor((performance.now() - started) / 1000)} 秒`;
  };
  updateElapsed();
  const elapsedTimer = setInterval(updateElapsed, 1000);
  $("compiler-status").classList.remove("error");
  button.disabled = true; button.textContent = "模擬中…"; $("result-state").textContent = "執行中";
  try {
    const result = await post("/api/simulate", structuredClone(model), {signal: controller.signal});
    controller.signal.throwIfAborted();
    if (current === revision) {
      showResults(result,previousPlots ? {plots:previousPlots} : null);
      activateTab("tab-plotting", primaryTabs);
      notify("OpenModelica 模擬完成，可在變數工作區選擇曲線。");
    }
    else notify("模型已變更，已忽略舊的模擬結果。");
  } catch (error) {
    if (error.name === "AbortError") {
      $("result-state").textContent = "已中斷";
      $("compiler-status").textContent = "模擬已中斷";
      notify("已中斷模擬，可以繼續編輯模型或重新執行。");
    } else {
      if (current === revision) $("result-state").textContent = "模擬失敗";
      $("compiler-status").textContent = "OpenModelica 模擬失敗";
      $("compiler-status").classList.add("error");
      if (error.diagnostics) console.error(error.diagnostics);
      notify(error.message, true);
    }
  } finally {
    clearInterval(elapsedTimer);
    simulationController = null;
    $("simulation-dialog").close();
    document.querySelector("main").inert = false;
    document.querySelector(".topbar").inert = false;
    document.querySelector("main").removeAttribute("aria-busy");
    document.body.classList.remove("simulation-running");
    button.disabled = false; button.textContent = "▶　執行模擬";
    ($("tab-plotting").getAttribute("aria-selected") === "true" ? $("tab-plotting") : button).focus();
    if ($("modules-dialog").open) await refreshModuleStatus();
  }
}
function updateSimulationProgress(text, percent) {
  $("simulation-status").textContent = text;
  const progress = $("simulation-progress");
  if (Number.isFinite(percent)) {
    progress.value = percent;
    $("simulation-progress-detail").textContent = `${text}：${Math.round(percent)}%（目前階段）`;
  } else {
    progress.removeAttribute("value");
    $("simulation-progress-detail").textContent = "正在處理；引擎尚未提供此階段的百分比。";
  }
}
$("cancel-simulation").addEventListener("click", () => simulationController?.abort());
$("simulation-dialog").addEventListener("cancel", event => {
  event.preventDefault();
  simulationController?.abort();
});
$("simulation-dialog").addEventListener("keydown", event => event.stopPropagation());
async function refreshModuleStatus() {
  $("download-modules").disabled = true;
  $("clear-modules").disabled = true;
  try {
    const modules = await import("./vendor/simulation-modules.js?v=2");
    const info = await modules.getModuleStatus();
    const persistent = navigator.storage?.persisted ? await navigator.storage.persisted() : false;
    $("modules-status").textContent = `${info.ready ? "已安裝，可直接模擬" : info.bytes ? "尚未完成安裝，請繼續下載" : "尚未下載"} · 已用 ${(info.bytes / 1048576).toFixed(1)} MB`;
    $("modules-storage").textContent = persistent ?
      "已獲准持續儲存；除非您清除網站資料，瀏覽器通常不會自動回收。" :
      "尚未獲准持續儲存；下載時將提出申請，是否核准由瀏覽器決定，未核准時仍可能回收。";
    const busy = moduleOperation || $("simulate").disabled;
    $("download-modules").disabled = busy || info.ready;
    $("download-modules").textContent = info.ready ? "已下載" : info.bytes ? "繼續下載資源包" : "下載資源包";
    $("clear-modules").disabled = busy || !info.bytes;
  } catch (error) {
    $("modules-status").textContent = `無法讀取資源包：${error.message}`;
    notify($("modules-status").textContent, true);
  }
}
const siteRevision = $("site-revision").dataset.siteRevision;
if (siteRevision !== "local") $("site-revision").textContent = siteRevision.slice(0,10);
$("check-version").addEventListener("click", async event => {
  const button = event.currentTarget, message = $("version-message");
  if (siteRevision === "local") {
    message.textContent = "本機開發版沒有部署編號，請在正式網站檢查更新。";
    return;
  }
  button.disabled = true;
  message.textContent = "正在檢查網站版本…";
  try {
    const response = await fetch("./version.json",{cache:"no-store"});
    if (!response.ok) throw Error();
    const {commit} = await response.json();
    if (!/^[a-f0-9]{40}$/.test(commit)) throw Error();
    message.textContent = commit === siteRevision ? "目前使用已部署的版本。" :
      "網站已部署其他版本 " + commit.slice(0,10) + "。請先儲存模型，再重新整理頁面。";
  } catch {
    message.textContent = "無法取得網站版本，請稍後重試。";
  } finally { button.disabled = false; }
});

$("manage-modules").addEventListener("click", async () => {
  $("modules-dialog").showModal();
  if (!moduleOperation) await refreshModuleStatus();
});
$("close-modules").addEventListener("click", () => $("modules-dialog").close());
$("modules-dialog").addEventListener("keydown", event => event.stopPropagation());
async function manageModules(install) {
  if (moduleOperation || $("simulate").disabled) return;
  if (!install && !confirm("清除所有已下載資源包以釋出裝置空間？模型及結果不受影響，下次模擬前需重新下載。")) return;
  moduleOperation = true;
  $("modules-error").hidden = true;
  $("download-modules").disabled = true;
  $("clear-modules").disabled = true;
  $("simulate").disabled = true;
  try {
    if (install) {
      await CircuitEngine.installModules(text => { $("modules-status").textContent = text; });
      notify("資源包已下載並通過模擬驗證。");
    } else {
      await CircuitEngine.clearModules();
      notify("已清除資源包並釋出裝置儲存空間，模型及結果保留。");
    }
  } catch (error) {
    const message = `${install ? "下載" : "清除"}資源包失敗：${error.message}`;
    $("modules-error").textContent = message;
    $("modules-error").hidden = false;
    notify(message, true);
  } finally {
    moduleOperation = false;
    $("simulate").disabled = false;
    await refreshModuleStatus();
  }
}
$("download-modules").addEventListener("click", () => manageModules(true));
$("clear-modules").addEventListener("click", () => manageModules(false));
$("copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("code").textContent); notify("已複製 Modelica 程式碼。"); }
  catch (error) { notify(`複製失敗：${error.message}`, true); }
});
function downloadFile(content, type, filename) {
  const url = URL.createObjectURL(new Blob([content], {type}));
  const link = document.createElement("a"); link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$("export-model").addEventListener("click", () => {
  if (!$("parameters").hidden && !activateTab("tab-modeling", primaryTabs)) return;
  $("export-error").hidden = true;
  $("export-dialog").showModal();
});
$("cancel-export").addEventListener("click", () => $("export-dialog").close());
$("export-dialog").addEventListener("keydown", event => event.stopPropagation());
$("confirm-export").addEventListener("click", async () => {
  try {
    if ($("export-format").value === "json") {
      downloadFile(JSON.stringify(model, null, 2), "application/json", "circuit.json");
    } else if ($("export-format").value === "mo") {
      const missing = CircuitEngine.missingDesignInputs(model);
      if (missing.length) throw new Error("請先填寫必填參數："+missing.join("、"));
      const code = model.tutorial === "ChillerPlant.Guideline36.ClosedLoop"
        ? await CircuitEngine.executableModel(model) : CircuitEngine.generate(model);
      const name = /^model ([A-Za-z][A-Za-z0-9_]*)\n/.exec(code);
      if (!name) throw new Error("產生的模型缺少有效名稱。");
      downloadFile(code, "text/plain;charset=utf-8", `${name[1]}.mo`);
    } else throw new Error("不支援的檔案類型。");
    $("export-dialog").close();
  } catch (error) {
    $("export-error").textContent = `匯出模型失敗：${error.message}`;
    $("export-error").hidden = false;
  }
});
$("load").addEventListener("change", async event => {
  const targetSheet=activeSheet;
  if (!$("parameters").hidden && !activateTab("tab-modeling", primaryTabs)) { event.target.value = ""; return; }
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (file.size > 256000) throw new Error("檔案超過大小上限。");
    let candidate = JSON.parse(await file.text());
    if (candidate?.tutorial && !candidate.editable && candidate.components?.length === 0 && candidate.wires?.length === 0) {
      const base = exampleLayout(CircuitEngine.createTutorial(candidate.tutorial));
      candidate = {...base,...candidate,components:base.components,wires:base.wires,editable:true};
    }
    if (candidate && Array.isArray(candidate.components)) {
      const volume = candidate.components.find(item => item && item.type === "mixingVolume");
      if (volume && !candidate.components.some(item => item && item.type === "medium")) {
        let id = "MediumA", suffix = 1;
        while (identifierInUse(candidate, id)) id = `MediumA${++suffix}`;
        candidate.components.push({id, type: "medium", rotation: 0,
          x: volume.x, y: volume.y - 120, pDefault: 101325, tDefault: 293.15, xWater: 0.01});
      }
    }
    if (candidate.parameterDescriptions !== undefined && (!candidate.parameterDescriptions ||
        typeof candidate.parameterDescriptions !== "object" || Array.isArray(candidate.parameterDescriptions) ||
        Object.entries(candidate.parameterDescriptions).some(([name,description]) =>
          !Object.hasOwn(candidate.parameters || {}, name) || typeof description !== "string" || description.length > 500)))
      throw new Error("參數說明格式無效。");
    await post("/api/model", candidate);
    if (activeSheet!==targetSheet) throw new Error("Case 已切換，請在目標 Case 重新匯入。");
    if (typeof candidate.stopTime !== "number" || !Number.isFinite(candidate.stopTime) || candidate.stopTime <= 0 || (!candidate.tutorial && candidate.stopTime > 1e6) ||
        candidate.components.some(item => !Number.isFinite(item.x) || !Number.isFinite(item.y) || Math.abs(item.x) > positionLimit || Math.abs(item.y) > positionLimit)) {
      throw new Error("元件位置或模擬時間無效。");
    }
    if (candidate.components.some(item => item.rotation !== undefined && ![0, 90, 180, 270].includes(item.rotation)))
      throw new Error("元件方向必須為 0、90、180 或 270 度。");
    if (candidate.wires.some(wire => wire.route !== undefined &&
        (!Array.isArray(wire.route) || wire.route.length < 2 || wire.route.length > 200 ||
         wire.route.some((point, index) => !point || !Number.isFinite(point.x) || !Number.isFinite(point.y) ||
           Math.abs(point.x) > positionLimit || Math.abs(point.y) > positionLimit ||
           (index > 0 && ((point.x !== wire.route[index - 1].x && point.y !== wire.route[index - 1].y) ||
            (point.x === wire.route[index - 1].x && point.y === wire.route[index - 1].y)))))))
      throw new Error("手動線路格式或座標無效。");
    if (candidate.diagramVersion !== undefined && candidate.diagramVersion !== 2)
      throw new Error("不支援的圖形模型版本。");
    if (candidate.diagramVersion === undefined) {
      candidate.diagramVersion = 2;
    }
    for (const part of candidate.components)
      if (part.rotation === undefined) part.rotation = defaultRotation(part.type);
    const {adjusted, rerouted} = alignImportedModel(candidate);
    resetTools();
    model = candidate; selected = null; pending = null; $("wire-hint").textContent = "就緒"; syncSimulationTime();
    activateTab("tab-modeling", primaryTabs); activateTab("tab-model-view", viewTabs);
    render(); fitView(); invalidate();
    notify(`模型已匯入。${adjusted ? " 元件與線路已對齊格點。" : ""}${rerouted ? " 部分手動線路已重新繞線。" : ""}`);
  } catch (error) { notify(`匯入失敗：${error.message}`, true); }
  finally { event.target.value = ""; }
});
render(); fitView(); invalidate();

// A sheet owns its live model and raw solver output. Only the active sheet
// needs a rendered canvas, plot and variable table.
const sheets=[];
let activeSheet=null, sheetSequence=0;
const displayOptions=["toggle-component-names","toggle-port-names","toggle-medium-links"];
function saveSheet() {
  const editing=!$("parameters").hidden;
  return {
    model,...selectionState(),view:{...view},fitOnShow,
    primary:primaryTabs.find(([,panel])=>!$(panel).hidden)[0],
    mode:viewTabs.find(([,panel])=>!$(panel).hidden)[0],
    options:displayOptions.map(id=>$(id).checked),
    undo:modelUndo.slice(),redo:modelRedo.slice(),unit:$("duration-unit").value,
    // Keep incomplete formulas and invalid rows editable without committing them.
    draft:editing ? {rows:[...$("parameter-rows").rows],fields:new Map(inspectorDraft),
      scroll:$("parameters").scrollTop} : null,
    state:$("result-state").textContent,status:$("compiler-status").textContent,
    failed:$("compiler-status").classList.contains("error"),
    result:simulationResult && {
      raw:simulationResult.original,plots:savePlots(),
      expanded:[...variableGroups].filter(([,g])=>g.toggle.getAttribute("aria-expanded")==="true").map(([id])=>id),
      time:replayTime,speed:$("replay-speed").value,sort:variableSort,
      scroll:$("workspace-table-wrap").scrollTop,diagnostics:$("solver-diagnostics").open
    }
  };
}

function restoreSheet(saved) {
  revision++;
  stopLayoutAnimation();
  clearResults();
  $("message").hidden=true;
  model=saved?.model ?? {diagramVersion:2,components:[],wires:[],stopTime:1};
  pending=null;
  $("wire-hint").textContent="就緒";
  modelUndo.splice(0,modelUndo.length,...(saved?.undo ?? []));
  modelRedo.splice(0,modelRedo.length,...(saved?.redo ?? []));
  resetTools();
  restoreSelection(saved);
  editingField=null;
  checkpoint=historyState();
  refreshHistory();
  scheduleCheck();
  Object.assign(view,saved?.view ?? {x:0,y:0,scale:1});
  fitOnShow=false;
  if (saved) $("duration-unit").value=saved.unit;
  syncSimulationTime(!!saved);
  inspectorDraft.clear();
  $("parameter-rows").replaceChildren();
  if (saved?.draft) {
    for (const [item,fields] of saved.draft.fields) inspectorDraft.set(item,fields);
    for (const row of saved.draft.rows) {
      if (Array.isArray(row)) addParameterRow(...row);
      else $("parameter-rows").append(row);
    }
  }
  $("canvas-world").querySelectorAll(".node").forEach(node=>node.remove());
  displayOptions.forEach((id,i)=>{
    const value=saved?.options[i] ?? $(id).defaultChecked;
    if ($(id).checked!==value) {
      $(id).checked=value;
      $(id).dispatchEvent(new Event("change"));
    }
  });
  activateTab(saved?.primary ?? "tab-modeling",primaryTabs,true);
  activateTab(saved?.mode==="tab-code-view" ? saved.mode : "tab-model-view",viewTabs,true);
  render();
  updateView();
  if (!saved || saved.fitOnShow) fitView();
  if (saved?.draft) {
    fitParameterText();
    $("parameters").scrollTop=saved.draft.scroll;
  }
  const result=saved?.result;
  variableSort=result?.sort ?? null;
  $("replay-speed").value=result?.speed ?? "auto";
  if (result) {
    showResults(result.raw,result);
    $("workspace-table-wrap").scrollTop=result.scroll;
  } else sortWorkspace();
  $("result-state").textContent=saved?.state ?? "尚未執行";
  $("compiler-status").textContent=saved?.status ?? "模擬使用已下載資源包";
  $("compiler-status").classList.toggle("error",!!saved?.failed);
}

function selectSheet(sheet) {
  if (sheet===activeSheet || simulationController) return;
  if (activeSheet) activeSheet.saved=saveSheet();
  activeSheet=sheet;
  restoreSheet(sheet.saved);
  sheet.saved=null;
  updateSheetTabs();
}

function updateSheetTabs() {
  $("time-case").textContent=activeSheet.name;
  for (const sheet of sheets) {
    const current=sheet===activeSheet;
    sheet.item.classList.toggle("current",current);
    sheet.tab.textContent=sheet.name;
    sheet.tab.title=sheet.name+"（右鍵顯示操作，拖曳排序，雙擊或按 F2 重新命名）";
    sheet.tab.setAttribute("aria-selected",String(current));
    sheet.tab.tabIndex=current?0:-1;
    sheet.close.hidden=sheets.length===1;
    sheet.close.setAttribute("aria-label","關閉 "+sheet.name);
  }
  activeSheet.tab.focus({preventScroll:true});
  const strip=$("sheet-tabs"), bounds=strip.getBoundingClientRect(), box=activeSheet.item.getBoundingClientRect();
  if (box.left<bounds.left) strip.scrollLeft+=box.left-bounds.left;
  else if (box.right>bounds.right) strip.scrollLeft+=box.right-bounds.right;
}

function renameSheet(sheet) {
  const next=prompt("Case 名稱",sheet.name)?.trim();
  if (!next || next===sheet.name) return;
  if (next.length>40 || sheets.some(s=>s.name===next)) {
    notify("請使用不重複且不超過 40 個字的 Case 名稱。",true);
    return;
  }
  sheet.name=next;
  updateSheetTabs();
}

function closeSheet(sheet) {
  if (sheets.length<=1 || simulationController) return;
  const current=sheet===activeSheet;
  const target=current?model:sheet.saved.model;
  const rows=current?($("parameters").hidden?[]:[...$("parameter-rows").rows]):sheet.saved.draft?.rows;
  if ((target.components.length || Object.keys(target.parameters ?? {}).length || (current?simulationResult:sheet.saved.result) ||
       rows?.some(row=>[...row.querySelectorAll("textarea")].some(f=>f.value.trim()))) &&
      !confirm("確定關閉「"+sheet.name+"」？此 Case 的參數、模型與結果將會移除。")) return;
  const index=sheets.indexOf(sheet);
  sheets.splice(index,1);
  sheet.item.remove();
  if (sheet===activeSheet) {
    activeSheet=null;
    selectSheet(sheets[Math.min(index,sheets.length-1)]);
  } else updateSheetTabs();
}

function copySheet(source) {
  const state=source===activeSheet?saveSheet():source.saved;
  const {draft,result}=state;
  // Clone history and inspector keys together with their corresponding model.
  // Raw solver output is read-only. Each new run replaces it for that Case.
  const saved=structuredClone({...state,
    draft:draft && {...draft,rows:draft.rows.map(row=>[...row.querySelectorAll("textarea")].map(f=>f.value))},
    result:result && {...result,raw:null}
  });
  if (result) saved.result.raw=result.raw;
  if (exampleLayouts.has(state.model)) exampleLayouts.set(saved.model,exampleLayouts.get(state.model));
  if (propertyStates.has(state.model)) propertyStates.set(saved.model,structuredClone(propertyStates.get(state.model)));
  let name, number=2;
  do {
    const suffix=" ("+(number++)+")";
    name=source.name.slice(0,40-suffix.length)+suffix;
  } while (sheets.some(s=>s.name===name));
  addSheet(name,saved,sheets.indexOf(source)+1);
}

const caseMenu=$("case-menu"), sheetStrip=$("sheet-tabs");
let menuSheet=null, draggedSheet=null;
const componentMenu=$("component-menu");
let rotationTarget=null;
function hideComponentMenu() {
  componentMenu.hidden=true;
  rotationTarget=null;
}
function positionMenu(menu,x,y) {
  menu.hidden=false;
  menu.style.left=Math.max(4,Math.min(x,innerWidth-menu.offsetWidth-8))+"px";
  menu.style.top=Math.max(4,Math.min(y,innerHeight-menu.offsetHeight-8))+"px";
  (menu.querySelector("button:enabled") || menu).focus({preventScroll:true});
}
const canvasMenu=$("canvas-menu");
let pastePoint=null;
function hideCanvasMenu() {
  canvasMenu.hidden=true;
  pastePoint=null;
}
$("canvas").addEventListener("contextmenu",event=>{
  event.preventDefault();
  if (simulationController) return;
  hideComponentMenu();
  hideCaseMenu();
  $("wire-menu").hidden=true;
  pastePoint=canvasPoint(event.clientX,event.clientY);
  $("canvas-paste").disabled=!clipboardParts;
  positionMenu(canvasMenu,event.clientX,event.clientY);
});
$("canvas-paste").onclick=()=>{
  const point=pastePoint;
  hideCanvasMenu();
  if (point && !simulationController) pasteParts(point);
};
function openComponentMenu(event,item,node) {
  event.preventDefault();
  event.stopPropagation();
  if (simulationController || !model.components.includes(item)) return;
  hideCaseMenu();
  const box=node.getBoundingClientRect();
  if (pending) {
    pending=null;
    $("wire-hint").textContent="就緒";
    render(false);
  }
  selectNode(item,false,true);
  const multi=pickedParts().length>1;
  $("rename-part").disabled=multi || item.type==="stateGraphRoot";
  $("describe-part").disabled=multi;
  $("paste-part").disabled=!clipboardParts;
  $("turn-left").disabled=$("turn-right").disabled=!pickedParts().some(p=>!["medium","waterMedium"].includes(p.type));
  rotationTarget=item;
  positionMenu(componentMenu,event.clientX || box.right,event.clientY || box.top);
}
for (const [id,action] of Object.entries({
  "turn-left":()=>rotateParts(-90),"turn-right":()=>rotateParts(90),
  "copy-part":copyParts,"paste-part":()=>pasteParts(),"duplicate-part":()=>copyParts() && pasteParts(),
  "rename-part":renamePart,"describe-part":p=>showComponentPreview(p.type),"delete-part":removeSelected
})) {
  $(id).onclick=()=>{
    const item=rotationTarget;
    hideComponentMenu();
    if (simulationController || !model.components.includes(item)) return;
    action(item);
  };
}
function hideCaseMenu() {
  menuSheet?.tab.setAttribute("aria-expanded","false");
  menuSheet=null;
  caseMenu.hidden=true;
}
function openCaseMenu(sheet,x,y) {
  if (simulationController) return;
  hideComponentMenu();
  hideCaseMenu();
  menuSheet=sheet;
  sheet.tab.setAttribute("aria-expanded","true");
  $("delete-case").disabled=sheets.length===1;
  positionMenu(caseMenu,x,y);
}
for (const [id,action] of [["rename-case",renameSheet],["copy-case",copySheet],["delete-case",closeSheet]]) {
  $(id).onclick=()=>{
    const target=menuSheet;
    hideCaseMenu();
    if (target) {
      target.tab.focus({preventScroll:true});
      action(target);
    }
  };
}
$("replace-start").onclick=()=>startReconnect("from");
$("replace-end").onclick=()=>startReconnect("to");
$("drop-wire").onclick=()=>{ $("wire-menu").hidden=true; deleteWire(); };
for (const [menu,hide] of [[caseMenu,hideCaseMenu],[canvasMenu,hideCanvasMenu],[componentMenu,hideComponentMenu],[$("wire-menu"),()=>{$("wire-menu").hidden=true;}]]) {
  document.addEventListener("pointerdown",event=>{
    if (!menu.hidden && !menu.contains(event.target)) hide();
  },true);
  window.addEventListener("resize",hide);
  window.addEventListener("blur",hide);
  menu.onkeydown=event=>{
    event.stopPropagation();
    if (menu===canvasMenu && (event.ctrlKey || event.metaKey) && event.key.toLowerCase()==="v") {
      event.preventDefault();
      $("canvas-paste").click();
      return;
    }
    if (event.key==="Escape" || event.key==="Tab") {
      const trigger=menu===caseMenu ? menuSheet?.tab : $("canvas-world").querySelector(".node.selected");
      hide();
      trigger?.focus({preventScroll:true});
    } else if (event.key==="ArrowDown" || event.key==="ArrowUp") {
      event.preventDefault();
      const items=[...menu.querySelectorAll("button:enabled")];
      if (!items.length) return;
      items[(items.indexOf(document.activeElement)+(event.key==="ArrowUp"?-1:1)+items.length)%items.length].focus();
    }
  };
}

function clearSheetMarker() {
  for (const {item} of sheets) item.classList.remove("insert-before","insert-after");
}
function endSheetDrag() {
  draggedSheet?.item.classList.remove("dragging");
  draggedSheet=null;
  clearSheetMarker();
}
function insertionIndex(x) {
  const index=sheets.findIndex(({item})=>{
    const rect=item.getBoundingClientRect();
    return x<rect.left+rect.width/2;
  });
  return index<0?sheets.length:index;
}
sheetStrip.ondragover=event=>{
  if (!draggedSheet) return;
  event.preventDefault();
  event.dataTransfer.dropEffect="move";
  const rect=sheetStrip.getBoundingClientRect();
  if (event.clientX<rect.left+24) sheetStrip.scrollLeft-=24;
  if (event.clientX>rect.right-24) sheetStrip.scrollLeft+=24;
  const index=insertionIndex(event.clientX);
  clearSheetMarker();
  if (index===sheets.length) sheets.at(-1).item.classList.add("insert-after");
  else sheets[index].item.classList.add("insert-before");
};
sheetStrip.ondrop=event=>{
  if (!draggedSheet) return;
  event.preventDefault();
  const sheet=draggedSheet, from=sheets.indexOf(sheet), slot=insertionIndex(event.clientX);
  const to=slot>from?slot-1:slot;
  endSheetDrag();
  if (from===to) return;
  sheets.splice(from,1);
  sheets.splice(to,0,sheet);
  sheetStrip.insertBefore(sheet.item,sheets[to+1]?.item ?? null);
  updateSheetTabs();
};

function addSheet(name,saved=null,index=sheets.length) {
  if (simulationController) return;
  if (!name) {
    do { name="Case "+(++sheetSequence); } while (sheets.some(s=>s.name===name));
  }
  const item=document.createElement("div"), tab=document.createElement("button"), close=document.createElement("button");
  const sheet={name,item,tab,close,saved,token:Symbol()};
  item.className="sheet-item";
  item.setAttribute("role","presentation");
  tab.type=close.type="button";
  tab.setAttribute("role","tab");
  tab.setAttribute("aria-controls","sheet-workspace");
  tab.setAttribute("aria-haspopup","menu");
  tab.setAttribute("aria-expanded","false");
  item.oncontextmenu=event=>{
    event.preventDefault();
    openCaseMenu(sheet,event.clientX,event.clientY);
  };
  tab.draggable=true;
  tab.ondragstart=event=>{
    hideCaseMenu();
    draggedSheet=sheet;
    event.dataTransfer.effectAllowed="move";
    event.dataTransfer.setData("application/x-modelica-case",sheet.name);
    item.classList.add("dragging");
  };
  tab.ondragend=endSheetDrag;
  tab.onclick=()=>selectSheet(sheet);
  tab.ondblclick=()=>renameSheet(sheet);
  tab.onkeydown=event=>{
    const i=sheets.indexOf(sheet);
    if (event.key==="ContextMenu" || (event.shiftKey && event.key==="F10")) {
      const box=tab.getBoundingClientRect();
      openCaseMenu(sheet,box.left,box.top);
    } else if (event.key==="F2") renameSheet(sheet);
    else if (event.key==="Home") selectSheet(sheets[0]);
    else if (event.key==="End") selectSheet(sheets.at(-1));
    else if (event.key==="ArrowRight" || event.key==="ArrowLeft")
      selectSheet(sheets[(i+(event.key==="ArrowRight"?1:-1)+sheets.length)%sheets.length]);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  close.className="sheet-close";
  close.textContent="×";
  close.onclick=()=>closeSheet(sheet);
  item.append(tab,close);
  sheetStrip.insertBefore(item,sheets[index]?.item ?? null);
  sheets.splice(index,0,sheet);
  if (activeSheet) selectSheet(sheet);
  else {
    activeSheet=sheet;
    updateSheetTabs();
  }
}
$("add-sheet").onclick=()=>addSheet();
addSheet();
