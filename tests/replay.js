"use strict";

const output = document.getElementById("results");
document.getElementById("app").addEventListener("load", async event => {
  const app = event.target.contentWindow, doc = app.document;
  const $ = id => doc.getElementById(id);
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const tests = [];
  const test = (name, fn) => tests.push([name, fn]);
  let callback = null, frameId = 0;
  app.requestAnimationFrame = fn => { callback = fn; return ++frameId; };
  app.cancelAnimationFrame = () => { callback = null; };
  const frame = timestamp => {
    assert(callback !== null, "未排定動畫");
    const fn = callback; callback = null; fn(timestamp);
  };
  const input = (id, value) => {
    $(id).value = value;
    $(id).dispatchEvent(new app.Event("input", {bubbles: true}));
  };

  test("view tabs and result controls have the intended placement", () => {
    assert($("model-view").compareDocumentPosition($("tab-model-view")) & app.Node.DOCUMENT_POSITION_FOLLOWING, "視圖分頁應在畫布後");
    assert($("inspector-panel").contains($("replay-play")), "重播控制應在右側欄");
    assert(doc.querySelector(".replay-panel").compareDocumentPosition(doc.querySelector(".workspace-panel")) & app.Node.DOCUMENT_POSITION_FOLLOWING, "重播控制應在變數工作區上方");
    assert($("tab-plotting").textContent === "結果", "結果頁名稱錯誤");
    $("tab-code-view").click();
    assert(!$("code-view").hidden && $("model-view").hidden, "程式碼視圖切換失敗");
    $("tab-model-view").click();
    assert(!$("model-view").hidden && $("code-view").hidden, "模型視圖切換失敗");
    assert(!$("toggle-library") && !$("toggle-inspector"), "不應顯示側欄收合按鈕");
    assert(!$("library-panel").hidden && !$("inspector-panel").hidden, "側欄應保持展開");
    assert($("replay-speed").value === "auto", "播放速度預設應為自動");
    assert(["100", "500", "1000"].every(value =>
      [...$("replay-speed").options].some(option => option.value === value)), "缺少高速播放選項");
  });
  test("parallel pump preview tracks additions, moves, disconnection and reconnection",()=>{
    app.installModel(app.eval("CircuitEngine.createTutorial('Movers.PumpsParallel')"));
    $("tab-plant-view").click();
    const canvas=$("plant-canvas");
    assert(!canvas.hidden && $("model-view").hidden && $("code-view").hidden,"3D 視圖切換失敗");
    frame(0);
    const initial=canvas.toDataURL();
    $("plant-in").click();frame(1);
    assert(initial!==canvas.toDataURL(),"立體預覽未縮放");
    $("plant-reset").click();frame(2);
    assert(initial===canvas.toDataURL(),"重設視角不一致");
    const saved=app.saveSheet();
    assert(saved.mode==="tab-plant-view","Case 未記錄視圖");
    const modelView=()=>$("tab-model-view").click();
    const preview=(parts,wires)=>{
      $("tab-plant-view").click();
      frame(0);
      assert(!canvas.hidden && $("plant-title").textContent.includes(parts+" 個元件 · "+wires+" 條連線"),"預覽與畫布數量不同 "+$("plant-title").textContent);
      return canvas.toDataURL();
    };
    modelView();
    app.addComponent("waterLoss",336,0);
    const added=preview(12,11);
    assert(added!==initial,"新增元件未顯示");
    modelView();
    const node=doc.querySelector('.node[data-component-id="floMac2"]');
    node.setPointerCapture=()=>{};
    const start=app.eval("model.components.find(p=>p.id==='floMac2').x");
    for(const type of ["pointerdown","pointermove","pointerup"])
      node.dispatchEvent(new app.PointerEvent(type,{pointerId:7,button:0,bubbles:true,clientX:type==="pointerdown"?0:72*app.eval("view.scale")}));
    const moved=preview(12,11);
    assert(start!==app.eval("model.components.find(p=>p.id==='floMac2').x") && moved!==added,"搬移泵浦後畫面未變更");
    modelView();
    const wire=app.eval("model.wires.find(w=>w.from.id==='dpIn1' && w.to.id==='floMac1')");
    app.selectWire(wire);
    app.deleteWire();
    const disconnected=preview(12,10);
    assert(disconnected!==moved,"拆線後仍繪製原管路");
    modelView();
    for(const end of [wire.from,wire.to])
      doc.querySelector('.node[data-component-id="'+end.id+'"] .port.'+end.port).click();
    const reconnected=preview(12,11);
    assert(reconnected===moved,"接回原接點後應恢復相同畫面");
    modelView();
    app.restoreSheet(null);
    $("tab-plant-view").click();
    assert(canvas.hidden && !$("plant-empty").hidden,"空白 Case 不應顯示舊模型");
    modelView();
    app.addComponent("fixedTemperature",120,120);
    app.addComponent("thermalConductor",360,120);
    const bare=preview(2,0);
    modelView();
    app.connect({id:"fixedTemperature1",port:"p"});
    app.connect({id:"thermalConductor1",port:"p"});
    assert(preview(2,1)!==bare,"自行建模的熱傳連線未更新");
    app.loadSystem1();
    modelView();
  });

  test("single-zone cutaway follows heat input and connectivity", () => {
    app.loadSystem1();
    $("tab-plant-view").click();
    const snapshot=()=>{frame(0);return $("plant-canvas").toDataURL();};
    const initial=snapshot();
    assert(!$("room-option").hidden && $("room-mode").checked,"未顯示房間剖視");
    $("room-mode").click();
    assert(snapshot()!==initial && $("plant-title").textContent.includes("5 個元件"),"未恢復配置圖");
    $("room-mode").click();
    assert(snapshot()===initial,"剖視未恢復");
    app.eval('model.parameters.QRooInt_flow="0[W]";render()');
    assert(snapshot()!==initial,"熱源未更新");
    app.eval("model.wires.pop();render()");
    snapshot();
    assert($("room-option").hidden,"拆線後仍顯示房間");
    $("tab-model-view").click();
    app.loadSystem1();
  });

  test("air handler recognition follows ports, not IDs or diagram order", () => {
    const host=document.getElementById("app"), old=host.style.cssText;
    host.style.cssText+=";width:1510px;height:1050px";
    try {
      app.loadSystem2();
      $("tab-plant-view").click();
      const snapshot=()=>{frame(0);return $("plant-canvas").toDataURL();};
      const initial=snapshot();
      assert(!$("room-option").hidden && $("plant-title").textContent.includes("熱回收"),"未辨識單區空調");
      app.eval('model.components.reverse();model.wires.forEach(w=>{[w.from,w.to]=[w.to,w.from]});render()');
      assert(snapshot()===initial,"連線方向不應影響辨識");
      app.eval('model.components.find(p=>p.id==="fan").id="supply";for(const w of model.wires) for(const e of [w.from,w.to]) if(e.id==="fan") e.id="supply";render()');
      const renamed=snapshot();
      assert(!$("room-option").hidden && renamed!==initial,"更名未同步");
      app.eval('model.components.find(p=>p.id==="mAir_flow").value=1.45;render()');
      const changed=snapshot();
      assert(changed!==renamed && !$("room-option").hidden,"風量未更新");
      const wire=app.eval("model.wires.pop()");
      app.eval("render()");
      snapshot();
      assert($("room-option").hidden,"拆線未切回配置");
      app.eval("model.wires").push(wire);
      app.eval("render()");
      assert(snapshot()===changed && !$("room-option").hidden,"接回未恢復剖視");
    } finally {
      host.style.cssText=old;
      $("tab-model-view").click();
      app.loadSystem1();
    }
  });

  test("room feedback follows control ports and hysteresis settings", () => {
    app.installModel(app.eval('CircuitEngine.createTutorial("SpaceCooling.System3")'));
    $("tab-plant-view").click();
    const caption=()=>{frame(0);return $("plant-caption").textContent;};
    try {
      const initial=caption();
      assert(!$("room-option").hidden && initial.includes("23.5 °C → 0 kg/s") &&
        initial.includes("24.5 °C → 0.498 kg/s"),"原始冰水控制條件不符");
      const model=app.eval("model");
      delete model.tutorial;
      const part=type=>model.components.find(p=>p.type===type);
      const sensor=part("heatProbe");
      const signal=model.wires.find(w=>w.from.id===sensor.id);
      for(const w of model.wires) for(const end of [w.from,w.to]) if(end.id===sensor.id) end.id="customProbe";
      sensor.id="customProbe";
      part("cdlHysteresis").uLow=-1.25;
      part("cdlBooleanToReal").realFalse=0.75;
      model.parameters.TRooSet="298.15[K]";
      app.render();
      const edited=caption();
      assert(edited.includes("24.5 °C → 0 kg/s") && edited.includes("26.25 °C → 0.75 kg/s"),"未更新自建控制設定 "+edited);
      model.wires.splice(model.wires.indexOf(signal),1);
      app.render();caption();
      assert($("room-option").hidden,"斷開感測器後仍顯示控制");
      model.wires.push({from:signal.to,to:signal.from});
      app.render();
      assert(caption()===edited,"反向接回未恢復控制");
      const other=model.wires.find(w=>w.to.id===part("subtract").id);
      other.to.port="pin2";
      signal.to.port="pin0";
      app.render();caption();
      assert($("room-option").hidden,"減法輸入接反仍誤判為原控制");
    } finally {
      $("tab-model-view").click();
      app.loadSystem1();
    }
  });

  test("tabs hide settings and initial controls are disabled", () => {
    assert($("result-sidebar").hidden && !$("model-settings").hidden, "建模頁不應顯示結果側欄");
    $("tab-plotting").click();
    assert($("model-settings").hidden && !$("result-sidebar").hidden, "結果頁側欄不正確");
    for (const id of ["replay-play", "replay-pause", "replay-speed", "replay-progress"]) assert($(id).disabled, `${id} 應停用`);
    $("tab-modeling").click();
    assert(!$("model-settings").hidden && $("result-sidebar").hidden, "建模設定或側欄未恢復");
    app.loadSystem1();
  });
  test("workspace values follow playback and seeking", () => {
    app.showResults({names: ["time", "vol.T", "x", "preHea.port.Q_flow", "der(vol.T)",
      "theCon.Q_flow", "theCon.G", "theCon.dT", "vol.heatPort.T"], timeIndex: 0,
      columns: [[0, 0.5, 0.5, 1], [0, 1, 2, 4], [1, 2, 3, 5], [0, 1, 2, 3],
        [0, 1, 2, 3], [0, 1, 2, 3], [1000, 1000, 1000, 1000], [0, 1, 2, 3], [0, 0, 0, 0]]});
    $("tab-plotting").click();
    assert($("plot-area").hidden && !$("plot-empty").hidden && !doc.querySelector(".workspace-check:checked") && app.eval("currentPlot.x===simulationResult.timeIndex && currentPlot.y.size===0"),"求解後應保留時間軸且不預選 Y 軸");
    chooseAxis("y",1);
    assert($("replay-progress").value === "10000", "初始應顯示完整曲線");
    assert(!$("plot-y-title"), "繪圖區不應顯示 Y 軸單位標題");
    assert([...$("plot-y-ticks").children].map(tick => tick.textContent).join(",") === "4,3,2,1,0", "縱軸刻度錯誤");
    const value=i=>doc.querySelector('[data-variable-row="'+i+'"]').cells[1].textContent;
    assert(value(1)==="4","初始應顯示結束值");
    $("replay-speed").value = "0.5";
    $("replay-play").click();
    assert($("replay-progress").value === "0", "播放應從頭開始");
    frame(1000); frame(1500);
    const readings=()=>[...$("plot-label").querySelectorAll(".plot-reading")].map(el=>el.textContent);
    assert($("plot-label").textContent==="vol.T0.5 K","播放時圖例未同步");
    assert(value(0)==="0.25" && value(1)==="0.5" && value(2)==="1.5","播放中未同步內插");
    assert($("replay-progress").value === "2500", "播放速度錯誤");
    assert($("plot").querySelector("polyline").getAttribute("points").split(" ").length === 2, "曲線應內插至目前時間");
    $("replay-pause").click();
    assert(callback === null && $("replay-play").disabled === false, "暫停失敗");
    input("replay-progress", "5000");
    const points = $("plot").querySelector("polyline").getAttribute("points");
    assert(points.split(" ").length === 4 && !points.includes("NaN"), "重複時間點顯示錯誤");
    doc.querySelector('[data-index="2"]').click();
    assert(readings().join("|")==="2 K|3","事件後多曲線讀值錯誤");
    assert($("replay-progress").value === "5000" && $("plot-label").textContent.includes("x") &&
      $("plot").querySelectorAll("polyline").length === 2, "新增曲線後時間或既有曲線不一致");
    doc.querySelector('[data-index="2"]').click();
    assert($("plot").querySelectorAll("polyline").length === 1 &&
      !$("plot-label").textContent.includes("x"), "再次點選未移除曲線");
    assert(value(1)==="2" && value(2)==="3","同時間取事件後讀值");
    input("replay-progress","7500");
    assert(value(1)==="3","拖曳未更新");
    input("replay-progress","0");
    assert(value(1)==="0" && readings()[0]==="0 K","倒退未更新");
    input("replay-progress","10000");
    assert(value(1)==="4","結束值錯誤");
  });
  function curveEditor() {
    $("plot-label").querySelector(".plot-style-picker").click();
    assert($("curve-editor").matches(":popover-open"),"未開啟曲線設定");
    return $("curve-color");
  }
  test("curve checkboxes, select-all and custom colors stay synchronized across toggles and replay", () => {
    app.showResults({names:["time","vol.T","theCon.Q_flow"],timeIndex:0,
      columns:[[0,1],[293.15,290],[1,2]]});
    $("tab-plotting").click();
    chooseAxis("y",1);
    const all = $("select-all-variables"), rows = [...$("workspace-variables").querySelectorAll("[data-variable-row]")];
    const checks = rows.map(row => row.querySelector(".workspace-check"));
    const color = curveEditor();
    assert(checks.length === 3 && checks[1].checked && all.indeterminate && !all.checked,
      "初始曲線勾選與表頭部分選取狀態不一致");
    color.value = "#123456"; color.dispatchEvent(new app.Event("input", {bubbles:true}));
    assert($("plot").querySelector("polyline").getAttribute("stroke") === "#123456" &&
      $("plot").querySelector("circle").getAttribute("fill") === "#123456" &&
      $("plot-label").querySelector(".plot-series-swatch").style.backgroundColor === "rgb(18, 52, 86)",
      "改色應同步更新曲線、標記與圖例");
    checks[1].click();
    assert(!$("plot-empty").hidden && !all.indeterminate, "取消最後一條曲線後應清空繪圖與部分勾選");
    rows[1].querySelector(".workspace-variable").click();
    assert(checks[1].checked && $("plot").querySelector("polyline").getAttribute("stroke") === "#123456",
      "名稱切換應同步勾選並保留顏色");
    all.click();
    assert(all.checked && !all.indeterminate && checks.every(box => box.checked) &&
      $("plot").querySelectorAll("polyline").length === 3, "全選未顯示所有曲線");
    input("replay-progress", "5000");
    assert([...$("plot").querySelectorAll("polyline")].some(line => line.getAttribute("stroke") === "#123456"),
      "播放進度改變不可重設顏色");
    checks[2].click();
    assert(!all.checked && all.indeterminate, "單獨取消變數應更新全選狀態");
    all.click(); all.click();
    assert(!all.checked && !all.indeterminate && checks.every(box => !box.checked) &&
      !$("plot-empty").hidden, "取消全選未清空曲線與勾選");
    app.invalidate();
    assert(all.disabled && !all.indeterminate && $("workspace-variables").rows.length === 0,
      "清除結果應停用全選並移除舊變數");
  });

  test("Y-axis shows only numeric ticks and units are listed in the workspace", () => {
    app.showResults({names: ["time", "unknown"], timeIndex: 0, columns: [[0, 1], [0, 0]]});
    chooseAxis("y",1);
    assert(!$("plot-y-title"), "繪圖區不應顯示 Y 軸單位標題");
    assert($("workspace-table").querySelector("thead").textContent.includes("單位"), "變數工作區缺少單位欄");
    assert($("workspace-variables").querySelector("tr td:nth-child(3)").textContent === "s", "時間變數單位錯誤");
    assert($("workspace-variables").querySelectorAll("[data-variable-row]")[1].querySelector("td:nth-child(3)").textContent === "—",
      "未知單位應留白標示");
    assert([...$("plot-y-ticks").children].every(tick => Number.isFinite(Number(tick.textContent))), "縱軸應只顯示數值");
    assert([...$("plot-y-ticks").children].map(tick => tick.textContent).join(",") === "1,0.5,0,-0.5,-1", "常數訊號的縱軸錯誤");
    assert($("plot").querySelector("polyline").getAttribute("points").split(" ").every(point => point.endsWith(",95")), "常數訊號應置於縱軸中央");
  });
  test("playback completes, restarts, and pauses on tab change", () => {
    input("replay-progress", "0");
    $("replay-speed").value = "2";
    $("replay-play").click(); frame(2000); frame(2500);
    assert($("replay-progress").value === "10000" && callback === null, "未自動停止於結尾");
    $("replay-play").click();
    assert($("replay-progress").value === "0", "重播未回到開頭");
    $("tab-modeling").click();
    assert(callback === null && !$("model-settings").hidden, "離開繪圖頁未暫停");
  });
  test("automatic replay uses elapsed simulation time with a nonzero start", () => {
    let hourly;
    for (const [span, seconds, rate] of [[1,12,0.0833333],[18,18,1],[3600,25,144],[259200,25,10368]]) {
      app.showResults({names:["time","x"], timeIndex:0, columns:[[3600,3600+span],[1,2]]});
      $("replay-speed").value="auto";
      assert($("replay-speed").selectedOptions[0].textContent==="自動（"+rate+" 倍）","自動倍率顯示錯誤 "+span);
      $("replay-play").click();
      frame(0); frame(seconds*500);
      assert($("replay-progress").value==="5000", "自動重播中點錯誤 "+span);
      frame(seconds*1000);
      assert(callback===null && $("replay-progress").value==="10000","自動重播未結束 "+span);
      if (span===3600) hourly=app.saveSheet();
    }
    app.restoreSheet(hourly);
    assert($("replay-speed").selectedOptions[0].textContent==="自動（144 倍）","Case 未還原自動倍率");
  });
  test("100x, 500x and 1000x playback speeds reach the end", () => {
    app.showResults({names: ["time", "x"], timeIndex: 0, columns: [[0, 1], [1, 2]]});
    for (const speed of ["100", "500", "1000"]) {
      input("replay-progress", "0");
      $("replay-speed").value = speed;
      $("replay-play").click();
      frame(0); frame(1000);
      assert($("replay-progress").value === "10000" && callback === null, `${speed} 倍播放未到達結尾`);
    }
  });
  test("model changes clear results and disable playback", () => {
    $("stop-time").value = "2";
    $("stop-time").dispatchEvent(new app.Event("change", {bubbles: true}));
    assert($("replay-speed").options[0].textContent==="自動","清除結果後不應保留倍率");
    assert($("replay-play").disabled && $("workspace-count").textContent === "0", "模型變更未清除結果");
  });
  test("axis ticks remain distinct for a small range around a large value", () => {
    app.showResults({names: ["time", "vol.T"], timeIndex: 0,
      columns: [[0, 1], [1000, 1000.0001]]});
    chooseAxis("y",1);
    const ticks = [...$("plot-y-ticks").children].map(tick => tick.textContent);
    assert(new Set(ticks).size === 5 && Number(ticks[0]) > Number(ticks[4]), "刻度不應因四捨五入變成相同數值");
  });
  test("thermal flow and temperature results appear with correct plot units", () => {
    app.showResults({names:["time", "vol.T", "theCon.Q_flow"], timeIndex:0,
      columns:[[0,1],[293.15,266.263],[-1000,-37.68]]});
    assert(doc.querySelector('[data-group="vol"] .workspace-variable').textContent==="T" &&
      doc.querySelector('[data-group="theCon"] .workspace-variable').textContent==="Q_flow", "工作區缺少熱傳變數");
    $("tab-plotting").click();
    doc.querySelector('[data-index="1"]').click();
    assert(doc.querySelector('[data-index="1"]').closest("tr").querySelector("td:nth-child(3)").textContent === "K",
      "室溫變數單位錯誤");
    doc.querySelector('[data-index="2"]').click();
    assert(doc.querySelector('[data-index="2"]').closest("tr").querySelector("td:nth-child(3)").textContent === "W",
      "熱流變數單位錯誤");
  });
  test("workspace columns resize with the keyboard", () => {
    $("tab-plotting").click();
    const nameColumn = $("workspace-name-column"), valueColumn = $("workspace-value-column");
    const nameWidth = nameColumn.getBoundingClientRect().width;
    const valueWidth = valueColumn.getBoundingClientRect().width;
    const separator = doc.querySelector('[data-column-boundary="0"]');
    separator.dispatchEvent(new app.KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true}));
    assert(nameColumn.getBoundingClientRect().width > nameWidth &&
      valueColumn.getBoundingClientRect().width < valueWidth, "調整欄寬未更新名稱與數值欄");
  });
  test("workspace column separators resize by pointer drag", () => {
    const nameColumn = $("workspace-name-column");
    const separator = doc.querySelector('[data-column-boundary="0"]');
    const nameWidth = nameColumn.getBoundingClientRect().width;
    separator.setPointerCapture = () => {};
    separator.hasPointerCapture = () => false;
    separator.dispatchEvent(new app.PointerEvent("pointerdown", {bubbles:true, pointerId:7, clientX:100}));
    separator.dispatchEvent(new app.PointerEvent("pointermove", {bubbles:true, pointerId:7, clientX:120}));
    separator.dispatchEvent(new app.PointerEvent("pointerup", {bubbles:true, pointerId:7}));
    assert(nameColumn.getBoundingClientRect().width > nameWidth, "拖曳分隔線未增加名稱欄寬");
  });
  test("leftward drag moves the value column without covering the name column", () => {
    const nameColumn = $("workspace-name-column");
    const valueColumn = $("workspace-value-column");
    const separator = doc.querySelector('[data-column-boundary="0"]');
    const valueCell = $("workspace-variables").querySelector('[data-variable-row="1"] td:nth-child(2)');
    const valueLeft = valueColumn.getBoundingClientRect().left;
    separator.dispatchEvent(new app.PointerEvent("pointerdown", {bubbles:true, pointerId:8, clientX:100}));
    separator.dispatchEvent(new app.PointerEvent("pointermove", {bubbles:true, pointerId:8, clientX:-10000}));
    separator.dispatchEvent(new app.PointerEvent("pointerup", {bubbles:true, pointerId:8, clientX:-10000}));
    const nameRect = nameColumn.getBoundingClientRect();
    const valueRect = valueColumn.getBoundingClientRect();
    assert(valueRect.left < valueLeft && Math.abs(nameRect.width - 96) < 1 &&
      valueRect.left >= nameRect.right - 1, "數值欄未隨分隔線左移，或覆蓋名稱欄");
    assert(!$("workspace-variables").querySelector('input[type="color"],select'),"變數工作區應只有勾選控制");
    assert(app.getComputedStyle(valueCell).textAlign === "left", "數值欄應靠左對齊");
  });
  test("workspace height resizes by pointer, keyboard and touch without changing results", () => {
    const names = ["time", ...Array.from({length:50}, (_, i) => `x${i}`)];
    app.showResults({names, timeIndex:0, columns:names.map((_, i) => [0, i + 1])});
    chooseAxis("y",1);
    $("tab-plotting").click();
    const handle = $("workspace-height-resizer"), wrap = $("workspace-table-wrap");
    const frame = app.frameElement, previousWidth = frame.style.width;
    const before = $("workspace-variables").textContent;
    const selected = doc.querySelector(".workspace-check:checked");
    const capture = handle.setPointerCapture, hasCapture = handle.hasPointerCapture;
    const key = name => handle.dispatchEvent(new app.KeyboardEvent("keydown", {key:name, bubbles:true, cancelable:true}));
    const drag = (id, from, to, pointerType) => {
      handle.dispatchEvent(new app.PointerEvent("pointerdown", {bubbles:true, pointerId:id, pointerType, button:0, clientY:from}));
      handle.dispatchEvent(new app.PointerEvent("pointermove", {bubbles:true, pointerId:id, pointerType, clientY:to}));
      handle.dispatchEvent(new app.PointerEvent("pointerup", {bubbles:true, pointerId:id, pointerType, clientY:to}));
    };
    const visibleRows = () => {
      const bounds = wrap.getBoundingClientRect();
      const headerBottom = wrap.querySelector("thead").getBoundingClientRect().bottom;
      return [...$("workspace-variables").querySelectorAll("[data-variable-row]")].filter(row => {
        const rect = row.getBoundingClientRect();
        return rect.top >= headerBottom && rect.bottom <= bounds.bottom;
      }).length;
    };
    try {
      frame.style.width = "1000px";
      handle.setPointerCapture = () => {};
      handle.hasPointerCapture = () => false;
      assert(Math.abs(wrap.getBoundingClientRect().height - 240) < 1 && wrap.scrollHeight > wrap.clientHeight,
        "初始清單應限制高度並可捲動");
      const initialRows = visibleRows();
      drag(20, 100, 220, "mouse");
      assert(Math.abs(wrap.getBoundingClientRect().height - 360) < 1 &&
        handle.getAttribute("aria-valuenow") === "360" && visibleRows() > initialRows, "向下拖曳應顯示更多變數");
      key("ArrowUp");
      assert(Math.abs(wrap.getBoundingClientRect().height - 340) < 1, "方向鍵應調整高度");
      key("Home");
      assert(handle.getAttribute("aria-valuenow") === "120", "高度不可小於下限");
      key("End");
      assert(handle.getAttribute("aria-valuenow") === "1200", "高度不可超過上限");
      app.resizeWorkspaceHeight(240);
      frame.style.width = "320px";
      drag(21, 100, 180, "touch");
      assert(Math.abs(wrap.getBoundingClientRect().height - 320) < 1 &&
        doc.documentElement.scrollWidth <= app.innerWidth, "手機上應可拖曳且不產生水平溢出");
      assert($("workspace-variables").textContent === before && selected.checked &&
        $("plot").querySelectorAll("polyline").length === 1,
        "調整高度不可變更變數或曲線選取");
    } finally {
      frame.style.width = previousWidth;
      handle.setPointerCapture = capture;
      handle.hasPointerCapture = hasCapture;
      app.resizeWorkspaceHeight(240);
    }
  });
  test("last plotted curve can be hidden and restored", () => {
    app.showResults({names: ["time", "x"], timeIndex: 0, columns: [[0, 1], [1, 2]]});
    $("tab-plotting").click();
    chooseAxis("y",1);
    const variable = doc.querySelector('[data-index="1"]');
    variable.click();
    assert($("plot-area").hidden && !$("plot-empty").hidden, "取消最後一條曲線後未顯示空圖");
    variable.click();
    assert(!$("plot-area").hidden && $("plot").querySelectorAll("polyline").length === 1,
      "再次點選後未恢復曲線");
  });

  test("workspace sorts names, raw numeric values and units without changing curve state", () => {
    app.showResults({names:["time","vol.T","theCon.Q_flow","unknown","z"],
      timeIndex:0, columns:[[0,10],[0,2.00000004],[0,-1],[0,2.00000003],[0,2]]});
    $("tab-plotting").click();
    chooseAxis("y",1);
    const body = $("workspace-variables"), all = $("select-all-variables");
    const order = () => [...body.querySelectorAll("[data-variable-row]")].map(row => Number(row.dataset.variableRow)).join(",");
    const sort = field => doc.querySelector(`.workspace-sort[data-sort="${field}"]`);
    const row = body.querySelector('[data-variable-row="1"]');
    const color = curveEditor();
    color.value = "#123456"; color.dispatchEvent(new app.Event("input", {bubbles:true}));
    input("replay-progress", "5000");
    sort("value").click();
    assert(order() === "0,2,4,3,1" && sort("value").closest("th").getAttribute("aria-sort") === "ascending",
      "數值升冪應比較原始數值，而非格式化字串");
    sort("value").click();
    assert(order() === "0,1,3,4,2" && sort("value").closest("th").getAttribute("aria-sort") === "descending",
      "數值降冪不正確");
    sort("name").click();
    assert(order() === "0,2,3,1,4" && sort("name").textContent.includes("▲"), "名稱升冪不正確");
    sort("name").click();
    assert(order() === "0,4,1,3,2" && sort("name").textContent.includes("▼"), "名稱降冪不正確");
    sort("unit").click();
    assert(order() === "0,1,2,3,4", "單位升冪或未知單位排序不正確");
    sort("unit").click();
    assert(order() === "0,2,1,3,4", "單位降冪應仍將未知單位置於最後");
    assert(row.querySelector(".workspace-check").checked && color.value === "#123456" &&
      all.indeterminate && $("replay-progress").value === "5000" &&
      $("plot").querySelector("polyline").getAttribute("stroke") === "#123456",
      "排序不可改變曲線選取、顏色或重播時間");
    all.click();
    assert([...body.querySelectorAll(".workspace-check")].every(box => box.checked),
      "排序後全選應仍有效");
    app.invalidate();
    assert([...doc.querySelectorAll(".workspace-sort")].every(button => button.disabled),
      "清除結果後排序按鈕應停用");
    app.eval("variableSort = null");
  });

  test("expanding a component grows the table and reveals its first variables",()=>{
    const frame=app.frameElement, old=frame.style.cssText;
    try {
      frame.style.cssText="width:1440px;height:920px";
      const names=["time",...Array.from({length:12},(_,i)=>"unit"+i+".T"),...Array.from({length:30},(_,i)=>"fan.x"+i)];
      app.showResults({names,columns:names.map(()=>[0,1]),timeIndex:0});
      $("tab-plotting").click();
      app.resizeWorkspaceHeight(180);
      const wrap=$("workspace-table-wrap");
      wrap.scrollTop=wrap.scrollHeight;
      const button=[...wrap.querySelectorAll(".workspace-group button")].find(b=>b.textContent.startsWith("fan"));
      button.click();
      const first=wrap.querySelector('[data-group="fan"]').getBoundingClientRect();
      assert(wrap.offsetHeight>180 && first.bottom<=wrap.getBoundingClientRect().bottom+1,"展開後應自動加高並顯示首筆變數");
      assert(button.getBoundingClientRect().top>=wrap.querySelector(".workspace-time").getBoundingClientRect().bottom-1,"時間列不可遮住元件名稱");
      app.resizeWorkspaceHeight(220);
      button.click();
      assert(wrap.offsetHeight===220,"收合時不應改變手動高度");
    } finally { frame.style.cssText=old;app.resizeWorkspaceHeight(240);app.loadSystem1(); }
  });

  test("component tree keeps time first, selection and expansion across replay and Case restore",()=>{
    app.loadSystem2();
    app.showResults({names:["fan.P","vol.T","time","der(fan.P)","fan.port_a.p"],timeIndex:2,
      columns:[[0,100],[290,295],[0,10],[10,10],[100000,101000]]});
    $("tab-plotting").click();
    const body=$("workspace-variables");
    const fan=()=>[...body.querySelectorAll(".workspace-group button")].find(b=>b.textContent.startsWith("fan"));
    const leaves=()=>[...body.querySelectorAll('[data-group="fan"]')];
    assert(body.rows[0].dataset.variableRow==="2" && leaves().length===3 && leaves().every(r=>r.hidden),"元件分組或時間列錯誤");
    fan().click();
    const power=body.querySelector('[data-variable-row="0"]');
    assert(!power.hidden && fan().getAttribute("aria-expanded")==="true","展開失敗");
    power.querySelector(".workspace-check").click();
    fan().click();
    input("replay-progress","5000");
    assert(power.hidden && power.cells[1].textContent==="50" && $("plot-label").textContent.includes("fan.P"),"收合後應保留選取與重播");
    fan().click();
    const saved=app.saveSheet();
    app.clearResults();
    app.restoreSheet(saved);
    assert(leaves().every(r=>!r.hidden) && fan().getAttribute("aria-expanded")==="true","Case 未還原展開狀態");
    app.loadSystem1();
  });
  test("System2 lists all variables and selects axes directly", () => {
    app.loadSystem2();
    const names = ["time","vol.T","fan.P","fan.m_flow","cooCoi.port_b2.p","weaBus.HGloHor",
      "hex.CMin_flow","cooCoi.sta_a1.T","der(senTemSupAir.T)","fan.VMachine_flow","vol.unknown"];
    app.showResults({names,timeIndex:0,columns:names.map((_,i)=>[i,i+1])});
    chooseAxis("y",1);
    $("tab-plotting").click();
    const rows = [...$("workspace-variables").querySelectorAll("[data-variable-row]")].sort((a,b)=>a.dataset.variableRow-b.dataset.variableRow);
    assert(rows.map(row=>row.cells[2].textContent).join("|") === "s|K|W|kg/s|Pa|W/m²|W/K|K|K/s|m³/s|—",
      "流體、氣象及導數單位應符合模型定義");
    assert(rows[0].cells[3].textContent==="模擬時間" && rows[1].cells[3].textContent==="溫度" && rows[3].cells[3].textContent==="質量流率","說明欄內容錯誤");
    const desc=$("workspace-description-column");
    const width=desc.getBoundingClientRect().width;
    app.resizeWorkspaceColumns(2,4);
    assert(desc.getBoundingClientRect().width<width,"說明欄寬未調整");
    assert(!doc.querySelector("#workspace-search,#result-filter") && !rows[0].hidden && rows.slice(1).every(row=>row.hidden),"預設收合元件並保留時間");
    const legend = $("plot-label").firstChild;
    input("replay-progress","3500");
    assert($("plot-label").firstChild === legend, "重播不需重建圖例");
    $("plot-x").click();
    assert(!$("axis-picker") && rows[0].querySelector("input").checked && $("select-all-variables").hidden,"X 軸應預設選取時間");
    assert(rows.every(row=>row.querySelector(".workspace-check").type==="checkbox"),"X 軸應使用方形核選框");
    rows[0].querySelector(".workspace-check").click();
    assert(rows[0].querySelector(".workspace-check").checked,"重按不可清空 X 軸");
    rows[3].querySelector("input").click();
    assert(!rows[0].querySelector("input").checked && $("plot-x").textContent.includes("fan.m_flow"),"X 軸應單選");
    $("plot-y").click();
    $("select-all-variables").click();
    assert(rows.every(row=>row.querySelector("input").checked) && $("replay-progress").value==="3500","全選應保留時間");
    $("select-all-variables").click();
    assert(rows.every(row=>!row.querySelector("input").checked) && $("workspace-count").textContent===String(names.length),"取消全選仍顯示全部變數");
    app.loadSystem1();
  });

  test("dragging changes geometry only and result view blocks hidden canvas deletion", () => {
    $("tab-modeling").click();
    $("tab-model-view").click();
    app.loadSystem1();
    app.showResults({names:["time","vol.T"], timeIndex:0, columns:[[0,1],[293,294]]});
    const node = doc.querySelector('.node[data-component-id="vol"]');
    const before = app.eval('model.components.find(p=>p.id==="vol").x');
    node.setPointerCapture = () => {};
    for (const type of ["pointerdown","pointermove","pointerup"])
      node.dispatchEvent(new app.PointerEvent(type,{bubbles:true,button:0,pointerId:8,clientX:type==="pointerdown"?0:96}));
    assert(app.eval('model.components.find(p=>p.id==="vol").x') !== before &&
      $("result-state").textContent === "模擬完成", "拖動元件不應清除結果");
    $("tab-plotting").click();
    doc.dispatchEvent(new app.KeyboardEvent("keydown",{key:"Delete",bubbles:true}));
    assert(app.eval('model.components.some(p=>p.id==="vol")') && !$("replay-play").disabled,
      "結果頁不可刪除隱藏畫布上的元件");
    app.loadSystem1();
  });

  const waitForSimulation = async () => {
    for (let i = 0; i < 100 && $("simulate").disabled; i++)
      await new Promise(resolve => setTimeout(resolve, 10));
    assert(!$("simulate").disabled, "模擬操作未結束");
  };
  test("simulation locks the editor, reports progress and opens results on completion", async () => {
    const engine = app.eval("CircuitEngine"), simulate = engine.simulate;
    const now = app.performance.now, setInterval = app.setInterval, clearInterval = app.clearInterval;
    let finish, tick, elapsed = 10000, intervalCleared = false;
    app.performance.now = () => elapsed;
    app.setInterval = fn => { tick = fn; return 1234567; };
    app.clearInterval = id => {
      if (id === 1234567) intervalCleared = true;
      else clearInterval.call(app, id);
    };
    engine.simulate = (model, status) => new Promise(resolve => {
      status("求解模擬", 32.5);
      finish = resolve;
    });
    try {
      $("tab-solver").click();
      $("simulate").click();
      const before = app.eval("JSON.stringify(model)");
      assert($("simulation-dialog").open && doc.querySelector("main").inert &&
        doc.querySelector(".topbar").inert && doc.body.classList.contains("simulation-running"),
        "模擬中應以半透明遮罩鎖定編輯區");
      doc.dispatchEvent(new app.KeyboardEvent("keydown", {key:"Delete", bubbles:true}));
      assert(app.eval("JSON.stringify(model)") === before, "模擬中不可透過快捷鍵刪除元件");
      assert($("simulation-progress").value === 32.5 &&
        $("simulation-progress-detail").textContent.includes("目前階段"), "應呈現引擎階段進度");
      assert($("simulation-elapsed").textContent === "已耗時 0 秒", "每次模擬應重設耗時");
      elapsed += 12500;
      tick();
      assert($("simulation-elapsed").textContent === "已耗時 12 秒", "應顯示真實耗時而非推估進度");
      finish({names:["time", "vol.T"], timeIndex:0, columns:[[0,1],[293.15,290]]});
      await waitForSimulation();
      assert(!$("simulation-dialog").open && !doc.querySelector("main").inert &&
        !doc.querySelector(".topbar").inert && !$("plotting").hidden &&
        $("tab-plotting").getAttribute("aria-selected") === "true" &&
        $("result-state").textContent === "模擬完成", "成功後應解鎖並跳至結果頁");
      assert(intervalCleared, "完成後應清除耗時計時器");
    } finally {
      engine.simulate = simulate;
      app.performance.now = now;
      app.setInterval = setInterval;
      app.clearInterval = clearInterval;
    }
  });
  test("cancel button and Escape interrupt without showing stale results", async () => {
    const engine = app.eval("CircuitEngine"), simulate = engine.simulate;
    let signal;
    engine.simulate = (model, status, options) => {
      signal = options.signal;
      return new Promise((resolve, reject) => {
        signal.addEventListener("abort", () =>
          reject(new app.DOMException("模擬已中斷。", "AbortError")), {once:true});
      });
    };
    try {
      for (const escape of [false, true]) {
        $("tab-solver").click();
        $("simulate").click();
        assert($("simulation-elapsed").textContent === "已耗時 0 秒", "重試時耗時應從零開始");
        assert(!$("simulation-progress").hasAttribute("value"),
          "無引擎進度時應使用不定進度條，不可顯示假百分比");
        if (escape) $("simulation-dialog").dispatchEvent(new app.Event("cancel", {cancelable:true}));
        else $("cancel-simulation").click();
        await waitForSimulation();
        assert(signal.aborted && !$("simulation-dialog").open && !doc.querySelector("main").inert &&
          $("result-state").textContent === "已中斷" && !$("solver").hidden && doc.activeElement === $("simulate") &&
          $("workspace-count").textContent === "0" &&
          !$("compiler-status").classList.contains("error"), "中斷應釋放畫布且不顯示舊結果或失敗提示");
      }
    } finally { engine.simulate = simulate; }
  });
  test("schedule comparison pairs matching two-sided events only", () => {
    const view = app.eval("ResultView");
    const data = app.eval("CircuitEngine").createTutorial("CDL.System1");
    const prepare = (offset,after = 0) => view.prepare({timeIndex:0,
      names:["time","preHea.port.Q_flow","vol.T"],
      columns:[[0,1,1+offset,1+offset,2],[-4000,-4000,-4000,after,after],[293,293,293,after,after]]},data);
    const a = prepare(0), b = prepare(0.00014);
    const [step,temp] = view.compare(a,b).rows;
    assert(step.rawMax === 4000 && step.max === 0 && step.offset > 0 && temp.max === 293, "排程或連續量比對錯誤");
    assert(view.compare(a,prepare(0.002)).rows[0].max === 4000, "不可忽略超時事件");
    assert(view.compare(a,prepare(0.00014,1)).rows[0].max === 4000, "不可配對不同跳變");
    assert(a.columns[1][1] === -4000 && b.columns[0][2] === 1.00014, "不得改寫事件");
  });
  test("result diagnostics remain available without CSV and raw value controls", async () => {
    app.loadSystem2();
    app.showResults({timeIndex:0,names:["time","vol.T","fan.P"],columns:[[0,1],[293,294],[9,8]],
      diagnostics:"Warning: Alias set with conflicting start values"});
    assert(!$("solver-diagnostics").hidden && !$("alias-help").hidden, "缺少初始化警告");
    assert(!doc.querySelector("#desktop-file,#comparison-dialog,#raw-results,#compare-csv,#desktop-compare,#raw-csv,#check-loads"),"結果頁仍有已移除的工具");
  });
  test("zero flow creates gaps only for the matching circuit and keeps raw data", () => {
    app.loadSystem2();
    const raw = {timeIndex:0, names:["time","cooCoi.sta_a1.T","cooCoi.port_a1.m_flow",
      "cooCoi.sta_b2.T","cooCoi.m2_flow","vol.T"], columns:[
      [0,1,2,3,4],[301,252,302,303,249],[1,1e-8,-1,-2,0],[284,285,286,287,288],[1,1,1,1,1],[293,293,293,293,293]
    ]};
    const snapshot = JSON.stringify(raw);
    app.showResults(raw);
    const row = i => doc.querySelector('[data-variable-row="' + i + '"]');
    assert(row(1).cells[1].textContent === "停流" && row(3).cells[1].textContent === "288", "雙流路誤判");
    input("replay-progress","6250");
    assert(row(1).cells[1].textContent==="302.5" && !row(1).cells[1].classList.contains("stopped"),"停流後未恢復溫度");
    const sheet=app.saveSheet();
    input("replay-progress","2500");
    assert(row(1).cells[1].textContent==="停流","停流時間錯誤");
    app.restoreSheet(sheet);
    assert(row(1).cells[1].textContent==="302.5","Case 切換未還原進度讀值");
    input("replay-progress","10000");
    const view = app.eval("ResultView");
    const engine = app.eval("CircuitEngine");
    const parsed = engine.parseCsv(new TextEncoder().encode(view.comparisonCsv(app.eval("simulationResult"))));
    assert(parsed.columns[1][4] === 249 && parsed.names[1] === raw.names[1], "對照 CSV 不可覆寫停流溫度");
    app.showVariable(1,false);
    assert($("plot-label").lastElementChild.querySelector(".plot-reading").textContent==="停流","圖例應顯示停流");
    assert($("plot-label").lastElementChild.textContent==="cooCoi.sta_a1.T停流", "停流圖例應只顯示變數名稱與狀態");
    const other = JSON.parse(snapshot);
    other.columns[1][1] = 200;
    const diff = view.compare(app.eval("simulationResult"),view.prepare(other,app.eval("model"))).rows[0];
    assert(diff.rawMax === 52 && diff.max === 0 && diff.skipped === 2, "停流比對錯誤");
    const path = $("plot").querySelector("path[d]");
    assert(path && (path.getAttribute("d").match(/M/g)||[]).length === 2 &&
      !path.getAttribute("d").includes("NaN"), "停流期間不得連線");
    assert($("plot-label").textContent.includes("停流") && JSON.stringify(raw)===snapshot,"停流標記遺失或變更原始資料");
    app.clearResults();
    assert($("plot-area").hidden && $("add-plot").disabled,"清空後仍可取得舊資料");
  });

  test("all stopped or unknown flow preserves unambiguous user readings", () => {
    app.loadSystem2();
    app.showResults({names:["time","cooCoi.sta_a1.T","cooCoi.m1_flow","cooCoi.sta_b2.T"],
      timeIndex:0, columns:[[0,1],[289,280],[0,0],[277,278]]});
    chooseAxis("y",1);
    assert($("plot-label").textContent.includes("停流") &&
      !/NaN|Infinity/.test($("plot-area").innerHTML), "全程停流圖表無效");
    assert(doc.querySelector('[data-variable-row="3"]').cells[1].textContent === "278", "缺流率不得自行補值");
  });

  function chooseAxis(axis,...indices) {
    $("plot-"+axis).click();
    for (const check of doc.querySelectorAll(".workspace-check")) {
      const wanted=indices.includes(Number(check.dataset.variableIndex));
      if (check.checked!==wanted && (axis==="y" || wanted)) check.click();
    }
  }

  test("XY plots preserve simulation order, events, selections and Case state",()=>{
    app.loadSystem1();
    app.showResults({names:["time","vol.T","load","constant","u","v","w","second"],timeIndex:0,
      columns:[[0,1,1,2],[0,1,2,4],[0,2,1,0],[7,7,7,7],[1,1,1,1],[3,3,3,3],[2,2,2,2],[0,1,3,4]]});
    $("tab-plotting").click();
    chooseAxis("x",2);
    chooseAxis("y",1);
    const points=()=>$("plot").querySelector("polyline").getAttribute("points").split(" ");
    assert(points().map(p=>p.split(",")[0]).join()==="5,595,300,5","不可依 X 值排序");
    input("replay-progress","2500");
    assert(points().at(-1)==="300,158.75","需依時間同步內插兩軸");
    input("replay-progress","5000");
    assert($("plot").querySelector("circle").getAttribute("cx")==="300","重複事件應取最後狀態");
    $("plot-swap").click();
    assert(app.eval("currentPlot.x===1 && currentPlot.y.has(2)"),"座標交換失敗");
    $("plot-swap").click();
    chooseAxis("y",1,7);
    const colors=[...$("plot").querySelectorAll("polyline")].map(p=>p.getAttribute("stroke"));
    assert($("plot-swap").disabled && new Set(colors).size===2,"多曲線應使用不同預設顏色");
    assert(!doc.querySelector('[data-field="plot-style"]'),"不應顯示圖表類型");
    const saved=app.saveSheet();
    app.clearResults();
    assert($("plot-x").disabled && $("plot-y").disabled,"清除結果未重設軸");
    app.restoreSheet(saved);
    assert(app.eval("currentPlot.x===2 && currentPlot.y.size===2"),"Case 未還原座標");
    chooseAxis("x",3);
    assert($("plot").querySelector("circle").getAttribute("cx")==="300","固定 X 應置中");
    chooseAxis("x",app.eval("simulationResult.timeIndex"));
    assert(app.eval("currentPlot.x===simulationResult.timeIndex") && !doc.querySelector('[data-field="plot-time"]'),"時間軸還原失敗");
    app.loadSystem1();
  });

  test("coincident curves use distinct strokes and keep manual styles during replay and Case restore",()=>{
    app.loadSystem1();
    app.showResults({names:["time","vol.T","flow","power","other"],timeIndex:0,columns:Array.from({length:5},()=>[0,1,2])});
    $("tab-plotting").click();
    chooseAxis("y",1,2,3,4);
    const styles=()=>[...$("plot").querySelectorAll("polyline")].map(l=>l.getAttribute("stroke-dasharray"));
    assert(new Set(styles()).size===4,"重疊曲線未自動區分線型");
    assert(!$("workspace-variables").querySelector("select"),"變數工作區不應有線型選單");
    curveEditor();
    input("curve-width","4.5");
    const control=$("curve-style");
    assert(control.options.length===4 && control.options[0].label==="實線","圖例應提供四種線型");
    control.value="dashdot";
    control.dispatchEvent(new app.Event("change"));
    input("replay-progress","5000");
    assert(styles()[0]==="10 4 2 4" && $("plot-label").querySelector(".plot-series-swatch").dataset.style==="dashdot","線型及圖例未同步");
    const saved=app.saveSheet();
    app.clearResults();
    app.restoreSheet(saved);
    assert($("plot").querySelector("polyline").getAttribute("stroke-width")==="4.5","粗細未還原");
    assert(styles()[0]==="10 4 2 4" && $("replay-progress").value==="5000","切換 Case 後線型或進度遺失");
    app.loadSystem1();
  });
  test("plots keep independent axes, colors and selection across a solve",()=>{
    app.loadSystem1();
    const raw={names:["time","vol.T","flow","power"],columns:[[0,1,2],[290,291,292],[0,2,1],[0,30,12]],timeIndex:0};
    app.showResults(raw);
    $("tab-plotting").click();
    chooseAxis("y",1);
    const tabs=()=>[...$("plot-tabs").querySelectorAll(".plot-tab")];
    const color=curveEditor;
    const firstColor=color().value;
    $("add-plot").click();
    assert(tabs().map(t=>t.textContent).join()==="Plot1,Plot2" && $("plot-empty").hidden===false,"新增應顯示空白圖表");
    chooseAxis("x",2);
    chooseAxis("y",1,3);
    curveEditor();
    input("curve-color","#123456");
    input("replay-progress","5000");
    assert([...$("plot-tabs").querySelectorAll(".plot-reading")].map(el=>el.textContent).join("|")==="291 K|291 K|30","各圖讀值應同步更新");
    tabs()[0].click();
    assert(color().value===firstColor && app.eval("currentPlot.x===simulationResult.timeIndex") &&
      $("plot").querySelectorAll("polyline").length===1 && $("replay-progress").value==="5000","Plot1 設定或重播位置遺失");
    tabs()[1].click();
    assert(color().value==="#123456" && $("plot").querySelectorAll("polyline").length===2 &&
      $("plot-x").textContent.includes("flow"),"Plot2 未恢復");
    const cards=()=>[...doc.querySelectorAll(".plot-card")];
    assert(cards().every(c=>c.querySelector("svg").childElementCount>0) && cards()[1].offsetTop>cards()[0].offsetTop,"兩張圖應上下同時顯示");
    assert(cards().every(c=>c.querySelector("svg").getBoundingClientRect().height===c.querySelector('[data-field="plot-y-ticks"]').getBoundingClientRect().height),"各圖高度應與刻度一致");
    const dataTransfer=new app.DataTransfer();
    const drag=(el,type)=>el.dispatchEvent(new app.DragEvent(type,{bubbles:true,cancelable:true,dataTransfer,clientY:cards()[0].getBoundingClientRect().top+1}));
    const source=tabs()[1];
    drag(source,"dragstart");
    drag(cards()[0],"dragover");
    drag(cards()[0],"drop");
    drag(source,"dragend");
    assert(tabs()[0]===source && app.savePlots().items[0].id===2,"拖曳後順序錯誤");
    source.dispatchEvent(new app.KeyboardEvent("keydown",{key:"ArrowDown",altKey:true}));
    assert(tabs()[1]===source,"鍵盤排序錯誤");
    const saved=app.savePlots();
    app.showResults({...raw,names:["time","flow","vol.T","power"],columns:[raw.columns[0],raw.columns[2],raw.columns[1],raw.columns[3]]},{plots:saved});
    assert(app.eval("currentPlot.id===2 && currentPlot.x===1 && currentPlot.y.has(2)"),"重算後應依名稱找回座標");
    $("add-plot").click();
    assert(app.eval("currentPlot.x===simulationResult.timeIndex"),"新圖應預設時間，不沿用上張圖的 X 軸");
    $("plot-tabs").querySelector(".selected .plot-close").click();
    assert(tabs().length===2 && app.eval("currentPlot.id===2"),"移除後應顯示相鄰圖表");
    $("add-plot").click();
    assert(tabs()[2].textContent==="Plot4","編號不應撞名");
    app.loadSystem1();
    assert(tabs().length===1 && $("add-plot").disabled && !$("plot-tabs").querySelector(".plot-close:not([hidden])"),"模型修改後不應沿用舊圖");
  });

  test("mover axes use the flow, pressure or speed command unit",()=>{
    app.installModel(app.eval('CircuitEngine.createTutorial("Movers.StaticReset")'));
    assert(app.variableQuantity("fan1.motSpe.y")?.unit==="1","轉速比單位錯誤");
    app.installModel(app.eval('CircuitEngine.createTutorial("VAVCO2.VAVSystemCTControl")'));
    assert(app.variableQuantity("fan32.motSpe.y")?.unit==="Pa","風壓單位錯誤");
    app.loadSystem2();
    assert(app.variableQuantity("fan.motSpe.y")?.unit==="kg/s","質量流率單位錯誤");
  });

  test("stopped X samples leave breaks and do not distort Y statistics",()=>{
    app.loadSystem2();
    app.showResults({names:["time","cooCoi.sta_a1.T","cooCoi.m1_flow","heat"],
      timeIndex:0,columns:[[0,1,2],[298,200,300],[1,0,1],[1,9999,3]]});
    $("tab-plotting").click();
    chooseAxis("x",1);
    chooseAxis("y",3);
    const path=$("plot").querySelector("path").getAttribute("d");
    assert((path.match(/M/g)||[]).length===2 && $("plot-label").textContent==="heat3","X 停流應斷線並保留 Y 即時讀值");
    $("plot-y").click();
    $("plot-x").click();
    $("plot-y").click();
    assert(app.eval("currentPlot.y.has(3)"),"切換座標軸後選取應保持不變");
    app.loadSystem1();
  });

  test("recover verified fixed pump loop, drop it on edits and never overwrite real data", () => {
    const engine = app.eval("CircuitEngine"), view = app.eval("ResultView");
    const m = engine.createTutorial("SimpleHouse.SimpleHouse4");
    const raw = {names:["time","pum.m_flow"],timeIndex:0,columns:[[0,1],[3,4]]};
    const filled = view.prepare(raw,m);
    const col = (result,name) => result.columns[result.names.indexOf(name)];
    assert(col(filled,"rad.port_b.m_flow")[0] === -0.1 && col(filled,"pum.m_flow")[1] === 4, "流率符號或覆寫錯誤");
    m.components.find(c => c.id === "conPum").k = 0.2;
    const edited = view.prepare(raw,m);
    assert(!edited.names.includes("rad.port_b.m_flow") && col(edited,"pum.m_flow_in")[1] === 0.2, "修改後誤用原範例");
    m.wires = m.wires.filter(w => w.from.id !== "conPum" && w.to.id !== "conPum");
    assert(!view.prepare(raw,m).names.includes("pum.m_flow_in"), "拆線後仍顯示舊別名");
    app.loadSystem1();
  });

  test("simulation failure unlocks the editor and stays on solver settings", async () => {
    const engine = app.eval("CircuitEngine"), simulate = engine.simulate;
    engine.simulate = async () => { throw new Error("測試編譯失敗"); };
    try {
      $("tab-solver").click();
      $("simulate").click();
      await waitForSimulation();
      assert(!$("simulation-dialog").open && !doc.querySelector("main").inert &&
        !doc.querySelector(".topbar").inert && !$("solver").hidden && doc.activeElement === $("simulate") &&
        $("message").textContent === "測試編譯失敗" && $("result-state").textContent === "模擬失敗",
        "失敗後應解鎖畫布、顯示錯誤且保留求解頁");
    } finally { engine.simulate = simulate; }
  });

  let failures = 0;
  for (const [name, run] of tests) {
    try { await run(); output.textContent += `PASS ${name}\n`; }
    catch (error) { failures++; output.textContent += `FAIL ${name}: ${error.message}\n`; }
  }
  output.dataset.failures = String(failures);
});
