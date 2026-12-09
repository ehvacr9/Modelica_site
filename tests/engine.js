"use strict";

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(condition, message) { if (!condition) throw new Error(message); }
function fails(fn) { try { fn(); } catch (error) { return; } throw new Error("預期輸入被拒絕"); }
const csv = text => new TextEncoder().encode(text);

test("parses all variables and quoted array names", () => {
  const result = CircuitEngine.parseCsv(csv('"time","x[1,2]","der(x)"\r\n0,1,-1\r\n1,2,3\r\n'));
  assert(result.names.join("|") === "time|x[1,2]|der(x)", "變數名稱錯誤");
  assert(result.timeIndex === 0 && result.columns[1][1] === 2 && result.columns[2][1] === 3, "資料欄位錯誤");
});
test("rejects malformed or missing values", () => {
  for (const text of ['"time","x"\n0,\n', '"time","x"\n0\n', '"time","x"\n0,NaN\n', '"time","x"\n0,1,2\n', '"time","x"\n"0,1\n', '"time","time"\n0,1\n', '"x"\n1\n']) {
    fails(() => CircuitEngine.parseCsv(csv(text)));
  }
});
test("validates connections", () => {
  fails(() => CircuitEngine.generate({components: [{id:"TOut", type:"fixedTemperature", value:263.15}],
    wires: [], stopTime:1}, true));
  fails(() => CircuitEngine.generate({components: [{id:"old", type:"resistor", value:100}],
    wires: [], stopTime:1}));
});
test("supports prescribed temperature and typed control signals", () => {
  const model = {components: [
    {id:"setpoint",type:"realConstant",value:303.15},
    {id:"outside",type:"prescribedTemperature"},
    {id:"heat",type:"fixedHeatFlow",value:1000}
  ],wires:[
    {from:{id:"setpoint",port:"p"},to:{id:"outside",port:"n"}},
    {from:{id:"outside",port:"p"},to:{id:"heat",port:"p"}}
  ],stopTime:1};
  const code = CircuitEngine.generate(model, true);
  assert(code.includes("Buildings.Controls.OBC.CDL.Reals.Sources.Constant setpoint(k=303.15);") &&
    code.includes("Modelica.Thermal.HeatTransfer.Sources.PrescribedTemperature outside;") &&
    code.includes("connect(setpoint.y, outside.T);"), "指定溫度或訊號端口不正確");
  model.wires[0].to.port = "p";
  fails(() => CircuitEngine.generate(model));
  model.wires[0].to.port = "n";
  model.components.push({id:"other",type:"realConstant",value:280});
  model.wires.push({from:{id:"other",port:"p"},to:{id:"outside",port:"n"}});
  fails(() => CircuitEngine.generate(model));
  model.wires = [model.wires[1]];
  fails(() => CircuitEngine.generate(model, true));
});
test("generates air ports and a two-port temperature sensor without mixing connector domains", () => {
  const model = {components: [
    {id:"MediumA",type:"medium",pDefault:101325,tDefault:293.15,xWater:0.01},
    {id:"room",type:"mixingVolume",value:180,nPorts:2},
    {id:"sensor",type:"temperatureSensor",value:0.65},
    {id:"heat",type:"fixedHeatFlow",value:1000},
    {id:"setpoint",type:"prescribedTemperature"}
  ],wires:[
    {from:{id:"room",port:"fluid1"},to:{id:"sensor",port:"p"}},
    {from:{id:"sensor",port:"n"},to:{id:"room",port:"fluid2"}},
    {from:{id:"heat",port:"p"},to:{id:"room",port:"p"}},
    {from:{id:"sensor",port:"signal"},to:{id:"setpoint",port:"n"}},
    {from:{id:"setpoint",port:"p"},to:{id:"room",port:"p"}}
  ],stopTime:1};
  const code = CircuitEngine.generate(model, true);
  assert(code.includes("nPorts=2,") &&
    code.includes("TemperatureTwoPort sensor(redeclare package Medium = MediumA, m_flow_nominal=0.65);") &&
    code.includes("connect(room.ports[1], sensor.port_a);") &&
    code.includes("connect(sensor.port_b, room.ports[2]);") &&
    code.includes("connect(sensor.T, setpoint.T);"), "空氣端口或感測器產生碼錯誤");
  model.wires[0].to = {id:"room",port:"p"};
  fails(() => CircuitEngine.generate(model));
  model.wires[0].to = {id:"sensor",port:"p"};
  model.components[1].nPorts = 1;
  fails(() => CircuitEngine.generate(model));
  model.components[1].nPorts = 3;
  model.components.push({id:"sensor2",type:"temperatureSensor",value:0.65});
  model.wires.push({from:{id:"room",port:"fluid3"},to:{id:"sensor2",port:"p"}});
  model.wires.push({from:{id:"sensor2",port:"n"},to:{id:"room",port:"fluid1"}});
  const threePorts = CircuitEngine.generate(model, true);
  assert(threePorts.includes("nPorts=3,") &&
    threePorts.includes("connect(room.ports[3], sensor2.port_a);"), "第三個端口應產生有效連線");
  model.wires.pop();
  model.wires.pop();
  model.components.pop();
  for (const invalid of [-1, 4, 1.5, "2"]) {
    model.components[1].nPorts = invalid;
    fails(() => CircuitEngine.generate(model));
  }
  model.components[1].nPorts = 2;
  model.components[2].value = 0;
  fails(() => CircuitEngine.generate(model));
  model.components[2].value = 0.65;
  model.components[2].id = "system";
  fails(() => CircuitEngine.generate(model));
});
test("generates the SpaceCooling System1 room and heat-transfer network", () => {
  const model = {components: [
    {id:"MediumA",type:"medium",pDefault:101325,tDefault:293.15,xWater:0.01},
    {id:"TOut",type:"fixedTemperature",value:263.15},
    {id:"theCon",type:"thermalConductor",value:10000/30},
    {id:"vol",type:"mixingVolume",value:180},
    {id:"preHea",type:"fixedHeatFlow",value:1000}
  ], wires: [
    {from:{id:"TOut",port:"p"},to:{id:"theCon",port:"p"}},
    {from:{id:"theCon",port:"n"},to:{id:"vol",port:"p"}},
    {from:{id:"preHea",port:"p"},to:{id:"vol",port:"p"},branch:{parent:1,fraction:0.75}}
  ], stopTime:10800};
  const code = CircuitEngine.generate(model, true);
  assert(code.includes("model SpaceCoolingSystem1") &&
    code.includes('replaceable package MediumA = Buildings.Media.Air(p_default=101325, T_default=293.15, X_default={0.01, 0.99}) "Medium for air";') &&
    code.includes("inner Modelica.Fluid.System system;") &&
    code.includes("parameter Modelica.Units.SI.Volume V=180") &&
    code.includes("mA_flow_nominal=V*1.2*6/3600") &&
    code.includes("QRooInt_flow=1000") &&
    code.includes("Buildings.Fluid.MixingVolumes.MixingVolume vol(") &&
    code.includes("energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial") &&
    code.includes("mSenFac=3") && code.includes("redeclare package Medium = MediumA"),
    "熱傳元件型別或參數錯誤");
  assert(code.includes("Modelica.Thermal.HeatTransfer.Sources.FixedTemperature TOut(T=263.15);") &&
    code.includes("ThermalConductor theCon(G=333.3333333333333);") &&
    code.includes("Modelica.Thermal.HeatTransfer.Sources.FixedHeatFlow preHea(Q_flow=QRooInt_flow);") &&
    code.includes("connect(TOut.port, theCon.port_a);") &&
    code.includes("connect(theCon.port_b, vol.heatPort);") &&
    code.includes("connect(preHea.port, vol.heatPort);"),
    "熱流輸入或熱端口映射錯誤");
});
test("rejects invalid room parameters and incomplete System1 networks", () => {
  const model = {components: [
    {id:"MediumA",type:"medium",pDefault:101325,tDefault:293.15,xWater:0.01},
    {id:"TOut",type:"fixedTemperature",value:263.15},
    {id:"theCon",type:"thermalConductor",value:10000/30},
    {id:"vol",type:"mixingVolume",value:180},
    {id:"preHea",type:"fixedHeatFlow",value:1000}
  ], wires: [
    {from:{id:"TOut",port:"p"},to:{id:"theCon",port:"p"}},
    {from:{id:"theCon",port:"n"},to:{id:"vol",port:"p"}},
    {from:{id:"preHea",port:"p"},to:{id:"vol",port:"p"}}
  ], stopTime:10800};
  for (const [part, field, value] of [
    ["theCon", "value", 0], ["vol", "value", -1], ["TOut", "value", 0]
  ]) {
    const target = model.components.find(item => item.id === part);
    const original = target[field];
    target[field] = value;
    fails(() => CircuitEngine.generate(model, true));
    target[field] = original;
  }
  model.wires.pop();
  fails(() => CircuitEngine.generate(model, true));
});
test("generates edited room networks without requiring the example heat source", () => {
  const model = {components: [
    {id:"MediumA",type:"medium",pDefault:101325,tDefault:293.15,xWater:0.01},
    {id:"outside",type:"fixedTemperature",value:263.15},
    {id:"room",type:"mixingVolume",value:180}
  ],wires:[{from:{id:"outside",port:"p"},to:{id:"room",port:"p"}}],stopTime:1};
  let code = CircuitEngine.generate(model, true);
  assert(code.includes("MixingVolume room(") && code.includes("V=180") &&
    !code.includes("QRooInt_flow"), "沒有固定熱源的完整熱網路應能產生與驗證");
  model.wires = [];
  assert(CircuitEngine.generate(model).includes("MixingVolume room("),
    "未接齊的編輯中模型仍應產生程式碼");
  fails(() => CircuitEngine.generate(model, true));
  model.components.push({id:"secondRoom",type:"mixingVolume",value:60},
    {id:"heat1",type:"fixedHeatFlow",value:100}, {id:"heat2",type:"fixedHeatFlow",value:200});
  code = CircuitEngine.generate(model);
  assert(code.includes("V=180,") && code.includes("V=60,") &&
    code.includes("m_flow_nominal=60*1.2*6/3600") &&
    code.includes("heat1(Q_flow=100)") && code.includes("heat2(Q_flow=200)") &&
    !code.includes("QRooInt_flow") && !code.includes("V=V"),
    "非範例的元件組合不可錯用共用的單一房間或熱流參數");
  model.components.find(part => part.id === "secondRoom").mFlow = 0.75;
  assert(CircuitEngine.generate(model).includes("m_flow_nominal=0.75"),
    "多房間模型應保留各房間的額定流量");
  model.components.find(part => part.id === "secondRoom").mFlow = -1;
  fails(() => CircuitEngine.generate(model));
});
test("validates System2 fluid domains and weather sources", () => {
  const model = {components:[
    {id:"air",type:"medium",pDefault:101325,tDefault:293.15,xWater:0.01},
    {id:"water",type:"waterMedium"},
    {id:"coil",type:"coolingCoil",value:0.65,waterFlow:0.5,coolingCapacity:-8300,
      waterTemperature:285.15,airTemperature:298.35,airHumidity:0.0135},
    {id:"source",type:"waterSource",value:285.15},
    {id:"out",type:"outside"},
    {id:"weather",type:"weatherReader",value:303.15},
    {id:"bus",type:"weatherBus"}
  ],wires:[
    {from:{id:"source",port:"p"},to:{id:"coil",port:"p"}},
    {from:{id:"out",port:"p"},to:{id:"coil",port:"fluid1"}},
    {from:{id:"weather",port:"p"},to:{id:"bus",port:"p"}},
    {from:{id:"out",port:"signal"},to:{id:"weather",port:"p"}}
  ],stopTime:1};
  const code = CircuitEngine.generate(model);
  assert(code.includes("redeclare package Medium1 = water") &&
    code.includes("redeclare package Medium2 = air") &&
    code.includes("connect(weather.weaBus, bus);") &&
    code.includes("connect(out.weaBus, weather.weaBus);"),
    "空氣、水或天氣總線產生碼錯誤");
  model.wires[0].to.port = "fluid1";
  fails(() => CircuitEngine.generate(model));
  model.wires[0].to.port = "p";
  model.components.push({id:"weather2",type:"weatherReader",value:303.15});
  model.wires.push({from:{id:"weather2",port:"p"},to:{id:"bus",port:"p"}});
  fails(() => CircuitEngine.generate(model));
  model.components.pop(); model.wires.pop();
  model.components.find(part => part.id === "coil").waterFlow = 0;
  fails(() => CircuitEngine.generate(model));
});
test("validates branch parent, position and thermal target", () => {
  const model = {components: [
    {id:"a",type:"fixedTemperature",value:263.15},
    {id:"b",type:"fixedHeatFlow",value:1000},
    {id:"c",type:"fixedTemperature",value:263.15}
  ],
    wires: [{from:{id:"a",port:"p"},to:{id:"b",port:"p"}},
      {from:{id:"c",port:"p"},to:{id:"a",port:"p"},branch:{parent:0,fraction:0.5}}],stopTime:1};
  assert(CircuitEngine.generate(model).includes("connect(c.port, a.port)"), "分支應生成有效連接");
  for (const branch of [{parent:1,fraction:0.5},{parent:0,fraction:0},{parent:0,fraction:2},{parent:99,fraction:0.5}]) {
    model.wires[1].branch = branch; fails(() => CircuitEngine.generate(model));
  }
  model.wires[1].branch = {parent:0,fraction:0.5};
  model.wires[1].to = {id:"c",port:"p"};
  fails(() => CircuitEngine.generate(model));
});
test("validates the Medium package and its air properties", () => {
  const model = {components: [
    {id:"MediumA",type:"medium",pDefault:101325,tDefault:293.15,xWater:0.01}
  ],wires:[],stopTime:1};
  assert(CircuitEngine.generate(model).includes("Buildings.Media.Air(p_default=101325"),
    "Medium package 應支援獨立設定");
  for (const [field, value] of [["pDefault",0],["tDefault",-1],["xWater",1.01]]) {
    model.components[0][field] = value;
    fails(() => CircuitEngine.generate(model));
  }
  model.components = [{id:"vol",type:"mixingVolume",value:180}];
  fails(() => CircuitEngine.generate(model));
});
test("accepts event timestamps but rejects decreasing time", () => {
  const result = CircuitEngine.parseCsv(csv('"time","x"\n0,1\n0.5,2\n0.5,3\n1,4\n'));
  assert(result.columns[1][2] === 3, "事件點資料錯誤");
  fails(() => CircuitEngine.parseCsv(csv('"time","x"\n0,1\n1,2\n0.5,3\n')));
});

const sessionModel = () => ({
  components: [
    {id: "TOut", type: "fixedTemperature", value: 263.15},
    {id: "heat", type: "fixedHeatFlow", value: 1000}
  ],
  wires: [{from: {id: "TOut", port: "p"}, to: {id: "heat", port: "p"}}],
  stopTime: 1
});

async function withMockWorker(run) {
  const {moduleState} = await import("../vendor/simulation-modules.js");
  assert(moduleState, "必須使用測試資源包，禁止操作實際儲存空間");
  const OriginalWorker = window.Worker, workers = [];
  class MockWorker {
    constructor() { this.commands = []; workers.push(this); }
    terminate() { this.terminated = true; }
    postMessage(message) {
      this.commands.push(message);
      if (message.cmd === "init" && moduleState.pendingInit === "delayed") {
        queueMicrotask(() => this.onmessage?.({data:{kind:"runtimeReady"}}));
        setTimeout(() => this.onmessage?.({data:{kind:"ready",ok:true}}), 30);
        return;
      }
      if (message.cmd === "init" && moduleState.pendingInit) return;
      let reply;
      if (message.cmd === "init" || message.cmd === "reuse")
        reply = {kind: message.cmd === "init" ? "ready" : "reused", ok: true};
      else if (message.cmd === "vfsGet")
        reply = {kind: "vfsResult", bytes: csv('"time","x"\n0,1\n1,2\n')};
      else if (this.failLoad && message.src.startsWith("loadString("))
        reply = {kind: "done", result: "false", error: "測試載入失敗"};
      else
        reply = {kind: "done", result: message.src.startsWith("simulate(") ?
          'record SimulationResult resultFile = "CircuitPrototype_res.csv" end SimulationResult;' : "true"};
      queueMicrotask(() => { if (!this.terminated) this.onmessage?.({data: reply}); });
    }
  }
  window.Worker = MockWorker;
  moduleState.ready = true;
  try { await run(workers, moduleState); }
  finally {
    await CircuitEngine.clearModules();
    window.Worker = OriginalWorker;
    moduleState.ready = true;
    moduleState.pendingStatus = false;
    moduleState.pendingInit = false;
  }
}

test("cancels while local module status is still being checked", () =>
  withMockWorker(async (workers, modules) => {
    modules.pendingStatus = true;
    const controller = new AbortController();
    const pending = CircuitEngine.simulate(sessionModel(), () => {}, {signal:controller.signal});
    await new Promise(resolve => setTimeout(resolve, 0));
    controller.abort();
    let cancelled = false;
    try { await pending; } catch (error) { cancelled = error.name === "AbortError"; }
    assert(cancelled && workers.length === 0, "資源檢查卡住時中斷應立即完成且不啟動 worker");
  }));
test("reports a stalled resource check or worker initialization and releases the worker", () =>
  withMockWorker(async (workers, modules) => {
    const setTimer = window.setTimeout;
    window.setTimeout = (callback, delay, ...args) =>
      setTimer(callback, delay === 120000 || delay === 180000 ? 0 : delay, ...args);
    try {
      modules.pendingStatus = true;
      let checkError = "";
      try { await CircuitEngine.simulate(sessionModel(), () => {}); }
      catch (error) { checkError = error.message; }
      assert(checkError.includes("資源包狀態逾時") && workers.length === 0,
        "資源檢查逾時應明確報錯");
      modules.pendingStatus = false;
      modules.pendingInit = true;
      let initError = "";
      try { await CircuitEngine.simulate(sessionModel(), () => {}); }
      catch (error) { initError = error.message; }
      assert(initError.includes("初始化逾時") && workers.length === 1 && workers[0].terminated,
        "初始化逾時應顯示最後階段並釋放 worker");
    } finally { window.setTimeout = setTimer; }
  }));
test("allows library preparation after the WebAssembly runtime is ready", () =>
  withMockWorker(async (workers, modules) => {
    const setTimer = window.setTimeout;
    window.setTimeout = (callback, delay, ...args) =>
      setTimer(callback, delay === 180000 ? 5 : delay, ...args);
    try {
      modules.pendingInit = "delayed";
      await CircuitEngine.simulate(sessionModel(), () => {});
      assert(workers.length === 1 && !workers[0].terminated,
        "WebAssembly 已就緒後函式庫準備不得受初始化逾時限制");
    } finally { window.setTimeout = setTimer; }
  }));

test("reuses the compiler, reloads edited models and loads Buildings only when needed", () =>
  withMockWorker(async workers => {
    const model = sessionModel();
    await CircuitEngine.simulate(model, () => {});
    model.components[1].value = 2000;
    model.components.push({id: "MediumA", type: "medium", pDefault: 101325, tDefault: 293.15, xWater: 0.01});
    await CircuitEngine.simulate(model, () => {});
    await CircuitEngine.simulate(model, () => {});
    assert(workers.length === 1 && !workers[0].terminated, "成功後應保留同一個 worker");
    const commands = workers[0].commands;
    assert(commands.filter(command => command.cmd === "init").length === 1 &&
      commands.filter(command => command.cmd === "reuse").length === 2, "只有第一次需要初始化");
    const expressions = commands.filter(command => command.cmd === "eval").map(command => command.src);
    assert(expressions.filter(src => src.startsWith("loadModel(Modelica")).length === 1 &&
      expressions.filter(src => src === "loadModel(Buildings)").length === 1, "函式庫不應重複載入");
    assert(expressions.filter(src => src.startsWith("loadString(")).length === 3 &&
      expressions.some(src => src.includes("Q_flow=2000")), "每次應重新載入最新模型");
  }));
test("loads Buildings for a CDL constant without a room or medium", () =>
  withMockWorker(async workers => {
    const model = {components:[
      {id:"setpoint",type:"realConstant",value:303.15},
      {id:"outside",type:"prescribedTemperature"},
      {id:"heat",type:"fixedHeatFlow",value:1000}
    ],wires:[
      {from:{id:"setpoint",port:"p"},to:{id:"outside",port:"n"}},
      {from:{id:"outside",port:"p"},to:{id:"heat",port:"p"}}
    ],stopTime:1};
    await CircuitEngine.simulate(model, () => {});
    assert(workers[0].commands.some(command => command.src === "loadModel(Buildings)"),
      "CDL 常數使用 Buildings 類別，即使沒有房間也須載入 Buildings");
  }));
test("cancellation and compiler errors discard the worker before retry", () =>
  withMockWorker(async workers => {
    const model = sessionModel(), controller = new AbortController();
    let cancelled = false;
    try {
      await CircuitEngine.simulate(model, text => {
        if (text === "載入模型") controller.abort();
      }, {signal: controller.signal});
    } catch (error) { cancelled = error.name === "AbortError"; }
    assert(cancelled && workers[0].terminated, "中斷必須終止 worker");
    await CircuitEngine.simulate(model, () => {});
    assert(workers.length === 2, "中斷後必須建立新 worker");
    workers[1].failLoad = true;
    let failed = false;
    try { await CircuitEngine.simulate(model, () => {}); }
    catch (error) { failed = error.message === "測試載入失敗"; }
    assert(failed && workers[1].terminated, "編譯失敗必須終止 worker");
    await CircuitEngine.simulate(model, () => {});
    assert(workers.length === 3, "失敗後必須建立新 worker");
  }));
test("clearing or losing resources releases the prepared compiler", () =>
  withMockWorker(async (workers, modules) => {
    const model = sessionModel();
    await CircuitEngine.simulate(model, () => {});
    const clears = modules.clears;
    await CircuitEngine.clearModules();
    assert(workers[0].terminated && modules.clears === clears + 1, "清除應釋放資源包與引擎");
    await CircuitEngine.simulate(model, () => {});
    modules.ready = false;
    let missing = false;
    try { await CircuitEngine.simulate(model, () => {}); }
    catch (error) { missing = error.message.includes("請先在"); }
    assert(missing && workers.length === 2 && workers[1].terminated,
      "其他分頁清除後應拒絕模擬並釋放舊引擎，不可自動下載");
  }));

(async () => {
  const output = document.getElementById("results");
  let failures = 0;
  for (const [name, run] of tests) {
    try { await run(); output.textContent += `PASS ${name}\n`; }
    catch (error) { failures++; output.textContent += `FAIL ${name}: ${error.message}\n`; }
  }
  output.dataset.failures = String(failures);
})();
