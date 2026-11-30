"use strict";

const CircuitEngine = (() => {
  const types = {
    fixedTemperature: {className: "Modelica.Thermal.HeatTransfer.Sources.FixedTemperature",
      parameter: "T", ports: ["p"], connectors: {p: "port"}},
    thermalConductor: {className: "Modelica.Thermal.HeatTransfer.Components.ThermalConductor",
      parameter: "G", ports: ["p", "n"], connectors: {p: "port_a", n: "port_b"}},
    mixingVolume: {className: "Buildings.Fluid.MixingVolumes.MixingVolume",
      ports: ["p"], connectors: {p: "heatPort"}},
    fixedHeatFlow: {className: "Modelica.Thermal.HeatTransfer.Sources.FixedHeatFlow",
      parameter: "Q_flow", ports: ["p"], connectors: {p: "port"}},
    medium: {className: "Buildings.Media.Air", ports: []}
  };

  function connectorName(type, port) {
    const definition = types[type];
    return definition && definition.connectors && definition.connectors[port] || port;
  }

  function generate(data, simulation = false) {
    if (!data || !Array.isArray(data.components) || !Array.isArray(data.wires) ||
        data.components.length > 100 || data.wires.length > 300) throw new Error("元件或連線格式無效，或超出數量上限。");
    const parts = new Map(), connected = new Set(), pairs = new Set();
    const roomModel = data.components.some(part => part && part.type === "mixingVolume");
    const media = data.components.filter(part => part && part.type === "medium");
    const modelName = roomModel ? "SpaceCoolingSystem1" : "CircuitPrototype";
    const lines = [`model ${modelName}`];
    if (media.length > 1) throw new Error("目前每個模型只支援一個空氣介質 package。");
    if (roomModel && media.length !== 1)
      throw new Error("混合容積需要一個空氣介質 package。");
    if (media.length) {
      const medium = media[0];
      if (typeof medium.pDefault !== "number" || !Number.isFinite(medium.pDefault) ||
          medium.pDefault <= 0 || medium.pDefault > 1e8 ||
          typeof medium.tDefault !== "number" || !Number.isFinite(medium.tDefault) ||
          medium.tDefault <= 0 || medium.tDefault > 1e4 ||
          typeof medium.xWater !== "number" || !Number.isFinite(medium.xWater) ||
          medium.xWater < 0 || medium.xWater > 1)
        throw new Error(`${medium.id || "MediumA"} 的空氣性質設定無效。`);
      lines.push(`  replaceable package ${medium.id} = Buildings.Media.Air(p_default=${medium.pDefault}, T_default=${medium.tDefault}, X_default={${medium.xWater}, ${1 - medium.xWater}}) "Medium for air";`);
    }
    if (roomModel) {
      const volumes = data.components.filter(part => part && part.type === "mixingVolume");
      const heatFlows = data.components.filter(part => part && part.type === "fixedHeatFlow");
      if (volumes.length !== 1 || heatFlows.length !== 1)
        throw new Error("SpaceCooling.System1 目前需要一個房間空氣體積及一個固定熱流元件。");
      if (["V", "mA_flow_nominal", "QRooInt_flow"].some(name =>
          data.components.some(part => part.id === name)))
        throw new Error("元件名稱與 System1 模型參數衝突。");
      lines.push("  inner Modelica.Fluid.System system;");
      lines.push(`  parameter Modelica.Units.SI.Volume V=${volumes[0].value} "Room volume";`);
      lines.push("  parameter Modelica.Units.SI.MassFlowRate mA_flow_nominal=V*1.2*6/3600 \"Nominal mass flow rate\";");
      lines.push(`  parameter Modelica.Units.SI.HeatFlowRate QRooInt_flow=${heatFlows[0].value} "Internal heat gains of the room";`);
    }
    for (const part of data.components) {
      if (!part || typeof part.id !== "string" || !/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(part.id) ||
          parts.has(part.id) || !Object.hasOwn(types, part.type)) throw new Error("元件名稱重複或類型無效。");
      const definition = types[part.type];
      parts.set(part.id, {kind: part.type, ports: definition.ports});
      if (part.type === "medium") continue;
      let modifier = "";
      if (definition.parameter) {
        const value = part.value;
        if (typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > 1e12 ||
            (["thermalConductor", "mixingVolume"].includes(part.type) && value <= 0) ||
            (part.type === "fixedTemperature" && value <= 0))
          throw new Error(`${part.id} 的參數無效。`);
        modifier = `(${definition.parameter}=${roomModel && part.type === "fixedHeatFlow" ? "QRooInt_flow" : value})`;
      } else if (part.type === "mixingVolume") {
        const value = part.value;
        if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > 1e12)
          throw new Error(`${part.id} 的房間體積無效。`);
        modifier = `(\n    redeclare package Medium = ${media[0].id},\n    m_flow_nominal=mA_flow_nominal,\n    V=V,\n    energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial,\n    mSenFac=3\n  )`;
      }
      lines.push(`  ${definition.className} ${part.id}${modifier};`);
    }
    lines.push("equation");
    for (const [index, wire] of data.wires.entries()) {
      const endpoints = [wire?.from, wire?.to];
      for (const end of endpoints) {
        if (!end || typeof end.id !== "string" || !parts.has(end.id) ||
            !parts.get(end.id).ports.includes(end.port)) throw new Error("連線包含不存在的元件或端點。");
      }
      const aliases = endpoints.map(end => `${end.id}.${end.port}`);
      const [a, b] = endpoints.map(end =>
        `${end.id}.${connectorName(parts.get(end.id).kind, end.port)}`);
      if (wire.branch !== undefined) {
        const branch = wire.branch;
        if (!branch || !Number.isInteger(branch.parent) || branch.parent < 0 || branch.parent >= index ||
            typeof branch.fraction !== "number" || !Number.isFinite(branch.fraction) ||
            branch.fraction <= 0 || branch.fraction >= 1)
          throw new Error("線路分支資料無效。");
        const parent = data.wires[branch.parent];
        const targets = [parent.from, parent.to].map(end => `${end.id}.${end.port}`);
        if (!targets.includes(aliases[1])) throw new Error("分支端點與主線不一致。");
      }
      const pair = [a, b].sort().join("|");
      if (a === b || pairs.has(pair)) throw new Error("連線不可重複或連接至自身。");
      pairs.add(pair); aliases.forEach(alias => connected.add(alias));
      lines.push(`  connect(${a}, ${b});`);
    }
    lines.push(`end ${modelName};`);
    if (simulation) {
      const missing = [];
      for (const [id, part] of parts) for (const port of part.ports) if (!connected.has(`${id}.${port}`)) missing.push(`${id}.${port}`);
      if (missing.length) throw new Error("模擬前請連接所有端點：" + missing.join(", "));
      if (typeof data.stopTime !== "number" || !Number.isFinite(data.stopTime) || data.stopTime <= 0 || data.stopTime > 1e6)
        throw new Error("模擬時間必須大於 0 且不超過 1000000 秒。");
    }
    return lines.join("\n") + "\n";
  }

  function parseCsv(bytes) {
    const text = new TextDecoder().decode(bytes);
    const rows = [];
    let fields = [], field = "", quoted = false, closedQuote = false;
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (quoted) {
        if (char === '"' && text[i + 1] === '"') { field += '"'; i++; }
        else if (char === '"') { quoted = false; closedQuote = true; }
        else field += char;
      } else if (char === '"' && field === "" && !closedQuote) quoted = true;
      else if (char === "," || char === "\n" || char === "\r") {
        fields.push(field); field = ""; closedQuote = false;
        if (char !== ",") {
          rows.push(fields); fields = [];
          if (char === "\r" && text[i + 1] === "\n") i++;
        }
      } else if (closedQuote || char === '"') throw new Error("模擬結果 CSV 格式無效。");
      else field += char;
    }
    if (quoted) throw new Error("模擬結果 CSV 引號未結束。");
    if (field !== "" || fields.length || closedQuote) { fields.push(field); rows.push(fields); }
    if (rows.length < 2 || rows.length > 10001) throw new Error("模擬結果點數無效。");
    const headers = rows.shift();
    if (headers.length > 2000 || new Set(headers).size !== headers.length || headers.some(name => !name))
      throw new Error("模擬結果變數名稱無效或超出數量上限。");
    const timeIndex = headers.indexOf("time");
    if (timeIndex < 0) throw new Error("模擬結果缺少時間欄位。");
    const columns = headers.map(() => []);
    for (const row of rows) {
      if (row.length !== headers.length) throw new Error("模擬結果欄位數量不一致。");
      row.forEach((value, i) => {
        const number = Number(value);
        if (!value.trim() || !Number.isFinite(number)) throw new Error(`模擬結果 ${headers[i]} 包含無效數值。`);
        columns[i].push(number);
      });
    }
    const times = columns[timeIndex];
    if (times.some((time, index) => index > 0 && time < times[index - 1]))
      throw new Error("模擬結果的時間順序無效。");
    return {names: headers, columns, timeIndex};
  }

  async function simulate(data, status) {
    const code = generate(data, true);
    const modelName = data.components.some(part => part.type === "mixingVolume") ?
      "SpaceCoolingSystem1" : "CircuitPrototype";
    const needsBuildings = data.components.some(part =>
      part && ["mixingVolume", "medium"].includes(part.type));
    const commands = ["loadModel(Modelica)"];
    if (needsBuildings) commands.push('installPackage(Buildings, "14.0.0")', "loadModel(Buildings)");
    commands.push(`loadString(${JSON.stringify(code)})`,
      `simulate(${modelName}, stopTime=${data.stopTime}, numberOfIntervals=500, outputFormat="csv")`);
    const worker = new Worker(new URL("./vendor/omc_worker.js?v=20261130-1", document.baseURI), {type: "module"});
    let timer;
    let cacheHits = 0, cacheStored = 0, cacheWarning = false;
    try {
      const response = await new Promise((resolve, reject) => {
        let stage = 0;
        const runCommand = () => worker.postMessage({cmd: "eval", src: commands[stage]});
        timer = setTimeout(() => reject(new Error("OpenModelica 執行逾時（600 秒）。")), 600000);
        worker.onerror = event => reject(new Error(`OpenModelica 載入失敗：${event.message || "請檢查網路連線及編譯器資源。"}`));
        worker.onmessageerror = () => reject(new Error("OpenModelica 回傳資料無法讀取。"));
        worker.onmessage = event => {
          const msg = event.data;
          if (msg.kind === "progress") {
            status(msg.total ? `下載模擬資源 ${Math.round(msg.done / msg.total * 100)}%` : "下載模擬資源…");
            return;
          }
          if (msg.kind === "cache") {
            if (msg.state === "hit") {
              cacheHits++;
              status(`使用裝置快取：${msg.file}`);
            } else if (msg.state === "stored") {
              cacheStored++;
              status(`已暫存模擬資源：${msg.file}`);
            } else if (msg.state === "warning") {
              cacheWarning = true;
              status(`本機快取不可用：${msg.message}`);
            }
            return;
          }
          if (msg.kind === "ready") {
            if (!msg.ok) { reject(new Error(msg.error || "OpenModelica 初始化失敗。")); return; }
            status(`OpenModelica ${msg.version || ""} 模擬中`);
            runCommand();
          } else if (msg.kind === "done") {
            if (stage < commands.length - 1) {
              if (msg.result !== "true") { reject(new Error(msg.error || msg.result || "載入模型失敗。")); return; }
              stage++;
              if (stage === 1 && needsBuildings) status("下載 Buildings 14.0.0 建築物理函式庫…");
              runCommand();
            } else {
              if (!/resultFile\s*=\s*"[^"]+_res\.csv"/.test(msg.result || "")) {
                reject(new Error(`OpenModelica 模擬失敗：\n${msg.error || msg.result || "未產生結果"}`)); return;
              }
              worker.postMessage({cmd: "vfsGet", id: 1, path: `${modelName}_res.csv`});
            }
          } else if (msg.kind === "vfsResult") {
            if (!msg.bytes) { reject(new Error("無法讀取模擬結果檔。")); return; }
            resolve(msg.bytes);
          }
        };
        status(needsBuildings ? "載入 OpenModelica 與 Buildings 建築物理函式庫…" :
          "載入 OpenModelica 與 Modelica 函式庫…");
        worker.postMessage({cmd: "init"});
      });
      const cacheSummary = cacheWarning ? "部分資源未能暫存" :
        cacheHits ? `使用本機快取 ${cacheHits} 項資源` :
          cacheStored ? `已暫存 ${cacheStored} 項資源` : "本次無需下載額外資源";
      status(`OpenModelica 模擬完成（${cacheSummary}）`);
      return parseCsv(response);
    } finally {
      clearTimeout(timer);
      worker.terminate();
    }
  }
  return {generate, simulate, parseCsv, connectorName};
})();
