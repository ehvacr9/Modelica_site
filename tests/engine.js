"use strict";

const tests = [];
test("connection hints account for existing signal sources and endpoint replacement",()=>{
  const [a,b,fan,other]=[{type:"realConstant",id:"a"},{type:"realConstant",id:"b"},
    {type:"airFan",id:"fan"},{type:"airFan",id:"other"}];
  const data={components:[a,b,fan,other],wires:[{from:{id:a.id,port:"p"},to:{id:fan.id,port:"signal"}}]};
  const can=CircuitEngine.connectionTargets(data,data.wires[0].to);
  assert(!can(b,"p") && !can(a,"p") && can(other,"signal") && !can(other,"n"),"不可合併兩個訊號來源或不同領域");
  assert(CircuitEngine.connectionTargets(data,data.wires[0].to,0)(b,"p"),"重接應排除原線");
});
test("live references resolve only design values and block cycles and wrong dimensions",()=>{
  const d={stopTime:10,parameters:{load:"100[kW]",supply:"7[degC]",ret:"12[degC]"},
    components:[{type:"waterMedium",id:"mediumW"},{type:"waterPump",id:"pump",m_flow_nominal:"@flow(load,abs(ret-supply),4184)"},
      {type:"waterProbe",id:"meter",m_flow_nominal:"@pump.m_flow_nominal"},
      {type:"constant",id:"command",k:2},{type:"waterSink",id:"ref"}],wires:[
        {from:{id:"command",port:"pin0"},to:{id:"pump",port:"pin2"}},
        {from:{id:"pump",port:"pin0"},to:{id:"ref",port:"p"}},
        {from:{id:"meter",port:"pin1"},to:{id:"pump",port:"pin0"}},
        {from:{id:"pump",port:"pin1"},to:{id:"meter",port:"pin0"}}]};
  const pump=d.components[1], meter=d.components[2], calc=()=>CircuitEngine.evaluateParameter(d,meter.m_flow_nominal);
  assert(Math.abs(calc()-100000/20920)<1e-10,"設計流量錯誤");
  d.parameters.ret="17[degC]";
  assert(Math.abs(calc()-100000/41840)<1e-10,"上游參數未連動");
  const literal=structuredClone(d);
  literal.components[1].m_flow_nominal=literal.components[2].m_flow_nominal=calc();
  for (const mode of [true,false]) assert(CircuitEngine.generate(d,mode)===CircuitEngine.generate(literal,mode),"關聯與直接輸入模型不一致");
  for (const invalid of ["@meter.m_flow_nominal","@pump.id","@unknown.value","@flow(load,0,4184)","@flow(supply,5,4184)",
      "@flow(load,5,-1)","@heat(1,5,4184)","@pump.constructor","@pump.startTemperature","@flow(load,5,4184);"]) {
    pump.m_flow_nominal=invalid;
    fails(()=>CircuitEngine.generate(d));
  }
});
test("custom pump topology follows disconnection, reconnection and nominal direction",()=>{
  const model={stopTime:10,components:[{type:"waterMedium",id:"w"},
    ...["alpha","beta"].map(id=>({type:"pressurePump",id,m_flow_nominal:2,dp_nominal:60000}))],wires:[]};
  const wire=(a,b)=>({from:{id:"alpha",port:"pin"+a},to:{id:"beta",port:"pin"+b}});
  const paths=()=>CircuitEngine.checkModel(model).flatMap(i=>i.paths||[]);
  assert(paths().length===2 && paths().every(line=>line.includes("未接")),"同介質不代表相連");
  model.wires=[wire(0,0),wire(1,1)];
  assert(paths().length===2 && paths().every(line=>line.includes("並聯支路") && line.includes("60 kPa")),"雙泵共用兩端應辨識並聯");
  model.wires.pop();
  assert(!paths().some(line=>line.includes("並聯")),"拆線後不可沿用舊拓撲");
  model.wires=[wire(1,0)];
  assert(paths().length===1 && paths()[0].includes("alpha → beta") && paths()[0].includes("120 kPa"),"串聯揚程錯誤");
  model.wires.push(wire(0,1));
  assert(paths().length===1 && paths()[0].includes("環路"),"反向接回不可判作並聯");
});
test("flow sides are isolated and branch flow checks use actual connector sets",()=>{
  const model={stopTime:10,components:[{type:"waterMedium",id:"w"},
    {type:"economizer",id:"hx",m1_flow_nominal:5,m2_flow_nominal:2},
    ...["a","b"].map(id=>({type:"waterProbe",id,m_flow_nominal:1}))],wires:[]};
  model.wires=["a","b"].map(id=>({from:{id:"hx",port:"pin1"},to:{id,port:"pin0"}}));
  const issues=CircuitEngine.checkModel(model), sides=issues.filter(i=>i.paths);
  assert(sides.length===2 && sides.some(i=>i.paths.join("").includes("hx〔第2側〕") && i.paths.length===1),"交換器兩側不可相通");
  assert(issues.some(i=>i.title.includes("核對支路流量")),"共用接點未檢查流量");
  model.components[1].m1_flow_nominal=2;
  assert(!CircuitEngine.checkModel(model).some(i=>i.title.includes("核對支路流量")),"流量已平衡");
});
test("ClosedLoop export contains the same event blocks as the web run", async () => {
  const data = CircuitEngine.createTutorial("ChillerPlant.Guideline36.ClosedLoop");
  data.parameters.requestDelay = "90[s]";
  const desktop = await CircuitEngine.executableModel(data);
  const web = await CircuitEngine.executableModel(data, true);
  const name = "model StudioChillerPlantGuideline36ClosedLoop\n";
  assert(desktop.startsWith(name) && web.includes(name), "模型名稱錯誤");
  const definitions = web.slice(0, web.indexOf(name));
  assert(definitions.includes("model Studio2 ") && desktop.startsWith(name + definitions), "匯出缺少相容類別");
  for (const code of [desktop,web]) {
    assert(code.includes("Studio2 chiPla(") && code.includes("requestDelay=90"), "相容模型遺失機房或自訂參數");
    assert(code.includes("pre(held)") && code.includes("edge(timeout)"), "缺少事件狀態");
  }
  const other = CircuitEngine.createTutorial("Boiler.System1");
  assert(await CircuitEngine.executableModel(other) === CircuitEngine.generate(other), "不應影響其他範例");
});
test("unequal parallel heaters use common headers, coincident peak and worst outage",()=>{
  const parts=[
    {id:"water",type:"waterMedium"},{id:"big",type:"heater",Q_flow_nominal:"size"},
    {id:"small",type:"heater",Q_flow_nominal:1000},{id:"meter",type:"waterProbe"},
    {id:"load",type:"radiator",Q_flow_nominal:2500}
  ];
  const edge=(id,a,other,b)=>({from:{id,port:"pin"+a},to:{id:other,port:"pin"+b}});
  const d={components:parts,parameters:{size:"2[kW]"},stopTime:10,wires:[
    edge("big",0,"small",0),edge("big",1,"meter",0),edge("meter",1,"small",1),edge("big",1,"load",0)
  ]};
  const check=r=>CircuitEngine.checkModel(d,r);
  const group=check().find(i=>i.title.includes("並聯"));
  assert(group && group.detail.includes("3 kW") && group.detail.includes("1 kW"),"未扣除最大單機");
  assert(check().some(i=>i.level==="warning" && i.detail.includes("不足 1.5 kW")),"未比較末端滿載與備援");
  const raw={names:["time","big.Q_flow","small.Q_flow","load.Q_flow"],timeIndex:0,
    columns:[[0,2,2,10],[0,2000,0,0],[0,0,1000,1000],[0,-2000,-2500,-2500]]};
  const curves=check(raw);
  const m=curves.find(i=>i.title.includes("供熱設備")).metrics;
  assert(m.peak===2 && m.total===3 && m.at===2 && m.average===1 && m.risk===1 && m.reserve===1,
    "事件前後或非等間隔時長錯誤 "+JSON.stringify(m));
  assert(curves.some(i=>i.title.includes("負載側") && i.metrics.peak===2.5 && i.metrics.risk===9),"末端負載應獨立分析");
  assert(curves.some(i=>i.detail.includes("時長未定") && i.metrics.reserveWindow.crossing===2),"稀疏取樣應提示時長不確定");
  raw.columns[3]=[0,-1000.08,-1000.08,-1000.08];
  assert(check(raw).some(i=>i.level==="info" && i.detail.includes("接近 N−1 可用上限") && i.metrics.risk>0),
    "微小差距應保留原始時長並提示餘裕");
  raw.columns[2]=[0,0,NaN,0];
  assert(check(raw).some(i=>i.title.includes("資料不足") && !i.metrics),"缺值不能當作停機");
  raw.columns[0][3]=9;
  assert(check(raw).some(i=>i.title.includes("時段不完整")),"不能忽略模擬提早終止");
  d.wires=[edge("big",1,"small",0),edge("small",1,"load",0)];
  assert(!check().some(i=>i.title.includes("並聯")),"串聯設備不得加總容量");
});
test("parallel pumps compare rated flow separately from heat capacity",()=>{
  const d={components:[{id:"w",type:"waterMedium"},...["a","b","c"].map((id,i)=>
    ({id,type:"waterPump",m_flow_nominal:i+1}))],wires:[],stopTime:10};
  for (const id of ["b","c"]) for (const port of ["pin0","pin1"])
    d.wires.push({from:{id:"a",port},to:{id,port}});
  const r={names:["time","a.m_flow","b.m_flow","c.m_flow"],timeIndex:0,columns:[[0,10],[1,0],[2,0],[0,3]]};
  const m=CircuitEngine.checkModel(d,r).find(i=>i.title.includes("泵浦")).metrics;
  assert(m.total===6 && m.reserve===3 && m.peak===3 && m.risk===0 && m.unit==="kg/s","流量備援計算錯誤");
  r.columns[3]=[-2,1];
  assert(CircuitEngine.checkModel(d,r).find(i=>i.title.includes("泵浦")).metrics.peak===1,"逆流不應算成額外供應");
  d.wires[0].to.port="pin1";d.wires[1].to.port="pin0";
  assert(CircuitEngine.checkModel(d,r).filter(i=>i.title.includes("泵浦")).length===2,"反向設備應分開");
});
test("component-specific labels and units distinguish shared Modelica identifiers",()=>{
  const entries=CircuitEngine.editableParameters;
  for (const [type,fields] of Object.entries(entries)) {
    for (const {field,label} of fields) {
      assert(label && label!==field,type+"."+field+" 缺少中文說明");
      if (field==="V") {
        const voltage=type==="grid";
        assert(CircuitEngine.inputSpec({type},field).unit===(voltage?"V":"m^3"),type+" 的 V 單位錯誤");
        assert(label.includes(voltage?"電網電壓":"容積"),type+" 的 V 名稱錯誤");
      }
      if (field==="T" && StudioParts.parts[type]?.medium)
        assert(label.includes(StudioParts.parts[type].medium==="water"?"水溫":"空氣溫度"),type+" 介質溫度錯誤");
      if (type!=="grid") assert(!label.includes("電網電壓"),type);
    }
  }
  for (const [type,key,text] of [["solarArray","A","光電板"],["flowOpening","A","開口"],
    ["windTurbine","h","輪轂"],["airColumn","h","空氣柱"],["requestThreshold","h","遲滯"],
    ["primaryPump","dp_nominal","額定壓差"],["heatStep","height","熱負載"]])
    assert(entries[type].find(s=>s.field===key).label.includes(text),type+"."+key);
});
test("registered flow-rated devices check all nominal sides without any example metadata",()=>{
  let checked=0;
  for (const [type,fields] of Object.entries(CircuitEngine.editableParameters)) {
    for (const {field} of fields.filter(f=>/^m(1|2|Chi|Con)?_flow_nominal$/.test(f.field))) {
      const data={components:[{id:"custom",type,[field]:0}],wires:[],stopTime:30};
      assert(CircuitEngine.checkModel(data).some(i=>i.id==="custom" && i.detail.includes(field) &&
        i.title.includes("額定流量")),type+"."+field);
      checked++;
    }
  }
  assert(checked>=20,"設備側別覆蓋不足");
});
test("custom equipment ratings use resolved defaults, units, circuit membership and actual component IDs",()=>{
  const source={id:"myHeat",type:"heater",Q_flow_nominal:"size",m_flow_nominal:"rate"};
  const load={id:"myRad",type:"radiator"};
  const data={stopTime:20,parameters:{size:"1[kW]",rate:"0.1[kg/s]"},
    components:[{type:"waterMedium",id:"water"},source,load],wires:[]};
  const warnings=()=>CircuitEngine.checkModel(data).filter(i=>i.level==="warning");
  assert(!warnings().length,"共用水介質不應跨迴路比較容量");
  data.wires.push({from:{id:source.id,port:"pin1"},to:{id:load.id,port:"pin0"}});
  assert(warnings().some(i=>i.id===source.id && i.detail.includes("myRad") && i.detail.includes("3 kW")),"未比較自建供暖迴路");
  data.parameters.size="3[kW]";
  assert(!warnings().length,"相等容量不應警告");
  load.T_b_nominal=333.15;
  assert(warnings().some(i=>i.id===load.id && i.title.includes("溫差")),"未偵測散熱器零溫差");
  data.parameters.rate="0.001[kg/s]";
  assert(warnings().some(i=>i.id===source.id && i.title.includes("溫差偏大")),"未偵測過小流量");
  data.parameters.size="3[kg/s]";
  assert(warnings().some(i=>i.detail.includes("核對參數單位")),"未檢查熱量單位");
});
test("ratings separate exchanger sides and skip branch comparisons",()=>{
  const pump={type:"waterPump",id:"pump",m_flow_nominal:2};
  const hx={type:"economizer",id:"ex",m1_flow_nominal:1,m2_flow_nominal:2};
  const wire={from:{id:"pump",port:"pin1"},to:{id:"ex",port:"pin2"}};
  const data={components:[pump,hx,{id:"water",type:"waterMedium"}],wires:[wire],stopTime:30};
  const mismatch=()=>CircuitEngine.checkModel(data).some(i=>i.title.includes("相差超過"));
  assert(!mismatch(),"不應跨側比較");
  wire.to.port="pin0";
  assert(mismatch(),"未檢查第一側");
  data.wires.push({from:wire.from,to:{id:"ex",port:"pin2"}});
  assert(!mismatch(),"分支不可逐一比較");
});
test("ratings flag invalid design inputs on edited examples without changing the model",()=>{
  for (const [key,type,field,value,title] of [
    ["SpaceCooling.System3","coolingCoil","waterFlow",0.01,"水側溫升"],
    ["Boiler.System7","boiler","Q_flow_nominal",500,"額定容量"],
    ["CDL.System5","waterProbe","m_flow_nominal",0,"額定流量"],
    ["SimpleHouse.SimpleHouse6","pressureFan","m_flow_nominal",1,"相差超過"],
    ["ChillerPlant.DataCenter.ContinuousTimeControl","towerData","TCooOut_nominal",280,"逼近溫差"],
    ["ChillerPlant.DataCenter.DiscreteTimeControl","towerData","Q_flow_nominal",-500000,"額定容量"],
    ["ChillerPlant.Guideline36.ClosedLoop","g36Plant","dTChi",0,"冰水溫差"]
  ]) {
    const model=CircuitEngine.createTutorial(key);
    model.components.find(p=>p.type===type)[field]=value;
    const snapshot=JSON.stringify(model), issues=CircuitEngine.checkModel(model);
    assert(issues.some(i=>i.level==="warning" && i.title.includes(title)),key+" "+JSON.stringify(issues));
    assert(snapshot===JSON.stringify(model),"不應改寫設計值");
  }
});
test("preflight distinguishes competing temperatures from conflicting signal outputs",()=>{
  const data={stopTime:10,components:["a","b"].map(id=>({id,type:"fixedTemperature",value:290})),
    wires:[{from:{id:"a",port:"p"},to:{id:"b",port:"p"}}]};
  assert(CircuitEngine.checkModel(data).some(i=>i.level==="warning" && i.title.includes("溫度來源")),"缺少熱傳約束提醒");
  data.components.forEach(p=>p.type="realConstant");
  assert(CircuitEngine.checkModel(data).some(i=>i.level==="error" && i.title.includes("多個來源")),"未偵測多重輸出");
  data.wires=[];
  assert(!CircuitEngine.checkModel(data).length,"未用的輸出可留空");
});
test("preflight aggregates missing ports and reports design assumptions",()=>{
  const model=CircuitEngine.createTutorial("ChillerPlant.Guideline36.ClosedLoop");
  const initial=CircuitEngine.checkModel(model);
  assert(initial.some(i=>i.level==="info" && i.detail.includes("742")),"缺少機房容量基準");
  model.wires=[];
  model.stopTime=0;
  const errors=CircuitEngine.checkModel(model).filter(i=>i.level==="error");
  assert(errors.filter(i=>i.port).length>2 && errors.some(i=>i.title.includes("時間")),"應一次列出時間及端口問題");
});
test("Guideline 36 preserves closed-loop equipment, request types and settings", () => {
  const data = CircuitEngine.createTutorial("ChillerPlant.Guideline36.ClosedLoop");
  const code = CircuitEngine.generate(data,true);
  assert(data.components.length===30 && data.wires.length===37,"機房迴路不完整");
  for (const token of ["StartTime=15638400, StopTime=15897600","TSupSet=291.15",
    "Buildings.Examples.ChillerPlant.Guideline36.BaseClasses.Guideline36 chiPla(mChi_flow_nominal=mWater_flow_nominal",
    "m_flow=0.7*mAir_flow_nominal","m_flow=0.3*mAir_flow_nominal","UA_nominal=UA_nominal",
    "delayTime=requestDelay","h=0.85","connect(chiWatResReq.y, chiPla.TChiWatSupResReq)",
    "connect(chiPlaReq.y, chiPla.chiPlaReq)"]) assert(code.includes(token),token);
  const wire = data.wires.pop();
  fails(()=>CircuitEngine.generate(data,true));
  data.wires.push({...wire,from:{id:"temDif",port:"pin1"}});
  fails(()=>CircuitEngine.generate(data));
  data.wires.pop();
  data.wires.push(wire);
  data.parameters.requestDelay="180[s]";
  assert(CircuitEngine.generate(data,true).includes("requestDelay=180"),"兩組延遲應共用取樣設定");
  data.components.find(p=>p.id==="conInt").k=2.5;
  fails(()=>CircuitEngine.generate(data,true));
  data.components.find(p=>p.id==="conInt").k=3;
  data.components.find(p=>p.id==="MediumW").mediumClass=CircuitEngine.waterMediumClasses[1];
  fails(()=>CircuitEngine.generate(data,true));
});
test("discrete plant uses the official sample period and signed steps", () => {
  const model = CircuitEngine.createTutorial("ChillerPlant.DataCenter.DiscreteTimeControl");
  const code = CircuitEngine.generate(model,true);
  assert(model.components.length===44 && model.wires.length===59,"缺少離散控制器或共用設備");
  for (const token of ["TrimAndRespond triAndRes(","samplePeriod=controlPeriod","controlPeriod=120",
    "yDec=-0.03","yInc=0.03","connect(triAndRes.y, linPieTwo.u)","StopTime=13651200"])
    assert(code.includes(token),token);
  model.parameters.controlPeriod="0[s]";
  fails(()=>CircuitEngine.generate(model,true));
  model.parameters.controlPeriod="60[s]";
  assert(CircuitEngine.generate(model,true).includes("controlPeriod=60"),"取樣週期未套用");
  model.components.find(p=>p.id==="triAndRes").yDec=0.1;
  fails(()=>CircuitEngine.generate(model,true));
});
test("renewable plant keeps separate AC and DC networks and shared weather", () => {
  const model = CircuitEngine.createTutorial("ChillerPlant.DataCenter.Renewables");
  const code = CircuitEngine.generate(model,true);
  assert(model.components.length===10 && model.wires.length===13,"供電系統不完整");
  for (const token of ["StartTime=0, StopTime=604800","batteryEnergy=7200000000","EMax=batteryEnergy",
    "connect(weaBus.winSpe, winTur.vWin)","connect(dataCenterContinuousTimeControl.weaBus, pv.weaBus)",
    "connect(bat.SOC, con.SOC)","connect(con.y, bat.P)","conversionFactor=VDC/VGrid"])
    assert(code.includes(token),token);
  model.parameters.VDC="400[V]";
  assert(CircuitEngine.evaluateParameter(model,"VDC/VGrid")===400/480,"轉換比未同步");
  const dc = model.wires.find(w=>w.from.id==="pv");
  dc.to = model.wires.find(w=>w.to.id==="gri").to;
  fails(()=>CircuitEngine.generate(model));
});
test("editable data center preserves both loops, energy meters and controller", () => {
  const data = CircuitEngine.createTutorial("ChillerPlant.DataCenter.ContinuousTimeControl");
  const code = CircuitEngine.generate(data,true);
  assert(data.components.length===44 && data.wires.length===59,"機房設備或連線不完整");
  for (const token of ["StartTime=13046400","StopTime=13651200","USA_CA_San.Francisco","weaBus.TWetBul",
    "connect(feedback.y, triAndRes.u)","connect(triAndRes.y, linPieTwo.u)","fan.P + pumCHW.P + pumCW.P + cooTow.PFan + chi.P",
    "Medium1 = MediumW, redeclare package Medium2 = MediumA","QRoo_flow=500000"])
    assert(code.includes(token),token);
  data.parameters.QRoo_flow="450[kW]";
  const results = CircuitEngine.parameterResults(data);
  assert(results.get("towerHeatFlow").number===-900000 && results.get("towerHeatFlow").unit==="W" &&
    results.get("coilUA").number===450000/(1005*15)*1006*5 && results.get("coilUA").unit==="W/K",
    "冷卻水塔與乾盤管參數應保留物理單位並隨機房負載更新");
  for (const [name,value] of [["mAir_flow_nominal",450000/(1005*15)],["mCHW_flow_nominal",900000/(4200*20)],["mCW_flow_nominal",900000/(4200*6)]]) {
    const row = results.get(name);
    assert(row.unit==="kg/s" && row.number===value,name+" 未隨機房熱負載更新");
  }
  const fan = data.components.find(p=>p.id==="fan");
  fan.id="supplyFan";
  for (const w of data.wires) for (const e of [w.from,w.to]) if (e.id==="fan") e.id=fan.id;
  const edited = CircuitEngine.generate(data,true);
  assert(edited.includes("supplyFan.P") && edited.includes("450"),"機房負載或風機改名沒有同步");
  data.wires.pop();
  fails(()=>CircuitEngine.generate(data,true));
});
function test(name, fn) { tests.push([name, fn]); }
function assert(condition, message) { if (!condition) throw new Error(message); }
function fails(fn) { try { fn(); } catch (error) { return; } throw new Error("預期輸入被拒絕"); }
test("tutorial component limits also apply to expressions and imported data", () => {
  const data = CircuitEngine.createTutorial("Boiler.System1");
  const cap = data.components.find(p => p.type === "heatCapacitor");
  cap.C = "V-V";
  fails(() => CircuitEngine.generate(data, true));
  cap.C = "2*V";
  CircuitEngine.generate(data, true);
  const table = data.components.find(p => p.type === "schedule");
  table.time2 = 30;
  fails(() => CircuitEngine.generate(data, true));
});

const csv = text => new TextEncoder().encode(text);
test("large event traces preserve both sides without increasing the cell budget", () => {
  const events = Array.from({length:5040},(_,i)=>i*120+",0\n"+i*120+",1\n").join("");
  const result = CircuitEngine.parseCsv(csv("time,y\n"+events));
  assert(result.columns[0].length===10080 && result.columns[0].at(-1)===604680 &&
    result.columns[1].at(-2)===0 && result.columns[1].at(-1)===1,"離散取樣事件遺失");
  fails(()=>CircuitEngine.parseCsv(csv("time\n"+"0\n".repeat(50001))));
  const header = ["time",...Array.from({length:1999},(_,i)=>"x"+i)].join(",");
  let rejected = false;
  try { CircuitEngine.parseCsv(csv(header+"\n"+"0\n".repeat(10001))); }
  catch (error) { rejected = error.message.includes("2,000 萬"); }
  assert(rejected,"應在建立欄位前檢查總資料量");
});

test("HVAC equipment examples retain the official periods, connections and editable operating points",()=>{
  const cases=[
    ["McQuiston.Example3_8",0,60,13,13,"SHF",0.75,"connect(moisture.y, room.mWat_flow)"],
    ["McQuiston.Example3_7",0,60,26,36,"TDry2","310[K]","connect(inlet2.ports[1], mix.ports[2])"],
    ["McQuiston.Example3_6",0,60,16,18,"TSteam","375[K]","connect(steamHeat.y, injection.Q_flow)"],
    ["McQuiston.Example3_5",0,60,24,30,"phiLeave",0.7,"connect(inlet.ports[1], volume.ports[1])"],
    ["McQuiston.Example3_4",0,60,7,5,"phiIn",0.6,"connect(inlet.ports[1], heater.port_a)"],
    ["HeatExchangers.PlateHeatExchangerEffectivenessNTUPControl",0,3600,10,9,"T_a1_nominal","335[K]","connect(P.y, val.y)"],
    ["Storage.Stratified",0,10800,18,21,"tankVolume","4[m^3]","connect(tanEnh.port_b, HOut_flow1.port_a)"],
    ["HeatExchangers.WetCoilCounterFlowMassFlow",0,3600,15,13,"phiIn",0.7,"connect(hex.port_b2, senRelHum.port_a)"],
    ["DualFanDualDuct.ClosedLoop",0,172800,71,129,"VRooCor",2700,"connect(fanSupCol.port_b, cooCoi.port_a2)"],
    ["Multizone.NaturalVentilation",0,7200,9,8,"openingArea","0.2[m^2]","connect(volA.ports[2], colRooTop.port_b)"],
    ["VAVCO2.VAVSystemCTControl",0,172800,19,23,"staticSet","125[Pa]","connect(roo.p_rel, conSupFan.u_m)"],
    ["HydronicConfigurations.InjectionTwoWayVariable",0,86400,30,46,"dpPrimary","12000[Pa]","connect(pum.port_b, T1Sup.port_a)"],
    ["Movers.StaticReset",0,3600,26,36,"rampTime","3200[s]","connect(pDucSta3.p_rel, gai3.u)"],
    ["HeatExchangers.WetCoilCounterFlowPControl",0,3600,17,16,"phiIn",0.65,"connect(con.y, val.y)"],
    ["Chillers.ElectricEIR",0,14400,13,11,"cycleTime","3600[s]","connect(chi.on, greaterThreshold.y)"],
    ["Movers.PumpsParallel",0,300,11,11,"tStop","120[s]","connect(const1.y, floMac1.y)"],
    ["CoolingTowers.YorkCalc",15552000,15638400,17,18,"TLeaving","295[K]","connect(tow.TLvg, conFan.u_m)"],
    ["DXSystems.SpaceCooling",15811200,16416000,31,48,"COPDesign",3.5,"connect(mulSpeCon.stage, mulStaDX.stage)"]
  ];
  for (const [key,start,stop,n,m,param,value,connection] of cases) {
    const data=CircuitEngine.createTutorial(key), code=CircuitEngine.generate(data,true);
    if (key.startsWith("McQuiston.")) {
      assert(!/\n\s+(model|block|function|class)\s/.test(code),key+" 不可定義本地元件");
      for(const part of data.components.filter(p=>p.type!=="medium"))
        assert(/^(Buildings|Modelica)\./.test(StudioParts.parts[part.type].className),part.id+" 不是官方元件");
    }
    assert(CircuitEngine.tutorials.get(key).startTime===start && data.stopTime===stop,key+" 實驗時程不符");
    assert(data.components.length===n && data.wires.length===m && (code.match(/connect\(/g)||[]).length===m &&
      code.includes(connection),key+" 元件或接線不符");
    data.parameters[param]=value;
    assert(CircuitEngine.generate(data,true)!==code && CircuitEngine.generate(CircuitEngine.createTutorial(key),true)===code,
      key+" 參數變更或重新載入失敗");
  }
});
test("CO₂ suite uses the original medium and forward duct laws for custom web models",async()=>{
  const data=CircuitEngine.createTutorial("VAVCO2.VAVSystemCTControl");
  delete data.tutorial;
  const native="Buildings.Examples.VAVCO2.BaseClasses.Suite ";
  const code=CircuitEngine.generate(data,true);
  assert(code.includes('extraPropertiesNames={"CO2"}') && code.includes(native+"roo("),"CO₂ 介質或桌面版模型遺失");
  const web=await CircuitEngine.executableModel(data,true);
  assert(web.includes("basicFlowFunction_dp(") && web.includes("basicFlowFunction_m_flow(") &&
    web.endsWith(code.replaceAll(native,"StudioVAVSuite ")),"網頁版風管求解或控制方程式不符");
});
test("DX stage data are structural parameters and follow renamed coils",()=>{
  const data=CircuitEngine.createTutorial("DXSystems.SpaceCooling");
  data.components.find(p=>p.id==="mulStaDX").id="coil";
  for(const w of data.wires) for(const end of [w.from,w.to]) if(end.id==="mulStaDX") end.id="coil";
  data.parameters.coil_data=1;
  const code=CircuitEngine.generate(data,true);
  assert(code.includes("DXCoil coil_data_(nSta=2") && code.includes("datCoi=coil_data_") &&
    (code.match(/Data.Generic.DXCoil /g)||[]).length===3,"多段式性能資料命名衝突");
});
test("VAV systems retain official experiments, wiring and editable design data",()=>{
  for (const [key,stop,parts,wires,parameter,value] of [
    ["SingleZone.VAV.Examples.Guideline36",864000,24,41,"mAir","0.9[kg/s]"],
    ["VAVReheat.ASHRAE2006",172800,11,19,"ACHSou",8],
    ["VAVReheat.Guideline36",172800,11,19,"ACHSou",8]
  ]) {
    const data=CircuitEngine.createTutorial(key), code=CircuitEngine.generate(data,true);
    assert(data.stopTime===stop && data.components.length===parts && data.wires.length===wires &&
      (code.match(/connect\(/g)||[]).length===wires,key+" 模擬時間或接線不符");
    data.parameters[parameter]=value;
    assert(CircuitEngine.generate(data,true)!==code,key+" 設計值未更新");
    if (key.startsWith("VAVReheat")) {
      assert(code.includes("BaseClasses."+key.split(".")[1]+" hvac(") &&
        code.includes("(ACHSou)*flo.VRooSou") && code.includes("flo.AFloCor"),key+" 分區資料不符");
    } else assert(code.includes("ChillerDXHeatingEconomizer hvac(") &&
      code.includes("SingleZone.VAV.Controller con(") && code.includes("occupancy={occStart,occEnd}") && data.parameters.occStart==="28800[s]" && data.parameters.occEnd==="64800[s]","單區控制或時段不符");
  }
});
test("FourPipe web pressure law keeps the original controller, settings, wiring and desktop export",async()=>{
  const data=CircuitEngine.createTutorial("FanCoils.FourPipe");
  data.components.find(p=>p.id==="fanCoiUni3").dpAir_nominal=145;
  const native="Buildings.Fluid.ZoneEquipment.FourPipe ";
  const desktop=await CircuitEngine.executableModel(data);
  assert(desktop===CircuitEngine.generate(data) && desktop.split(native).length===4,"桌面匯出應保留官方元件");
  const web=await CircuitEngine.executableModel(data,true);
  assert(web.includes("basicFlowFunction_m_flow(") && !web.includes("basicFlowFunction_dp(") &&
    web.includes("AirPath totResAir(") && web.includes("WaterValve valCHW(") && web.includes("WaterValve valHW("),
    "風阻與水閥必須保留由質量流率求壓差的方向");
  assert(web.endsWith(CircuitEngine.generate(data,true).replaceAll(native,"StudioFourPipe ")) &&
    web.includes("dpAir_nominal=145"),"不得改動使用者參數、控制器或接線");
  delete data.tutorial;
  assert((await CircuitEngine.executableModel(data,true)).includes("StudioFourPipe fanCoiUni3("),"自建模型也需套用");
});
test("FanCoils.FourPipe preserves the three zones, heating types, schedule and independent water circuits",()=>{
  const data=CircuitEngine.createTutorial("FanCoils.FourPipe");
  const part=id=>data.components.find(p=>p.id===id);
  const code=CircuitEngine.generate(data,true);
  assert(data.stopTime===86400 && data.components.length===39 && data.wires.length===85 &&
    (code.match(/Buildings\.ThermalZones\.Detailed\.MixedAir /g)||[]).length===3,"熱區或接線不完整");
  assert(code.includes("x=0.025,k=0.16,c=830,d=784,nStaRef=2") &&
    code.includes("occupancy={21600,68400}") && code.includes("4.75*kInt"),"內牆或熱得設定錯誤");
  for (const [i,mode] of ["None","WaterBased","Electric"].entries()) {
    const line=code.split("\n").find(row=>row.includes(" fanCoiUni"+(i+1)+"("));
    assert(line.includes("HeatingCoil."+mode),"加熱盤管種類不符");
  }
  const heat=part("fanCoiUni2");
  data.components.push({...part("MediumW"),id:"HeatingWater"});
  part("souHea").mediumId="HeatingWater";
  const bindings=CircuitEngine.resolveMedia(data).get(heat.id);
  assert(bindings.medium1Id==="MediumA" && bindings.medium2Id==="MediumW" && bindings.medium3Id==="HeatingWater" &&
    CircuitEngine.generate(data,true).includes("redeclare package MediumHW = HeatingWater"),"熱水側不得改變冰水或空氣介質");
  const area=CircuitEngine.evaluateParameter(data,"AFlo");
  data.parameters.wSid="7[m]";
  assert(CircuitEngine.evaluateParameter(data,"AFlo")>area,"房間尺寸未連動");
  heat.mAir_flow_nominal=0;
  fails(()=>CircuitEngine.generate(data,true));
});

test("tutorial imports validate class, parameters and absolute experiment times", () => {
  const key = "SpaceCooling.System3", spec = CircuitEngine.tutorials.get(key);
  const data = CircuitEngine.createTutorial(key);
  const code = CircuitEngine.generate(data, true);
  assert(code.includes("StartTime=15552000, StopTime=15638400") && !code.includes("[K]"),
    "時間區間和 SI 參數應可直接交給 OpenModelica");
  fails(() => CircuitEngine.generate({...data, tutorial:"SpaceCooling.System3; end Studio"}));
  fails(() => CircuitEngine.generate({...data, stopTime:spec.startTime}));
  fails(() => CircuitEngine.generate({...data, stopTime:spec.startTime+1000001}));
  fails(() => CircuitEngine.generate({...data, parameters:{}}));
  fails(() => CircuitEngine.generate({...data, components:[{type:"realConstant",id:"input1",value:1}]}));
  for (const [key, tolerance] of [["Boiler.System2",1e-8],["Boiler.System4",1e-8],["CDL.System5",1e-9],["CDL.System6",1e-9],["SimpleHouse.SimpleHouse3",1e-9],["SimpleHouse.SimpleHouse4",1e-9],["SimpleHouse.SimpleHouse6",1e-9]]) {
    const code = CircuitEngine.generate(CircuitEngine.createTutorial(key), true);
    assert(code.includes("Tolerance=" + tolerance + ")"), key + " 的啟停容差錯誤");
  }
  const house = CircuitEngine.tutorials.get("SimpleHouse.SimpleHouse6");
  const values = CircuitEngine.parameterResults(CircuitEngine.createTutorial(house.key));
  assert(values.get("AWin").number === 6 && values.get("mAir_flow_nominal").number === 0.1,
    "SimpleHouse6 應覆寫窗面積與空氣流率");
});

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
test("unit expressions produce SI values and plain Modelica", () => {
  const data = {components:[], wires:[], stopTime:1, parameters:{
    Tamp:"10[K]", Cp:"0.5[J/kg/K]", htc:"10[W/m^2/K]", rho:"2300[kg/m^3]", k:"0.1[W/(m*K)]",
    length:"50[cm]", area:"length*2[m]", heat:"htc*area*Tamp", power:"1[kW]+100[W]",
    cold:"-10[degC]", temp:"24[°C]", massRate:"3600[kg/h]", small:"1[m^-1]"
  }};
  const results = CircuitEngine.parameterResults(data);
  for (const [key, number, unit] of [
    ["Tamp",10,"K"], ["Cp",0.5,"J/(kg·K)"], ["htc",10,"W/(m²·K)"], ["rho",2300,"kg/m³"],
    ["k",0.1,"W/(m·K)"], ["area",1,"m²"], ["heat",100,"W"], ["power",1100,"W"],
    ["cold",263.15,"K"], ["temp",297.15,"K"], ["massRate",1,"kg/s"], ["small",1,"1/m"]
  ]) {
    const row = results.get(key);
    assert(row.number === number && row.unit === unit, key + " 單位或換算錯誤 " + JSON.stringify(row));
  }
  const code = CircuitEngine.generate(data);
  assert(!code.includes("[") && code.includes("power=1000+100;") && code.includes("heat=htc*area*Tamp;"),
    "單位不可直接輸出至 Modelica");
  for (const bad of ["10[badUnit]", "10[]", "2[W/(m*K]", "1[m]+2[s]", "1[kg][m]", "1[W];", "2[kW"] )
    fails(() => CircuitEngine.generate({...data, parameters:{x:bad}}));
});

test("validates connections", () => {
  fails(() => CircuitEngine.generate({components: [{id:"TOut", type:"fixedTemperature", value:263.15}],
    wires: [], stopTime:1}, true));
  fails(() => CircuitEngine.generate({components: [{id:"old", type:"resistor", value:100}],
    wires: [], stopTime:1}));
});
test("rejects reserved Modelica identifiers", () => {
  for (const id of ["model", "end", "true", "parameter"]) {
    fails(() => CircuitEngine.generate({components:[{id, type:"fixedHeatFlow", value:1}], wires:[], stopTime:1}));
  }
});
test("validates and emits numeric expressions and model parameter references", () => {
  const model = {components:[
    {id:"MediumA",type:"medium",pDefault:101325,tDefault:293.15,xWater:"humidity"},
    {id:"vol",type:"mixingVolume",value:180,mFlow:0.65},
    {id:"heat",type:"fixedHeatFlow",value:1000},
    {id:"con",type:"thermalConductor",value:"10000/30"},
    {id:"sensor",type:"temperatureSensor",value:"mA_flow_nominal"},
    {id:"hex",type:"heatRecovery",value:"mA_flow_nominal",effectiveness:"eps"}
  ],wires:[],stopTime:1,parameters:{humidity:0.01,eps:"4/5"}};
  const code = CircuitEngine.generate(model);
  assert(code.includes("parameter Real eps=4/5;") && code.includes("con(G=10000/30)") &&
    code.includes("m_flow_nominal=mA_flow_nominal") && code.includes("eps=eps") &&
    code.includes("X_default={humidity, 1-(humidity)}"), "表達式或模型參數遺失");
  assert(CircuitEngine.evaluateParameter(model, "-2^2 + 2^3") === 4, "運算優先順序錯誤");
  for (const expression of ["unknown", "1/0", "1; end injected", "1 +", "system.x", "eps(1)", "2*-1", "2^3^2"]) {
    model.components[3].value = expression;
    fails(() => CircuitEngine.generate(model));
  }
  model.components[3].value = 1;
  model.components[1].mFlow = "mA_flow_nominal";
  fails(() => CircuitEngine.generate(model));
  model.components[1].mFlow = 0.65;
  model.parameters.eps = "other";
  model.parameters.other = "eps";
  fails(() => CircuitEngine.generate(model));
  model.parameters = {vol:1};
  fails(() => CircuitEngine.generate(model));
});
test("supports an explicit room heat gain parameter without changing the source value", () => {
  const heat = {id:"preHea",type:"fixedHeatFlow",value:1000};
  const model = {components:[
    {id:"air",type:"medium",pDefault:101325,tDefault:293.15,xWater:0.01},
    {id:"room",type:"mixingVolume",value:180}, heat
  ],wires:[],stopTime:1};
  assert(CircuitEngine.generate(model).includes("preHea(Q_flow=QRooInt_flow)") &&
    CircuitEngine.generate(model).includes("QRooInt_flow=1000"), "既有自動熱增益參數應保持不變");
  model.parameters = {QRooInt_flow:"500+1000"};
  let code = CircuitEngine.generate(model);
  assert(code.includes("parameter Real QRooInt_flow=500+1000;") &&
    !code.includes("HeatFlowRate QRooInt_flow=") && code.includes("preHea(Q_flow=1000)"),
    "明確定義的參數不得覆寫元件未綁定的值或重複宣告");
  heat.value = "QRooInt_flow";
  code = CircuitEngine.generate(model);
  assert(code.includes("preHea(Q_flow=QRooInt_flow)") &&
    CircuitEngine.evaluateParameter(model, heat.value) === 1500, "熱源未綁定明確定義的參數");
  model.parameters.QRooInt_flow = "QRooInt_flow";
  fails(() => CircuitEngine.generate(model));
  delete model.parameters;
  fails(() => CircuitEngine.generate(model));
});
test("supports an explicit nominal air flow parameter without overriding an unbound room", () => {
  const room = {id:"room",type:"mixingVolume",value:180,mFlow:0.6};
  const model = {components:[
    {id:"air",type:"medium",pDefault:101325,tDefault:293.15,xWater:0.01}, room,
    {id:"setpoint",type:"realConstant",value:0.6}
  ],wires:[],stopTime:1};
  assert(CircuitEngine.generate(model).includes("MassFlowRate mA_flow_nominal=0.6"),
    "原有自動額定流率應保持不變");
  model.parameters = {mA_flow_nominal:"0.3*2"};
  let code = CircuitEngine.generate(model);
  assert(code.includes("parameter Real mA_flow_nominal=0.3*2;") &&
    !code.includes("MassFlowRate mA_flow_nominal=") && code.includes("m_flow_nominal=0.6,"),
    "明確定義的參數不得覆寫尚未綁定的房間流率或重複宣告");
  delete room.mFlow;
  assert(CircuitEngine.generate(model).includes("m_flow_nominal=V*1.2*6/3600,"),
    "留空時房間流率仍應依體積計算");
  room.mFlow = "mA_flow_nominal";
  model.components[2].value = "mA_flow_nominal";
  code = CircuitEngine.generate(model);
  assert(code.includes("m_flow_nominal=mA_flow_nominal,") &&
    code.includes("setpoint(k=mA_flow_nominal)"), "房間與控制訊號未綁定額定流率");
  model.parameters.mA_flow_nominal = -1;
  fails(() => CircuitEngine.generate(model));
  model.parameters.mA_flow_nominal = "mA_flow_nominal";
  fails(() => CircuitEngine.generate(model));
  delete model.parameters;
  fails(() => CircuitEngine.generate(model));
});
test("supports an explicit room volume without changing unbound volume or derived flow", () => {
  const room = {id:"room",type:"mixingVolume",value:180};
  const model = {components:[
    {id:"air",type:"medium",pDefault:101325,tDefault:293.15,xWater:0.01}, room
  ],wires:[],stopTime:1};
  assert(CircuitEngine.generate(model).includes("Volume V=180") &&
    CircuitEngine.generate(model).includes("mA_flow_nominal=V*1.2*6/3600"), "既有預設應保持不變");
  model.parameters = {V:200};
  let code = CircuitEngine.generate(model);
  assert(code.includes("parameter Real V=200;") && !code.includes("Volume V=") &&
    code.includes("mA_flow_nominal=180*1.2*6/3600") && code.includes("V=180,") &&
    CircuitEngine.componentAnnotation(model, room) === "V=180" &&
    Math.abs(CircuitEngine.evaluateParameter(model, "mA_flow_nominal") - 0.36) < 1e-12,
    "明確參數不得改變尚未綁定的房間體積或推導流率");
  room.value = "V";
  code = CircuitEngine.generate(model);
  assert(code.includes("mA_flow_nominal=(V)*1.2*6/3600") && code.includes("V=V,") &&
    CircuitEngine.componentAnnotation(model, room) === "V=V" &&
    Math.abs(CircuitEngine.evaluateParameter(model, "mA_flow_nominal") - 0.4) < 1e-12,
    "綁定的房間體積及推導流率不正確");
  model.parameters.mA_flow_nominal = 0.8;
  assert(CircuitEngine.generate(model).includes("m_flow_nominal=(V)*1.2*6/3600,"),
    "未綁定的房間流率仍應依房間體積推導");
  model.parameters.V = -1;
  fails(() => CircuitEngine.generate(model));
  model.parameters.V = "V";
  fails(() => CircuitEngine.generate(model));
  delete model.parameters;
  fails(() => CircuitEngine.generate(model));
});
test("evaluates supported scalar Modelica functions and constants safely", () => {
  const model = {components:[{id:"heat",type:"fixedHeatFlow",value:"max(abs(-4), sqrt(9))+sin(Modelica.Constants.pi/2)"}],
    wires:[],stopTime:1,parameters:{offset:"log(Modelica.Constants.e)"}};
  assert(CircuitEngine.generate(model).includes("Q_flow=max(abs(-4), sqrt(9))+sin(Modelica.Constants.pi/2)") &&
    CircuitEngine.evaluateParameter(model, "max(offset, atan2(0, 1))+min(2, 3)") === 3,
    "函式、標準常數或巢狀參數計算不正確");
  for (const expression of ["sqrt(-1)", "log(0)", "min(1/0, 2)", "1/(1/0)",
    "sin()", "min(1)", "max(1,2,3)", "sin(1,)", "sqrt(1); end injected",
    "unknown(1)", "Modelica.Constants.small", "Modelica.Math.sin(1)"]) {
    model.components[0].value = expression;
    fails(() => CircuitEngine.generate(model));
  }
  model.components[0].value = "sin(1)";
  model.parameters = {sin:1};
  fails(() => CircuitEngine.generate(model));
  model.parameters = {Modelica:1};
  model.components[0].value = "Modelica.Constants.pi";
  fails(() => CircuitEngine.generate(model));
});
test("generates editable nominal and initialization settings and rejects invalid values", () => {
  const model = {components:[
    {id:"air",type:"medium",pDefault:101325,tDefault:293.15,xWater:0.01},
    {id:"room",type:"mixingVolume",value:180,mSenFac:4,energyDynamics:"SteadyStateInitial"},
    {id:"hex",type:"heatRecovery",value:0.65,effectiveness:0.8,secondAirFlow:0.7,dp1:300,dp2:100}
  ],wires:[],stopTime:1};
  const code = CircuitEngine.generate(model);
  assert(code.includes("energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyStateInitial") &&
    code.includes("mSenFac=4") && code.includes("m2_flow_nominal=0.7, dp1_nominal=300, dp2_nominal=100"),
    "可編輯設定未產生");
  assert(!code.includes("T_start=") && !code.includes("p_start="), "未指定時應使用介質預設");
  Object.assign(model.components[1], {startTemperature:"273.15+25", startPressure:101000});
  const initialized = CircuitEngine.generate(JSON.parse(JSON.stringify(model)));
  assert(initialized.includes("T_start=273.15+25, p_start=101000"), "初始條件或 JSON 往返遺失");
  model.components[1].startTemperature = "0/0";
  fails(() => CircuitEngine.generate(model));
  delete model.components[1].startTemperature;
  model.components[1].startPressure = -1;
  fails(() => CircuitEngine.generate(model));
  delete model.components[1].startPressure;
  model.components[1].energyDynamics = "bad); injected";
  fails(() => CircuitEngine.generate(model));
  model.components[1].energyDynamics = "FixedInitial";
  model.components[2].dp1 = -1;
  fails(() => CircuitEngine.generate(model));
});
test("weather reader settings preserve defaults and safely configure data sources and resource paths", () => {
  const part = {id:"weather",type:"weatherReader",value:303.15};
  const model = {components:[part],wires:[],stopTime:1};
  const original = CircuitEngine.generate(model);
  assert(original.includes("pAtmSou=Buildings.BoundaryConditions.Types.DataSource.Parameter") &&
    original.includes(CircuitEngine.defaultWeatherFile) && !original.includes(", pAtm="), "舊模型預設應保持不變");
  Object.assign(part, {pressureSource:"File",dryBulbSource:"File",atmosphericPressure:"100000+1000",
    weatherFile:"modelica://Buildings/Resources/weatherdata/DRYCOLD.mos"});
  const code = CircuitEngine.generate(model);
  assert(code.includes("pAtmSou=Buildings.BoundaryConditions.Types.DataSource.File") &&
    code.includes("TDryBulSou=Buildings.BoundaryConditions.Types.DataSource.File") &&
    code.includes("pAtm=100000+1000") && code.includes(part.weatherFile), "氣象設定未產生");
  for (const file of ['modelica://Buildings/Resources/weatherdata/../bad.mos',
    'modelica://Buildings/Resources/weatherdata/a"); injected("x.mos', 'https://example.com/a.mos', 42]) {
    part.weatherFile = file;
    fails(() => CircuitEngine.generate(model));
  }
  delete part.weatherFile;
  part.dryBulbSource = "Invalid";
  fails(() => CircuitEngine.generate(model));
  part.dryBulbSource = "Parameter";
  part.atmosphericPressure = 0;
  fails(() => CircuitEngine.generate(model));
});
test("weather input sources expose conditional ports and require signal connections", () => {
  const reader = {id:"weather",type:"weatherReader",value:303.15,pressureSource:"Input",dryBulbSource:"Input"};
  const model = {components:[reader,{id:"pressure",type:"realConstant",value:101325},
    {id:"temperature",type:"realConstant",value:295}],wires:[
      {from:{id:"pressure",port:"p"},to:{id:"weather",port:"pressure"}},
      {from:{id:"temperature",port:"p"},to:{id:"weather",port:"temperature"}}
    ],stopTime:1};
  const code = CircuitEngine.generate(model, true);
  assert(code.includes("DataSource.Input") && code.includes("connect(pressure.y, weather.pAtm_in)") &&
    code.includes("connect(temperature.y, weather.TDryBul_in)"), "氣象來源條件端口未產生");
  model.wires.pop();
  fails(() => CircuitEngine.generate(model, true));
  reader.pressureSource = "Parameter";
  fails(() => CircuitEngine.generate(model));
});
test("resolves exchanger sides independently and rejects incompatible medium bindings", () => {
  const air = {id:"AirA",type:"medium",pDefault:101325,tDefault:293.15,xWater:0.01};
  const hex = {id:"hex",type:"heatRecovery",value:1,effectiveness:0.8,medium2Id:"AirB"};
  const sensor = {id:"sensor",type:"temperatureSensor",value:1};
  const model = {components:[air,{...air,id:"AirB"},{type:"waterMedium",id:"water"},hex,sensor],
    wires:[{from:{id:"sensor",port:"p"},to:{id:"hex",port:"fluid2"}}],stopTime:1};
  const code = CircuitEngine.generate(JSON.parse(JSON.stringify(model)));
  assert(code.includes("Medium1 = AirA, redeclare package Medium2 = AirB") &&
    code.includes("Medium = AirB"), "第 2 側應獨立設定並傳遞至感測器");
  for (const id of ["AirA","water","unknown",null]) {
    sensor.mediumId = id;
    fails(() => CircuitEngine.generate(model));
  }
  sensor.mediumId = "AirA";
  model.wires = [];
  assert(CircuitEngine.generate(model).includes("Medium = AirA"), "斷線後應可指定不同介質");
  sensor.medium2Id = "AirB";
  fails(() => CircuitEngine.generate(model));
});

test("water medium selection is propagated and rejects unrecognized classes", () => {
  const medium = {id:"water",type:"waterMedium"};
  const model = {components:[medium,{id:"sink",type:"waterSink"}],wires:[],stopTime:1};
  assert(CircuitEngine.generate(model).includes("package water = Buildings.Media.Water"), "預設水介質應保持不變");
  medium.mediumClass = "Buildings.Media.Specialized.Water.TemperatureDependentDensity";
  const code = CircuitEngine.generate(model);
  assert(code.includes(`package water = ${medium.mediumClass}`) &&
    code.includes("redeclare package Medium = water"), "水介質選項未套用到水側元件");
  medium.mediumClass = "Buildings.Media.Water; end injected";
  fails(() => CircuitEngine.generate(model));
});
test("water source switches between a connected flow input and a fixed flow", () => {
  const source = {id:"source",type:"waterSource",value:285.15};
  const model = {components:[{id:"water",type:"waterMedium"},source,
    {id:"setpoint",type:"realConstant",value:0.5}],wires:[
      {from:{id:"setpoint",port:"p"},to:{id:"source",port:"n"}}
    ],stopTime:1};
  assert(CircuitEngine.generate(model).includes("use_m_flow_in=true, T=285.15"), "水源預設應維持訊號輸入");
  source.useMassFlowInput = false;
  fails(() => CircuitEngine.generate(model));
  model.wires = [];
  source.massFlow = "1/2";
  assert(!CircuitEngine.ports(source).includes("n") &&
    CircuitEngine.generate(model).includes("use_m_flow_in=false, m_flow=1/2"),
    "固定流量模式不應保留條件輸入端口");
  source.useMassFlowInput = "false";
  fails(() => CircuitEngine.generate(model));
});
test("fluid boundaries expose indexed ports matching their configurable array sizes", () => {
  const outside = {id:"outside",type:"outside",nPorts:3};
  const source = {id:"source",type:"waterSource",value:285.15,nPorts:2};
  const sink = {id:"sink",type:"waterSink",nPorts:3};
  const model = {components:[
    {id:"air",type:"medium",pDefault:101325,tDefault:293.15,xWater:0.01},
    {id:"water",type:"waterMedium"},outside,source,sink
  ],wires:[{from:{id:"source",port:"fluid2"},to:{id:"sink",port:"fluid3"}}],stopTime:1};
  const code = CircuitEngine.generate(model);
  assert(CircuitEngine.ports(outside).includes("fluid3") &&
    code.includes("Outside outside(nPorts=3") && code.includes("MassFlowSource_T source(nPorts=2") &&
    code.includes("Boundary_pT sink(nPorts=3") && code.includes("connect(source.ports[2], sink.ports[3])"),
    "邊界端口索引或數量不一致");
  sink.nPorts = 2;
  fails(() => CircuitEngine.generate(model));
  source.nPorts = 4;
  fails(() => CircuitEngine.generate(model));
  delete source.nPorts;
  delete sink.nPorts;
  model.wires = [];
  assert(CircuitEngine.generate(model).includes("Boundary_pT sink(nPorts=1"), "未指定端口數的舊模型應保留預設");
  for (const boundary of [outside, source, sink]) boundary.nPorts = 0;
  const restored = JSON.parse(JSON.stringify(model));
  const zeroCode = CircuitEngine.generate(restored);
  assert(zeroCode.includes("Outside outside(nPorts=0") &&
    zeroCode.includes("MassFlowSource_T source(nPorts=0") &&
    zeroCode.includes("Boundary_pT sink(nPorts=0") &&
    !CircuitEngine.ports(restored.components[2]).includes("p") &&
    !CircuitEngine.ports(restored.components[3]).includes("p") &&
    !CircuitEngine.ports(restored.components[4]).includes("p"),
    "零端口及 JSON 往返應保留邊界設定");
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
test("shares inherited volume defaults without shadowing user names", () => {
  const model = {components: [
    {id:"MediumA",type:"medium",pDefault:101325,tDefault:293.15,xWater:0.01},
    {id:"StudioMixingVolume",type:"mixingVolume",value:180},
    {id:"room2",type:"mixingVolume",value:100}
  ], parameters:{StudioMixingVolume_:42}, wires:[], stopTime:10800};
  const code = CircuitEngine.generate(model);
  assert(code.split("extends Buildings.Fluid.MixingVolumes.MixingVolume(").length === 2 &&
    code.includes("hOut_internal(nominal=Medium.h_default)") &&
    code.includes("StudioMixingVolume__ StudioMixingVolume(") &&
    code.includes("StudioMixingVolume__ room2("), "衍生類別應共用並避開元件及參數名稱");
});
test("only default dynamic water pumps share the medium enthalpy guess", () => {
  for (const [key,options] of Object.entries({...pumpScenarios, pressure:{startPressure:250000}})) {
    const model = pumpScenario(options);
    for (const simulate of [false,true]) {
      const code = CircuitEngine.generate(model,simulate);
      const optimized = key === "defaultWater";
      assert(code.includes("StudioFlowControlled_m_flow pump(") === optimized, key);
      for (const side of ["a","b"]) {
        assert(code.includes("port_" + side + "(h_outflow(start=Medium.h_default))") === optimized,
          key + " " + side);
      }
      if (options.startTemperature) assert(code.includes("T_start=" + options.startTemperature), key);
      if (options.startPressure) assert(code.includes("p_start=" + options.startPressure), key);
      if (options.reverse === false) assert(code.includes("allowFlowReversal=false"), key);
    }
  }
  const model = pumpScenario({});
  model.components[3].startTemperature = "initialT";
  model.parameters = {initialT:303.15};
  const code = CircuitEngine.generate(model,true);
  assert(code.includes("T_start=initialT") && !code.includes("StudioFlowControlled_m_flow pump("),
    "自訂初始溫度需保留原始比焓設定");
  model.components[3].startTemperature = -1;
  fails(() => CircuitEngine.generate(model));
});
test("resolves pump eligibility separately for each circuit and excludes preset pumps", () => {
  const model = pumpScenario({});
  model.components[1].mediumId = "MediumW";
  model.components.push(
    {id:"alternate",type:"waterMedium",mediumClass:CircuitEngine.waterMediumClasses[1]},
    {id:"other",type:"waterPump",mediumId:"alternate"},
    {id:"preset",type:"presetPump",mediumId:"MediumW"},
    {id:"hot",type:"waterPump",mediumId:"MediumW",startTemperature:310},
    {id:"second",type:"waterPump",mediumId:"MediumW"});
  for (const order of [model.components,model.components.slice().reverse()]) {
    const code = CircuitEngine.generate({...model,components:order});
    assert(code.includes("StudioFlowControlled_m_flow pump(") &&
      code.includes("StudioFlowControlled_m_flow second(") &&
      code.includes("Buildings.Fluid.Movers.FlowControlled_m_flow other(") &&
      code.includes("Buildings.Fluid.Movers.FlowControlled_m_flow hot(") &&
      code.includes("Buildings.Fluid.Movers.Preconfigured.FlowControlled_m_flow preset("),
      "不同介質、初始條件及預配置泵浦不得共用最佳化設定");
  }
});
test("scales only paired branch resistances and the validated recovery ports", () => {
  for (const key of CircuitEngine.tutorials.keys()) {
    const data = CircuitEngine.createTutorial(key);
    for (const simulation of [false,true]) {
      const code = CircuitEngine.generate(data, simulation);
      const scaled = code.match(/res[123]\(m_flow\(nominal=/g) || [];
      const hydronic = /^(Boiler\.System[3-7]|CDL\.System[1-6])$/.test(key);
      assert(scaled.length === (hydronic ? 16 : 0), key + " 支路尺度數量有誤");
      if (hydronic) {
        for (const q of ["mBoi_flow_nominal","mRadVal_flow_nominal"])
          assert(code.split("nominal=if abs("+q+") > Modelica.Constants.eps then abs("+q+") else 1").length === 9,
            key + " 應保留額定流率的絕對值及零值保護");
        assert(!code.split("\n").some(line => /Junction (mix|spl2)\(/.test(line) && line.includes("res3(")),
          key + " 流量差支路不應改寫");
      }
      const recovery = code.match(/extends Buildings\.Fluid\.HeatExchangers\.ConstantEffectiveness\(([\s\S]+?)end Studio/);
      if (recovery) assert((recovery[1].match(/Xi_outflow/g) || []).length ===
        (key === "SimpleHouse.SimpleHouse6" ? 4 : 2), key + " 熱回收器空氣組成尺度有誤");
    }
  }
});
test("rechecks branch topology, parameter identity and water medium after edits", () => {
  const data = CircuitEngine.createTutorial("Boiler.System3");
  const count = () => (CircuitEngine.generate(data).match(/res[123]\(m_flow\(nominal=/g) || []).length;
  const spl = data.components.find(p=>p.id==="spl");
  const wire = data.wires.find(w=>w.to.id===spl.id && w.to.port==="pin0");
  const index = data.wires.indexOf(wire);
  data.wires.splice(index,1);
  assert(count() === 14, "拆線後兩端均需移除尺度");
  data.wires.splice(index,0,{from:wire.to,to:wire.from});
  assert(count() === 16, "反向接回應恢復尺度");
  data.components.push({...data.components.find(p=>p.id==="preSou"),id:"extra"});
  data.wires.push({from:{id:spl.id,port:"pin0"},to:{id:"extra",port:"p"}});
  assert(count() === 14, "多端連線不可當成兩端共用流率");
  data.wires.pop();
  data.components.pop();
  data.parameters.sameValue = spl.flow1;
  spl.flow1 = "sameValue";
  assert(count() === 14, "數值相同的不同參數不可合併");
  spl.flow1 = "mBoi_flow_nominal";
  for (const w of data.wires) for (const end of [w.from,w.to]) if (end.id === spl.id) end.id="renamed";
  spl.id = "renamed";
  assert(count() === 16, "元件名稱不應影響尺度");
  data.components.find(p=>p.type==="waterMedium").mediumClass=CircuitEngine.waterMediumClasses[1];
  assert(count() === 0, "變密度水沿用原本尺度");
});
test("retains original recovery scales after changing air composition or fan topology", () => {
  const data = CircuitEngine.createTutorial("SimpleHouse.SimpleHouse6");
  const air = data.components.find(p=>p.type==="medium");
  const count = () => (CircuitEngine.generate(data).match(/Xi_outflow/g) || []).length;
  air.xWater = 0.02;
  assert(count() === 2, "自訂含濕量不套用額外尺度");
  air.xWater = 0.01;
  const wire = data.wires.find(w=>w.from.id==="TFanIn" && w.to.id==="fan");
  const index = data.wires.indexOf(wire);
  data.wires.splice(index,1);
  assert(count() === 2, "斷開風機時恢復原尺度");
  data.wires.splice(index,0,wire);
  assert(count() === 4, "重新連線後套用額外尺度");
  const hx = data.components.find(p=>p.type==="heatRecovery");
  data.components.push({...hx,id:"spare",medium1Id:air.id,medium2Id:air.id});
  for (const components of [data.components,data.components.slice().reverse()]) {
    const code = CircuitEngine.generate({...data,components});
    for (const id of [hx.id,"spare"]) {
      const name = code.split(" " + id + "(")[0].trim().split(/\s+/).pop();
      const body = code.split("model " + name + "\n")[1].split("end " + name + ";")[0];
      assert(body.split("Xi_outflow").length - 1 === (id === hx.id ? 4 : 2),
        "同一模型的其他熱回收器不可共用額外尺度");
    }
  }
});
test("keeps boiler guesses and boundary scales consistent in simulations and exports", () => {
  const affected = new Set();
  for (const key of CircuitEngine.tutorials.keys()) {
    const data = CircuitEngine.createTutorial(key);
    const boiler = data.components.some(p => p.type === "boiler");
    const air = data.components.some(p => p.type === "airBoundary");
    if (boiler || air) affected.add(key);
    for (const simulation of [true,false]) {
      const code = CircuitEngine.generate(data, simulation);
      assert(code.includes("preDro(port_a(h_outflow(start=h_outflow_start)))") === boiler,
        key + " 鍋爐入口必須沿用介質比焓猜值");
      if (boiler) {
        assert(code.includes("BoilerPolynomial(\n      heatPort(T(start=T_start))") &&
          code.includes("UAOve(port_a(T(start=T_start)), port_b(T(start=T_start)))"),
          key + " 需同時設定外殼與熱導元件的溫度猜值");
      }
      if (air) {
        for (const p of data.components.filter(p => ["airBoundary","waterSink"].includes(p.type))) {
          const derived = code.split(" " + p.id + "(")[0].trim().split(/\s+/).pop();
          assert(code.includes("model " + derived + "\n    extends Buildings.Fluid.Sources.Boundary_pT(\n      h_internal(nominal=Medium.h_default))"),
            key + " " + p.id + " 邊界應沿用其介質的比焓尺度");
        }
      }
    }
  }
  assert(affected.size === 12, "應涵蓋 11 個鍋爐迴路和 SimpleHouse6");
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
  const interval = Number(code.match(/experiment\(StartTime=0, StopTime=10800, Interval=([^,]+), Tolerance=1e-8\)/)?.[1]);
  assert(Math.floor(10800 / interval) === 500, "桌面版截斷後應保留 500 個輸出區間");
  assert(code.includes("    T(start=vol.T_start),"), "房間溫度起始值應沿用 T_start");
  assert(code.includes("model SpaceCoolingSystem1") &&
    code.includes('replaceable package MediumA = Buildings.Media.Air(p_default=101325, T_default=293.15, X_default={0.01, 0.99}) "Medium for air";') &&
    code.includes("inner Modelica.Fluid.System system;") &&
    code.includes("parameter Modelica.Units.SI.Volume V=180") &&
    code.includes("mA_flow_nominal=V*1.2*6/3600") &&
    code.includes("QRooInt_flow=1000") &&
    code.includes("extends Buildings.Fluid.MixingVolumes.MixingVolume(") &&
    code.includes("StudioMixingVolume vol(") &&
    code.includes("energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial") &&
    code.includes("mSenFac=3") && code.includes("redeclare package Medium = MediumA"),
    "熱傳元件型別或參數錯誤");
  assert(code.includes("Modelica.Thermal.HeatTransfer.Sources.FixedTemperature TOut(T=263.15);") &&
    code.includes("ThermalConductor theCon(G=333.3333333333333, port_b(T(start=vol.T_start)));") &&
    code.includes("Modelica.Thermal.HeatTransfer.Sources.FixedHeatFlow preHea(Q_flow=QRooInt_flow, port(T(start=vol.T_start)));") &&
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
    "空氣、水或氣象匯流排產生碼錯誤");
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
test("weather bus selected Real signal is emitted and invalid selections are rejected", () => {
  const model = {components:[
    {id:"weather",type:"weatherReader",value:303.15},
    {id:"bus",type:"weatherBus",weatherSignal:"relHum"},
    {id:"target",type:"prescribedTemperature"}
  ],wires:[
    {from:{id:"weather",port:"p"},to:{id:"bus",port:"p"}},
    {from:{id:"bus",port:"n"},to:{id:"target",port:"n"}}
  ],stopTime:1};
  assert(CircuitEngine.generate(model).includes("connect(bus.relHum, target.T);"), "氣象抽頭未產生");
  model.components[1].weatherSignal = "TDryBul); end injected";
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
  const {moduleState} = await import("../vendor/simulation-modules.js?v=2");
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
      else if (message.projectBuildings)
        reply = {kind: "done", result: "true", projected: true};
      else if (this.whenError && message.src.startsWith("simulate("))
        reply = {kind:"done",result:"",error:this.whenError};
      else if (this.missingClass && message.src.startsWith("simulate("))
        reply = {kind: "done", result: "", error: "Class Buildings.Example not found"};
      else if (this.failLoad && message.src.startsWith("loadString("))
        reply = {kind: "done", result: "false", error: "測試載入失敗"};
      else
        reply = {kind: "done", result: message.src.startsWith("simulate(") ?
          'record SimulationResult resultFile = "CircuitPrototype_res.csv" end SimulationResult;' : "true"};
      if (message.src?.startsWith("simulate(") && this.warning) reply.error = this.warning;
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

test("reports successful simulation diagnostics without leaking them to the next run", () =>
  withMockWorker(async workers => {
    await CircuitEngine.simulate(sessionModel(), () => {});
    workers[0].warning = "Warning: Alias set with conflicting start values";
    const result = await CircuitEngine.simulate(sessionModel(), () => {});
    assert(result.diagnostics === workers[0].warning, "未保留初始化訊息");
    workers[0].warning = "";
    const next = await CircuitEngine.simulate(sessionModel(), () => {});
    assert(!next.diagnostics, "不得沿用前次訊息");
  }));

test("unsupported when loops retain diagnostics without a full library retry", () =>
  withMockWorker(async workers => {
    await CircuitEngine.installModules(() => {});
    const first = workers[0];
    first.whenError = "Warning: initialization\n[/studio/Buildings/Controls/OBC/CDL/Logical/Timer.mo] Error: The language feature non-linear equations within when-equations is not supported.";
    let failure;
    try { await CircuitEngine.simulate(CircuitEngine.createTutorial("ChillerPlant.Guideline36.ClosedLoop"),()=>{}); }
    catch (error) { failure=error; }
    assert(failure?.message.includes("事件迴路") && failure.diagnostics.includes("initialization") &&
      first.terminated && workers.length===1,"編譯器限制不應觸發完整函式庫重試");
    const run = first.commands.find(m=>m.src?.startsWith("simulate(StudioChillerPlantGuideline36ClosedLoop"))?.src;
    const filter = new RegExp("^(?:"+run.match(/variableFilter="([^"]+)"/)[1]+")$");
    assert(run.includes("-emit_protected") && !filter.test("$cse107.T") &&
      ["chiPla.chiPlaCon.staSetCon.yCapReq","chiPla.chiPlaCon.towCon.towFanSpe.fanSpeRetTem.parLoaRat.y",
       "chiPla.chi2.PLR1","chiPla.cooTow1.Q_flow","supAirTem.T"].every(name=>filter.test(name)),
      "ClosedLoop 應輸出原始需求與設備訊號，排除編譯器暫存欄位");
  }));

test("reuses installation offline and retries a missing dependency with full Buildings", () =>
  withMockWorker(async workers => {
    await CircuitEngine.installModules(() => {});
    const first = workers[0];
    assert(first.commands.some(m => m.projectBuildings && m.src.startsWith("installPackage(Buildings")), "安裝應準備精簡函式庫");
    const model = sessionModel();
    model.components.push({id: "MediumA", type: "medium", pDefault: 101325, tDefault: 293.15, xWater: 0.01});
    first.missingClass = true;
    await CircuitEngine.simulate(model, () => {});
    assert(first.commands.some(m => m.cmd === "reuse" && !m.allowDownloads), "安裝後應離線重用");
    assert(first.terminated && workers.length === 2, "缺少相依類別時應重建引擎一次");
    assert(workers[1].commands.some(m => m.src === "loadModel(Buildings)") &&
      !workers[1].commands.some(m => m.allowDownloads || m.projectBuildings), "重試應使用本機完整函式庫");
  }));

test("rejects incomplete Buildings archives before writing files", async () => {
  const {projectBuildings} = await import("../vendor/buildings.js?v=2");
  let writes = 0, rejected = false;
  try { await projectBuildings(new Uint8Array(32), () => writes++); }
  catch { rejected = true; }
  assert(rejected && !writes, "無效壓縮檔應回到原本的安裝流程");
});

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
    assert(expressions.filter(src => src.startsWith("simulate(") &&
      src.includes('numberOfIntervals=500, tolerance=1e-8, method="dassl"')).length === 3,
      "模擬應固定使用相同的 DASSL 精度與輸出區間");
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
