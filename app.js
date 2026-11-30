"use strict";

const definitions = {
  fixedTemperature: {name: "固定溫度", modelicaClass: "Modelica.Thermal.HeatTransfer.Sources.FixedTemperature",
    parameter: "溫度 T", unit: "K", value: 263.15},
  thermalConductor: {name: "熱導體", modelicaClass: "Modelica.Thermal.HeatTransfer.Components.ThermalConductor",
    parameter: "熱導度 G", unit: "W/K", value: 10000 / 30},
  mixingVolume: {name: "混合容積", modelicaClass: "Buildings.Fluid.MixingVolumes.MixingVolume",
    parameter: "房間體積 V", unit: "m³", value: 180},
  fixedHeatFlow: {name: "固定熱流", modelicaClass: "Modelica.Thermal.HeatTransfer.Sources.FixedHeatFlow",
    parameter: "熱流率 Q_flow", unit: "W", value: 1000},
  medium: {name: "空氣介質", modelicaClass: "Buildings.Media.Air"}
};
const portNames = type => type === "thermalConductor" ? ["p", "n"] : type === "medium" ? [] : ["p"];
const defaultRotation = type => type === "medium" ? 0 :
  ["fixedTemperature", "fixedHeatFlow"].includes(type) ? 90 : 270;
const $ = id => document.getElementById(id);
let model = {diagramVersion: 2, components: [], wires: [], stopTime: 1};
let selected = null;
let pending = null;
let revision = 0;
let codeTimer;
let noticeTimer;
let simulationResult = null;
let selectedVariables = new Set();
let replayTime = 0;
let replayFrame = null;
let replayLastFrame = null;
const positionLimit = 1000000;
const view = {x: 0, y: 0, scale: 1};

function notify(text, error = false) {
  const box = $("message");
  box.textContent = text;
  box.classList.toggle("error", error);
  box.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { box.hidden = true; }, error ? 15000 : 4000);
}

async function post(path, body) {
  if (path === "/api/model") return {code: CircuitEngine.generate(body)};
  if (path === "/api/simulate") return CircuitEngine.simulate(body, text => {
    $("compiler-status").textContent = text;
  });
  throw new Error("不支援的操作。");
}

function invalidate() {
  revision++;
  clearResults();
  $("result-state").textContent = "尚未執行";
  $("compiler-status").textContent = "模擬時載入 OpenModelica";
  $("compiler-status").classList.remove("error");
  clearTimeout(codeTimer);
  const current = revision;
  codeTimer = setTimeout(async () => {
    try {
      const result = await post("/api/model", model);
      if (current === revision) $("code").textContent = result.code;
    } catch (error) {
      if (current === revision) $("code").textContent = `無法產生程式碼：${error.message}`;
    }
  }, 100);
}

function clearResults() {
  pauseReplay();
  simulationResult = null;
  selectedVariables = new Set();
  replayTime = 0;
  updateReplayControls();
  $("plot-empty").hidden = false;
  $("plot-area").hidden = true;
  $("plot").replaceChildren();
  $("workspace-variables").replaceChildren();
  $("workspace-empty").hidden = false;
  $("workspace-count").textContent = "0";
}

function activateTab(tabId, choices) {
  for (const [id, panel] of choices) {
    const active = id === tabId;
    $(id).classList.toggle("active", active);
    $(id).setAttribute("aria-selected", String(active));
    $(id).tabIndex = active ? 0 : -1;
    $(panel).hidden = !active;
  }
  if (choices === primaryTabs) {
    $("model-settings").hidden = tabId === "tab-plotting";
    $("result-sidebar").hidden = tabId !== "tab-plotting";
    if (tabId !== "tab-plotting") pauseReplay();
  }
  if (choices === viewTabs) $("canvas-navigation").hidden = tabId !== "tab-model-view";
}

const primaryTabs = [["tab-modeling", "modeling"], ["tab-plotting", "plotting"]];
const viewTabs = [["tab-model-view", "model-view"], ["tab-code-view", "code-view"]];
function wireTabs(choices) {
  for (const [id] of choices) {
    $(id).addEventListener("click", () => activateTab(id, choices));
    $(id).addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const index = choices.findIndex(([name]) => name === id);
      const next = event.key === "Home" ? 0 : event.key === "End" ? choices.length - 1 :
        (index + (event.key === "ArrowRight" ? 1 : -1) + choices.length) % choices.length;
      activateTab(choices[next][0], choices);
      $(choices[next][0]).focus();
    });
  }
}
wireTabs(primaryTabs);
wireTabs(viewTabs);

function updateView() {
  $("canvas-world").style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
  $("zoom-level").textContent = `${Number((view.scale * 100).toPrecision(3))}%`;
  $("canvas").style.backgroundSize = `${WireRouter.gridSize * view.scale}px ${WireRouter.gridSize * view.scale}px`;
  const halfGrid = WireRouter.gridSize * view.scale / 2;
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

function fitView() {
  const canvas = $("canvas");
  if (!model.components.length) {
    view.x = 0; view.y = 0; view.scale = 1;
  } else {
    const router = WireRouter.create(model.components, model.wires);
    const routePoints = model.wires.flatMap((wire, index) =>
      (wire.route && router.validManual(index, wire.route) ? wire.route : router.route(index)) || []);
    const minX = Math.min(...model.components.map(item => item.x), ...routePoints.map(point => point.x));
    const minY = Math.min(...model.components.map(item => item.y), ...routePoints.map(point => point.y));
    const maxX = Math.max(...model.components.map(item => item.x + 120), ...routePoints.map(point => point.x));
    const maxY = Math.max(...model.components.map(item => item.y + 72), ...routePoints.map(point => point.y));
    const margin = 30;
    view.scale = Math.min(2, Math.max(0.00001, (canvas.clientWidth - 2 * margin) / (maxX - minX)),
      Math.max(0.00001, (canvas.clientHeight - 2 * margin) / (maxY - minY)));
    view.x = (canvas.clientWidth - (maxX - minX) * view.scale) / 2 - minX * view.scale;
    view.y = (canvas.clientHeight - (maxY - minY) * view.scale) / 2 - minY * view.scale;
  }
  updateView();
}

function portPosition(endpoint) {
  const item = model.components.find(part => part.id === endpoint.id);
  if (!item) return null;
  return WireRouter.port(item, endpoint.port);
}

function symbol(type, rotation = 0) {
  const symbolRotation = (rotation - defaultRotation(type) + 360) % 360;
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 120 72");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("symbol");
  const group = document.createElementNS(ns, "g");
  group.setAttribute("transform", `translate(60 36) rotate(${symbolRotation}) translate(-60 -36)`);
  const shapes = {
    fixedTemperature: [
      {d: "M 24 4 H 96 V 68 H 24 Z", className: "icon-body"},
      {d: "M 24 4 L 88 68 M 24 22 L 70 68 M 24 40 L 52 68 M 42 4 L 96 58 M 60 4 L 96 40 M 78 4 L 96 22", className: "icon-hatch"},
      {d: "M 42 46 V 59 M 42 52 L 51 46 M 42 52 L 51 59", className: "icon-detail"},
      {d: "M 24 36 H 87 M 82 29 L 91 36 L 82 43 M 91 36 H 120", className: "icon-flow"}
    ],
    thermalConductor: [
      {d: "M 20 12 H 100 V 60 H 20 Z", className: "icon-body"},
      {d: "M 20 12 L 68 60 M 32 12 L 80 60 M 44 12 L 92 60 M 60 12 L 100 52 M 80 12 L 100 32", className: "icon-hatch"},
      {d: "M 0 36 H 20 M 20 12 V 60 M 100 12 V 60 M 100 36 H 120", className: "icon-detail"}
    ],
    mixingVolume: [
      {d: "M 22 10 H 98 V 62 H 22 Z", className: "icon-volume"},
      {d: "M 26 38 C 34 31 42 45 50 38 S 66 31 74 38 S 90 45 94 38 V 58 H 26 Z", className: "icon-fluid"},
      {d: "M 26 38 C 34 31 42 45 50 38 S 66 31 74 38 S 90 45 94 38 M 0 36 H 22", className: "icon-detail"}
    ],
    fixedHeatFlow: [
      {d: "M 0 24 H 82 M 0 48 H 82", className: "icon-flow"},
      {d: "M 76 17 L 88 24 L 76 31 Z M 76 41 L 88 48 L 76 55 Z M 94 14 H 108 V 58 H 94 Z", className: "icon-terminal"},
      {d: "M 108 36 H 120", className: "icon-flow"}
    ],
    medium: [
      {d: "M 18 24 H 42 L 50 31 H 102 V 58 H 18 Z", className: "icon-package"},
      {d: "M 18 24 V 17 H 45 L 53 24 H 102", className: "icon-detail"},
      {d: "M 25 37 H 94 M 25 44 H 78 M 25 51 H 88", className: "icon-package-detail"}
    ]
  };
  for (const {d, className} of shapes[type]) {
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", d);
    path.setAttribute("class", className);
    group.append(path);
  }
  svg.append(group);
  return svg;
}

function drawWires() {
  const svg = $("wires");
  svg.replaceChildren();
  function wirePoint(event) {
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
  }
  const router = WireRouter.create(model.components, model.wires);
  const failed = [], adjusted = [];
  const routes = model.wires.map((wire, index) => {
    const route = router.route(index);
    if (wire.route && !router.validManual(index, wire.route))
      adjusted.push(`${wire.from.id}.${wire.from.port} ↔ ${wire.to.id}.${wire.to.port}`);
    return route;
  });
  const geometry = WireRouter.crossings(model.wires, routes);
  const ns = "http://www.w3.org/2000/svg";
  const medium = model.components.find(part => part.type === "medium");
  if (medium) for (const volume of model.components.filter(part => part.type === "mixingVolume")) {
    const start = {x: medium.x + 60, y: medium.y + 72};
    const end = {x: volume.x + 60, y: volume.y};
    const middleY = WireRouter.snap((start.y + end.y) / 2);
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", `M ${start.x} ${start.y} L ${start.x} ${middleY} L ${end.x} ${middleY} L ${end.x} ${end.y}`);
    path.setAttribute("class", "medium-link");
    const title = document.createElementNS(ns, "title");
    title.textContent = "Medium package 設定關聯；不是物理端口連線";
    path.append(title);
    svg.append(path);
  }
  function pathData(route, index, firstSegment = 0) {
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
  const hitGroups = [];
  for (const [index, wire] of model.wires.entries()) {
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
    path.setAttribute("class", points ? "wire" : "wire wire-unrouted");
    const title = document.createElementNS(ns, "title");
    title.textContent = "拖曳線段調整位置；點擊後確認是否刪除連線";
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
        connectToWire(index, points, wirePoint(event));
        return;
      }
      const removed = dependentWires([index]);
      const branches = [...removed].filter(i => i !== index).map(i => {
        const w = model.wires[i]; return `${w.from.id}.${w.from.port} ↔ ${w.to.id}.${w.to.port}`;
      });
      const suffix = branches.length ? `\n也會刪除 ${branches.length} 條分支：\n${branches.join("\n")}` : "";
      if (!confirm(`確定刪除連線 ${wire.from.id}.${wire.from.port} ↔ ${wire.to.id}.${wire.to.port}？${suffix}`)) return;
      removeWires(removed);
      render();
      invalidate();
    };
    for (const target of [path, hitGroup]) {
      if (points) target.addEventListener("pointerdown", pointerDown);
      target.addEventListener("click", click);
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
        bridge.setAttribute("class", className);
        svg.append(bridge);
      }
    }
  }
  svg.append(...hitGroups);
  for (const point of geometry.junctions) {
    const dot = document.createElementNS(ns, "circle");
    dot.setAttribute("cx", point.x); dot.setAttribute("cy", point.y); dot.setAttribute("r", "4");
    dot.setAttribute("class", "wire-junction");
    svg.append(dot);
  }
  const warnings = [];
  if (failed.length) warnings.push(`連線無法繞開重疊元件或到達接點：${failed.join("、")}。請移開重疊元件。`);
  if (adjusted.length) warnings.push(`手動線路受元件位置影響，暫以自動繞線顯示：${adjusted.join("、")}。`);
  if (geometry.ambiguous) warnings.push("不同熱傳網路的線段重疊，或跨線位置太靠近線段端點，請拖曳線段分開，以免誤認為連接。");
  $("wire-warning").hidden = !warnings.length;
  $("wire-warning").textContent = warnings.join(" ");
}

function connect(endpoint) {
  if (!pending) {
    pending = endpoint;
    $("wire-hint").textContent = "請選擇另一個端點或線段";
  } else {
    const a = `${pending.id}.${pending.port}`, b = `${endpoint.id}.${endpoint.port}`;
    const exists = model.wires.some(w => {
      const from = `${w.from.id}.${w.from.port}`, to = `${w.to.id}.${w.to.port}`;
      return (from === a && to === b) || (from === b && to === a);
    });
    if (a === b) notify("請選擇不同的端點。", true);
    else if (exists) notify("這條連線已存在。", true);
    else {
      model.wires.push({from: pending, to: endpoint});
      invalidate();
    }
    pending = null;
    $("wire-hint").textContent = "就緒";
  }
  render();
}

function dependentWires(indices) {
  const removed = new Set(indices);
  for (let i = 0; i < model.wires.length; i++) {
    const branch = model.wires[i].branch;
    if (branch && removed.has(branch.parent)) removed.add(i);
  }
  return removed;
}

function removeWires(removed) {
  const indices = new Map(), kept = [];
  model.wires.forEach((wire, index) => {
    if (!removed.has(index)) { indices.set(index, kept.length); kept.push(wire); }
  });
  for (const wire of kept) if (wire.branch) wire.branch.parent = indices.get(wire.branch.parent);
  model.wires = kept;
}

function connectToWire(index, route, point) {
  const parent = model.wires[index], target = parent.from;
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
  const trial = [...model.wires, wire], router = WireRouter.create(model.components, trial);
  if (!router.route(trial.length - 1)) {
    notify("無法從元件端點繞線至此位置，請移開元件或選擇其他位置。", true); return;
  }
  model.wires.push(wire);
  pending = null; $("wire-hint").textContent = "就緒";
  render(); invalidate();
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
        const source = wire.from.id === item.id && portNames(item.type).length === 1 ?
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
    if (wire.branch && wire.from.id === item.id && portNames(item.type).length === 1) candidate = null;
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

function makeNode(item) {
  const def = definitions[item.type];
  const node = document.createElement("div");
  node.className = "node" + (item.id === selected ? " selected" : "");
  node.style.left = item.x + "px";
  node.style.top = item.y + "px";
  node.setAttribute("aria-label", `${def.name} ${item.id}`);
  const icon = symbol(item.type, item.rotation || 0);
  const details = document.createElement("div");
  details.className = "node-label";
  const name = document.createElement("strong");
  name.textContent = item.id;
  const value = document.createElement("small");
  if (def.parameter) value.textContent = `${Number(item.value.toPrecision(5))} ${def.unit}`;
  else value.textContent = def.name;
  if (item.type === "medium")
    value.textContent = `${Number((item.pDefault / 1000).toPrecision(4))} kPa · ${item.tDefault} K`;
  if (item.type === "medium") node.classList.add("node-medium");
  details.append(name, value);
  node.append(icon, details);
  for (const port of portNames(item.type)) {
    const button = document.createElement("button");
    button.className = `port ${port}` + (pending && pending.id === item.id && pending.port === port ? " active" : "");
    const position = WireRouter.port(item, port);
    button.style.left = `${position.x - item.x}px`;
    button.style.top = `${position.y - item.y}px`;
    const connector = CircuitEngine.connectorName(item.type, port);
    button.title = `${item.id}.${connector}`;
    button.setAttribute("aria-label", `連接 ${item.id}.${connector}`);
    const label = document.createElement("span");
    const dx = position.x - (item.x + 60), dy = position.y - (item.y + 36);
    label.className = `port-name ${Math.abs(dx) >= Math.abs(dy) ?
      dx < 0 ? "port-name-left" : "port-name-right" :
      dy < 0 ? "port-name-top" : "port-name-bottom"}`;
    label.textContent = connector;
    button.append(label);
    button.addEventListener("pointerdown", event => event.stopPropagation());
    button.addEventListener("click", event => { event.stopPropagation(); connect({id: item.id, port}); });
    node.append(button);
  }
  node.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    event.stopPropagation();
    selected = item.id;
    renderProperties();
    document.querySelectorAll(".node").forEach(element => element.classList.remove("selected"));
    node.classList.add("selected");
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
      item.x = Math.max(-limit, Math.min(limit, WireRouter.snap(x + dx / view.scale)));
      item.y = Math.max(-limit, Math.min(limit, WireRouter.snap(y + dy / view.scale)));
      moveComponentRoutes(item, originalRoutes, originalWires);
      node.style.left = item.x + "px";
      node.style.top = item.y + "px";
      drawWires();
    }
    function end() {
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerup", end);
      node.removeEventListener("pointercancel", end);
      if (Math.abs(item.x) >= positionLimit - WireRouter.gridSize || Math.abs(item.y) >= positionLimit - WireRouter.gridSize) notify("元件已達畫布座標上限。", true);
      if (moved) invalidate();
    }
  });
  return node;
}

function renderProperties() {
  const container = $("properties");
  container.replaceChildren();
  const item = model.components.find(part => part.id === selected);
  if (!item) {
    container.className = "properties-empty";
    const icon = document.createElement("span"); icon.textContent = "◇";
    const title = document.createElement("strong"); title.textContent = "尚未選取元件";
    const hint = document.createElement("p"); hint.textContent = "點擊元件查看其屬性";
    container.append(icon, title, hint);
    return;
  }
  container.className = "properties-form";
  const def = definitions[item.type];
  const label = document.createElement("label"); label.textContent = "元件名稱";
  const detail = document.createElement("div"); detail.className = "detail"; detail.textContent = item.id;
  const kindLabel = document.createElement("label"); kindLabel.textContent = "Modelica 類型";
  const kind = document.createElement("div"); kind.className = "detail modelica-class";
  kind.textContent = def.modelicaClass; kind.title = def.modelicaClass;
  container.append(label, detail, kindLabel, kind);
  if (item.type === "medium") {
    const note = document.createElement("p");
    note.className = "detail medium-description";
    note.textContent = "此為 Buildings.Media.Air 的 package 設定，不是熱端口元件。MixingVolume 會以 redeclare package 使用它。";
    container.append(note);
    for (const [field, title, unit, min, max] of [
      ["pDefault", "預設壓力 p_default", "Pa", 0.000001, 1e8],
      ["tDefault", "預設溫度 T_default", "K", 0.000001, 1e4],
      ["xWater", "水蒸氣質量分率 X_default[1]", "kg/kg", 0, 1]
    ]) {
      const fieldLabel = document.createElement("label");
      fieldLabel.textContent = `${title} (${unit})`;
      const input = document.createElement("input");
      input.type = "number"; input.step = "any"; input.value = item[field];
      input.addEventListener("change", () => {
        const value = Number(input.value);
        if (input.value.trim() === "" || !Number.isFinite(value) || value < min || value > max) {
          notify(`${title} 必須介於 ${min} 與 ${max}。`, true);
          input.value = item[field];
          return;
        }
        item[field] = value;
        render();
        invalidate();
      });
      container.append(fieldLabel, input);
    }
    return;
  }
  const rotationLabel = document.createElement("label");
  rotationLabel.textContent = "旋轉方向";
  const rotationControls = document.createElement("div");
  rotationControls.className = "rotation-controls";
  for (const [label, delta] of [["↶ 向左 90°", -90], ["↷ 向右 90°", 90]]) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button subtle";
    button.textContent = label;
    button.addEventListener("click", () => {
      item.rotation = ((item.rotation || 0) + delta + 360) % 360;
      render();
    });
    rotationControls.append(button);
  }
  container.append(rotationLabel, rotationControls);
  if (def.parameter) {
    const valueLabel = document.createElement("label"); valueLabel.textContent = `${def.parameter} (${def.unit})`;
    const input = document.createElement("input"); input.type = "number"; input.step = "any"; input.value = item.value;
    input.addEventListener("change", () => {
      if (input.value.trim() === "" || !Number.isFinite(Number(input.value)) ||
          (["fixedTemperature", "thermalConductor", "mixingVolume"].includes(item.type) &&
            Number(input.value) <= 0)) {
        notify("請輸入有效的數值；此元件的參數必須大於零。", true);
        input.value = item.value;
        return;
      }
      item.value = Number(input.value);
      render();
      invalidate();
    });
    container.append(valueLabel, input);
  }
}

function render() {
  const canvas = $("canvas-world");
  canvas.querySelectorAll(".node").forEach(node => node.remove());
  for (const item of model.components) canvas.append(makeNode(item));
  $("empty").hidden = model.components.length > 0;
  $("count").textContent = `${model.components.length} 個元件 · ${model.wires.length} 條連線`;
  drawWires();
  renderProperties();
}

function addComponent(type, x, y) {
  if (type === "medium" && model.components.some(item => item.type === "medium")) {
    notify("每個模型共用一個 Medium package。", true);
    return;
  }
  const baseId = type === "medium" ? "MediumA" : type;
  let index = 1;
  let id = type === "medium" ? baseId : `${type}${index}`;
  while (model.components.some(item => item.id === id)) id = `${baseId}${++index}`;
  if (Math.abs(x) > positionLimit || Math.abs(y) > positionLimit) {
    notify("元件位置超出畫布座標範圍，請先平移或填滿視窗。", true);
    return;
  }
  const limit = Math.floor(positionLimit / WireRouter.gridSize) * WireRouter.gridSize;
  const component = {id, type, rotation: defaultRotation(type),
    x: Math.max(-limit, Math.min(limit, WireRouter.snap(x))),
    y: Math.max(-limit, Math.min(limit, WireRouter.snap(y)))};
  if (definitions[type].parameter) component.value = definitions[type].value;
  if (type === "medium") {
    component.pDefault = 101325;
    component.tDefault = 293.15;
    component.xWater = 0.01;
    const volume = model.components.find(item => item.type === "mixingVolume");
    if (volume) { component.x = volume.x; component.y = volume.y - 120; }
  }
  if (type === "mixingVolume") {
    let medium = model.components.find(item => item.type === "medium");
    if (!medium) {
      let mediumId = "MediumA", suffix = 1;
      while (model.components.some(item => item.id === mediumId)) mediumId = `MediumA${++suffix}`;
      medium = {id: mediumId, type: "medium", rotation: 0, x: component.x, y: component.y - 120,
        pDefault: 101325, tDefault: 293.15, xWater: 0.01};
      model.components.push(medium);
    } else {
      medium.x = component.x;
      medium.y = component.y - 120;
    }
  }
  model.components.push(component);
  selected = component.id;
  render();
  invalidate();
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

function loadSystem1() {
  const sample = {
    diagramVersion: 2,
    components: [
      {id: "MediumA", type: "medium", pDefault: 101325, tDefault: 293.15, xWater: 0.01, x: 480, y: 0},
      {id: "TOut", type: "fixedTemperature", value: 263.15, rotation: 90, x: 0, y: 120},
      {id: "theCon", type: "thermalConductor", value: 10000 / 30, rotation: 270, x: 240, y: 120},
      {id: "vol", type: "mixingVolume", value: 180, rotation: 270, x: 480, y: 120},
      {id: "preHea", type: "fixedHeatFlow", value: 1000, rotation: 0, x: 360, y: 288}
    ],
    wires: [
      {from: {id: "TOut", port: "p"}, to: {id: "theCon", port: "p"}},
      {from: {id: "theCon", port: "n"}, to: {id: "vol", port: "p"}},
      {from: {id: "preHea", port: "p"}, to: {id: "vol", port: "p"}, branch: {parent: 1, fraction: 0.75}}
    ],
    stopTime: 10800
  };
  installModel(sample);
}

function installModel(sample) {
  const layout = CircuitLayout.optimize(sample.components, sample.wires);
  if (!layout) {
    notify("無法建立範例的優化布局，原模型未變更。", true);
    return;
  }
  model = {...sample, components: layout.components, wires: layout.wires};
  $("stop-time").value = model.stopTime;
  selected = null; pending = null; $("wire-hint").textContent = "就緒";
  render(); fitView(); invalidate();
}

function variableQuantity(name) {
  if (name === "time") return {quantity: "時間", unit: "s"};
  const derivative = /^der\((.+)\)$/.exec(name);
  const parts = (derivative ? derivative[1] : name).split(".");
  const component = model.components.find(item => item.id === parts[0]);
  if (!component) return null;
  const field = parts.slice(1).join(".");
  let quantity = null;
  if (["T", "port.T", "port_a.T", "port_b.T", "heatPort.T"].includes(field) &&
      ["fixedTemperature", "mixingVolume", "thermalConductor", "fixedHeatFlow"].includes(component.type))
    quantity = {quantity: "溫度", unit: "K"};
  if (["Q_flow", "port.Q_flow", "port_a.Q_flow", "port_b.Q_flow", "heatPort.Q_flow"].includes(field) &&
      ["fixedTemperature", "mixingVolume", "thermalConductor", "fixedHeatFlow"].includes(component.type))
    quantity = {quantity: "熱流率", unit: "W"};
  else if (field === "dT" && component.type === "thermalConductor")
    quantity = {quantity: "溫差", unit: "K"};
  else if (field === "G" && component.type === "thermalConductor")
    quantity = {quantity: "熱導度", unit: "W/K"};
  else if (field === "m" && component.type === "mixingVolume")
    quantity = {quantity: "空氣質量", unit: "kg"};
  else if (field === "V" && component.type === "mixingVolume")
    quantity = {quantity: "房間體積", unit: "m³"};
  if (!quantity || !derivative) return quantity;
  return {quantity: `${quantity.quantity}變化率`, unit: `${quantity.unit}/s`};
}

function drawPlot(result) {
  const svg = $("plot");
  svg.replaceChildren();
  const times = result[0].points.map(p => p[0]);
  const values = result.flatMap(series => series.points.map(point => point[1]));
  const minT = Math.min(...times), maxT = Math.max(...times), minV = Math.min(...values), maxV = Math.max(...values);
  const padding = minV === maxV ? Math.max(Math.abs(minV) * 0.05, 1) : 0;
  const bottomV = minV - padding, topV = maxV + padding;
  const spanT = maxT - minT || 1, spanV = topV - bottomV;
  $("plot-y-ticks").replaceChildren();
  const tickValues = Array.from({length: 5}, (_, i) => topV - i * spanV / 4);
  let tickLabels;
  for (let precision = 4; precision <= 17; precision++) {
    tickLabels = tickValues.map(value => Number(value.toPrecision(precision)).toString());
    if (new Set(tickLabels).size === tickValues.length) break;
  }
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
  const colors = ["#607bf3", "#e36a4a", "#27977c", "#a05cc5", "#c48a22", "#397da8"];
  $("plot-label").replaceChildren();
  result.forEach((series, index) => {
    const visible = [];
    for (const point of series.points) {
      if (point[0] <= replayTime) visible.push(point);
      else {
        const previous = visible.at(-1);
        if (previous && point[0] > previous[0]) {
          const ratio = (replayTime - previous[0]) / (point[0] - previous[0]);
          visible.push([replayTime, previous[1] + ratio * (point[1] - previous[1])]);
        }
        break;
      }
    }
    const color = colors[index % colors.length];
    const line = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    line.setAttribute("points", visible.map(([t, v]) => `${(t - minT) / spanT * 590 + 5},${180 - (v - bottomV) / spanV * 170}`).join(" "));
    line.setAttribute("fill", "none"); line.setAttribute("stroke", color); line.setAttribute("stroke-width", "2.5"); line.setAttribute("vector-effect", "non-scaling-stroke"); svg.append(line);
    if (visible.length) {
      const [t, v] = visible.at(-1);
      const marker = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      marker.setAttribute("cx", String((t - minT) / spanT * 590 + 5));
      marker.setAttribute("cy", String(180 - (v - bottomV) / spanV * 170));
      marker.setAttribute("r", "3"); marker.setAttribute("fill", color); svg.append(marker);
    }
    const legend = document.createElement("span");
    legend.className = "plot-series"; legend.setAttribute("role", "listitem");
    const swatch = document.createElement("span");
    swatch.className = "plot-series-swatch"; swatch.style.backgroundColor = color;
    legend.append(swatch, document.createTextNode(`${series.variable}　${series.min.toPrecision(4)} – ${series.max.toPrecision(4)}`));
    $("plot-label").append(legend);
  });
  svg.setAttribute("aria-label", `${result.map(series => series.variable).join("、")}：隨時間變化圖`);
  $("plot-range").replaceChildren();
  for (const text of [`${minT.toPrecision(3)} s`, `時間 (s)`, `${maxT.toPrecision(3)} s`]) {
    const span = document.createElement("span"); span.textContent = text; $("plot-range").append(span);
  }
  $("plot-empty").hidden = true; $("plot-area").hidden = false;
}

function showVariable(index, openPlotting = true) {
  if (!simulationResult) return;
  if (selectedVariables.has(index)) selectedVariables.delete(index);
  else selectedVariables.add(index);
  document.querySelectorAll(".workspace-variable").forEach(button => {
    const selected = selectedVariables.has(Number(button.dataset.index));
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
    button.title = `${selected ? "隱藏" : "顯示"} ${simulationResult.names[Number(button.dataset.index)]} 曲線`;
  });
  drawSelectedVariables();
  if (openPlotting) activateTab("tab-plotting", primaryTabs);
}

function drawSelectedVariables() {
  if (!simulationResult || selectedVariables.size === 0) {
    $("plot-label").replaceChildren();
    $("plot").replaceChildren();
    $("plot-empty").hidden = false;
    $("plot-area").hidden = true;
    return;
  }
  const times = simulationResult.columns[simulationResult.timeIndex];
  const series = [...selectedVariables].map(index => {
    const values = simulationResult.columns[index];
    return {
      variable: simulationResult.names[index],
      min: Math.min(...values),
      max: Math.max(...values),
      points: times.map((time, i) => [time, values[i]])
    };
  });
  drawPlot(series);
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

function redrawReplay() {
  updateReplayControls();
  if (simulationResult) drawSelectedVariables();
}

$("replay-play").addEventListener("click", () => {
  if (!simulationResult || replayFrame !== null) return;
  const times = simulationResult.columns[simulationResult.timeIndex];
  const first = times[0], last = times.at(-1);
  if (replayTime >= last) replayTime = first;
  replayLastFrame = null;
  const tick = timestamp => {
    if (replayLastFrame !== null) {
      replayTime = Math.min(last, replayTime + (timestamp - replayLastFrame) / 1000 * Number($("replay-speed").value));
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
$("replay-pause").addEventListener("click", pauseReplay);
$("replay-progress").addEventListener("input", event => {
  if (!simulationResult) return;
  const times = simulationResult.columns[simulationResult.timeIndex];
  replayTime = times[0] + (times.at(-1) - times[0]) * Number(event.target.value) / 10000;
  replayLastFrame = null;
  redrawReplay();
});
$("replay-speed").addEventListener("change", () => { replayLastFrame = null; });

function showResults(result) {
  simulationResult = result;
  selectedVariables = new Set();
  replayTime = result.columns[result.timeIndex].at(-1);
  updateReplayControls();
  const body = $("workspace-variables");
  body.replaceChildren();
  result.names.forEach((name, index) => {
    const row = document.createElement("tr"), nameCell = document.createElement("td"), valueCell = document.createElement("td");
    const button = document.createElement("button");
    button.type = "button"; button.className = "workspace-variable"; button.dataset.index = String(index);
    button.textContent = name; button.title = `繪製 ${name}`; button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => showVariable(index));
    nameCell.append(button);
    const value = result.columns[index].at(-1);
    valueCell.textContent = Number(value.toPrecision(7)).toString();
    valueCell.title = String(value);
    const unitCell = document.createElement("td");
    const metadata = variableQuantity(name);
    unitCell.textContent = metadata ? metadata.unit : "—";
    row.append(nameCell, valueCell, unitCell); body.append(row);
  });
  $("workspace-count").textContent = String(result.names.length);
  $("workspace-empty").hidden = true;
  const mixingVolume = model.components.find(item => item.type === "mixingVolume");
  const preferred = mixingVolume ? result.names.indexOf(`${mixingVolume.id}.T`) : -1;
  const index = preferred >= 0 ? preferred : result.names.findIndex((_, i) => i !== result.timeIndex);
  if (index >= 0) showVariable(index, false);
  $("result-state").textContent = "模擬完成";
}

function resizeWorkspaceColumns(boundary, delta) {
  const columns = [$("workspace-name-column"), $("workspace-value-column"), $("workspace-unit-column")];
  if (!Number.isInteger(boundary) || boundary < 0 || boundary >= columns.length - 1) return;
  const minimums = [56, 48, 32];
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
  resizeSidebar(0);
  resizeInspector(0);
});
$("toggle-port-names").addEventListener("change", event => {
  $("canvas-world").classList.toggle("show-port-names", event.target.checked);
});
$("canvas-world").classList.toggle("show-port-names", $("toggle-port-names").checked);

for (const [type, def] of Object.entries(definitions)) {
  const button = document.createElement("button");
  button.className = "library-item"; button.draggable = true; button.title = def.modelicaClass;
  const icon = document.createElement("span"); icon.className = "component-icon"; icon.append(symbol(type, defaultRotation(type)));
  const text = document.createElement("span"), name = document.createElement("strong");
  const className = document.createElement("small");
  name.textContent = def.name; className.textContent = def.modelicaClass.split(".").at(-1);
  text.append(name, className); button.append(icon, text);
  button.addEventListener("dragstart", event => event.dataTransfer.setData("text/plain", type));
  button.addEventListener("click", () => {
    activateTab("tab-modeling", primaryTabs); activateTab("tab-model-view", viewTabs);
    const canvas = $("canvas"), rect = canvas.getBoundingClientRect();
    const center = canvasPoint(rect.left + canvas.clientWidth / 2, rect.top + canvas.clientHeight / 2);
    addComponent(type, center.x - 60, center.y - 36);
  });
  $("thermal-library").append(button);
}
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
$("optimize-layout").addEventListener("click", () => {
  if (!model.components.length) { notify("請先新增元件再優化布局。"); return; }
  if (model.wires.some(wire => wire.route) &&
      !confirm("優化布局可能重新排列元件並取代手動線路位置，確定繼續？")) return;
  const layout = CircuitLayout.optimize(model.components, model.wires);
  if (!layout) {
    notify("無法為此模型找到完整的自動線路；原布局及手動線路未變更。", true);
    return;
  }
  if (layout.unchanged) {
    notify("未找到更整齊且不增加交叉或轉折的布局；原布局保持不變。");
    return;
  }
  const {components, wires} = layout;
  const router = WireRouter.create(components, wires);
  const routes = wires.map((wire, index) => router.route(index));
  const ambiguous = WireRouter.crossings(wires, routes).ambiguous;
  model.components = components;
  model.wires = wires;
  pending = null; $("wire-hint").textContent = "就緒";
  render(); fitView();
  notify(ambiguous ? "布局已更新；部分線路重疊或交叉位置過近，請依畫布警告手動調整。" :
    "布局已更新；模型連接與模擬結果保持不變。", ambiguous);
});
$("canvas").addEventListener("click", event => {
  if (panned) { panned = false; return; }
  if (event.target === $("canvas")) {
    selected = null; pending = null; $("wire-hint").textContent = "就緒"; render();
  }
});
function removeSelected() {
  if (!selected) return;
  const selectedPart = model.components.find(item => item.id === selected);
  if (selectedPart && selectedPart.type === "medium" &&
      model.components.some(item => item.type === "mixingVolume")) {
    notify("此 Medium package 正由混合容積使用；請先移除混合容積。", true);
    return;
  }
  const removed = dependentWires(model.wires.map((wire, index) =>
    wire.from.id === selected || wire.to.id === selected ? index : -1).filter(index => index >= 0));
  model.components = model.components.filter(item => item.id !== selected);
  removeWires(removed);
  selected = null; pending = null; $("wire-hint").textContent = "就緒"; render(); invalidate();
}
$("delete").addEventListener("click", removeSelected);
document.addEventListener("pointerdown", event => {
  const menu = $("simulation-settings-menu");
  if (menu.open && !menu.contains(event.target)) menu.open = false;
}, true);
document.addEventListener("keydown", event => {
  const menu = $("simulation-settings-menu");
  if (event.key === "Escape" && menu.open) {
    event.preventDefault();
    menu.open = false;
    $("simulation-settings-toggle").focus();
    return;
  }
  if ((event.key === "Delete" || event.key === "Backspace") && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
    event.preventDefault(); removeSelected();
  }
  if (event.key === "Escape") { pending = null; $("wire-hint").textContent = "就緒"; render(); }
});
$("clear").addEventListener("click", () => {
  if (!confirm("確定要清空畫布？")) return;
  model.components = []; model.wires = []; selected = null; pending = null; $("wire-hint").textContent = "就緒"; render(); invalidate();
});
$("sample").addEventListener("click", () => {
  if (model.components.length && !confirm("載入範例會取代目前的模型，確定繼續？")) return;
  activateTab("tab-modeling", primaryTabs); activateTab("tab-model-view", viewTabs);
  loadSystem1();
});
$("stop-time").addEventListener("change", event => {
  const value = Number(event.target.value);
  if (!event.target.value || !Number.isFinite(value) || value <= 0 || value > 1e6) {
    notify("結束時間必須大於 0 且不超過 1000000 秒。", true); event.target.value = model.stopTime; return;
  }
  model.stopTime = value; invalidate();
});
$("simulate").addEventListener("click", async () => {
  const button = $("simulate"), current = revision;
  clearResults();
  $("compiler-status").classList.remove("error");
  button.disabled = true; button.textContent = "模擬中…"; $("result-state").textContent = "執行中";
  try {
    const result = await post("/api/simulate", model);
    if (current === revision) { showResults(result); notify("OpenModelica 模擬完成；請切換到結果頁，在變數工作區選擇變數。"); }
    else notify("模型已變更，已忽略舊的模擬結果。");
  } catch (error) {
    if (current === revision) $("result-state").textContent = "模擬失敗";
    $("compiler-status").textContent = "OpenModelica 模擬失敗";
    $("compiler-status").classList.add("error");
    notify(error.message, true);
  } finally { button.disabled = false; button.textContent = "▶　執行模擬"; }
});
$("copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("code").textContent); notify("已複製 Modelica 程式碼。"); }
  catch (error) { notify(`複製失敗：${error.message}`, true); }
});
$("save").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(model, null, 2)], {type: "application/json"}));
  const link = document.createElement("a"); link.href = url; link.download = "circuit.json"; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
$("load").addEventListener("change", async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (file.size > 256000) throw new Error("檔案超過大小上限。");
    const candidate = JSON.parse(await file.text());
    if (candidate && Array.isArray(candidate.components)) {
      const volume = candidate.components.find(item => item && item.type === "mixingVolume");
      if (volume && !candidate.components.some(item => item && item.type === "medium")) {
        let id = "MediumA", suffix = 1;
        while (candidate.components.some(item => item && item.id === id)) id = `MediumA${++suffix}`;
        candidate.components.push({id, type: "medium", rotation: 0,
          x: volume.x, y: volume.y - 120, pDefault: 101325, tDefault: 293.15, xWater: 0.01});
      }
    }
    await post("/api/model", candidate);
    if (typeof candidate.stopTime !== "number" || !Number.isFinite(candidate.stopTime) || candidate.stopTime <= 0 || candidate.stopTime > 1e6 ||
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
    model = candidate; selected = null; pending = null; $("wire-hint").textContent = "就緒"; $("stop-time").value = model.stopTime;
    activateTab("tab-modeling", primaryTabs); activateTab("tab-model-view", viewTabs);
    render(); fitView(); invalidate();
    notify(`模型已匯入。${adjusted ? " 元件與線路已對齊格點。" : ""}${rerouted ? " 部分手動線路已重新繞線。" : ""}`);
  } catch (error) { notify(`匯入失敗：${error.message}`, true); }
  finally { event.target.value = ""; }
});
loadSystem1();
