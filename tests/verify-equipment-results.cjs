// node tests/verify-equipment-results.cjs <web directory> <desktop directory>
// Use <tutorial key>.csv (raw export) and <tutorial key>_res.csv respectively.
// The web directory may instead contain <tutorial key>.json with [names,columns].
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const [web, desktop, ...selected] = process.argv.slice(2);
assert(web && desktop, "請指定網頁與桌面模擬輸出資料夾");
for (const file of ["studio-parts","engine","result-units","result-view"])
  vm.runInThisContext(fs.readFileSync(path.join(__dirname,"..",file+".js"),"utf8"), {filename:file});
const {engine,view} = vm.runInThisContext("({engine:CircuitEngine,view:ResultView})");

// Absolute engineering limits on the common grid, in SI units.
// Control events are also compared independently at their actual timestamps.
const dual = "DualFanDualDuct.ClosedLoop";
const checks = {
  "McQuiston.Example3_8": {"total.Q_flow":1e-5,"sensible.y":1e-5,"latent.y":1e-5,"moisture.y":1e-9,
    "roomRH.phi":1e-7,"roomT.T":1e-6,"room.X_w":1e-9},
  "McQuiston.Example3_7": {"outletT.T":1e-6,"mixedWet.TWetBul":1e-6,"ratio.XiDry":1e-9,
    "massFlow1.y":1e-8,"massFlow2.y":1e-8,"outletRH.phi":1e-7},
  "McQuiston.Example3_6": {"heater.Q_flow":0.001,"volume.mWat_flow":1e-9,"volume.ports[2].m_flow":1e-8,
    "heater.sta_b.T":1e-5,"steamHeat.y":0.001,
    "heater.sta_b.X[1]":1e-9,"volume.X_w":1e-9,"outletT.T":1e-5,"outletRH.phi":1e-7},
  "McQuiston.Example3_5": {"airHeat.Q_flow":0.001,"drainHeat.y":0.001,"netCooling.y":0.001,
    "condensate.y":1e-9,"massFlow.y":1e-8,"composition.X[1]":1e-9,"volume.X_w":1e-9,
    "outletT.T":1e-5,"outletRH.phi":1e-7},
  "McQuiston.Example3_4": {"heater.Q_flow":0.001,"heater.sta_a.X[1]":1e-9,"heater.sta_b.X[1]":1e-9,
    "outletT.T":0.0001,"outletRH.phi":1e-6},
  "HeatExchangers.PlateHeatExchangerEffectivenessNTUPControl": {"temSen.T":0.001,"hex.Q2_flow":0.01},
  "Storage.Stratified": {"dH.y":0.001,"tanSim.m_flow":1e-6,"tanEnh.m_flow":1e-6},
  "HeatExchangers.WetCoilCounterFlowMassFlow": {"hex.Q2_flow":0.1,"hex.mWat_flow":1e-7,"hex.m2_flow":1e-5},
  "Multizone.NaturalVentilation": {"volA.T":0.001,"oriOutTop.m_flow":0.0001,"oriOutBot.m_flow":0.0001},
  [dual]: {"fanSupCol.P":50,"fanSupHot.P":30,"fanRet.P":2,"TCoiCoo.T":0.1,"TCoiHea.T":0.1,"TRet.T":0.1,
    ...Object.fromEntries([1,2,3,4,5].map(i=>["flo.TRooAir["+i+"]",0.1]))},
  "Movers.StaticReset": Object.fromEntries([1,2,3].flatMap(i=>[
    ["fan"+i+".P",0.01],["fan"+i+".m_flow",1e-6],["pDucSta"+i+".p_rel",0.001],["fan"+i+".y",1e-6]
  ])),
  HydronicConfigurations: {"dp1.p_rel":0.05,"dp2.p_rel":0.05,"T1Sup.T":1e-5,"T1Ret.T":1e-5,"pum.P":0.001,
    "con.yPum":1e-6,"con.yVal_actual":1e-6,"loa.m_flow":2e-6,"loa1.m_flow":2e-6,"pum.y1":0},
  VAVCO2: {"fan32.P":0.05,"fan56.P":0.05,"fan32.m_flow":1e-5,"fan56.m_flow":1e-5,"roo.p_rel":0.001,"onSig.y":0,
    ...Object.fromEntries([45,46,47,48,49,50].map(n=>["roo.roo"+n+".volFraCO2.V",1e-9]))},
  HeatExchangers: {"temSen.T":0.001,"hex.Q2_flow":0.1,"hex.mWat_flow":1e-7,"val.y":1e-5},
  Chillers: {"chi.P":0.01,"chi.COP":1e-5,"chi.QEva_flow":0.01,"chi.TEvaLvg":0.0001,"chi.on":0},
  Movers: {"floMac1.m_flow":1e-7,"floMac2.m_flow":1e-7,"floMac1.P":1e-5,"floMac2.P":1e-5},
  CoolingTowers: {"tow.TLvg":0.001,"tow.TRan":0.001,"tow.TAppAct":0.001,"tow.PFan":0.1,"tow.Q_flow":1,
    "pum.m_flow":0.0001,"swi.u1":0,"m_flow.y":0,"onOffCon.y":0},
  DXSystems: {"rooSinSpe.TRoo":0.001,"rooMulSpe.TRoo":0.001,"rooVarSpe.TRoo":0.001,
    "sinSpePow.y":360,"mulSpePow.y":360,"varSpePow.y":360}
};
function load(file, model, webNames) {
  let raw;
  if (fs.existsSync(file+".csv")) {
    let bytes=fs.readFileSync(file+".csv");
    // Full desktop AHU exports exceed the browser's column budget.
    if (model.tutorial===dual && file.endsWith("_res")) {
      const [header,...rows]=bytes.toString().trim().split(/\r?\n/);
      const wanted=new Set(webNames);
      const indices=Array.from(header.matchAll(/"([^"]+)"/g),m=>m[1])
        .flatMap((n,i)=>wanted.has(n)?[i]:[]);
      bytes=Buffer.from([Array.from(header.matchAll(/"([^"]+)"/g),m=>m[0]),...rows.map(r=>r.split(","))]
        .map(row=>indices.map(i=>row[i]).join(",")).join("\n")+"\n");
    }
    raw=engine.parseCsv(bytes);
  }
  else {
    const [names,columns] = JSON.parse(fs.readFileSync(file+".json","utf8"));
    raw={names,columns,timeIndex:names.indexOf("time")};
  }
  const data = view.prepare(raw, model), time = data.columns[data.timeIndex];
  const {startTime:start,stopTime:stop} = engine.tutorials.get(model.tutorial);
  assert.equal(time[0],start);
  assert.equal(time.at(-1),stop);
  let j=0;
  const grid = Array.from({length:501},(_,i)=>{
    const t=start+i*(stop-start)/500;
    // Use post-event values if an event coincides with an output time.
    while (j+1<time.length && time[j+1]<=t+0.0001) j++;
    assert(Math.abs(time[j]-t)<=0.0001, file+" 缺少時間點 "+t);
    return j;
  });
  return {...data,time,grid,index:new Map(data.names.map((name,i)=>[name,i]))};
}
function transitions(data,key,mode) {
  const values=data.columns[data.index.get(key)];
  assert(values,key);
  return data.time.flatMap((t,i)=>i && mode(values[i])!==mode(values[i-1]) ? [[t,mode(values[i])]] : []);
}
function verify(key) {
  const model=engine.createTutorial(key), limits=checks[key] || checks[key.split(".")[0]];
  const a=load(path.join(web,key),model), b=load(path.join(desktop,key+"_res"),model,a.names);
  const maximum={}, events={};
  let common=0;
  for (const [name,i] of a.index) {
    const j=b.index.get(name);
    // OMC versions differ in exporting constant density and controller setpoint aliases.
    if (j===undefined && key==="Movers.StaticReset" && /^damExp[123]\.rho$/.test(name)) continue;
    if (j===undefined && key.startsWith("VAVCO2.") &&
        /^(mixBox\.dam(Exh|OA|Rec)\.rho|roo\.roo(4[5-9]|50)\.(vav\.rho|con\.(xSetNor\.y|con\.(addP\.u1|u_s))))$/.test(name)) continue;
    if (j===undefined && key===dual && name.startsWith("$cse")) continue;
    if (j===undefined && key==="Multizone.NaturalVentilation" && /^oriOut(Top|Bot)\.rho$/.test(name)) continue;
    assert.notEqual(j,undefined,key+" 桌面版缺少 "+name);
    let max=0, valid=0;
    for (const [k,x] of a.grid.entries()) {
      const y=b.grid[k];
      if (a.stopped.get(i)?.mask[x] || b.stopped.get(j)?.mask[y]) continue;
      const left=a.columns[i][x],right=b.columns[j][y];
      assert(Number.isFinite(left) && Number.isFinite(right),name);
      max=Math.max(max,Math.abs(left-right));
      valid++;
    }
    if (valid) maximum[name]=max;
    common++;
  }
  for (const name of b.index.keys()) {
    if (key.startsWith("HydronicConfigurations.") &&
        /^(T2SetLim1\.y|dp1SetVal\.y|T2Set(Cst)?\.[uy]|con\.(ctl\.(mulSet\.u2|u_s)|set)|ctlPum1\.(controlError\.u1|u_s))$/.test(name)) continue;
    assert(a.index.has(name),key+" 網頁版缺少 "+name);
  }
  if (key.startsWith("VAVCO2.")) checkEvents("onSig.y",0.0001);
  if (key.startsWith("HydronicConfigurations.")) checkEvents("pum.y1",0.0001);
  for (const [name,limit] of Object.entries(limits))
    assert(maximum[name]<=limit,key+" "+name+" 最大差異 "+maximum[name]);
  function checkEvents(name,limit,mode=value=>value) {
    const x=transitions(a,name,mode),y=transitions(b,name,mode);
    assert(x.length>0 && x.length===y.length,name+" 事件數不同或沒有事件");
    const dt=Math.max(...x.map(([t,value],i)=>{
      assert.equal(value,y[i][1],name);
      return Math.abs(t-y[i][0]);
    }));
    assert(dt<=limit,name+" 事件時間差 "+dt);
    events[name]={count:x.length,dt};
  }
  if (key==="McQuiston.Example3_8") {
    // Use only textbook inlet values for the independent 3-20a / 3-31 / 3-47 check.
    const chartW=(21.6-0.240*54)/(1061.2+0.444*54);
    const analytic=6865*(0.240+0.444*chartW)*(75-54)/0.8;
    for (const data of [a,b]) {
      for (const i of data.time.keys()) {
        const v=name=>data.columns[data.index.get(name)][i];
        const total=v("total.Q_flow"), sensible=v("sensible.y"), latent=v("latent.y");
        const moist=v("moisture.y"), out=-v("room.ports[2].m_flow");
        const dry=out*(1-v("room.X_w")), supply=out-moist;
        assert(Math.abs(dry*3600/0.45359237/6865-1)<0.001,"乾空氣流率不符線圖");
        // Recover inlet water fraction independently from Buildings.Media.Air enthalpy.
        const deltaT=(54-32)*5/9;
        const x=(v("supply.ports[1].h_outflow")-1006*deltaT)/(2501014.5+(1860-1006)*deltaT);
        assert(Math.abs(x/(1-x)-chartW)<1e-5,"送風含濕比不符教材入口狀態");
        assert(Math.abs(supply*x+moist-out*v("room.X_w"))<1e-9 && Math.abs(v("room.mWat_flow")-moist)<1e-10,"室內水分不守恆");
        assert(Math.abs(v("roomT.T")-(273.15+43*5/9))<1e-6 && v("roomRH.phi")>0 && v("roomRH.phi")<1,"室內狀態不符");
        assert(Math.abs(out*v("room.ports[2].h_outflow")-supply*v("supply.ports[1].h_outflow")-total)<1e-5,"室內能量不守恆");
        assert(Math.abs(sensible/total-0.8)<1e-9 && Math.abs(total-sensible-latent)<1e-6,"顯熱比或負荷分配不符");
        assert(Math.abs(total*3600/1055.05585262/analytic-1)<0.001,"總負荷與比熱公式偏差超過 0.1%");
        for (const [q,chart] of [[total,42600],[sensible,34100],[latent,8500]])
          assert(Math.abs(q*3600/1055.05585262/chart-1)<0.035,"與教材線圖負荷偏差超過 3.5%");
      }
    }
  }
  if (key==="McQuiston.Example3_7") {
    for (const data of [a,b]) {
      for (const i of data.time.keys()) {
        const v=name=>data.columns[data.index.get(name)][i];
        const m1=v("massFlow1.y"), m2=v("massFlow2.y"), m3=-v("mix.ports[3].m_flow");
        const d1=m1*(1-v("inlet1.X_in[1]")), d2=m2*(1-v("inlet2.X_in[1]"));
        const w=v("ratio.XiDry");
        assert(Math.abs(m1+m2-m3)<1e-9 && Math.abs((d1+d2)*(1+w)-m3)<1e-9,"乾空氣或水分不守恆");
        const energy=m1*v("inlet1.ports[1].h_outflow")+m2*v("inlet2.ports[1].h_outflow");
        assert(Math.abs(v("mix.heatPort.Q_flow"))<1e-8 && Math.abs(energy-m3*v("mix.ports[3].h_outflow"))<1e-5,"絕熱混合能量不守恆");
        assert(Math.abs(w/0.0103-1)<0.01,"混合含濕比偏差超過 1%");
        assert(Math.abs(v("outletT.T")-303.15)<0.25 && Math.abs(v("mixedWet.TWetBul")-293.15)<0.25,"混合乾濕球偏差超過 0.25 K");
      }
    }
  }
  if (key==="McQuiston.Example3_6") {
    // Independently recompute the chart solution using textbook equations 3-20a and 3-36.
    const h=(t,w)=>0.240*t+w*(1061.2+0.444*t);
    const bookPower=7296*(h(115,0.0193)-h(60,0.0022)-(0.0193-0.0022)*1150.4);
    for (const data of [a,b]) {
      const series=name=>data.columns[data.index.get(name)];
      for (const i of data.grid) {
        const value=name=>series(name)[i];
        const x1=value("heater.sta_b.X[1]"), x2=value("volume.X_w");
        const dry=-value("volume.ports[2].m_flow")*(1-x2), steam=value("volume.mWat_flow");
        const w1=x1/(1-x1), w2=x2/(1-x2);
        assert(Math.abs(value("steamHeat.y")/steam/2326-1150.4)<0.2,"飽和蒸氣比焓不符");
        const q=value("heater.Q_flow"), btuH=q*3600/1055.05585262;
        assert(Math.abs(btuH/bookPower-1)<0.005 && Math.abs(btuH/90500-1)<0.02,"加熱量不符書中公式或線圖");
        assert(Math.abs(steam*3600/0.45359237/125-1)<0.005,"蒸氣流率偏差超過 0.5%");
        assert(Math.abs(w1-0.0022)<0.00005 && Math.abs(w2-0.0193)<0.00005,"含濕比不符線圖精度");
        assert(Math.abs(steam-dry*(w2-w1))<1e-9,"加濕器水分不守恆");
        const energyIn=dry*(1+w1)*value("inlet.ports[1].h_outflow")+q+value("steamHeat.y");
        const energyOut=-value("volume.ports[2].m_flow")*value("volume.ports[2].h_outflow");
        assert(Math.abs(energyOut-energyIn)<1e-5,"加熱加濕能量不守恆");
        assert(Math.abs(value("heater.sta_b.T")-317.758)<0.01,"加熱器未達預熱溫度");
      }
      assert(Math.abs(series("outletT.T").at(-1)-(273.15+83*5/9))<1e-5,"出口未達 115 °F");
      assert(Math.abs(series("outletRH.phi").at(-1)-0.30)<1e-6,"出口未達 30% RH");
    }
  }
  if (key==="McQuiston.Example3_5") {
    for (const data of [a,b]) {
      const series=name=>data.columns[data.index.get(name)];
      for (const i of data.grid) {
        const value=name=>series(name)[i];
        const gross=value("airHeat.Q_flow"), drain=value("drainHeat.y"), net=value("netCooling.y");
        const x1=value("composition.X[1]"), x2=value("volume.X_w");
        const w1=x1/(1-x1), w2=x2/(1-x2);
        const condensate=value("condensate.y"), dry=value("massFlow.y")*(1-x1);
        // The printed 74,356 Btu/h explicitly excludes liquid enthalpy.
        assert(Math.abs(gross*3600/1055.05585262/74356-1)<0.01,"例題 3-5 空氣側冷卻量偏差超過 1%");
        assert(Math.abs(dry*3600/0.45359237/8646-1)<0.005,"乾空氣流率偏差超過 0.5%");
        assert(Math.abs(w1-0.0112)<0.00005 && Math.abs(w2-0.0082)<0.00005,"含濕比不符線圖精度");
        assert(condensate>0 && Math.abs(condensate-dry*(w1-w2))<1e-9,"凝結水質量不守恆");
        assert(Math.abs(drain/condensate/2326-28.08)<0.2 && Math.abs(gross-drain-net)<1e-6,"凝結水焓或熱平衡不符");
      }
      assert(Math.abs(series("outletT.T").at(-1)-(273.15+26*5/9))<1e-5,"出口未達 58 °F");
      assert(Math.abs(series("outletRH.phi").at(-1)-0.8)<1e-6,"出口未達 80% RH");
    }
  }
  if (key==="McQuiston.Example3_4") {
    for (const data of [a,b]) {
      const series=name=>data.columns[data.index.get(name)];
      const q=series("heater.Q_flow"), xin=series("heater.sta_a.X[1]"), xout=series("heater.sta_b.X[1]");
      // Independent textbook checks. Use the IT Btu and keep sensor lag out of the steady-state target.
      for (const i of data.grid) {
        const btuH=q[i]*3600/1055.05585262;
        for (const reference of [83050,82374])
          assert(Math.abs(btuH/reference-1)<0.005,"例題 3-4 加熱量超過書中解答的 0.5% 差異");
        assert(xin[i]>0 && Math.abs(xin[i]-xout[i])<1e-10,"等濕加熱不應改變含濕比");
      }
      assert(Math.abs(series("outletT.T").at(-1)-(273.15+78*5/9))<1e-5,"送風溫度未達 110 °F");
      assert(series("outletRH.phi").at(-1)>0 && series("outletRH.phi").at(-1)<0.9,"加熱後相對濕度應下降");
    }
  }
  if (key===dual) {
    checkEvents("occSch.occupied",0.001);
    checkEvents("modeSelector.yFan",0.001);
    checkEvents("modeSelector.yEco",15);
    checkEvents("controlBus.controlMode",15);
    const energy=data=>["fanSupCol.P","fanSupHot.P","fanRet.P"].reduce((total,key)=>{
      const p=data.columns[data.index.get(key)];
      return total+p.reduce((sum,x,i)=>i?sum+(p[i-1]+x)*(data.time[i]-data.time[i-1])/7200000:sum,0);
    },0);
    const kWh=[energy(a),energy(b)];
    assert(Math.abs(kWh[0]-kWh[1])<0.002*kWh[1],"風機耗電差異超過 0.2%");
    console.log({kWh});
  }
  if (key.startsWith("Chillers.")) checkEvents("chi.on",0.0001);
  if (key.startsWith("CoolingTowers.")) checkEvents("onOffCon.y",0.01);
  if (key.startsWith("DXSystems.")) {
    checkEvents("sinSpeDX.on",0.05);
    checkEvents("mulStaDX.stage",0.05);
    checkEvents("varSpeDX.speRat",0.05,x=>x>=0.2);
  }
  console.log(key, {web:a.time.length,desktop:b.time.length,common,events,
    max:Object.fromEntries(Object.keys(limits).map(name=>[name,maximum[name]]))});
}
for (const key of selected.length ? selected : engine.equipmentExamples.keys()) verify(key);
