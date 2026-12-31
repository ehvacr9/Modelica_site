"use strict";

const output = document.getElementById("results");
document.getElementById("app").addEventListener("load", async event => {
  const app = event.target.contentWindow, doc = app.document;
  const $ = id => doc.getElementById(id);
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const state = () => app.eval("structuredClone(model)");
  function literalModel(base) {
    const data = structuredClone(base);
    for (const part of data.components) for (const key of Object.keys(part)) {
      if (Object.hasOwn(base.parameters, part[key]))
        part[key] = app.eval("CircuitEngine").evaluateParameter(base, part[key]);
    }
    delete data.parameters;
    delete data.parameterDescriptions;
    return data;
  }
  function loadLiteralRoom() {
    app.loadSystem1();
    const room = literalModel(state());
    delete room.components.find(part => part.id === "vol").mFlow;
    app.installModel(room);
  }
  function setParameters(text) {
    $("parameter-rows").replaceChildren();
    for (const line of text.split("\n").filter(Boolean)) {
      const [name, value] = line.split("=");
      app.addParameterRow(name, app.parameterInputValue(value));
    }
    app.addParameterRow();
  }
  const parameterValue = name => [...$("parameter-rows").rows].find(row =>
    row.cells[0].firstChild.value === name).cells[1].firstChild;
  function discardParameters() {
    $("parameters").dispatchEvent(new app.KeyboardEvent("keydown", {key:"Escape"}));
    $("tab-modeling").click();
  }
  const select = id => app.eval(`selected = ${JSON.stringify(id)}; renderProperties()`);
  const field = name => {
    const input = $("properties").querySelector(`[data-field="${name}"]`);
    const section = input?.closest("details");
    if (section) section.open = true;
    return input;
  };
  const change = (input, value) => {
    assert(input && !input.disabled && !input.readOnly, "缺少可編輯欄位");
    assert(!input.closest("details:not([open]), .property-field[hidden], [role=tabpanel][hidden]"), "參數分類未顯示 " + input.dataset.field);
    input.value = String(value);
    input.dispatchEvent(new app.Event("change", {bubbles:true}));
  };
  const clean = () => {
    const confirm = app.confirm;
    try { app.confirm = () => true; $("clear").click(); }
    finally { app.confirm = confirm; }
  };
  const componentState = component => {
    const {rotation, ...rest} = component;
    return Object.fromEntries(Object.entries({...rest, rotation:rotation ?? 0}).sort(([a], [b]) => a.localeCompare(b)));
  };
  function movePart(id, dx, dy) {
    const node = doc.querySelector(`[data-component-id="${id}"]`);
    const scale = app.eval("view.scale");
    node.setPointerCapture = () => {};
    for (const [type, x, y] of [["pointerdown", 100, 100],
      ["pointermove", 100 + dx * scale, 100 + dy * scale],
      ["pointerup", 100 + dx * scale, 100 + dy * scale]])
      node.dispatchEvent(new app.PointerEvent(type, {button:0, pointerId:41, bubbles:true, clientX:x, clientY:y}));
  }
  function selectPart(id) {
    const node = doc.querySelector(`[data-component-id="${id}"]`);
    assert(node, `找不到元件 ${id}`);
    node.setPointerCapture = () => {};
    for (const type of ["pointerdown", "pointerup"])
      node.dispatchEvent(new app.PointerEvent(type, {button:0, pointerId:43, bubbles:true}));
  }
  function addFromLibrary(type) {
    const definition = app.eval("definitions")[type];
    const group = doc.querySelector(`[data-category="${definition.category}"]`);
    if (!group.open) group.querySelector("summary").click();
    const button = [...group.querySelectorAll(".library-item")].find(item => item.title === definition.modelicaClass);
    assert(button, `元件庫缺少 ${type}`);
    button.click();
    assert($("component-dialog").open, `${type} 的預覽未開啟`);
    $("add-preview-component").click();
    assert(!$("component-dialog").open, `${type} 的預覽未關閉`);
  }
  function clickPort(endpoint) {
    const node = doc.querySelector(`[data-component-id="${endpoint.id}"]`);
    const port = node?.querySelector(`.port.${endpoint.port}`);
    assert(port, `找不到可連接端點 ${endpoint.id}.${endpoint.port}`);
    const rect = port.getBoundingClientRect();
    const hit = doc.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    assert(hit === port || port.contains(hit), `端點 ${endpoint.id}.${endpoint.port} 遭遮擋或位於視窗外`);
    port.click();
    if ($("weather-tap-dialog").open) $("weather-tap-confirm").click();
  }
  function clickWire(index, point) {
    const svg = $("wires"), path = svg.querySelectorAll(":scope > .wire")[index];
    assert(path, `找不到第 ${index} 條線`);
    const screen = new app.DOMPoint(point.x, point.y).matrixTransform(svg.getScreenCTM());
    path.dispatchEvent(new app.MouseEvent("click", {bubbles:true, clientX:screen.x, clientY:screen.y}));
  }
  function dragSegment(index, point, dx, dy) {
    const svg = $("wires"), path = svg.querySelectorAll(":scope > .wire")[index];
    const start = new app.DOMPoint(point.x, point.y).matrixTransform(svg.getScreenCTM());
    const scale = app.eval("view.scale");
    path.setPointerCapture = () => {};
    for (const [type, x, y] of [["pointerdown", start.x, start.y],
      ["pointermove", start.x + dx * scale, start.y + dy * scale],
      ["pointerup", start.x + dx * scale, start.y + dy * scale]])
      path.dispatchEvent(new app.PointerEvent(type, {button:0, pointerId:42, bubbles:true, clientX:x, clientY:y}));
  }
  const tests = [];
  const reconstructed = [];
  function test(name, fn) { tests.push([name, fn]); }

  for (const example of ["System1", "System2"]) {
    test(`${example}: reconstructs component values and connections through editor interactions`, () => {
      clean();
      app[`load${example}`]();
      const expected = state(), expectedCode = app.eval("CircuitEngine.generate(model, true)");
      for (const part of expected.components) {
        selectPart(part.id);
        for (const key of Object.keys(part).filter(key => !["type", "x", "y", "rotation"].includes(key)))
          assert(field(key) && !field(key).disabled && !field(key).readOnly, `${part.id}.${key} 在載入範例後不可編輯`);
        for (const setting of app.eval("CircuitEngine").editableParameters[part.type] || []) {
          const input = field(setting.field);
          assert(input && !input.disabled && !input.readOnly, `${part.id}.${setting.field} 的 Schema 欄位不可編輯`);
          if (setting.options)
            assert(JSON.stringify([...input.options].map(option => option.value)) === JSON.stringify(setting.options),
              `${part.id}.${setting.field} 的選項與 Schema 不一致`);
        }
      }
      clean();
      assert(state().components.length === 0 && state().wires.length === 0, "重建前畫布必須為空");
      if (expected.parameters) {
        $("model-parameters").click();
        $("parameter-rows").replaceChildren();
        for (const [name,value] of Object.entries(expected.parameters))
          app.addParameterRow(name,value,expected.parameterDescriptions[name]);
        app.addParameterRow();
        $("tab-modeling").click();
      }
      for (const part of expected.components) {
        addFromLibrary(part.type);
        let current = state().components.at(-1);
        assert(current.type === part.type, `無法新增 ${part.id}`);
        change(field("id"), part.id);
        current = state().components.find(item => item.id === part.id);
        assert(current, `無法命名 ${part.id}`);
        for (const [key, value] of Object.entries(part)) {
          if (["id", "type", "x", "y", "rotation"].includes(key)) continue;
          change(field(key), value);
          assert(state().components.find(item => item.id === part.id)[key] === value, `${part.id}.${key} 未設定`);
        }
        while ((state().components.find(item => item.id === part.id).rotation ?? 0) !== (part.rotation ?? 0)) {
          const button = $("properties").querySelector(".rotation-controls button:last-child");
          assert(button, `${part.id} 無法旋轉`);
          button.click();
        }
      }
      for (const part of expected.components) {
        const current = state().components.find(item => item.id === part.id);
        if (current.x !== part.x || current.y !== part.y)
          movePart(part.id, part.x - current.x, part.y - current.y);
      }
      $("tab-solver").click();
      change($("stop-time"), expected.stopTime);
      $("tab-modeling").click();
      for (const wire of expected.wires) {
        clickPort(wire.from);
        if (wire.branch) {
          const route = app.eval(`WireRouter.create(model.components, model.wires).route(${wire.branch.parent})`);
          assert(route, "無法取得分支主線");
          const point = app.eval("WireRouter.pointAt")(route, wire.branch.fraction);
          clickWire(wire.branch.parent, point);
        } else clickPort(wire.to);
      }
      if (example === "System2") {
        const route = app.eval("WireRouter.create(model.components, model.wires).route(7)");
        // Recreate the return duct below the supply row from the current layout.
        const target = expected.wires[7].route;
        dragSegment(7, {x:900, y:route[1].y}, 0, target[1].y - route[1].y);
        dragSegment(7, {x:route[2].x, y:(target[2].y+target[3].y)/2}, target[2].x - route[2].x, 0);
      }
      const actual = state();
      const {components:ignoredComponents, wires:ignoredWires, ...actualSettings} = actual;
      const {components:ignoredExpectedComponents, wires:ignoredExpectedWires, ...expectedSettings} = expected;
      assert(JSON.stringify(Object.entries(actualSettings).sort()) === JSON.stringify(Object.entries(expectedSettings).sort()), "模型其他狀態不一致");
      assert(JSON.stringify(actual.components.map(componentState)) === JSON.stringify(expected.components.map(componentState)),
        "元件參數或資料型別不一致");
      // Manually drawn wires can omit cached routes. Compare the rendered geometry.
      const router = app.eval("WireRouter.create(model.components, model.wires)");
      assert(actual.wires.length === expected.wires.length, "連線數量不一致");
      actual.wires.forEach((wire,i) => {
        const rendered = expected.wires[i].route ? {...wire,route:router.route(i)} : wire;
        assert(JSON.stringify(rendered) === JSON.stringify(expected.wires[i]),
          "第 " + i + " 條連線不同 " + JSON.stringify([rendered,expected.wires[i]]));
      });
      assert(app.eval("CircuitEngine.generate(model, true)") === expectedCode, "產生的 Modelica 程式碼不一致");
      reconstructed.push({example, expected, actual});
    });
  }

  test("renaming updates existing and pending connections and rejects invalid names", () => {
    clean();
    app.addComponent("fixedTemperature", 0, 0);
    app.addComponent("fixedHeatFlow", 240, 0);
    app.connect({id:"fixedTemperature1", port:"p"});
    app.connect({id:"fixedHeatFlow1", port:"p"});
    app.connect({id:"fixedHeatFlow1", port:"p"});
    select("fixedHeatFlow1");
    change(field("id"), "heat");
    assert(state().wires[0].to.id === "heat" && app.eval("pending.id") === "heat",
      "更名應更新既有與待連接的端點");
    for (const invalid of ["model", "fixedTemperature1", "bad-name"]) {
      change(field("id"), invalid);
      assert(state().components.some(part => part.id === "heat") && field("id").value === "heat",
        `應拒絕無效名稱 ${invalid}`);
    }
  });

  test("new volume supports an optional nominal flow", () => {
    clean();
    app.addComponent("mixingVolume", 0, 0);
    change(field("mFlow"), 0.65);
    assert(state().components.find(part => part.type === "mixingVolume").mFlow === 0.65,
      "新混合容積的額定流率應可設定");
    change(field("mFlow"), "");
    assert(!Object.hasOwn(state().components.find(part => part.type === "mixingVolume"), "mFlow"),
      "清空額定流率後應恢復預設計算");
  });

  test("room volume can bind to an explicit model parameter", () => {
    loadLiteralRoom();
    $("model-parameters").click();
    setParameters("V=200");
    $("tab-modeling").click();
    assert($("parameters").hidden && state().parameters.V === 200,
      "無法明確定義房間體積");
    select("vol");
    assert($("code").textContent.includes("mA_flow_nominal=180*1.2*6/3600") &&
      $("code").textContent.includes("V=180,"), "未綁定時不應更改房間或流率");
    change(field("value"), "V");
    assert(state().components.find(item => item.id === "vol").value === "V" &&
      $("code").textContent.includes("mA_flow_nominal=(V)*1.2*6/3600") &&
      $("code").textContent.includes("V=V,"), "房間體積未綁定模型參數");
    $("model-parameters").click();
    setParameters("V=-1");
    $("tab-modeling").click();
    assert(!$("parameters").hidden && !$("parameters-error").hidden && state().parameters.V === 200,
      "不應接受超出房間體積範圍的參數");
    setParameters("");
    $("tab-modeling").click();
    assert(!$("parameters").hidden && !$("parameters-error").hidden, "移除仍在使用的參數應被拒絕");
    discardParameters();
  });

  test("room and control signal can bind to an explicit nominal air flow parameter", () => {
    app.installModel(literalModel(app.system2Model()));
    $("model-parameters").click();
    setParameters("mA_flow_nominal=0.7");
    $("tab-modeling").click();
    assert($("parameters").hidden && state().parameters.mA_flow_nominal === 0.7,
      "無法明確定義額定空氣質量流率");
    const original = state().components.find(item => item.id === "vol").mFlow;
    assert($("code").textContent.includes(`m_flow_nominal=${original},`),
      "未綁定時不應更改房間流率");
    select("vol");
    change(field("mFlow"), "mA_flow_nominal");
    select("mAir_flow");
    change(field("value"), "mA_flow_nominal");
    assert(state().components.find(item => item.id === "vol").mFlow === "mA_flow_nominal" &&
      state().components.find(item => item.id === "mAir_flow").value === "mA_flow_nominal" &&
      $("code").textContent.includes("mAir_flow(k=mA_flow_nominal)"), "無法綁定額定流率");
    $("model-parameters").click();
    const nominal = parameterValue("mA_flow_nominal");
    nominal.value = "-1";
    $("tab-modeling").click();
    assert(!$("parameters").hidden && !$("parameters-error").hidden &&
      state().parameters.mA_flow_nominal === 0.7, "不應接受超出房間流率範圍的參數");
    nominal.value = "";
    $("tab-modeling").click();
    assert(!$("parameters").hidden && !$("parameters-error").hidden,
      "移除仍在使用的參數應被拒絕");
    discardParameters();
  });

  test("parameter tab keeps both sidebars, splitter positions and selected fields", () => {
    app.loadSystem2();
    select("vol");
    const bounds = () => ["library-panel","sidebar-resizer","inspector-resizer","inspector-panel"].map(id => {
      const rect = $(id).getBoundingClientRect();
      assert(rect.width > 0 && rect.height > 0, id + " 未顯示");
      return [rect.x,rect.width];
    });
    const before = bounds(), volume = field("value");
    $("model-parameters").click();
    assert(!$("parameters").hidden && $("modeling").hidden && $("plotting").hidden &&
      JSON.stringify(bounds()) === JSON.stringify(before) && volume === field("value") && volume.offsetWidth,
      "切換參數時只能變更中央工作區");
    change(volume, "220");
    assert(app.parameterCandidate().components.find(part => part.id === "vol").value === 220, "側欄編輯未同步");
    $("tab-modeling").click();
    assert(field("value").value === "220" && JSON.stringify(bounds()) === JSON.stringify(before), "切回建模後狀態改變");
  });

  test("parameter drafts can be selected, edited and discarded from the inspector without leaving the page", () => {
    const enter = (input, value) => {
      input.focus();
      input.value = value;
      input.dispatchEvent(new app.Event("input", {bubbles:true}));
    };
    app.loadSystem1();
    $("model-parameters").click();
    change($("parameter-component"), "vol");
    const [name,value] = $("parameter-rows").lastElementChild.querySelectorAll("textarea");
    enter(name,"roomSize");
    assert(parameterValue("V").closest("tr").cells[2].textContent === "180 m³", "新增參數時應保留公式結果");
    enter(value,"100+120");
    const volume = field("value");
    volume.focus();
    assert($("parameter-option-roomSize")?.textContent.includes("220"), "未列出新參數");
    $("parameter-option-roomSize").click();
    assert(!$("parameters").hidden && volume.value === "roomSize" &&
      volume.nextElementSibling.textContent === "= 220", "無法在參數頁代入公式");
    enter(value,"250");
    assert(volume.nextElementSibling.textContent === "= 250", "右側計算值未更新");
    enter(value,"badValue");
    assert(!$("parameters-error").hidden && volume.nextElementSibling.textContent === "參數待確認", "無效公式仍顯示舊值");
    enter(value,"250");
    change($("parameter-component"),"preHea");
    change($("parameter-component"),"vol");
    assert(field("value").value === "roomSize" && field("value").nextElementSibling.textContent === "= 250", "切換元件遺失代入值");
    $("tab-modeling").click();
    assert(app.eval('CircuitEngine.evaluateParameter(model,"roomSize")') === 250 && field("value").value === "roomSize","未套用新綁定");
    $("model-parameters").click();
    enter(parameterValue("roomSize"),"300");
    const other = $("parameter-rows").lastElementChild.querySelectorAll("textarea");
    enter(other[0],"other");
    enter(other[1],"roomSize*2");
    field("value").focus();
    $("parameter-option-other").click();
    assert(field("value").nextElementSibling.textContent === "= 600", "公式編輯未即時同步");
    discardParameters();
    assert(field("value").value === "roomSize" && state().parameters.roomSize === 250 &&
      !Object.hasOwn(state().parameters,"other"), "放棄變更未還原綁定");
    app.loadSystem2();
    select("fan");
    $("model-parameters").click();
    enter(parameterValue("mA_flow_nominal"),"0.72");
    assert(field("value").nextElementSibling.textContent === "= 0.72", "共用流率未同步");
    discardParameters();
  });

  test("parameter page validates before simulation and supports binding or direct input", () => {
    loadLiteralRoom();
    $("model-parameters").click();
    const [name, value] = $("parameter-rows").querySelectorAll("textarea");
    const enter = (input, text) => { input.value = text; input.dispatchEvent(new app.Event("input")); };
    enter(name, "roomSize");
    enter(value, "missing");
    $("simulate").click();
    assert(!$("parameters").hidden && !$("parameters-error").hidden && !$("simulation-dialog").open,
      "無效參數不得啟動模擬");
    enter(value, "100+120");
    $("tab-modeling").click();
    select("vol");
    const volume = field("value");
    volume.focus();
    const option = $("parameter-option-roomSize");
    assert(!$("parameter-picker").hidden && option && option.textContent.includes("220") &&
      !$("parameter-option-V"), "參數選單應顯示計算值並排除自身");
    option.click();
    assert(state().components.find(p=>p.id==="vol").value === "roomSize" &&
      $("code").textContent.includes("V=roomSize"), "未綁定參數");
    $("model-parameters").click();
    enter($("parameter-rows").querySelectorAll("textarea")[1], "250");
    $("tab-modeling").click();
    assert(app.eval('CircuitEngine.evaluateParameter(model,"V")') === 250, "參數修改未同步");
    change(field("value"), "200");
    assert(state().components.find(p=>p.id==="vol").value === 200, "無法解除參數綁定");
  });

  test("example loads preserve the active tab and replace the four-column parameter table", () => {
    const confirm = app.confirm;
    try {
      app.confirm = () => true;
      $("model-parameters").click();
      $("sample").click();
      $("load-example").click();
      const rows = $("parameter-rows").rows;
      assert(!$("parameters").hidden && rows.length === 4 && rows[0].cells.length === 4 &&
        rows[0].cells[2].textContent === "180 m³" && rows[0].cells[3].firstChild.value === "房間體積", "System1 參數錯誤");
      $("sample-system2").click();
      $("load-system2").click();
      assert(!$("parameters").hidden && rows.length === 17 && parameterValue("mW_flow_nominal").closest("tr")
        .cells[2].textContent.endsWith(" kg/s"), "System2 參數錯誤");
      change($("parameter-component"), "fan");
      const heat = parameterValue("QRooInt_flow");
      heat.value = "1500";
      heat.dispatchEvent(new app.Event("input", {bubbles:true}));
      assert(parameterValue("QRooC_flow_nominal").closest("tr").cells[2].textContent === "-3500 W" &&
        field("value").nextElementSibling.textContent === "= 0.7538105", "流率公式未同步");
      $("tab-plotting").click();
      assert(state().parameters.QRooInt_flow === 1500, "未套用表格");
      $("sample").click();
      $("load-example").click();
      assert(!$("plotting").hidden && rows.length === 4, "結果頁載入範例跳回建模");
    } finally {
      app.confirm = confirm;
      $("tab-modeling").click();
    }
  });

  test("parameter columns resize proportionally within the available space", () => {
    app.loadSystem2();
    $("model-parameters").click();
    const original = JSON.stringify(state());
    const handles = [...doc.querySelectorAll(".parameter-resizer")];
    const width = i => handles[i].parentElement.offsetWidth;
    const fit = (i, shiftKey=false) => handles[i].dispatchEvent(new app.MouseEvent("dblclick", {shiftKey}));
    const saved = app.localStorage.getItem("modelica.parameterWidths");
    try {
      fit(1, true);
      const panel = $("parameters");
      const table = $("parameter-rows").closest("table");
      const fits = () => panel.scrollWidth <= panel.clientWidth + 1 &&
        Math.abs(table.offsetWidth + 4 - panel.clientWidth) <= 1;
      const before = width(1), total = table.offsetWidth;
      const handle = handles[1];
      handle.setPointerCapture = () => {};
      for (const [type,x] of [["pointerdown",100],["pointermove",240],["lostpointercapture",240]])
        handle.dispatchEvent(new app.PointerEvent(type,{pointerId:7,clientX:x}));
      assert(width(1) > before && fits(), "拖曳公式欄應保留四欄可見");
      const proportion = width(1)/total;
      for (const available of [640, 460, 320]) {
        panel.style.width = available + "px";
        assert(fits() && Math.abs(width(1)/table.offsetWidth - proportion) < 0.01, "縮放後應保留比例且無水平捲動");
      }
      panel.style.width = "460px";
      const formula = parameterValue("QCoiC_flow_nominal");
      const name = formula.closest("tr").cells[0].firstChild;
      const description = formula.closest("tr").cells[3].firstChild;
      for (const i of [0,1,3]) {
        for (let step=0; step<60; step++)
          handles[i].dispatchEvent(new app.KeyboardEvent("keydown",{key:"ArrowLeft"}));
      }
      for (const field of [name,formula,description]) {
        assert(field.clientHeight > 38 && field.scrollHeight <= field.clientHeight + 1 &&
          field.scrollWidth <= field.clientWidth + 1, "窄欄應自動換行並完整顯示 " + field.value);
      }
      panel.style.width = "";
      fit(0);
      assert(name.clientHeight === 38 && name.value === "QCoiC_flow_nominal", "名稱換行不得改變參數名稱");
      fit(1);
      assert(fits() && formula.scrollHeight <= formula.clientHeight + 1, "配合最長公式不得撐寬表格");
      const narrow = width(3);
      handles[3].dispatchEvent(new app.KeyboardEvent("keydown",{key:"ArrowRight"}));
      assert(Math.abs(width(3)-narrow-16) <= 1, "說明欄鍵盤調整失敗");
      fit(3);
      for (const row of [...$("parameter-rows").rows].slice(0,-1)) for (const index of [0,1,3]) {
        const input = row.cells[index].firstChild;
        assert(input.scrollWidth <= input.clientWidth + 1, "自動調寬後文字仍被截斷 " + input.value);
      }
      assert(fits(), "配合說明欄後表格超出畫面");
      const size = width(1);
      $("tab-modeling").click();
      $("model-parameters").click();
      assert(width(1) === size && JSON.stringify(state()) === original, "切頁後欄寬或模型資料有變");
    } finally {
      $("parameters").style.width = "";
      fit(1, true);
      if (saved) app.localStorage.setItem("modelica.parameterWidths", saved);
      $("tab-modeling").click();
    }
  });

  test("expression, result and description are independent", () => {
    app.loadSystem1();
    $("model-parameters").click();
    const row = $("parameter-rows").lastElementChild;
    const [name, expression, description] = row.querySelectorAll("textarea");
    const enter = (input, text) => {
      input.value = text;
      input.dispatchEvent(new app.Event("input", {bubbles:true}));
    };
    enter(name,"htc");
    enter(expression,"10[W/m^2/K]");
    enter(description,"熱傳係數");
    const result = row.cells[2];
    assert(result.textContent === "10 W/(m²·K)" && !result.querySelector("input"), "結果應唯讀");
    enter(expression,"20[kg_CO2/m^3]");
    assert(result.querySelector("sub")?.textContent === "CO2", "單位下標錯誤");
    enter(expression,"10[bad]");
    assert(!$("parameters-error").hidden && result.textContent === "—" &&
      parameterValue("V").closest("tr").cells[2].textContent === "180 m³", "無效單位影響其他列");
    enter(expression,"1[kW]");
    change($("parameter-component"),"preHea");
    field("value").focus();
    $("parameter-option-htc").click();
    assert(field("value").nextElementSibling.textContent === "= 1000", "代入未使用換算值");
    $("tab-modeling").click();
    $("model-parameters").click();
    assert(parameterValue("htc").value === "1[kW]" &&
      parameterValue("htc").closest("tr").cells[3].firstChild.value === "熱傳係數", "切換分頁遺失資料");
    $("tab-modeling").click();
  });

  test("parameter units are read-only and use the original model values", () => {
    app.loadSystem2();
    const source = app.eval("CircuitEngine.generate(model, true)");
    $("model-parameters").click();
    const temp = parameterValue("TRooSet");
    assert(!$("parameter-rows").querySelector("select") && temp.value === "297.15[K]" &&
      temp.closest("tr").cells[2].textContent === "297.15 K", "應固定顯示模型單位與原始值");
    $("tab-modeling").click();
    assert(app.eval("CircuitEngine.generate(model, true)") === source, "檢視參數不得改變模擬輸入");
  });

  test("edit and replace a tutorial heat capacitor and restore its connections", () => {
    app.installModel(app.eval('CircuitEngine.createTutorial("Boiler.System1")'));
    select("heaCap");
    change(field("C"), "234567");
    assert(app.eval("CircuitEngine.generate(model,true)").includes("C=234567"), "熱容量未寫入程式碼");
    const before = state();
    const old = before.components.find(p => p.id === "heaCap");
    const wires = before.wires.filter(w => w.from.id === old.id || w.to.id === old.id);
    app.removeSelected();
    assert(wires.length && state().wires.length === before.wires.length-wires.length, "移除元件時未移除接線");
    doc.querySelector('.library-item[title="Modelica.Thermal.HeatTransfer.Components.HeatCapacitor"]').click();
    assert($("component-dialog").querySelector("svg.symbol"), "元件預覽未顯示");
    $("add-preview-component").click();
    const part = state().components.find(p => p.type === old.type);
    select(part.id);
    change(field("C"), "345678");
    for (const wire of wires) {
      for (const end of [wire.from, wire.to]) app.connect(end.id === old.id ? {...end, id:part.id} : end);
    }
    const code = app.eval("CircuitEngine.generate(model,true)");
    assert(code.includes(part.id + "(C=345678") && !code.includes("heaCap.") &&
      state().wires.length === before.wires.length, "替代元件未正確接回");
  });

  // Expected air/water circuit counts are independent of component IDs and
  // of the engine's grouping algorithm. Zero-port rooms have no fluid paths.
  const circuits = {
    "SpaceCooling.System1":[0,0], "SpaceCooling.System2":[1,1], "SpaceCooling.System3":[1,1],
    "ChillerPlant.DataCenter.ContinuousTimeControl":[1,2],
    "ChillerPlant.DataCenter.DiscreteTimeControl":[1,2],
    "ChillerPlant.DataCenter.Renewables":[0,0],
    "ChillerPlant.Guideline36.ClosedLoop":[1,1]
  };
  for (let i=1;i<=7;i++) circuits["Boiler.System"+i]=[0,i===1 ? 0 : 1];
  for (let i=1;i<=6;i++) circuits["CDL.System"+i]=[0,1];
  for (let i=0;i<=6;i++) circuits["SimpleHouse.SimpleHouse"+i]=[i===6 ? 1 : 0,i>=4 ? 1 : 0];

  for (const [key,[air,water]] of Object.entries(circuits)) test(key+" engineering units and fluid paths",()=>{
    const engine=app.eval("CircuitEngine");
    const sample=key==="SpaceCooling.System1" ? app.system1Model() :
      key==="SpaceCooling.System2" ? app.system2Model() : engine.createTutorial(key);
    app.installModel(sample);
    const before=state(), code=engine.generate(before,true);
    assert(before.tutorial===sample.tutorial && before.components.length===sample.components.length,"載入模型不符");
    const factors={"kg/h":3600,"kPa":1e-3,"bar":1e-5,"mH₂O":1/9806.65,"°C":1,"Δ°C":1,
      "kW":1e-3,"MW":1e-6,"RT":1/3516.8528420667,"min":1/60,"h":1/3600,"kJ":1e-3,
      "kWh":1/3600000,"g/kg":1000,"L":1000,"mm":1000,"°":180/Math.PI,"kW/K":0.001,"kJ/K":0.001,"%":100};
    let checked=0, suggestions=0, matches=0;
    for (const part of before.components) {
      select(part.id);
      for (const picker of $("properties").querySelectorAll(".property-unit")) {
        const wrapper=picker.closest(".property-field");
        if (wrapper.hidden) continue;
        const input=wrapper.querySelector('input[role="combobox"]'), name=input.dataset.field;
        field(name);
        const native=picker.value, initial=input.value, value=part[name];
        const options=engine.designChoices(before,part.id,name);
        if (options.links.length || options.matches.length || options.balance) {
          input.focus();
          const menu=$("parameter-picker");
          assert(!menu.hidden && !!$("derive-balance")===!!options.balance,part.id+"."+name+" 推導入口錯誤");
          for (const param of options.matches) {
            assert($("parameter-option-"+param)?.classList.contains("matched-unit"),"沒有標示同單位參數 "+param);
            matches++;
          }
          for (const link of options.links) {
            assert([...menu.querySelectorAll("[data-expression]")].some(b=>b.dataset.expression===link.expression),"缺少 "+link.expression);
            const trial=structuredClone(before);
            trial.components.find(p=>p.id===part.id)[name]=link.expression;
            const literal=structuredClone(trial);
            literal.components.find(p=>p.id===part.id)[name]=link.value;
            const linked=engine.generate(trial,true);
            assert(!linked.includes("@") && (!link.expression.includes("@") || linked===engine.generate(literal,true)),key+" 無法解析 "+link.expression);
            suggestions++;
          }
          input.blur();
        }
        const setting=engine.editableParameters[part.type]?.find(s=>s.field===name);
        const raw=value===undefined && setting ? engine.parameterSetting(part,setting) : value;
        const number=raw===undefined ? undefined : engine.evaluateParameter(before,raw);
        const reference=typeof value==="string" || (value===undefined && setting?.fallback);
        for (const option of [...picker.options].slice(1)) {
          const unit=option.value;
          change(picker,unit);
          const which=part.id+"."+name+" "+unit;
          assert(picker.value===unit && input.getAttribute("aria-label").includes(unit),which+" 單位標示");
          const caption=input.getAttribute("aria-label");
          if (name==="dp_nominal" && ["pressurePump","condenserPump"].includes(part.type))
            assert(caption.includes(unit==="mH₂O" ? "額定揚程" : "額定壓差"),which+" "+caption);
          if (["L/min","m³/h","CFM"].includes(unit)) {
            assert(!caption.includes("質量流率"),which+" "+caption);
            if (["pressureFan","plantFan","airFan"].includes(part.type)) assert(caption.includes("額定風量"),which);
          }
          if (number===undefined) continue;
          let factor=factors[unit];
          if (["L/min","m³/h","CFM"].includes(unit)) {
            const isAir=part.type==="coolingCoil" ? name==="value" : part.type==="dryCoil" ?
              name==="m2_flow_nominal" : engine.mediumFields[part.type][0].type==="medium";
            factor=(unit==="L/min" ? 60000 : unit==="CFM" ? 60/0.3048**3 : 3600)/(isAir ? 1.2 : 1000);
          }
          const expected=number*factor-(unit==="°C" ? 273.15 : 0);
          const output=input.nextElementSibling;
          if (reference) assert(input.value===initial && !output.hidden,which+" 公式引用被覆寫");
          const shown=reference ? output.textContent.replace(/^= /,"") :
            value===undefined ? input.placeholder.replace(/^預設：/,"") : input.value;
          assert(shown!=="" && Math.abs(Number(shown)-expected)<=Math.max(1,Math.abs(expected))*1e-6,
            which+" 顯示 "+shown+"，預期 "+expected);
          checked++;
        }
        change(picker,native);
        assert(input.value===initial,part.id+"."+name+" 未還原");
      }
    }
    assert(checked>0,"未檢查任何換算");
    if (air+water) assert(suggestions>0,key+" 未產生流量關聯");
    if (key.endsWith("Renewables")) assert(matches>0,"缺少電氣參數關聯");
    if (key.endsWith("SimpleHouse0")) assert(!suggestions,"只有氣象訊號，不應推薦流量");
    $("check-model").click();
    try {
      const rows=[...$("check-items").querySelectorAll(".check-row")].filter(r=>r.querySelector("details"));
      assert(!$("check-run").hidden && rows.length===air+water &&
        rows.filter(r=>r.textContent.includes("風路拓撲")).length===air &&
        rows.filter(r=>r.textContent.includes("水路拓撲")).length===water,"迴路數不符");
      const paths=rows.flatMap(row=>[...row.querySelectorAll("details p")].map(p=>p.textContent));
      if (/^(Boiler\.System[3-7]|CDL\.)/.test(key)) {
        assert(paths.some(p=>p.includes("pumRad") && p.includes("壓降 8 kPa")) &&
          paths.some(p=>p.includes("spl2") && p.includes("壓降 6.75 kPa")),"三通兩個端口的壓降錯誤");
      }
      if (water===2) assert(paths.some(p=>p.includes("cooTow") && p.includes("壓降 104.51 kPa") &&
        p.includes("壓差 130 kPa")),"冷卻水塔性能資料或泵浦壓差未計入");
      for (const row of rows) {
        row.querySelector("summary").click();
        assert(row.querySelector("details").open && !row.textContent.includes("未接"),"路徑未展開或有斷線");
      }
    } finally { $("check-dialog").close(); }
    assert(JSON.stringify(before)===JSON.stringify(state()) && code===engine.generate(state(),true),"換算或檢查異動模型");
  });

  test("heat recovery inherited flow tracks edits in the chosen units",()=>{
    app.loadSystem2();
    select("hex");
    const second=field("secondAirFlow");
    change(second.closest(".property-field").querySelector(".property-unit"),"kg/h");
    change(field("value"),0.5);
    assert(second.value==="" && second.nextElementSibling.textContent==="= 1800","預設流量沒有同步");
    change(second,900);
    change(field("value"),0.6);
    assert(second.nextElementSibling.hidden && second.value==="900","手動值應獨立");
    change(second,"");
    assert(!second.nextElementSibling.hidden && second.nextElementSibling.textContent==="= 2160" &&
      state().components.find(p=>p.id==="hex").secondAirFlow===undefined,"清空後應恢復連動");
  });

  test("smart links follow renames, block removal, and allow manual overrides",()=>{
    app.loadSystem2();
    select("fan");
    field("value").focus();
    const choice=$("parameter-picker").querySelector('[data-expression="@senTemSupAir.value"]');
    assert(choice && !$("parameter-picker").hidden,"缺少串聯流量建議");
    choice.click();
    select("senTemSupAir");
    change(field("id"),"mySensor");
    change(field("value"),0.44);
    app.removeSelected();
    assert(state().components.some(p=>p.id==="mySensor"),"不可移除被引用的來源");
    select("fan");
    assert(field("value").value==="@mySensor.value" && field("value").nextElementSibling.textContent==="= 0.44","名稱或數值未更新");
    change(field("value"),0.51);
    assert(state().components.find(p=>p.id==="fan").value===0.51,"手動輸入無法取代關聯");
  });
  test("linked parameter drafts update, discard, and re-open without changing solver input",()=>{
    app.loadSystem2();
    select("fan");
    const engine=app.eval("CircuitEngine"), prior=engine.generate(state(),true);
    $("model-parameters").click();
    field("value").focus();
    $("parameter-picker").querySelector('[data-expression="@senTemSupAir.value"]').click();
    const flow=parameterValue("mA_flow_nominal");
    flow.value="0.67[kg/s]";
    flow.dispatchEvent(new app.Event("input",{bubbles:true}));
    assert(field("value").nextElementSibling.textContent==="= 0.67","關聯未隨參數草稿更新");
    discardParameters();
    assert(engine.generate(state(),true)===prior,"取消草稿後應還原模型");
  });

  test("balance editor validates units and applies live expressions to an independent Case",()=>{
    app.loadSystem2();
    const original=app.eval("activeSheet");
    app.copySheet(original);
    try {
      select("cooCoi");
      field("waterFlow").focus();
      $("derive-balance").click();
      const delta=$("balance-delta");
      const enter=value=>{delta.value=value;delta.dispatchEvent(new app.Event("input",{bubbles:true}));};
      enter("0");
      assert($("balance-apply").disabled,"不應允許零溫差");
      change($("balance-mode"),"pair");
      $("balance-supply").value="TWSup_nominal";
      $("balance-return").value="TWRet_nominal";
      $("balance-return").dispatchEvent(new app.Event("input",{bubbles:true}));
      assert(delta.hidden && $("balance-result").textContent.includes("4 K"),"供回溫度未換算");
      assert(!$("balance-apply").disabled,$("balance-result").textContent);
      $("balance-apply").click();
      assert(field("waterFlow").value.startsWith("@flow("),"推導未套用");
      assert($("balance-cp").value==="4200","應沿用既有公式中的水比熱");
      change(field("coolingCapacity"),-21000);
      assert(Math.abs(app.eval("CircuitEngine.evaluateParameter(model,model.components.find(p=>p.id==='cooCoi').waterFlow)")-
        5/app.eval("CircuitEngine.evaluateParameter(model,'abs(TWRet_nominal-TWSup_nominal)')"))<1e-8,"變更容量後流量未更新");
      assert(!app.eval("CircuitEngine.generate(model,true)").includes("@"),"輸出殘留網站公式");
    } finally {
      $("balance-dialog").close();
      app.selectSheet(original);
    }
    assert(state().components.find(p=>p.id==="cooCoi").waterFlow==="mW_flow_nominal","Case 互相干擾");
  });
  for (const key of Object.keys(circuits)) test(key+" equipment sizing preview and application",()=>{
    const engine=app.eval("CircuitEngine"), sizing=app.eval("EquipmentSizing");
    app.installModel(key==="SpaceCooling.System1" ? app.system1Model() :
      key==="SpaceCooling.System2" ? app.system2Model() : engine.createTutorial(key));
    const before=state(), original=engine.generate(before,true);
    const context=engine.sizingContext(before);
    let first=null;
    for (const part of before.components) {
      for (const [i,spec] of sizing.ratings(part).entries()) {
        const target=sizing.describe(before,context,part,i);
        assert(target.current>0 && target.sources.length,part.id+"."+spec.key+" 無額定值");
        const plan=sizing.calculate(target,{demand:target.current*target.count,margin:10,standby:0});
        if (spec.fixed) {
          assert(plan.each===742 && plan.warnings.length && !Object.keys(plan.patch).length,"不可改寫固定主機性能");
          continue;
        }
        const trial=sizing.stage(before,target,plan);
        const id=target.linked.id;
        const updated=trial.candidate.components.find(p=>p.id===id);
        assert(Math.abs(updated[spec.key]-target.sign*target.current*1.1*spec.scale)<1e-6,part.id+"."+spec.key+" 設計值錯誤");
        assert(engine.generate(trial.candidate,true) && JSON.stringify(trial.candidate.wires)===JSON.stringify(before.wires),"不得破壞接線");
        first ??= part;
      }
    }
    assert(engine.generate(before,true)===original && engine.generate(state(),true)===original,"預覽異動原始模型");
    if (first) select(first.id);
    $("size-equipment").click();
    try {
      assert($("sizing-dialog").open,"選型視窗未開啟");
      if (!first) change($("size-target"),"+airFan");
      else assert($("size-target").value===first.id,"選型對象未跟隨所選設備");
      for (const part of before.components) {
        const specs=sizing.ratings(part);
        if (!specs.length) continue;
        change($("size-target"),part.id);
        for (const [i,spec] of specs.entries()) {
          change($("size-rating"),i);
          const unit=$("size-demand-unit"), value=$("size-demand").value;
          const preview=$("size-result").textContent, originalUnit=unit.value;
          assert(originalUnit===spec.unit && $("size-demand").readOnly && value,part.id+" 額定值來源");
          for (const option of [...unit.options].slice(1)) {
            change(unit,option.value);
            assert($("size-limit-unit").value===option.value && $("size-source").selectedOptions[0].text.endsWith(" "+option.value) &&
              $("size-result").textContent===preview,part.id+" "+option.value+" 選型結果改變");
          }
          change(unit,originalUnit);
          assert($("size-demand").value===value,part.id+" 單位往返誤差");
        }
      }
      if (first) change($("size-target"),first.id);
      change($("size-source"),"manual");
      const demand=$("size-demand");
      demand.value=first ? sizing.describe(before,context,first).current*1.05 : 1.5;
      demand.dispatchEvent(new app.Event("input",{bubbles:true}));
      const baseline=sizing.describe(before,context,first || {type:"airFan"});
      const plan=sizing.calculate(baseline,{demand:demand.valueAsNumber,margin:0,standby:0});
      // A newly added fan in the weather-only example is intentionally unwired.
      const expected=engine.generate(sizing.stage(before,baseline,plan).candidate,!!first);
      change($("size-demand-unit"),$("size-demand-unit").options[1].value);
      assert(engine.generate(state(),true)===original,"預覽改動求解輸入");
      if (!$("size-replace-row").hidden) {
        assert($("size-apply").disabled,"不得直接覆寫公式");
        $("size-replace").click();
      }
      assert(!$("size-apply").disabled,$("size-warning").textContent);
      $("size-apply").click();
      const after=state();
      assert(!$("sizing-dialog").open && JSON.stringify(before.wires)===JSON.stringify(after.wires),"設計值未套用");
      assert(engine.generate(after,!!first)===expected,key+" 切換單位後套用的 Modelica 程式碼不同");
      if (first) assert(expected!==original,"套用後求解輸入未更新");
      else assert(after.components.some(p=>p.type==="airFan" && p.value===1.5),"新增設備失敗");
    } finally { $("sizing-dialog").close(); }
  });

  test("custom parallel bank sizing separates head, capacity, spare and equipment count",()=>{
    const engine=app.eval("CircuitEngine"), sizing=app.eval("EquipmentSizing");
    const data={stopTime:10,components:[{type:"waterMedium",id:"w"},
      ...["a","b","c"].map((id,i)=>({id,type:"pressurePump",m_flow_nominal:i+1,dp_nominal:60000}))],wires:[]};
    for (const id of ["b","c"]) for (const port of ["pin0","pin1"])
      data.wires.push({from:{id:"a",port},to:{id,port}});
    const context=engine.sizingContext(data), target=sizing.describe(data,context,data.components[1]);
    const load={demand:4,margin:10,standby:1,pressure:75};
    const plan=sizing.calculate(target,load), trial=sizing.stage(data,target,plan);
    assert(plan.total===3 && plan.running===2 && plan.reserve===4.4 && trial.candidate.components.slice(1)
      .every(p=>p.m_flow_nominal===2.2 && p.dp_nominal===75000),"並聯升壓或備援分攤錯誤");
    assert(!sizing.selectRating(data,context,target,plan,null,75),"升壓不足不得推薦");
    assert(sizing.selectRating(data,context,target,plan,null,60).id==="c","同型設備排序錯誤");
    assert(sizing.calculate(target,{...load,demand:100,limit:110}).running===1,"浮點誤差導致多選設備");
    assert(sizing.calculate(target,{...load,limit:2}).warnings.length,"台數不符應禁止套用");
    for (const invalid of [{demand:0},{margin:-1},{standby:1.5},{delta:0},{limit:-2},{pressure:-1}]) {
      let failed=false;
      try {sizing.calculate(target,{...load,...invalid});} catch {failed=true;}
      assert(failed,"接受無效設計值");
    }
    data.wires=[{from:{id:"a",port:"pin1"},to:{id:"b",port:"pin0"}}];
    assert(sizing.describe(data,engine.sizingContext(data),data.components[1]).count===1,"串聯或拆線後不應合併計算容量");
  });

  test("select a matching rating without changing the reference equipment",()=>{
    app.loadSystem2();
    $("size-equipment").click();
    try {
      change($("size-target"),"+airFan");
      $("size-demand").value=1;
      $("size-demand").dispatchEvent(new app.Event("input",{bubbles:true}));
      assert(!$("size-reuse-row").hidden,"未列出現有風機規格");
      $("size-reuse").click();
      assert($("size-result").textContent.includes("2 台運轉"),"未依既有規格選擇台數");
      $("size-apply").click();
      const fans=state().components.filter(p=>p.type==="airFan");
      assert(fans.length===3 && fans[0].value==="mA_flow_nominal" && fans[1].value===fans[2].value &&
        fans[1].value>0.64 && fans[1].value<0.65,"新增規格錯誤或改寫原有引用");
    } finally { $("sizing-dialog").close(); }
  });

  test("sizing converts inputs, reference values and applied ratings without rounding drift",()=>{
    app.loadSystem2();
    const set=(id,n)=>{
      const el=$("size-"+id);
      el.value=n;
      el.dispatchEvent(new app.Event("input",{bubbles:true}));
    };
    const unit=(id,u)=>change($("size-"+id+"-unit"),u);
    const closeTo=(id,n)=>assert(Math.abs($("size-"+id).valueAsNumber-n)<1e-9*Math.max(1,n),id+" 換算錯誤 "+$("size-"+id).value);
    $("size-equipment").click();
    try {
      change($("size-target"),"+electricEIR");
      unit("demand","RT");
      closeTo("limit",742/3.5168528420667);
      assert($("size-limit").readOnly && !$("size-demand").value,"固定機型或空值被改寫");
      set("demand",300);
      unit("limit","kW");
      closeTo("demand",1055.05585262001);
      assert($("size-result").textContent.includes("2 台運轉"),"冷凍能力換算影響台數");
      change($("size-target"),"+pressurePump");
      unit("demand","L/min");
      unit("pressure","mH₂O");
      set("demand",120);
      set("limit",60);
      set("pressure",10);
      for (const u of ["kg/h","m³/h","kg/s"]) unit("limit",u);
      unit("pressure","kPa");
      closeTo("pressure",98.0665);
      closeTo("limit",1);
      closeTo("demand",2);
      unit("pressure","mH₂O");
      assert($("size-changes").textContent.includes("10 mH₂O") && $("size-pressure-label").textContent.includes("揚程"),"缺少揚程");
      change($("size-source"),"heat");
      set("demand",41.84);
      set("delta",5);
      unit("demand","RT");
      unit("delta","Δ°F");
      unit("cp","kJ/(kg·K)");
      unit("limit","L/min");
      closeTo("cp",4.184);
      closeTo("delta",9);
      closeTo("demand",41.84/3.5168528420667);
      assert($("size-changes").textContent.includes("60 L/min") && $("size-result").textContent.includes("2 台運轉"),"獨立熱負載與流量換算失敗");
      change($("size-target"),"+pressureFan");
      unit("demand","CFM");
      unit("pressure","Pa");
      set("demand",1000);
      set("pressure",750);
      for (let i=0;i<5;i++) {
        unit("demand","m³/h");
        closeTo("demand",1699.01079552);
        unit("limit","CFM");
      }
      closeTo("demand",1000);
      $("size-apply").click();
      const fan=state().components.find(p=>p.type==="pressureFan");
      assert(fan && Math.abs(fan.m_flow_nominal-0.56633693184)<1e-12 && fan.dp_nominal===750,"CFM 或 Pa 寫回錯誤");
    } finally { $("sizing-dialog").close(); }
  });

  test("equipment ratings distinguish mass flow, volume flow, pressure and head",()=>{
    app.loadSystem2();
    $("size-equipment").click();
    try {
      const preview=(type,flow,pressure)=>{
        change($("size-target"),"+"+type);
        $("size-demand").value=flow;
        $("size-pressure").value=pressure;
        $("size-demand").dispatchEvent(new app.Event("input",{bubbles:true}));
        return $("size-summary").textContent;
      };
      const pump=preview("pressurePump",1,98.0665);
      assert(pump.includes("60 L/min") && pump.includes("10 mH₂O") && $("size-changes").textContent.includes("98066.5 Pa"),pump);
      const fan=preview("pressureFan",1.2,0.5);
      assert(fan.includes("3600 m³/h") && !fan.includes("揚程") && $("size-pressure-label").textContent.includes("風壓"),fan);
      const chiller=preview("electricEIR",800,"");
      assert(chiller.includes("N−1 可用容量") && $("size-rating").options[0].text.includes("額定冷凍能力"),chiller);
    } finally { $("sizing-dialog").close(); }
  });

  test("new equipment can be sized from the library before wiring",()=>{
    const engine=app.eval("CircuitEngine"), sizing=app.eval("EquipmentSizing");
    const data={components:[],wires:[],stopTime:10}, context=engine.sizingContext(data);
    for (const type of Object.keys(sizing.applications)) {
      const target=sizing.describe(data,context,{type});
      const plan=sizing.calculate(target,{demand:10,margin:0,standby:0});
      const {candidate}=sizing.stage(data,target,plan);
      assert(candidate.components.some(p=>p.type===type) && engine.generate(candidate),type+" 無法新增");
    }
    const target=sizing.describe(data,context,{type:"pressurePump"});
    const plan=sizing.calculate(target,{demand:100,delta:5,cp:4184,margin:0,limit:3,standby:1,pressure:40});
    assert(plan.total===3 && Math.abs(plan.each-100000/41840)<1e-10,"熱平衡或台數錯誤");
    const fresh=sizing.stage(data,target,plan);
    assert(fresh.ids.length===3 && !data.components.length && fresh.candidate.components.length===4,"應共用介質且不更動原模型");
    const battery=sizing.describe(data,context,{type:"battery"});
    const pv=sizing.describe(data,context,{type:"solarArray"});
    const options={demand:200,margin:0,standby:0};
    assert(sizing.calculate(battery,{...options,delta:8,cp:80}).patch.EMax===7.2e9,"電池儲能換算錯誤");
    assert(Math.abs(sizing.calculate(pv,{...options,delta:800,cp:12}).patch.A-200000/96)<1e-8,"光電板設計值錯誤");
    const coil=sizing.describe(data,context,{type:"coolingCoil"});
    const patch=sizing.calculate(coil,{demand:80,delta:5,cp:4000,margin:0,standby:0}).patch;
    assert(patch.coolingCapacity===-80000 && patch.waterFlow===4,"冷量符號或水流率錯誤");
  });

  test("five editable examples preserve solver input when displaying engineering units", () => {
    const engine=app.eval("CircuitEngine");
    for (const [key,type,property,unit,count] of [
      ["SpaceCooling.System3","coolingCoil","waterFlow","L/min",2],
      ["Boiler.System7","radiator","T_a_nominal","°C",1],
      ["CDL.System6","boiler","Q_flow_nominal","kW",1],
      ["SimpleHouse.SimpleHouse6","pressureFan","dp_nominal","kPa",2],
      ["ChillerPlant.DataCenter.ContinuousTimeControl","dryCoil","m2_flow_nominal","m³/h",3]
    ]) {
      app.installModel(engine.createTutorial(key));
      const original=state(), code=engine.generate(original,true);
      assert(original.tutorial===key,key+" 載入失敗");
      select(original.components.find(p=>p.type===type).id);
      const input=field(property), picker=input.closest(".property-field").querySelector(".property-unit");
      const native=picker.value, raw=input.value;
      change(picker,unit);
      assert(picker.value===unit && (input.value!==raw || !input.nextElementSibling.hidden),key+" 未換算 "+property);
      change(picker,native);
      assert(input.value===raw && engine.generate(state(),true)===code,key+" 切換單位改變模型");
      $("check-model").click();
      const paths=$("check-items").querySelectorAll("details");
      assert(paths.length===count && [...paths].every(d=>d.textContent.includes("kg/s")),key+" 迴路辨識錯誤");
      if (count===3) assert($("check-items").textContent.includes("並聯支路"),"未辨識機房旁通");
      $("check-dialog").close();
      assert(code===engine.generate(state(),true),key+" 檢查改變方程式");
    }
  });
  test("converted edits respect active units, formula bindings, defaults and parameter drafts", () => {
    app.loadSystem2();
    const units = key=>field(key).closest(".property-field").querySelector(".property-unit");
    select("cooCoi");
    change(units("waterFlow"),"L/min");
    change(field("waterFlow"),30);
    change(units("value"),"m³/h");
    change(field("value"),1800);
    change(units("dp1"),"kPa");
    change(field("dp1"),8);
    const coil=()=>state().components.find(p=>p.id==="cooCoi");
    assert(coil().waterFlow===0.5 && coil().value===0.6 && coil().dp1===8000,"換算後 SI 值錯誤");
    field("dp1").closest(".property-field").querySelector(".property-reset").click();
    assert(coil().dp1===undefined && field("dp1").placeholder.includes("6"),"未還原額定壓降");
    change(field("value"),"mA_flow_nominal");
    assert(field("value").nextElementSibling.textContent.includes("1938"),"代入結果應依參考密度換算");
    $("model-parameters").click();
    change(units("waterTemperature"),"°C");
    change(field("waterTemperature"),10);
    change(units("waterTemperature"),"K");
    assert(field("waterTemperature").value==="283.15","參數草稿未換算");
    $("tab-modeling").click();
    assert(coil().waterTemperature===283.15 && coil().value==="mA_flow_nominal","參數引用或草稿遺失");
  });

  test("temperature differences keep their scale and inactive weather inputs are hidden",()=>{
    app.installModel(app.eval('CircuitEngine.createTutorial("ChillerPlant.Guideline36.ClosedLoop")'));
    select(state().components.find(p=>p.type==="g36Plant").id);
    const delta=field("dTChi"), raw=delta.value;
    change(delta.closest(".property-field").querySelector(".property-unit"),"Δ°C");
    assert(delta.value===raw,"溫差不可套用絕對溫度偏移");
    change(delta,8);
    assert(state().components.find(p=>p.type==="g36Plant").dTChi===8,"溫差輸入錯誤");
    app.loadSystem2();
    select("weaDat");
    change(field("dryBulbSource"),"File");
    assert(field("value").closest(".property-field").hidden,"氣象檔案模式不應顯示手動氣溫");
    change(field("dryBulbSource"),"Parameter");
    assert(!field("value").closest(".property-field").hidden,"指定數值模式應恢復氣溫");
  });

  test("all library types have a Chinese primary section, accessible field labels and help", () => {
    const types = new Set();
    const examples = [...app.eval("CircuitEngine.tutorials.keys()")];
    const loadExample = key => () => app.installModel(app.eval("CircuitEngine.createTutorial(" + JSON.stringify(key) + ")"));
    for (const load of [app.loadSystem1, app.loadSystem2, ...examples.map(loadExample)]) {
      load();
      const original = app.eval("CircuitEngine.generate(model, true)");
      for (const part of state().components) {
        if (types.has(part.type)) continue;
        types.add(part.type);
        select(part.id);
        const sections = [...$("properties").querySelectorAll(".property-section")];
        assert(sections.length >= 2 && sections[0].open && sections.slice(1).every(section => section.open === (section.firstChild.textContent === "介質設定")) &&
          sections.every(section => /[一-鿿]/.test(section.firstChild.textContent) && section.childElementCount > 1),
          part.id + " 分類或預設狀態錯誤");
        for (const control of $("properties").querySelectorAll(".property-field [data-field]")) {
          const help = $(control.getAttribute("aria-describedby"));
          assert(control.labels.length && help?.textContent, part.id + " 缺少說明 " + control.dataset.field);
        }
        if (!["medium","waterMedium"].includes(part.type))
          assert($("properties").lastElementChild.matches(".rotation-controls"), "旋轉按鈕應在底部");
      }
      assert(app.eval("CircuitEngine.generate(model, true)") === original, "瀏覽元件不得改變模擬輸入");
    }
    assert(Object.keys(app.eval("definitions")).every(type => types.has(type)), "未涵蓋全部元件");
  });

  function changeMedium(key, value, accept = true) {
    const original = app.confirm;
    let warning = "";
    app.confirm = message => { warning = message; return accept; };
    try { change(field(key), value); }
    finally { app.confirm = original; }
    return warning;
  }

  test("medium fields show the binding only in the dropdown", () => {
    app.loadSystem2();
    const before = JSON.stringify(state());
    for (const id of ["fan","out","vol","senTemHXOut","souWat","sinWat","cooCoi","hex"]) {
      select(id);
      const keys = ["cooCoi","hex"].includes(id) ? ["medium1Id","medium2Id"] : ["mediumId"];
      for (const key of keys) {
        const menu = field(key);
        const expected = ["souWat","sinWat"].includes(id) || (id === "cooCoi" && key === "medium1Id") ? "MediumW" : "MediumA";
        assert(menu.matches("select") && menu.options.length === 1 && menu.value === expected &&
          menu.options[0].textContent === expected &&
          !menu.nextElementSibling, id + " 應只透過選單顯示介質");
      }
    }
    assert(JSON.stringify(state()) === before, "查看介質不應改動模型");
    app.addComponent("waterMedium", 1920, -384);
    select("cooCoi");
    assert(field("medium1Id").options.length === 2 && field("medium2Id").options.length === 1,
      "水側與空氣側應分別判斷可用數量");
    changeMedium("medium1Id", "MediumW2");
    select("MediumW");
    app.removeSelected();
    select("cooCoi");
    assert(field("medium1Id").options.length === 1 && field("medium1Id").value === "MediumW2",
      "刪除未使用介質後須保留手動指定狀態");
    app.addComponent("waterMedium", 1920, -576);
    select("cooCoi");
    assert(field("medium1Id").value === "MediumW2", "新增介質後應保留手動指定");
    const wrapper = field("medium1Id").closest(".property-field");
    wrapper.querySelector(".property-help").click();
    assert(!wrapper.querySelector(".property-note button"), "說明中不應提供解除指定操作");
    const warning = changeMedium("medium1Id", "MediumW");
    assert(warning.includes("souWat") && warning.includes("sinWat") && !warning.includes("fan"),
      "盤管水側應只提示水迴路");
    app.loadSystem1();
    app.addComponent("medium", 900, 100);
    select("vol");
    assert(!changeMedium("mediumId", "MediumA2") && field("mediumId").value === "MediumA2",
      "只有熱傳連線時更換介質不應警告");
    $("model-parameters").click();
    select("vol");
    assert(field("mediumId").options.length === 2 && field("mediumId").value === "MediumA2" &&
      $("parameter-component").value === "vol", "參數頁應保留剛切換的介質");
    $("tab-modeling").click();
  });

  test("multiple media update selectors, links, Modelica and deletion guards", async () => {
    app.loadSystem2();
    app.addComponent("medium", 1680, -384);
    app.addComponent("waterMedium", 1920, -384);
    const options = key => [...field(key).options].map(option => option.value).join("|");
    for (const id of ["fan","out","vol","senTemHXOut","souWat","sinWat","cooCoi","hex"]) {
      select(id);
      const dual = ["cooCoi","hex"].includes(id);
      const expected = ["souWat","sinWat","cooCoi"].includes(id) ? "MediumW|MediumW2" : "MediumA|MediumA2";
      assert(options(dual ? "medium1Id" : "mediumId") === expected, id + " 介質類別錯誤");
      if (dual) assert(options("medium2Id") === "MediumA|MediumA2", id + " 第 2 側選項錯誤");
    }
    select("cooCoi");
    changeMedium("medium1Id", "MediumW2");
    changeMedium("medium2Id", "MediumA2");
    select("fan");
    assert(!field("mediumId").nextElementSibling, "多介質選單下方不應重複顯示關聯");
    assert(field("mediumId").selectedOptions[0].textContent === "MediumA2", "自動模式應顯示實際引用");
    const original = JSON.stringify(state());
    const warning = changeMedium("mediumId", "MediumA", false);
    assert(warning.includes("介質衝突") && warning.includes("cooCoi") && warning.includes("vol") &&
      !warning.includes("souWat") && field("mediumId").value === "MediumA2" &&
      JSON.stringify(state()) === original, "取消應保留整個迴路的設定");
    changeMedium("mediumId", "MediumA");
    select("cooCoi");
    assert(field("medium2Id").value === "MediumA" && field("medium1Id").value === "MediumW2" &&
      doc.querySelector('.medium-link[data-medium="MediumA"][data-component="vol"]'),
      "確認後應同步風機、盤管空氣側和房間，保留水側");
    changeMedium("medium2Id", "MediumA2");
    select("MediumW2");
    change(field("id"), "ChilledWater");
    assert($("code").textContent.includes("Medium1 = ChilledWater, redeclare package Medium2 = MediumA2") &&
      doc.querySelector('.medium-link[data-medium="ChilledWater"][data-component="sinWat"]') &&
      doc.querySelector('.medium-link[data-medium="MediumA2"][data-component="fan"]'), "引用及關聯線應即時同步");
    const saved = JSON.stringify(state()), code = $("code").textContent;
    app.loadSystem1();
    const transfer = new app.DataTransfer();
    transfer.items.add(new app.File([saved], "media.json", {type:"application/json"}));
    $("message").textContent = "";
    $("load").files = transfer.files;
    $("load").dispatchEvent(new app.Event("change", {bubbles:true}));
    for (let i = 0; i < 100 && !$("message").textContent.includes("模型已匯入"); i++)
      await new Promise(resolve => setTimeout(resolve, 20));
    select("cooCoi");
    assert($("code").textContent === code && field("medium1Id").value === "ChilledWater" &&
      field("medium2Id").value === "MediumA2", "重新匯入應保留兩側介質及模型程式碼");
    select("ChilledWater");
    app.removeSelected();
    assert(state().components.some(p => p.id === "ChilledWater"), "使用中的介質不可刪除");
    select("cooCoi");
    changeMedium("medium1Id", "MediumW");
    select("ChilledWater");
    app.removeSelected();
    assert(!state().components.some(p => p.id === "ChilledWater") &&
      $("code").textContent.includes("Medium1 = MediumW, redeclare package Medium2 = MediumA2"), "切換介質後應可移除未使用介質");
    app.loadSystem1();
  });

  test("different air media are resolved before adding a room port", () => {
    clean();
    app.addComponent("mixingVolume", 0, 0);
    app.addComponent("temperatureSensor", 360, 0);
    app.addComponent("medium", 360, -192);
    select("temperatureSensor1");
    change(field("mediumId"), "MediumA2");
    const original = JSON.stringify(state());
    const add = () => {
      app.connect({id:"temperatureSensor1",port:"p"});
      doc.querySelector('[aria-label="新增並連接 mixingVolume1.ports[1]"]').click();
    };
    const dialog = $("medium-conflict-dialog");
    add();
    assert(dialog.open && dialog.textContent.includes("mixingVolume1") &&
      dialog.textContent.includes("temperatureSensor1") && JSON.stringify(state()) === original,
      "尚未選擇介質前不可改變模型");
    $("medium-conflict-cancel").click();
    assert(!dialog.open && JSON.stringify(state()) === original, "取消必須保留端口數與介質");
    add();
    dialog.querySelector('[value="MediumA"]').click();
    assert(state().wires.length === 1 && state().components.find(p=>p.id==="mixingVolume1").nPorts === 1 &&
      field("mediumId").value === "MediumA", "應能選擇原先隱含的介質並新增端口");
  });

  test("wire and branch conflicts merge only the chosen water circuit", () => {
    clean();
    app.addComponent("waterSource", 0, 0);
    app.addComponent("waterSink", 480, 0);
    app.addComponent("waterMedium", 480, -180);
    app.addComponent("waterSink", 240, 240);
    select("waterSource1");
    change(field("mediumId"), "MediumW2");
    change(field("mediumId"), "MediumW");
    select("waterSink1");
    change(field("mediumId"), "MediumW2");
    const dialog = $("medium-conflict-dialog");
    app.connect({id:"waterSource1",port:"p"});
    app.connect({id:"waterSink1",port:"p"});
    assert(dialog.open && !dialog.textContent.includes("waterSink2"), "不同迴路不可被包含在警告內");
    dialog.querySelector('[value="MediumW2"]').click();
    assert(state().wires.length === 1 && state().components.find(p=>p.id==="waterSource1").mediumId === "MediumW2",
      "兩個已指定的介質應可統一");
    app.connect({id:"waterSink2",port:"p"});
    const route = app.eval("WireRouter.create(model.components,model.wires).route(0)");
    app.connectToWire(0,route,app.eval("WireRouter").pointAt(route,0.5));
    assert(dialog.open && dialog.textContent.includes("waterSource1") && dialog.textContent.includes("waterSink2"),
      "分支應檢查原有整個迴路");
    dialog.querySelector('[value="MediumW"]').click();
    assert(state().wires[1]?.branch?.parent === 0 &&
      !app.eval("CircuitEngine.generate(model)").includes("redeclare package Medium = MediumW2"),
      "分支與介質應一併更新 " + $("message").textContent);
  });

  test("System1 and System2 re-evaluate inherited media after cutting and rejoining circuits", () => {
    const engine = app.eval("CircuitEngine");
    const binding = (id, key = "mediumId") => engine.resolveMedia(state()).get(id)[key];
    const port = (id, key) => doc.querySelector('.node[data-component-id="' + id + '"] .port.' + key + ':not(.port-add)').click();
    const choose = id => {
      assert($("medium-conflict-dialog").open, "不同介質接線應提供選擇");
      $("medium-conflict-options").querySelector('button[value="' + id + '"]').click();
    };
    const cut = (from, to) => {
      const i = state().wires.findIndex(w => w.from.id === from && w.to.id === to);
      const saved = app.confirm;
      try {
        app.confirm = () => true;
        $("wires").querySelectorAll(":scope > .wire")[i].dispatchEvent(new app.MouseEvent("click", {bubbles:true}));
      } finally { app.confirm = saved; }
    };
    app.loadSystem1();
    app.addComponent("medium", 0, -360);
    select("vol");
    changeMedium("mediumId", "MediumA2");
    app.addComponent("temperatureSensor", 840, 120);
    port("temperatureSensor1","p");
    doc.querySelector('.node[data-component-id="vol"] .port-add').click();
    choose("MediumA2");
    assert(binding("temperatureSensor1") === "MediumA2", "感測器應跟隨房間介質");
    cut("temperatureSensor1","vol");
    assert(binding("vol") === "MediumA2" && binding("temperatureSensor1") === "MediumA",
      "斷開後保留房間指定值，感測器回到預設介質");

    app.loadSystem2();
    app.addComponent("medium", 0, -360);
    app.addComponent("waterMedium", 300, -360);
    select("fan");
    changeMedium("mediumId","MediumA2");
    select("souWat");
    changeMedium("mediumId","MediumW2");
    select("sinWat");
    cut("cooCoi","sinWat");
    assert(field("mediumId").value === "MediumW" && binding("cooCoi","medium1Id") === "MediumW2" &&
      doc.querySelector('.medium-link[data-medium="MediumW"][data-component="sinWat"]'),
      "斷線後水側選單、虛線與指定值應同步");
    let error;
    try { engine.generate(state(),true); } catch (e) { error = e.message; }
    assert(error?.includes("sinWat.p"), "斷線未重接前不可執行模擬");
    const snapshot = JSON.stringify(state());
    port("cooCoi","n"); port("sinWat","p");
    $("medium-conflict-cancel").click();
    assert(JSON.stringify(state()) === snapshot, "取消應保留斷線狀態");
    port("sinWat","p"); port("cooCoi","n"); choose("MediumW2");
    assert(binding("sinWat") === "MediumW2", "反向連接應統一水介質");
    cut("fan","vol");
    assert(binding("vol") === "MediumA2", "尚有回風通路時介質不應重設");
    cut("senTemSupAir","fan");
    assert(binding("vol") === "MediumA" && binding("fan") === "MediumA2", "完全斷開後應分別解析介質");
    port("fan","n"); port("vol","fluid1"); choose("MediumA");
    port("senTemSupAir","n"); port("fan","p");
    assert(!$("medium-conflict-dialog").open && binding("fan") === "MediumA" &&
      binding("cooCoi","medium1Id") === "MediumW2" && engine.generate(state(),true) === $("code").textContent,
      "重接後空氣側統一，水側不變，產生碼與畫布一致");
    app.loadSystem1();
  });

  test("property sections keep independent state across edits and component changes", () => {
    clean();
    app.addComponent("mixingVolume", 0, 0);
    const headings = () => [...$("properties").querySelectorAll("details > summary")];
    const opened = () => headings().filter(el => el.parentNode.open).map(el => el.textContent).join("|");
    assert(opened() === "房間參數|介質設定" && field("value").closest("details") === field("mFlow").closest("details"),
      "房間參數應預設展開");
    headings().find(node => node.textContent === "模擬模式").click();
    assert(opened() === "房間參數|介質設定|模擬模式", "應能同時展開多個分類");
    change(field("energyDynamics"), "SteadyState");
    assert(opened() === "房間參數|介質設定|模擬模式", "編輯後應保留展開狀態");
    select("MediumA");
    select("mixingVolume1");
    assert(opened() === "房間參數|介質設定|模擬模式", "切換元件後應保留展開狀態");
    headings().find(node => node.textContent === "介質設定").click();
    select("MediumA");
    select("mixingVolume1");
    assert(!opened().includes("介質設定"), "使用者收合介質設定後應保留狀態");
    change(field("startTemperature"), "273.15+25");
    change(field("startPressure"), 101000);
    assert($("code").textContent.includes("T_start=273.15+25, p_start=101000"),
      "初始化參數未產生");
    change(field("startTemperature"), "");
    assert(!Object.hasOwn(state().components.find(item => item.id === "mixingVolume1"), "startTemperature"),
      "清空初始化值應恢復介質預設");
    app.loadSystem2();
    select("cooCoi");
    assert(opened() === "設計參數|介質設定" && headings().map(node => node.textContent).join("|") ===
      "設計參數|介質設定|壓力損失|模擬模式|顯示設定|Modelica 資訊", "盤管設定分類錯誤");
    assert(field("value").nextElementSibling.textContent === "= 0.6461233", "建模頁應顯示代入結果");
    const help = field("coolingCapacity").closest(".property-field").querySelector(".property-help");
    help.click();
    assert(!$(help.getAttribute("aria-controls")).hidden && help.title.includes("負值"), "盤管說明無法開啟");
    assert(field("uaNominal").closest(".property-field").hidden, "不應顯示未使用的熱導");
    change(field("useQFlowNominal"), false);
    assert(!field("uaNominal").closest(".property-field").hidden &&
      field("coolingCapacity").closest(".property-field").hidden, "切換熱導時應更新欄位");
  });

  test("model and component expressions update safely through the UI", () => {
    clean();
    app.addComponent("mixingVolume", 0, 0);
    app.addComponent("heatRecovery", 240, 0);
    $("model-parameters").click();
    setParameters("eps=min(4/5, sin(Modelica.Constants.pi/2))");
    $("tab-modeling").click();
    assert($("parameters").hidden && state().parameters.eps === "min(4/5, sin(Modelica.Constants.pi/2))", "模型參數未儲存");
    change(field("effectiveness"), "eps");
    change(field("value"), "mA_flow_nominal");
    change(field("dp1"), "10000/30");
    change(field("secondAirFlow"), "mA_flow_nominal*2");
    assert(state().components.at(-1).effectiveness === "eps" &&
      $("code").textContent.includes("eps=eps") &&
      $("code").textContent.includes("m1_flow_nominal=mA_flow_nominal") &&
      $("code").textContent.includes("dp1_nominal=10000/30") &&
      $("code").textContent.includes("m2_flow_nominal=mA_flow_nominal*2"), "表達式未產生");
    select("mixingVolume1");
    change(field("energyDynamics"), "SteadyStateInitial");
    change(field("mSenFac"), 4);
    assert($("code").textContent.includes("energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyStateInitial") &&
      $("code").textContent.includes("mSenFac=4"), "初始條件未產生");
    select("heatRecovery1");
    change(field("effectiveness"), "1; end hacked");
    assert(state().components.at(-1).effectiveness === "eps", "不安全表達式應被拒絕");
    $("model-parameters").click();
    setParameters("eps=missing");
    $("tab-modeling").click();
    assert(!$("parameters").hidden && !$("parameters-error").hidden &&
      state().parameters.eps === "min(4/5, sin(Modelica.Constants.pi/2))",
      "無效參數不應覆蓋模型");
    discardParameters();
  });

  test("room heat gain can bind to an explicitly defined model parameter", () => {
    loadLiteralRoom();
    $("model-parameters").click();
    setParameters("QRooInt_flow=500+1000");
    $("tab-modeling").click();
    assert($("parameters").hidden && state().parameters.QRooInt_flow === "500+1000",
      "無法明確定義室內熱增益參數");
    select("preHea");
    assert($("code").textContent.includes("preHea(Q_flow=1000, port(T(start=vol.T_start)))"), "未綁定時不應更改熱源");
    change(field("value"), "QRooInt_flow");
    assert(state().components.find(item => item.id === "preHea").value === "QRooInt_flow" &&
      $("code").textContent.includes("preHea(Q_flow=QRooInt_flow, port(T(start=vol.T_start)))"), "熱源無法引用模型參數");
    $("model-parameters").click();
    setParameters("");
    $("tab-modeling").click();
    assert(!$("parameters").hidden && !$("parameters-error").hidden &&
      state().parameters.QRooInt_flow === "500+1000", "移除仍在使用的參數應被拒絕");
    discardParameters();
  });

  test("component changes preserve implicit parameters referenced by other components", () => {
    loadLiteralRoom();
    app.addComponent("realConstant", 1800, 0);
    change(field("value"), "mA_flow_nominal");
    const before = JSON.stringify(state());
    app.addComponent("mixingVolume", 1920, 0);
    assert(JSON.stringify(state()) === before && $("message").textContent.includes("無法新增元件"),
      "新增第二個房間不得使既有額定流率參照失效");
    select("vol");
    $("delete").click();
    assert(JSON.stringify(state()) === before && $("message").textContent.includes("無法刪除元件"),
      "刪除唯一房間不得使既有額定流率參照失效");
    $("model-parameters").click();
    setParameters("mA_flow_nominal=0.36");
    $("tab-modeling").click();
    assert($("parameters").hidden, "應能先將共用流率改為明確參數");
    app.addComponent("mixingVolume", 1920, 0);
    assert(state().components.filter(part => part.type === "mixingVolume").length === 2,
      "明確定義共用參數後應能新增房間");
    select("vol");
    $("delete").click();
    assert(!state().components.some(part => part.id === "vol") &&
      $("code").textContent.includes("realConstant1(k=mA_flow_nominal)"),
      "明確定義參數後應能刪除原房間");

    loadLiteralRoom();
    app.addComponent("realConstant", 1800, 0);
    change(field("value"), "QRooInt_flow");
    const heatBefore = JSON.stringify(state());
    app.addComponent("fixedHeatFlow", 1920, 0);
    assert(JSON.stringify(state()) === heatBefore && $("message").textContent.includes("無法新增元件"),
      "新增第二個熱源不得使既有熱增益參照失效");
    select("preHea");
    $("delete").click();
    assert(JSON.stringify(state()) === heatBefore && $("message").textContent.includes("無法刪除元件"),
      "刪除唯一熱源不得使既有熱增益參照失效");
  });

  test("new components and automatically added media avoid model parameter names", () => {
    clean();
    $("model-parameters").click();
    setParameters("MediumA=1\nmixingVolume1=2\nrealConstant1=3");
    $("tab-modeling").click();
    assert($("parameters").hidden, "無法建立測試模型參數");
    app.addComponent("mixingVolume", 240, 120);
    assert(state().components.some(part => part.type === "medium" && part.id === "MediumA2") &&
      state().components.some(part => part.type === "mixingVolume" && part.id === "mixingVolume2"),
      "自動介質或房間名稱與模型參數衝突");
    app.addComponent("realConstant", 480, 120);
    assert(state().components.some(part => part.type === "realConstant" && part.id === "realConstant2") &&
      $("code").textContent.startsWith("model "), "新增元件名稱與模型參數衝突");
  });

  test("automatically adds a room port and selects a weather bus signal", () => {
    clean();
    app.addComponent("mixingVolume", 0, 0);
    app.addComponent("temperatureSensor", 240, 0);
    app.connect({id:"temperatureSensor1",port:"p"});
    const add = doc.querySelector('[aria-label="新增並連接 mixingVolume1.ports[1]"]');
    assert(add, "等待空氣端點時應提供新的房間端口");
    add.click();
    assert(state().components.find(part => part.id === "mixingVolume1").nPorts === 1 &&
      state().wires[0].to.port === "fluid1", "新增端口與連線應一起完成");
    app.connect({id:"temperatureSensor1",port:"n"});
    const second = doc.querySelector('[aria-label="新增並連接 mixingVolume1.ports[2]"]');
    assert(second, "應可依序新增第二個端口");
    second.click();
    assert(state().components.find(part => part.id === "mixingVolume1").nPorts === 2 &&
      state().wires[1].to.port === "fluid2", "多重端口應依序分配");
    app.addComponent("weatherBus", 480, 0);
    change(field("weatherSignal"), "relHum");
    assert(state().components.find(part => part.type === "weatherBus").weatherSignal === "relHum" &&
      doc.querySelector('[aria-label="連接 weatherBus1.relHum"]'), "氣象抽頭未更新");
  });

  test("loaded example parameters can actually be changed, including implicit defaults", () => {
    app.loadSystem1();
    select("TOut");
    change(field("value"), "273.15+1");
    assert(state().components.find(item => item.id === "TOut").value === "273.15+1" &&
      $("code").textContent.includes("T=273.15+1"), "載入的固定溫度必須可編輯");
    app.loadSystem2();
    const cases = [
      ["MediumA", "pDefault", 102000], ["MediumA", "tDefault", 295], ["MediumA", "xWater", 0.02],
      ["MediumW", "mediumClass", "Buildings.Media.Specialized.Water.TemperatureDependentDensity"],
      ["weaDat", "value", 300], ["weaDat", "atmosphericPressure", "100000+1000"],
      ["weaDat", "pressureSource", "File"], ["weaDat", "dryBulbSource", "File"],
      ["weaDat", "weatherFile", "modelica://Buildings/Resources/weatherdata/DRYCOLD.mos"],
      ["weaBus", "weatherSignal", "relHum"], ["theCon", "value", "10000/30"],
      ["vol", "value", 190], ["vol", "mFlow", 0.7], ["vol", "nPorts", 3],
      ["vol", "mSenFac", 4], ["vol", "energyDynamics", "SteadyStateInitial"],
      ["vol", "startTemperature", "273.15+25"], ["vol", "startPressure", 101000],
      ["preHea", "value", 1100], ["out", "nPorts", 3],
      ["hex", "value", 0.7], ["hex", "effectiveness", 0.75],
      ["hex", "secondAirFlow", 0.8], ["hex", "dp1", 250], ["hex", "dp2", 150],
      ["senTemHXOut", "value", 0.7], ["senTemSupAir", "value", 0.7],
      ["cooCoi", "value", 0.7], ["cooCoi", "waterFlow", 0.5], ["cooCoi", "coolingCapacity", -9000],
      ["cooCoi", "waterTemperature", 286], ["cooCoi", "airTemperature", 299],
      ["cooCoi", "airHumidity", 0.014], ["cooCoi", "dp1", 7000], ["cooCoi", "dp2", 250],
      ["cooCoi", "showTemperature", false], ["cooCoi", "energyDynamics", "SteadyStateInitial"],
      ["cooCoi", "useQFlowNominal", false], ["cooCoi", "uaNominal", "2000/2"],
      ["fan", "value", 0.7], ["fan", "energyDynamics", "FixedInitial"],
      ["fan", "startTemperature", 295], ["fan", "startPressure", 101000],
      ["fan", "nominalValuesDefineDefaultPressureCurve", false],
      ["souWat", "value", 286], ["souWat", "nPorts", 2], ["sinWat", "nPorts", 2],
      ["mAir_flow", "value", 0.7], ["mWat_flow", "value", 0.5]
    ];
    for (const [id, key, value] of cases) {
      select(id);
      change(field(key), value);
      assert(state().components.find(item => item.id === id)[key] === value,
        `載入範例的 ${id}.${key} 無法修改`);
      assert(!$("code").textContent.startsWith("無法產生程式碼"), `修改 ${id}.${key} 後程式碼無效`);
    }
    const coil = $("code").textContent.split("\n").find(line => line.includes(" cooCoi("));
    assert(coil.includes("use_Q_flow_nominal=false") && coil.includes("UA_nominal=2000/2") &&
      !/,\s*Q_flow_nominal=/.test(coil), "使用 UA 時不應同時綁定額定負載");
    assert($("code").textContent.includes("nominalValuesDefineDefaultPressureCurve=false"),
      "風機壓力曲線選項未產生");
    select("cooCoi");
    change(field("useQFlowNominal"), true);
    const restoredCoil = $("code").textContent.split("\n").find(line => line.includes(" cooCoi("));
    assert(restoredCoil.includes("Q_flow_nominal=-9000") && !restoredCoil.includes("UA_nominal="),
      "切回額定負載後應保留原本設定");
  });

  test("weather tap selection appears while connecting and cancellation preserves the pending endpoint", () => {
    clean();
    app.addComponent("weatherBus", 0, 0);
    app.addComponent("prescribedTemperature", 240, 0);
    app.connect({id:"prescribedTemperature1", port:"n"});
    doc.querySelector('[aria-label="連接 weatherBus1.TDryBul"]').click();
    assert($("weather-tap-dialog").open, "連接氣象抽頭時應選擇訊號");
    $("weather-tap-select").value = "relHum";
    $("weather-tap-cancel").click();
    assert(app.eval("pending.id") === "prescribedTemperature1" &&
      !state().components.find(item => item.type === "weatherBus").weatherSignal,
      "取消不應變更待連端點或訊號");
    doc.querySelector('[aria-label="連接 weatherBus1.TDryBul"]').click();
    $("weather-tap-select").value = "relHum";
    $("weather-tap-confirm").click();
    assert(state().components.find(item => item.type === "weatherBus").weatherSignal === "relHum" &&
      state().wires.length === 1 && $("code").textContent.includes("weatherBus1.relHum"),
      "選取抽頭後應完成連線並產生正確程式碼");
  });

  test("water source flow mode protects existing wires and clears an obsolete pending port", () => {
    app.loadSystem2();
    select("souWat");
    change(field("useMassFlowInput"), "false");
    assert(!Object.hasOwn(state().components.find(item => item.id === "souWat"), "useMassFlowInput") &&
      field("useMassFlowInput").value === "true", "有輸入連線時不應隱藏水源端口");
    clean();
    app.addComponent("waterSource", 0, 0);
    app.connect({id:"waterSource1", port:"n"});
    change(field("useMassFlowInput"), "false");
    assert(app.eval("pending") === null && !doc.querySelector('[aria-label="連接 waterSource1.m_flow_in"]'),
      "切換模式應取消消失端口的待連線狀態");
    change(field("massFlow"), "1/2");
    assert($("code").textContent.includes("use_m_flow_in=false, m_flow=1/2"),
      "固定水流率未套用");
  });
  test("weather source inputs appear conditionally and connected inputs cannot be removed", () => {
    clean();
    app.addComponent("weatherReader", 0, 0);
    change(field("pressureSource"), "Input");
    change(field("dryBulbSource"), "Input");
    assert(doc.querySelector('[aria-label="連接 weatherReader1.pAtm_in"]') &&
      doc.querySelector('[aria-label="連接 weatherReader1.TDryBul_in"]'),
      "選擇輸入後應顯示條件端口");
    app.addComponent("realConstant", 240, 0);
    app.connect({id:"realConstant1", port:"p"});
    app.connect({id:"weatherReader1", port:"pressure"});
    select("weatherReader1");
    change(field("pressureSource"), "File");
    assert(state().components.find(item => item.id === "weatherReader1").pressureSource === "Input" &&
      field("pressureSource").value === "Input", "已連接的端口不可被移除");
    app.connect({id:"weatherReader1", port:"temperature"});
    change(field("dryBulbSource"), "File");
    assert(app.eval("pending") === null && !doc.querySelector('[aria-label="連接 weatherReader1.TDryBul_in"]'),
      "變更來源應取消消失端口的待連狀態");
  });
  test("fluid boundary arrays add indexed ports and protect connected slots", () => {
    clean();
    app.addComponent("waterSource", 0, 0);
    app.addComponent("waterSink", 240, 0);
    app.connect({id:"waterSource1", port:"p"});
    const add = doc.querySelector('[aria-label="新增並連接 waterSink1.ports[2]"]');
    assert(add, "水邊界應提供新增端口");
    add.click();
    assert(state().components.find(item => item.id === "waterSink1").nPorts === 2 &&
      state().wires[0].to.port === "fluid2" &&
      $("code").textContent.includes("connect(waterSource1.ports[1], waterSink1.ports[2])"),
      "水邊界新端口應使用正確的陣列索引");
    select("waterSink1");
    change(field("nPorts"), 1);
    assert(state().components.find(item => item.id === "waterSink1").nPorts === 2 &&
      field("nPorts").value === "2", "已連接的水端口不可刪除");
    app.addComponent("outside", 480, 0);
    change(field("nPorts"), 3);
    assert(doc.querySelector('[aria-label="連接 outside1.ports[3]"]') &&
      $("code").textContent.includes("Outside outside1(nPorts=3"),
      "室外邊界應能設定第三個端口");
  });

  function checkRoomPhysics(result, heat) {
    const series = name => result.columns[result.names.indexOf(name)];
    const time = series("time"), room = series("vol.T");
    // Sealed System1: 180 m³ of moist air at 1.2 kg/m³, 1% water, mSenFac=3.
    const capacity = 180 * 1.2 * 3 * (0.99 * 1006 + 0.01 * 1860);
    const conductance = 10000 / 30, equilibrium = 263.15 + heat / conductance;
    assert(time[0] === 0 && time.at(-1) === 10800 && time.length >= 501, "System1 時間範圍不完整");
    for (const [i,t] of time.entries()) {
      const exact = equilibrium + (293.15 - equilibrium) * Math.exp(-conductance*t/capacity);
      assert(Math.abs(room[i] - exact) < 0.002, "System1 熱平衡解析解不符，時間 " + t);
    }
  }

  function checkSystemFlows(result, air, water) {
    const final = name => result.columns[result.names.indexOf(name)].at(-1);
    assert(final("time") === 10800 && result.columns[result.timeIndex].length >= 501, "System2 時間範圍不完整");
    assert(Math.abs(final("fan.m_flow") - air) < 1e-6 &&
      Math.abs(final("cooCoi.m2_flow") - air) < 1e-6, "風機或盤管空氣流率不符");
    // Some builds eliminate the constant water flow from CSV. Recover it at steady state.
    const dh = final("cooCoi.port_b1.h_outflow") - final("souWat.ports[1].h_outflow");
    assert(Math.abs(final("cooCoi.Q1_flow") / dh - water) < 1e-5, "盤管水側流率不符");
    assert(Math.abs(final("cooCoi.Q1_flow") + final("cooCoi.Q2_flow")) < 1e-5, "盤管兩側熱量不平衡");
  }

  let failures = 0;
  for (const [name, run] of tests) {
    try { await run(); output.textContent += `PASS ${name}\n`; }
    catch (error) { failures++; output.textContent += `FAIL ${name}: ${error.message}\n`; }
  }
  if (new URLSearchParams(location.search).get("simulate") === "1") {
    let status;
    try {
      const modules = await import("../vendor/simulation-modules.js?v=2");
      status = await modules.getModuleStatus();
    } catch (error) {
      failures++;
      output.textContent += `FAIL simulation resource check: ${error.message}\n`;
    }
    if (status && !status.ready) output.textContent += "SKIP simulation: 本機資源包未安裝，未下載任何資源。\n";
    else if (status && reconstructed.length !== 2) {
      failures++;
      output.textContent += "FAIL simulation: 範例重建未成功，無法比較。\n";
    } else if (status) for (const {example, expected, actual} of reconstructed) {
      try {
        const engine = app.eval("CircuitEngine");
        const log = stage => { output.dataset.simulationStatus = `${example}: ${stage}`; };
        const first = await engine.simulate(expected, log);
        const second = await engine.simulate(actual, log);
        assert(JSON.stringify(first.names) === JSON.stringify(second.names) &&
          first.timeIndex === second.timeIndex && first.columns.length === second.columns.length,
          "變數名稱或時間欄位不一致");
        for (let column = 0; column < first.columns.length; column++) {
          assert(first.columns[column].length === second.columns[column].length, "模擬點數不一致");
          for (let row = 0; row < first.columns[column].length; row++) {
            const a = first.columns[column][row], b = second.columns[column][row];
            assert(Math.abs(a - b) <= 1e-8 + 1e-8 * Math.max(Math.abs(a), Math.abs(b)),
              `${first.names[column]} 第 ${row + 1} 點不一致：${a} 與 ${b}`);
          }
        }
        if (example === "System1") {
          checkRoomPhysics(first, 1000);
          const volumeModel = structuredClone(expected);
          volumeModel.parameters.V = 180;
          volumeModel.components.find(part => part.id === "vol").value = "V";
          const volumeResult = await engine.simulate(volumeModel, stage => {
            output.dataset.simulationStatus = `房間體積參數: ${stage}`;
          });
          for (const variable of ["time", "vol.T"]) {
            const before = first.columns[first.names.indexOf(variable)];
            const after = volumeResult.columns[volumeResult.names.indexOf(variable)];
            assert(before && after && before.length === after.length, `${variable} 模擬資料不一致`);
            for (let row = 0; row < before.length; row++)
              assert(Math.abs(before[row] - after[row]) <= 1e-8 + 1e-8 * Math.max(Math.abs(before[row]), Math.abs(after[row])),
                `${variable} 第 ${row + 1} 點不一致`);
          }
          output.textContent += "PASS 房間體積參數: OpenModelica 模擬結果一致\n";
          const parameterModel = structuredClone(expected);
          parameterModel.parameters.QRooInt_flow = "500+1000";
          parameterModel.components.find(part => part.id === "preHea").value = "QRooInt_flow";
          const result = await engine.simulate(parameterModel, stage => {
            output.dataset.simulationStatus = `室內熱增益參數: ${stage}`;
          });
          checkRoomPhysics(result, 1500);
          const roomIndex = first.names.indexOf("vol.T"), changedIndex = result.names.indexOf("vol.T");
          assert(roomIndex >= 0 && changedIndex >= 0, "缺少房間溫度結果");
          const before = first.columns[roomIndex], after = result.columns[changedIndex];
          assert(after.length > 1 && after.every(Number.isFinite) &&
            after[after.length - 1] > before[before.length - 1] + 0.1,
            "提高室內熱增益後房間溫度未上升");
          output.textContent += "PASS 室內熱增益參數: OpenModelica 模擬成功且房間溫度上升\n";
        }
        if (example === "System2" && status?.ready && reconstructed.length === 2) {
          const base = reconstructed.find(item => item.example === "System2").expected;
          const flowModel = literalModel(base);
          const flowResult = await engine.simulate(flowModel, stage => {
            output.dataset.simulationStatus = `額定空氣質量流率參數: ${stage}`;
          });
          for (const variable of ["time", "vol.T", "fan.m_flow"]) {
            const before = first.columns[first.names.indexOf(variable)];
            const after = flowResult.columns[flowResult.names.indexOf(variable)];
            assert(before && after && before.length === after.length, `${variable} 模擬資料不一致`);
            for (let row = 0; row < before.length; row++)
              assert(Math.abs(before[row] - after[row]) <= 1e-8 + 1e-8 * Math.max(Math.abs(before[row]), Math.abs(after[row])),
                `${variable} 第 ${row + 1} 點不一致`);
          }
          const fanFlow = flowResult.columns[flowResult.names.indexOf("fan.m_flow")];
          assert(Math.abs(fanFlow[fanFlow.length - 1] - engine.evaluateParameter(base,"mA_flow_nominal")) < 1e-8,
            "風機穩定後流率未等於綁定的設定值");
          output.textContent += "PASS 額定空氣質量流率參數: OpenModelica 模擬結果一致\n";
          checkSystemFlows(first, engine.evaluateParameter(base,"mA_flow_nominal"), engine.evaluateParameter(base,"mW_flow_nominal"));
          const edited = structuredClone(base);
          edited.parameters = {...base.parameters, mA_flow_nominal:"0.35*2", mW_flow_nominal:"0.2+0.2"};
          const changed = await engine.simulate(edited, log);
          checkSystemFlows(changed, 0.7, 0.4);
          const direct = literalModel(edited);
          const numeric = await engine.simulate(direct, log);
          for (const name of ["time","vol.T","senTemSupAir.T","fan.m_flow","cooCoi.Q2_flow"]) {
            const a = changed.columns[changed.names.indexOf(name)], b = numeric.columns[numeric.names.indexOf(name)];
            assert(a.length === b.length && a.every((v,i) => Math.abs(v-b[i]) < 1e-6*(1+Math.abs(v))),
              name + " 修改後的參數與直接輸入結果不符");
          }
          const override = structuredClone(base);
          override.components.find(part => part.id === "mAir_flow").value = 0.35;
          checkSystemFlows(await engine.simulate(override, log), 0.35, engine.evaluateParameter(base,"mW_flow_nominal"));
          output.textContent += "PASS 空氣與冰水質量流率修改、直接輸入與獨立控制\n";
          const inputModel = structuredClone(base);
          inputModel.components.find(part => part.id === "MediumW").mediumClass =
            "Buildings.Media.Specialized.Water.TemperatureDependentDensity";
          const source = inputModel.components.find(part => part.id === "souWat");
          source.useMassFlowInput = false;
          source.massFlow = inputModel.components.find(part => part.id === "mWat_flow").value;
          inputModel.wires = inputModel.wires.filter(wire => !(wire.to.id === "souWat" && wire.to.port === "n"));
          const inputReader = inputModel.components.find(part => part.id === "weaDat");
          inputReader.pressureSource = "Input";
          inputReader.dryBulbSource = "Input";
          inputModel.components.push({id:"pressureSet",type:"realConstant",value:101325},
            {id:"temperatureSet",type:"realConstant",value:303.15});
          inputModel.wires.push({from:{id:"pressureSet",port:"p"},to:{id:"weaDat",port:"pressure"}},
            {from:{id:"temperatureSet",port:"p"},to:{id:"weaDat",port:"temperature"}});
          const fileModel = structuredClone(base);
          const fileReader = fileModel.components.find(part => part.id === "weaDat");
          fileReader.pressureSource = "File";
          fileReader.dryBulbSource = "File";
          fileReader.weatherFile = "modelica://Buildings/Resources/weatherdata/DRYCOLD.mos";
          const arrayModel = structuredClone(base);
          for (const [id, count] of [["out", 3], ["vol", 3], ["souWat", 2], ["sinWat", 2]])
            arrayModel.components.find(part => part.id === id).nPorts = count;
          arrayModel.wires.push({from:{id:"out",port:"fluid3"},to:{id:"vol",port:"fluid3"}},
            {from:{id:"souWat",port:"fluid2"},to:{id:"sinWat",port:"fluid2"}});
          const coilModel = structuredClone(base);
          coilModel.parameters = {...base.parameters, functionCheck:"abs(-1)+sqrt(4)+sin(0)+cos(0)+tan(0)+asin(0)+acos(1)+atan(0)+atan2(0,1)+sinh(0)+cosh(0)+tanh(0)+exp(0)+log(Modelica.Constants.e)+log10(10)+min(1,2)+max(1,2)"};
          Object.assign(coilModel.components.find(part => part.id === "cooCoi"),
            {useQFlowNominal:false, uaNominal:"1000*sin(Modelica.Constants.pi/2)"});
          coilModel.components.find(part => part.id === "fan").nominalValuesDefineDefaultPressureCurve = false;
          Object.assign(coilModel.components.find(part => part.id === "vol"),
            {startTemperature:"273.15+sqrt(720.9225)", startPressure:"min(101000,102000)"});
          Object.assign(coilModel.components.find(part => part.id === "fan"),
            {startTemperature:"max(290,295)", startPressure:101000});
          for (const [name, candidate] of [["條件輸入及水介質", inputModel], ["氣象資料檔資料來源", fileModel],
            ["流體邊界陣列端口", arrayModel], ["盤管 UA、初始化與函式表達式", coilModel]]) {
            try {
              const result = await app.eval("CircuitEngine").simulate(candidate, stage => {
                output.dataset.simulationStatus = `${name}: ${stage}`;
              });
              const room = result.columns[result.names.indexOf("vol.T")];
              assert(room && room.length > 1 && room.every(Number.isFinite), "缺少有效的房間溫度結果");
              if (name === "盤管 UA、初始化與函式表達式")
                assert(Math.abs(room[0] - 300) < 1e-5, "房間初始溫度未套用");
              output.textContent += `PASS ${name}: OpenModelica 模擬成功\n`;
            } catch (error) {
              failures++;
              output.textContent += `FAIL ${name} simulation: ${error.message}\n`;
            }
          }
        }
        output.textContent += `PASS ${example}: OpenModelica 模擬結果一致\n`;
      } catch (error) {
        failures++;
        output.textContent += `FAIL ${example} simulation: ${error.message}\n`;
      }
    }
    delete output.dataset.simulationStatus;
  }
  output.dataset.failures = String(failures);
});
