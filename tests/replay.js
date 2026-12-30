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
    assert($("replay-speed").value === "1", "播放速度預設應為 1 倍");
    assert(["100", "500", "1000"].every(value =>
      [...$("replay-speed").options].some(option => option.value === value)), "缺少高速播放選項");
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
  test("playing, speed, pause and seeking preserve final values", () => {
    app.showResults({names: ["time", "vol.T", "x", "preHea.port.Q_flow", "der(vol.T)",
      "theCon.Q_flow", "theCon.G", "theCon.dT", "vol.heatPort.T"], timeIndex: 0,
      columns: [[0, 0.5, 0.5, 1], [0, 1, 2, 4], [1, 2, 3, 5], [0, 1, 2, 3],
        [0, 1, 2, 3], [0, 1, 2, 3], [1000, 1000, 1000, 1000], [0, 1, 2, 3], [0, 0, 0, 0]]});
    $("tab-plotting").click();
    assert($("replay-progress").value === "10000", "初始應顯示完整曲線");
    assert(!$("plot-y-title"), "繪圖區不應顯示 Y 軸單位標題");
    assert([...$("plot-y-ticks").children].map(tick => tick.textContent).join(",") === "4,3,2,1,0", "縱軸刻度錯誤");
    const finalValues = $("workspace-variables").textContent;
    $("replay-speed").value = "0.5";
    $("replay-play").click();
    assert($("replay-progress").value === "0", "播放應從頭開始");
    frame(1000); frame(1500);
    assert($("replay-progress").value === "2500", "播放速度錯誤");
    assert($("plot").querySelector("polyline").getAttribute("points").split(" ").length === 2, "曲線應內插至目前時間");
    $("replay-pause").click();
    assert(callback === null && $("replay-play").disabled === false, "暫停失敗");
    input("replay-progress", "5000");
    const points = $("plot").querySelector("polyline").getAttribute("points");
    assert(points.split(" ").length === 4 && !points.includes("NaN"), "重複時間點顯示錯誤");
    doc.querySelector('[data-index="2"]').click();
    assert($("replay-progress").value === "5000" && $("plot-label").textContent.includes("x") &&
      $("plot").querySelectorAll("polyline").length === 2, "新增曲線後時間或既有曲線不一致");
    doc.querySelector('[data-index="2"]').click();
    assert($("plot").querySelectorAll("polyline").length === 1 &&
      !$("plot-label").textContent.includes("x"), "再次點選未移除曲線");
    assert($("workspace-variables").textContent === finalValues, "工作區最終值不應變動");
  });
  test("curve checkboxes, select-all and custom colors stay synchronized across toggles and replay", () => {
    app.showResults({names:["time","vol.T","theCon.Q_flow"],timeIndex:0,
      columns:[[0,1],[293.15,290],[1,2]]});
    $("tab-plotting").click();
    const all = $("select-all-variables"), rows = [...$("workspace-variables").rows];
    const checks = rows.map(row => row.querySelector(".workspace-check"));
    const color = rows[1].querySelector(".workspace-color");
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
    assert(!$("plot-y-title"), "繪圖區不應顯示 Y 軸單位標題");
    assert($("workspace-table").querySelector("thead").textContent.includes("單位"), "變數工作區缺少單位欄");
    assert($("workspace-variables").querySelector("tr td:nth-child(3)").textContent === "s", "時間變數單位錯誤");
    assert($("workspace-variables").querySelectorAll("tr")[1].querySelector("td:nth-child(3)").textContent === "—",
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
    assert($("replay-play").disabled && $("workspace-count").textContent === "0", "模型變更未清除結果");
  });
  test("axis ticks remain distinct for a small range around a large value", () => {
    app.showResults({names: ["time", "vol.T"], timeIndex: 0,
      columns: [[0, 1], [1000, 1000.0001]]});
    const ticks = [...$("plot-y-ticks").children].map(tick => tick.textContent);
    assert(new Set(ticks).size === 5 && Number(ticks[0]) > Number(ticks[4]), "刻度不應因四捨五入變成相同數值");
  });
  test("thermal flow and temperature results appear with correct plot units", () => {
    app.showResults({names:["time", "vol.T", "theCon.Q_flow"], timeIndex:0,
      columns:[[0,1],[293.15,266.263],[-1000,-37.68]]});
    assert($("workspace-variables").textContent.includes("vol.T") &&
      $("workspace-variables").textContent.includes("theCon.Q_flow"), "工作區缺少熱傳變數");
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
    const valueCell = $("workspace-variables").querySelector("tr:nth-child(2) td:nth-child(2)");
    const valueLeft = valueColumn.getBoundingClientRect().left;
    separator.dispatchEvent(new app.PointerEvent("pointerdown", {bubbles:true, pointerId:8, clientX:100}));
    separator.dispatchEvent(new app.PointerEvent("pointermove", {bubbles:true, pointerId:8, clientX:-10000}));
    separator.dispatchEvent(new app.PointerEvent("pointerup", {bubbles:true, pointerId:8, clientX:-10000}));
    const nameRect = nameColumn.getBoundingClientRect();
    const valueRect = valueColumn.getBoundingClientRect();
    assert(valueRect.left < valueLeft && Math.abs(nameRect.width - 96) < 1 &&
      valueRect.left >= nameRect.right - 1, "數值欄未隨分隔線左移，或覆蓋名稱欄");
    const swatch = $("workspace-variables").querySelector(".workspace-color").getBoundingClientRect();
    assert(swatch.right <= nameRect.right, "顏色方塊不可超出名稱欄");
    assert(app.getComputedStyle(valueCell).textAlign === "left", "數值欄應靠左對齊");
  });
  test("workspace height resizes by pointer, keyboard and touch without changing results", () => {
    const names = ["time", ...Array.from({length:50}, (_, i) => `x${i}`)];
    app.showResults({names, timeIndex:0, columns:names.map((_, i) => [0, i + 1])});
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
      return [...$("workspace-variables").rows].filter(row => {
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
    const body = $("workspace-variables"), all = $("select-all-variables");
    const order = () => [...body.rows].map(row => Number(row.dataset.variableRow)).join(",");
    const sort = field => doc.querySelector(`.workspace-sort[data-sort="${field}"]`);
    const row = body.querySelector('[data-variable-row="1"]');
    const color = row.querySelector(".workspace-color");
    color.value = "#123456"; color.dispatchEvent(new app.Event("input", {bubbles:true}));
    input("replay-progress", "5000");
    sort("value").click();
    assert(order() === "2,4,3,1,0" && sort("value").closest("th").getAttribute("aria-sort") === "ascending",
      "數值升冪應比較原始數值，而非格式化字串");
    sort("value").click();
    assert(order() === "0,1,3,4,2" && sort("value").closest("th").getAttribute("aria-sort") === "descending",
      "數值降冪不正確");
    sort("name").click();
    assert(order() === "2,0,3,1,4" && sort("name").textContent.includes("▲"), "名稱升冪不正確");
    sort("name").click();
    assert(order() === "4,1,3,0,2" && sort("name").textContent.includes("▼"), "名稱降冪不正確");
    sort("unit").click();
    assert(order() === "1,0,2,3,4", "單位升冪或未知單位排序不正確");
    sort("unit").click();
    assert(order() === "2,0,1,3,4", "單位降冪應仍將未知單位置於最後");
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

  test("System2 filters by unit and component, preserving hidden selections and replay", () => {
    app.loadSystem2();
    const names = ["time","vol.T","fan.P","fan.m_flow","cooCoi.port_b2.p","weaBus.HGloHor",
      "hex.CMin_flow","cooCoi.sta_a1.T","der(senTemSupAir.T)","fan.VMachine_flow","vol.unknown"];
    app.showResults({names,timeIndex:0,columns:names.map((_,i)=>[i,i+1])});
    $("tab-plotting").click();
    const rows = [...$("workspace-variables").rows];
    assert(rows.map(row=>row.cells[2].textContent).join("|") === "s|K|W|kg/s|Pa|W/m²|W/K|K|K/s|m³/s|—",
      "流體、氣象及導數單位應符合模型定義");
    const legend = $("plot-label").firstChild;
    input("replay-progress","3500");
    assert($("plot-label").firstChild === legend, "重播不需重建圖例");
    input("workspace-search","風機 kg/s");
    assert(rows.filter(row=>!row.hidden).length === 1 && !rows[3].hidden, "應支援元件及單位複合搜尋");
    $("select-all-variables").click();
    assert(rows[1].querySelector("input").checked && rows[3].querySelector("input").checked &&
      $("replay-progress").value === "3500", "搜尋全選不得更改隱藏曲線及時間");
    $("select-all-variables").click();
    input("workspace-search","missing");
    assert(!$("workspace-empty").hidden && $("select-all-variables").disabled, "查無結果應停用全選");
    input("workspace-search","");
    assert($("workspace-count").textContent === String(names.length) &&
      rows[1].querySelector("input").checked && !rows[3].querySelector("input").checked, "清除搜尋應保留勾選");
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
        $("simulate").click();
        assert($("simulation-elapsed").textContent === "已耗時 0 秒", "重試時耗時應從零開始");
        assert(!$("simulation-progress").hasAttribute("value"),
          "無引擎進度時應使用不定進度條，不可顯示假百分比");
        if (escape) $("simulation-dialog").dispatchEvent(new app.Event("cancel", {cancelable:true}));
        else $("cancel-simulation").click();
        await waitForSimulation();
        assert(signal.aborted && !$("simulation-dialog").open && !doc.querySelector("main").inert &&
          $("result-state").textContent === "已中斷" && !$("modeling").hidden &&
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
  test("compare local desktop CSV and inspect original diagnostics", async () => {
    app.loadSystem2();
    app.showResults({timeIndex:0,names:["time","vol.T","fan.P"],columns:[[0,1],[293,294],[9,8]],
      diagnostics:"Warning: Alias set with conflicting start values"});
    assert(!$("solver-diagnostics").hidden && !$("alias-help").hidden, "缺少初始化警告");
    const transfer = new app.DataTransfer();
    transfer.items.add(new app.File(['"time","fan.P","vol.T"\n0,9,293\n1,8,295\n'], "test.csv"));
    $("desktop-file").files = transfer.files;
    $("desktop-file").dispatchEvent(new app.Event("change"));
    for (let i=0;i<100 && !$("comparison-dialog").open;i++) await new Promise(resolve=>setTimeout(resolve,10));
    try {
      assert($("comparison-dialog").open && $("comparison-body").rows[0].cells[2].textContent === "1", "比對未依欄位名稱進行 " + $("message").textContent);
      $("comparison-filter").value = "vol";
      $("comparison-filter").dispatchEvent(new app.Event("input"));
      assert($("comparison-body").rows[1].hidden, "變數篩選失敗");
    } finally { $("comparison-dialog").close(); }
  });
  test("zero flow creates gaps only for the matching circuit and keeps raw data", () => {
    app.loadSystem2();
    const raw = {timeIndex:0, names:["time","cooCoi.sta_a1.T","cooCoi.port_a1.m_flow",
      "cooCoi.sta_b2.T","cooCoi.m2_flow","vol.T"], columns:[
      [0,1,2,3,4],[301,252,302,303,249],[1,1e-8,-1,-2,0],[284,285,286,287,288],[1,1,1,1,1],[293,293,293,293,293]
    ],rawCsv:new Uint8Array([1,2,3])};
    const snapshot = JSON.stringify(raw);
    app.showResults(raw);
    const row = i => doc.querySelector('[data-variable-row="' + i + '"]');
    assert(row(1).cells[1].textContent === "停流" && row(3).cells[1].textContent === "288", "雙流路誤判");
    $("result-filter").value = "含停流區段";
    $("result-filter").dispatchEvent(new app.Event("change"));
    assert(!row(1).hidden && row(3).hidden, "停流篩選未套用");
    const view = app.eval("ResultView");
    const engine = app.eval("CircuitEngine");
    const parsed = engine.parseCsv(new TextEncoder().encode(view.comparisonCsv(app.eval("simulationResult"))));
    assert(parsed.columns[1][4] === 249 && parsed.names[1] === raw.names[1], "對照 CSV 不可覆寫停流溫度");
    app.showVariable(1,false);
    assert($("plot-label").textContent.includes("樣本平均 302"), "停流溫度不可納入平均");
    const other = JSON.parse(snapshot);
    other.columns[1][1] = 200;
    const diff = view.compare(app.eval("simulationResult"),view.prepare(other,app.eval("model"))).rows[0];
    assert(diff.rawMax === 52 && diff.max === 0 && diff.skipped === 2, "停流比對錯誤");
    const path = $("plot").querySelector("path[d]");
    assert(path && (path.getAttribute("d").match(/M/g)||[]).length === 2 &&
      !path.getAttribute("d").includes("NaN"), "停流期間不得連線");
    assert($("plot-label").textContent.includes("停流") && !$("raw-csv").disabled, "缺少停流標示或 CSV");
    $("raw-results").click();
    assert(row(1).cells[1].textContent === "249" && row(1).querySelector("input").checked, "原始值或選取遺失");
    $("raw-results").click();
    assert(row(1).cells[1].textContent === "停流" && JSON.stringify(raw) === snapshot, "修改了原始資料");
    app.clearResults();
    assert($("raw-csv").disabled && $("raw-results").disabled, "清空後仍可取得舊資料");
  });

  test("all stopped or unknown flow preserves unambiguous user readings", () => {
    app.loadSystem2();
    app.showResults({names:["time","cooCoi.sta_a1.T","cooCoi.m1_flow","cooCoi.sta_b2.T"],
      timeIndex:0, columns:[[0,1],[289,280],[0,0],[277,278]]});
    assert($("plot-label").textContent.includes("全程停流") &&
      !/NaN|Infinity/.test($("plot-area").innerHTML), "全程停流圖表無效");
    assert(doc.querySelector('[data-variable-row="3"]').cells[1].textContent === "278", "缺流率不得自行補值");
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

  test("simulation failure unlocks the editor and stays on modeling", async () => {
    const engine = app.eval("CircuitEngine"), simulate = engine.simulate;
    engine.simulate = async () => { throw new Error("測試編譯失敗"); };
    try {
      $("simulate").click();
      await waitForSimulation();
      assert(!$("simulation-dialog").open && !doc.querySelector("main").inert &&
        !doc.querySelector(".topbar").inert && !$("modeling").hidden &&
        $("message").textContent === "測試編譯失敗" && $("result-state").textContent === "模擬失敗",
        "失敗後應解鎖畫布、顯示錯誤且保留建模頁");
    } finally { engine.simulate = simulate; }
  });

  test("System3 flow view shares event-aware playback with the chart", () => {
    const engine = app.eval("CircuitEngine");
    const data = engine.createTutorial("SpaceCooling.System3");
    const fields = {
      time:[100,110,110,120], "vol.T":[293.15,294.15,295.15,296.15],
      "fan.m_flow":[0,0,0.5,0.5], "hex.port_a1.m_flow":[0,0,0.5,0.5],
      "hex.port_a2.m_flow":[0,0,0.5,0.5], "cooCoi.port_a1.m_flow":[0,0,-0.4,1e-8],
      "cooCoi.port_b1.m_flow":[0,0,0.4,-1e-8], "hex.port_b2.m_flow":[0,0,-0.5,-0.5],
      "cooCoi.Q2_flow":[0,0,-4321,0], "fan.P":[0,0,600,600], "hex.Q1_flow":[0,0,500,500],
      "fan.port_a.p":[1e5,1e5,1e5,1e5], "fan.port_b.p":[1e5,1e5,101000,101000],
      "cooCoi.port_a1.p":[3e5,3e5,306000,3e5]
    };
    for (const k of ["TOut.T","senTemHXOut.T","senTemSupAir.T","hex.T_in2",
        "fan.heatPort.T","cooCoi.sta_a1.T","cooCoi.sta_b1.T"])
      fields[k] = [290,290,285.15,290];
    const raw = {names:Object.keys(fields),columns:Object.values(fields),timeIndex:0};
    const reading = id => doc.querySelector('[data-reading="'+id+'"]').textContent;
    app.installModel(data);
    app.showResults(raw);
    $("tab-plotting").click();
    assert(!$("flow-replay").hidden && reading("cold")==="停流", "停流不顯示冰水端口溫度");
    $("flow-peak").click();
    assert(reading("cooling")==="4.32 kW" && reading("room")==="22.0 °C" &&
      reading("waterP")==="306.00 kPa" && reading("cold")==="12.0 °C", "應選用事件後的資料和顯示單位");
    assert(doc.querySelectorAll(".flow-pipe.reverse .wire-domain-water").length===2, "反向水流應反轉兩段箭頭");
    const editor = $("canvas-world"), replay = doc.querySelector(".flow-world");
    assert(replay.querySelectorAll(".node").length===data.components.length, "應保留全部元件");
    for (const node of editor.querySelectorAll(".node")) {
      const mirror = replay.querySelector('[data-component-id="'+node.dataset.componentId+'"]');
      const icon = el=>[...el.querySelectorAll(".symbol path,.symbol g")].map(p=>
        [p.getAttribute("d"),p.getAttribute("transform")].join("/")).join(";");
      assert(mirror.style.left===node.style.left && mirror.style.top===node.style.top &&
        icon(mirror)===icon(node), "元件位置、旋轉及圖示必須沿用建模畫布");
    }
    const paths = el=>[...el.querySelectorAll(".wire")].map(p=>p.getAttribute("d")).join(";");
    assert(paths(editor)===paths(replay), "實際佈線與跨線橋必須相同");
    $("flow-in").click();
    assert(!$("flow-out").disabled,"可放大檢查元件讀值");
    $("flow-fit").click();
    assert($("flow-out").disabled,"可恢復全圖");
    $("curve-mode").click();
    assert($("flow-replay").hidden && $("replay-progress").value==="5000", "切回曲線應保留時間");
    $("flow-mode").click();
    input("flow-seek",2500);
    assert(reading("cold")==="停流" && $("replay-progress").value==="2500", "不可提早顯示閥門開啟");
    $("replay-speed").value="1";
    $("flow-play").click(); frame(0); frame(5000);
    assert($("flow-clock").textContent==="00:00:10" && $("flow-replay").classList.contains("running"),"共用播放時間");
    $("flow-play").click();
    assert(!$("flow-replay").classList.contains("running"),"暫停應凍結流向動畫");
    input("replay-progress",10000);
    assert($("flow-seek").value==="10000" && reading("warm")==="停流","側欄時間同步失敗");
    app.clearResults();
    assert($("flow-modes").hidden && !$("flow-replay").childElementCount,"清除舊資料");
    app.showResults({names:["time","vol.T"],columns:[fields.time,fields["vol.T"]],timeIndex:0});
    assert($("flow-modes").hidden,"欄位不足應只顯示曲線");
    app.clearResults();
    app.eval("model.wires = model.wires.filter(w=>w.from.id!=='souWat'); render()");
    app.showResults(raw);
    assert(paths(editor)===paths(doc.querySelector(".flow-world")) &&
      doc.querySelectorAll(".flow-world .wire-domain-water.wire").length===1,"不可殘留已拆除的線");
    app.clearResults();
    const custom=app.eval("model");
    delete custom.tutorial;
    const fan=custom.components.find(p=>p.type==="airFan");
    const old=fan.id;
    fan.id="supplyFan";
    for(const wire of custom.wires) for(const end of [wire.from,wire.to]) if(end.id===old) end.id=fan.id;
    raw.names=raw.names.map(name=>name.replace(/^fan\./,"supplyFan."));
    app.render();
    app.showResults(raw);
    $("flow-mode").click();
    assert(doc.querySelector('[data-component-id="supplyFan"]') &&
      doc.querySelector('.flow-world [data-component-id="supplyFan"] small').textContent==="600 W",
      "自建模型應依實際元件名稱查詢結果");
    $("tab-modeling").click();
    fan.x+=48;
    app.render();
    $("tab-plotting").click();
    assert(doc.querySelector('.flow-world [data-component-id="supplyFan"]').style.left===fan.x+"px",
      "不重算也要更新元件位置");
    app.loadSystem1();
  });
  let failures = 0;
  for (const [name, run] of tests) {
    try { await run(); output.textContent += `PASS ${name}\n`; }
    catch (error) { failures++; output.textContent += `FAIL ${name}: ${error.message}\n`; }
  }
  output.dataset.failures = String(failures);
});
