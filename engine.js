"use strict";

const CircuitEngine = (() => {
  const types = {
    fixedTemperature: {className: "Modelica.Thermal.HeatTransfer.Sources.FixedTemperature",
      parameter: "T", ports: ["p"], connectors: {p: "port"}},
    thermalConductor: {className: "Modelica.Thermal.HeatTransfer.Components.ThermalConductor",
      parameter: "G", ports: ["p", "n"], connectors: {p: "port_a", n: "port_b"}},
    mixingVolume: {className: "Buildings.Fluid.MixingVolumes.MixingVolume",
      ports: ["p"], connectors: {p: "heatPort", fluid1: "ports[1]", fluid2: "ports[2]", fluid3: "ports[3]"},
      domains: {fluid1: "air", fluid2: "air", fluid3: "air"}},
    fixedHeatFlow: {className: "Modelica.Thermal.HeatTransfer.Sources.FixedHeatFlow",
      parameter: "Q_flow", ports: ["p"], connectors: {p: "port"}},
    prescribedTemperature: {className: "Modelica.Thermal.HeatTransfer.Sources.PrescribedTemperature",
      ports: ["p", "n"], connectors: {p: "port", n: "T"}, signals: {n: "input"}},
    realConstant: {className: "Buildings.Controls.OBC.CDL.Reals.Sources.Constant",
      parameter: "k", ports: ["p"], connectors: {p: "y"}, signals: {p: "output"}},
    temperatureSensor: {className: "Buildings.Fluid.Sensors.TemperatureTwoPort",
      ports: ["p", "n", "signal"], connectors: {p: "port_a", n: "port_b", signal: "T"},
      domains: {p: "air", n: "air"}, signals: {signal: "output"}},
    airFan: {className: "Buildings.Fluid.Movers.FlowControlled_m_flow",
      ports: ["p", "n", "signal"], connectors: {p: "port_a", n: "port_b", signal: "m_flow_in"},
      domains: {p: "air", n: "air"}, signals: {signal: "input"}},
    heatRecovery: {className: "Buildings.Fluid.HeatExchangers.ConstantEffectiveness",
      ports: ["p", "n", "fluid1", "fluid2"],
      connectors: {p: "port_a1", n: "port_b1", fluid1: "port_a2", fluid2: "port_b2"},
      domains: {p: "air", n: "air", fluid1: "air", fluid2: "air"}},
    coolingCoil: {className: "Buildings.Fluid.HeatExchangers.WetCoilEffectivenessNTU",
      ports: ["p", "n", "fluid1", "fluid2"],
      connectors: {p: "port_a1", n: "port_b1", fluid1: "port_a2", fluid2: "port_b2"},
      domains: {p: "water", n: "water", fluid1: "air", fluid2: "air"}},
    outside: {className: "Buildings.Fluid.Sources.Outside",
      ports: ["p", "n", "signal"], connectors: {p: "ports[1]", n: "ports[2]", signal: "weaBus"},
      domains: {p: "air", n: "air", signal: "weather"}, weather: {signal: "input"}},
    waterSource: {className: "Buildings.Fluid.Sources.MassFlowSource_T",
      ports: ["p", "n"], connectors: {p: "ports[1]", n: "m_flow_in"},
      domains: {p: "water"}, signals: {n: "input"}},
    waterSink: {className: "Buildings.Fluid.Sources.Boundary_pT",
      ports: ["p"], connectors: {p: "ports[1]"}, domains: {p: "water"}},
    weatherReader: {className: "Buildings.BoundaryConditions.WeatherData.ReaderTMY3",
      ports: ["p"], connectors: {p: "weaBus"}, domains: {p: "weather"}, weather: {p: "output"}},
    weatherBus: {className: "Buildings.BoundaryConditions.WeatherData.Bus",
      ports: ["p", "n"], connectors: {p: "", n: "TDryBul"}, domains: {p: "weather"},
      weather: {p: "input"}, signals: {n: "output"}},
    medium: {className: "Buildings.Media.Air", ports: []},
    waterMedium: {className: "Buildings.Media.Water", ports: []}
  };
  const airFluidTypes = ["mixingVolume", "temperatureSensor", "airFan", "heatRecovery", "coolingCoil", "outside"];
  const waterFluidTypes = ["coolingCoil", "waterSource", "waterSink"];
  const system2Types = ["airFan", "heatRecovery", "coolingCoil", "outside", "waterSource", "waterSink", "weatherReader", "weatherBus", "waterMedium"];

  function ports(part) {
    const definition = types[part.type];
    if (!definition) return [];
    if (part.type !== "mixingVolume") return [...definition.ports];
    return [...definition.ports, ...["fluid1", "fluid2", "fluid3"].slice(0, part.nPorts ?? 0)];
  }

  function connectorDomain(type, port) {
    const definition = types[type];
    return definition?.signals?.[port] ? "signal" : definition?.domains?.[port] || "heat";
  }

  function connectorName(type, port) {
    const definition = types[type];
    return definition?.connectors?.[port] ?? port;
  }

  function connectorDirection(type, port) {
    return types[type]?.signals?.[port] || null;
  }

  function componentAnnotation(data, part) {
    const definition = types[part.type];
    if (definition.parameter) {
      const roomHeatFlow = part.type === "fixedHeatFlow" &&
        data.components.filter(item => item && item.type === "mixingVolume").length > 0 &&
        data.components.filter(item => item && item.type === "fixedHeatFlow").length === 1;
      return `${definition.parameter}=${roomHeatFlow ? "QRooInt_flow" : part.value}`;
    }
    if (part.type === "mixingVolume")
      return `V=${data.components.filter(item => item && item.type === "mixingVolume").length === 1 ? "V" : part.value}`;
    if (part.type === "heatRecovery") return `eps=${part.effectiveness}`;
    if (["temperatureSensor", "airFan"].includes(part.type)) return `m_flow_nominal=${part.value}`;
    if (part.type === "coolingCoil") return `m2_flow_nominal=${part.value}`;
    if (part.type === "waterSource") return `T=${part.value}`;
    if (part.type === "weatherReader") return `TDryBul=${part.value}`;
    return "";
  }

  function modelName(data) {
    if (data.components.some(part => part && system2Types.includes(part.type))) return "SpaceCoolingSystem2";
    return data.components.some(part => part && part.type === "mixingVolume") ? "SpaceCoolingSystem1" : "CircuitPrototype";
  }

  function generate(data, simulation = false) {
    if (!data || !Array.isArray(data.components) || !Array.isArray(data.wires) ||
        data.components.length > 100 || data.wires.length > 300) throw new Error("元件或連線格式無效，或超出數量上限。");
    const parts = new Map(), connected = new Set(), pairs = new Set(), netParents = new Map();
    function findNet(key) {
      if (!netParents.has(key)) netParents.set(key, key);
      if (netParents.get(key) !== key) netParents.set(key, findNet(netParents.get(key)));
      return netParents.get(key);
    }
    const volumes = data.components.filter(part => part && part.type === "mixingVolume");
    const heatFlows = data.components.filter(part => part && part.type === "fixedHeatFlow");
    const roomModel = volumes.length > 0;
    const usesAir = data.components.some(part => part && airFluidTypes.includes(part.type));
    const usesWater = data.components.some(part => part && waterFluidTypes.includes(part.type));
    const singleVolume = volumes.length === 1;
    const roomHeatFlow = roomModel && heatFlows.length === 1;
    const media = data.components.filter(part => part && part.type === "medium");
    const waterMedia = data.components.filter(part => part && part.type === "waterMedium");
    const name = modelName(data);
    const lines = [`model ${name}`];
    if (media.length > 1) throw new Error("目前每個模型只支援一個空氣介質 package。");
    if (waterMedia.length > 1) throw new Error("目前每個模型只支援一個水介質 package。");
    if (usesAir && media.length !== 1) throw new Error("空氣流體元件需要一個空氣介質 package。");
    if (usesWater && waterMedia.length !== 1) throw new Error("水流體元件需要一個水介質 package。");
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
    if (waterMedia.length) lines.push(`  replaceable package ${waterMedia[0].id} = Buildings.Media.Water "Medium for water";`);
    if (usesAir || usesWater) {
      const parameterNames = [
        "system",
        ...(singleVolume ? ["V", "mA_flow_nominal"] : []),
        ...(roomHeatFlow ? ["QRooInt_flow"] : [])
      ];
      if (parameterNames.some(name =>
          data.components.some(part => part.id === name)))
        throw new Error("元件名稱與模型內建參數或流體系統衝突。");
      lines.push("  inner Modelica.Fluid.System system;");
      if (singleVolume) {
        lines.push(`  parameter Modelica.Units.SI.Volume V=${volumes[0].value} "Room volume";`);
        lines.push(`  parameter Modelica.Units.SI.MassFlowRate mA_flow_nominal=${volumes[0].mFlow === undefined ? "V*1.2*6/3600" : volumes[0].mFlow} "Nominal mass flow rate";`);
      }
      if (roomHeatFlow)
        lines.push(`  parameter Modelica.Units.SI.HeatFlowRate QRooInt_flow=${heatFlows[0].value} "Internal heat gains of the room";`);
    }
    for (const part of data.components) {
      if (!part || typeof part.id !== "string" || !/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(part.id) ||
          parts.has(part.id) || !Object.hasOwn(types, part.type)) throw new Error("元件名稱重複或類型無效。");
      const definition = types[part.type];
      if (part.type === "mixingVolume" && part.nPorts !== undefined &&
          (!Number.isInteger(part.nPorts) || part.nPorts < 0 || part.nPorts > 3))
        throw new Error(`${part.id} 的空氣端口數必須為 0、1、2 或 3。`);
      parts.set(part.id, {kind: part.type, ports: ports(part)});
      if (part.type === "medium" || part.type === "waterMedium") continue;
      let modifier = "";
      if (definition.parameter) {
        const value = part.value;
        if (typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > 1e12 ||
            (["thermalConductor", "mixingVolume"].includes(part.type) && value <= 0) ||
            (part.type === "fixedTemperature" && value <= 0))
          throw new Error(`${part.id} 的參數無效。`);
        modifier = `(${componentAnnotation(data, part)})`;
      } else if (part.type === "mixingVolume") {
        const value = part.value;
        if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > 1e12)
          throw new Error(`${part.id} 的房間體積無效。`);
        if (part.mFlow !== undefined &&
            (typeof part.mFlow !== "number" || !Number.isFinite(part.mFlow) ||
             part.mFlow <= 0 || part.mFlow > 1e12))
          throw new Error(`${part.id} 的額定質量流率無效。`);
        modifier = `(\n    redeclare package Medium = ${media[0].id},\n    m_flow_nominal=${singleVolume ? "mA_flow_nominal" : part.mFlow === undefined ? `${value}*1.2*6/3600` : part.mFlow},\n    V=${singleVolume ? "V" : value},${part.nPorts ? `\n    nPorts=${part.nPorts},` : ""}\n    energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial,\n    mSenFac=3\n  )`;
      } else if (part.type === "temperatureSensor") {
        if (typeof part.value !== "number" || !Number.isFinite(part.value) ||
            part.value <= 0 || part.value > 1e12)
          throw new Error(`${part.id} 的額定質量流率無效。`);
        modifier = `(redeclare package Medium = ${media[0].id}, m_flow_nominal=${part.value})`;
      } else if (["airFan", "heatRecovery", "coolingCoil", "waterSource", "weatherReader"].includes(part.type)) {
        const valid = (field, min, max) => {
          const value = part[field];
          if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max)
            throw new Error(`${part.id} 的 ${field} 參數無效。`);
          return value;
        };
        if (part.type === "airFan")
          modifier = `(redeclare package Medium = ${media[0].id}, nominalValuesDefineDefaultPressureCurve=true, m_flow_nominal=${valid("value", 1e-12, 1e12)}, energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState)`;
        else if (part.type === "heatRecovery")
          modifier = `(redeclare package Medium1 = ${media[0].id}, redeclare package Medium2 = ${media[0].id}, m1_flow_nominal=${valid("value", 1e-12, 1e12)}, m2_flow_nominal=${part.value}, dp1_nominal=200, dp2_nominal=200, eps=${valid("effectiveness", 0, 1)})`;
        else if (part.type === "coolingCoil")
          modifier = `(redeclare package Medium1 = ${waterMedia[0].id}, redeclare package Medium2 = ${media[0].id}, m1_flow_nominal=${valid("waterFlow", 1e-12, 1e12)}, m2_flow_nominal=${valid("value", 1e-12, 1e12)}, dp1_nominal=6000, dp2_nominal=200, use_Q_flow_nominal=true, Q_flow_nominal=${valid("coolingCapacity", -1e12, -1e-12)}, T_a1_nominal=${valid("waterTemperature", 1e-12, 1e4)}, T_a2_nominal=${valid("airTemperature", 1e-12, 1e4)}, w_a2_nominal=${valid("airHumidity", 0, 1)}, show_T=true, energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial)`;
        else if (part.type === "waterSource")
          modifier = `(nPorts=1, redeclare package Medium = ${waterMedia[0].id}, use_m_flow_in=true, T=${valid("value", 1e-12, 1e4)})`;
        else
          modifier = `(pAtmSou=Buildings.BoundaryConditions.Types.DataSource.Parameter, TDryBulSou=Buildings.BoundaryConditions.Types.DataSource.Parameter, TDryBul=${valid("value", 1e-12, 1e4)}, filNam=Modelica.Utilities.Files.loadResource("modelica://Buildings/Resources/weatherdata/USA_IL_Chicago-OHare.Intl.AP.725300_TMY3.mos"))`;
      } else if (part.type === "outside") {
        modifier = `(nPorts=2, redeclare package Medium = ${media[0].id})`;
      } else if (part.type === "waterSink") {
        modifier = `(nPorts=1, redeclare package Medium = ${waterMedia[0].id})`;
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
      const domains = endpoints.map(end => connectorDomain(parts.get(end.id).kind, end.port));
      if (domains[0] !== domains[1]) throw new Error("熱、空氣、水、天氣與控制訊號接點不可跨類型連接。");
      const [a, b] = endpoints.map(end => {
        const connector = connectorName(parts.get(end.id).kind, end.port);
        return connector ? `${end.id}.${connector}` : end.id;
      });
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
      netParents.set(findNet(aliases[0]), findNet(aliases[1]));
      lines.push(`  connect(${a}, ${b});`);
    }
    const netOutputs = new Map(), weatherOutputs = new Map();
    for (const [id, part] of parts) {
      for (const [port, direction] of Object.entries(types[part.kind].signals || {})) {
        const key = `${id}.${port}`;
        if (direction === "output" && connected.has(key)) {
          const net = findNet(key);
          netOutputs.set(net, (netOutputs.get(net) || 0) + 1);
        }
      }
      for (const [port, direction] of Object.entries(types[part.kind].weather || {})) {
        const key = `${id}.${port}`;
        if (direction === "output" && connected.has(key)) {
          const net = findNet(key);
          weatherOutputs.set(net, (weatherOutputs.get(net) || 0) + 1);
        }
      }
    }
    if ([...netOutputs.values()].some(count => count > 1))
      throw new Error("同一條控制訊號線不可連接多個輸出。");
    if ([...weatherOutputs.values()].some(count => count > 1))
      throw new Error("同一個天氣總線不可連接多個天氣資料來源。");
    lines.push(`end ${name};`);
    if (simulation) {
      const missing = [];
      for (const [id, part] of parts) for (const port of part.ports) {
        const key = `${id}.${port}`, direction = types[part.kind].signals?.[port] || types[part.kind].weather?.[port];
        if (direction !== "output" && (!connected.has(key) ||
            (direction === "input" && !(connectorDomain(part.kind, port) === "weather" ? weatherOutputs : netOutputs).has(findNet(key))))) missing.push(key);
      }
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

  let preparedSession = null;

  function releaseSession() {
    if (!preparedSession) return;
    preparedSession.worker.terminate();
    preparedSession = null;
  }

  async function clearModules() {
    const modules = await import("./vendor/simulation-modules.js");
    await modules.clearModules();
    releaseSession();
  }

  function checkModuleStatus(modules, signal) {
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", abort);
      };
      const abort = () => {
        cleanup();
        reject(new DOMException("模擬已中斷。", "AbortError"));
      };
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error("讀取本機資源包狀態逾時（120 秒）。請檢查瀏覽器儲存空間後重試。"));
      }, 120000);
      signal?.addEventListener("abort", abort, {once: true});
      if (signal?.aborted) { abort(); return; }
      modules.getModuleStatus().then(result => {
        cleanup();
        resolve(result);
      }, error => {
        cleanup();
        reject(error);
      });
    });
  }

  async function simulate(data, status, {signal} = {}) {
    signal?.throwIfAborted();
    generate(data, true);
    const modules = await import("./vendor/simulation-modules.js");
    signal?.throwIfAborted();
    return modules.withModuleLock(async () => {
      signal?.throwIfAborted();
      if (!(await checkModuleStatus(modules, signal)).ready) {
        releaseSession();
        throw new Error("請先在「資源包下載」下載 OpenModelica、Modelica 與 Buildings，再執行模擬。");
      }
      signal?.throwIfAborted();
      return runSimulation(data, status, false, signal);
    });
  }

  async function installModules(status) {
    const modules = await import("./vendor/simulation-modules.js");
    return modules.installModules(async () => {
      status("安裝函式庫並驗證房間熱交換模型…");
      await runSimulation({
        components: [
          {id: "MediumA", type: "medium", pDefault: 101325, tDefault: 293.15, xWater: 0.01},
          {id: "TOut", type: "fixedTemperature", value: 263.15},
          {id: "theCon", type: "thermalConductor", value: 10000 / 30},
          {id: "vol", type: "mixingVolume", value: 180},
          {id: "preHea", type: "fixedHeatFlow", value: 1000}
        ],
        wires: [
          {from: {id: "TOut", port: "p"}, to: {id: "theCon", port: "p"}},
          {from: {id: "theCon", port: "n"}, to: {id: "vol", port: "p"}},
          {from: {id: "preHea", port: "p"}, to: {id: "vol", port: "p"}}
        ],
        stopTime: 1
      }, status, true);
    }, status);
  }

  async function runSimulation(data, status, allowDownloads, signal) {
    signal?.throwIfAborted();
    const code = generate(data, true);
    const name = modelName(data);
    const needsBuildings = data.components.some(part => part && types[part.type].className.startsWith("Buildings."));
    if (allowDownloads) releaseSession();
    const session = preparedSession;
    preparedSession = null;
    const commands = session ? [] : ['loadModel(Modelica, {"4.1.0"})'];
    const loadBuildings = needsBuildings && !session?.buildings;
    if (loadBuildings) commands.push('installPackage(Buildings, "14.0.0")', "loadModel(Buildings)");
    commands.push(`loadString(${JSON.stringify(code)})`,
      `simulate(${name}, stopTime=${data.stopTime}, numberOfIntervals=500, outputFormat="csv")`);
    const stages = [...(session ? [] : ["載入 Modelica 函式庫"]),
      ...(loadBuildings ? ["準備已下載的 Buildings 函式庫", "載入 Buildings 函式庫（首次載入可能需要數分鐘）"] : []),
      "載入模型", "編譯與執行模擬"];
    const worker = session?.worker ||
      new Worker(new URL("./vendor/omc_worker.js?v=20261209-2", document.baseURI), {type: "module"});
    let timer, initTimer, abort, complete = false;
    let currentStage = "初始化引擎";
    const report = (text, percent) => {
      currentStage = text;
      status(text, percent);
    };
    try {
      const response = await new Promise((resolve, reject) => {
        let stage = 0;
        const runCommand = () => {
          report(stages[stage]);
          worker.postMessage({cmd: "eval", src: commands[stage]});
        };
        abort = () => reject(new DOMException("模擬已中斷。", "AbortError"));
        signal?.addEventListener("abort", abort, {once: true});
        if (signal?.aborted) { abort(); return; }
        timer = setTimeout(() => reject(new Error(`OpenModelica 執行逾時（600 秒）。最後階段：${currentStage}。已停止運算，可重新執行。`)), 600000);
        initTimer = setTimeout(() => reject(new Error(`OpenModelica 初始化逾時（180 秒）。最後階段：${currentStage}。已停止運算；請檢查瀏覽器記憶體與本機資源包後重試。`)), 180000);
        worker.onerror = event => reject(new Error(`OpenModelica 載入失敗：${event.message || "請檢查網路連線及編譯器資源。"}`));
        worker.onmessageerror = () => reject(new Error("OpenModelica 回傳資料無法讀取。"));
        worker.onmessage = event => {
          const msg = event.data;
          if (msg.kind === "status") {
            report(msg.message);
            return;
          }
          if (msg.kind === "simulationProgress") {
            if (msg.phase === 0) {
              report(stages[stage] || currentStage);
              return;
            }
            const phase = ["", "讀取資源", "解析模型", "展開模型", "編譯方程式", "求解模擬"][msg.phase] || currentStage;
            const value = Number.isFinite(msg.permille) && msg.permille >= 0 ?
              Math.min(100, msg.permille / 10) : null;
            report(`${stages[stage] || currentStage}：${phase}`, value);
            return;
          }
          if (msg.kind === "progress") {
            report(msg.total ? `下載 ${msg.file}：${Math.round(msg.done / msg.total * 100)}%` : `下載 ${msg.file}…`);
            return;
          }
          if (msg.kind === "cache") {
            if (msg.state === "hit") {
              report(`${stages[stage] || "初始化引擎"}：讀取本機資源包`);
            } else if (msg.state === "stored") {
              report(`已儲存運算模組：${msg.file}`);
            }
            return;
          }
          if (msg.kind === "runtimeReady") {
            clearTimeout(initTimer);
          } else if (msg.kind === "ready" || msg.kind === "reused") {
            clearTimeout(initTimer);
            if (!msg.ok) { reject(new Error(msg.error || "OpenModelica 初始化失敗。")); return; }
            runCommand();
          } else if (msg.kind === "done") {
            if (stage < commands.length - 1) {
              if (msg.result !== "true") { reject(new Error(msg.error || msg.result || "載入模型失敗。")); return; }
              stage++;
              runCommand();
            } else {
              if (!/resultFile\s*=\s*"[^"]+_res\.csv"/.test(msg.result || "")) {
                reject(new Error(`OpenModelica 模擬失敗：\n${msg.error || msg.result || "未產生結果"}`)); return;
              }
              report("讀取模擬結果");
              worker.postMessage({cmd: "vfsGet", id: 1, path: `${name}_res.csv`});
            }
          } else if (msg.kind === "vfsResult") {
            if (!msg.bytes) { reject(new Error("無法讀取模擬結果檔。")); return; }
            resolve(msg.bytes);
          }
        };
        report(session ? "使用已就緒的 OpenModelica 引擎與函式庫…" :
          "初始化 OpenModelica（首次載入函式庫可能需要數分鐘）…");
        worker.postMessage({cmd: session ? "reuse" : "init", allowDownloads});
      });
      signal?.throwIfAborted();
      const result = parseCsv(response);
      report("OpenModelica 模擬完成（使用已下載資源包）", 100);
      complete = true;
      return result;
    } finally {
      clearTimeout(timer);
      clearTimeout(initTimer);
      if (abort) signal?.removeEventListener("abort", abort);
      worker.onmessage = null;
      worker.onmessageerror = null;
      if (complete && !allowDownloads) {
        preparedSession = {worker, buildings: needsBuildings || !!session?.buildings};
        worker.onerror = event => {
          if (preparedSession?.worker === worker) releaseSession();
          console.error("OpenModelica 閒置引擎失敗：", event.message);
        };
      } else {
        worker.terminate();
      }
    }
  }
  return {generate, simulate, installModules, clearModules, parseCsv, connectorName, connectorDomain, connectorDirection, componentAnnotation, ports};
})();
