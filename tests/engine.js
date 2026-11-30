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

const output = document.getElementById("results");
let failures = 0;
for (const [name, run] of tests) {
  try { run(); output.textContent += `PASS ${name}\n`; }
  catch (error) { failures++; output.textContent += `FAIL ${name}: ${error.message}\n`; }
}
output.dataset.failures = String(failures);
