"use strict";

const output = document.getElementById("results");
document.getElementById("app").addEventListener("load", event => {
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
    assert(valueRect.left < valueLeft && Math.abs(nameRect.width - 56) < 1 &&
      valueRect.left >= nameRect.right - 1, "數值欄未隨分隔線左移，或覆蓋名稱欄");
    assert(app.getComputedStyle(valueCell).textAlign === "left", "數值欄應靠左對齊");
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

  let failures = 0;
  for (const [name, run] of tests) {
    try { run(); output.textContent += `PASS ${name}\n`; }
    catch (error) { failures++; output.textContent += `FAIL ${name}: ${error.message}\n`; }
  }
  output.dataset.failures = String(failures);
});
