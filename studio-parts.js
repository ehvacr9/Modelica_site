"use strict";

// Port codes distinguish thermal, air, water, weather, real, Boolean and state-graph connections.
// Component declarations come from this fixed registry, never from imported JSON.
const StudioParts = (() => {
  const parts = {};
  const fluid = "Buildings.Fluid.", heat = "Modelica.Thermal.HeatTransfer.", cdl = "Buildings.Controls.OBC.CDL.";
  const logic = "控制與訊號", equipment = "空調設備", thermal = "房間與熱傳";
  function add(type, name, category, className, ports, defaults = {}, options = {}) {
    const connectors = {}, domains = {}, signals = {}, optional = [];
    const fields = {};
    for (const [i,token] of (ports ? ports.split(" ") : []).entries()) {
      const [kind,connector] = token.split(":");
      const port = "pin" + i;
      connectors[port] = connector;
      domains[port] = {h:"heat",w:"water",a:"air",b:"weather",d:"dc",c:"ac",i:"signal",o:"signal",
        I:"boolean",O:"boolean",j:"integer",J:"integer",s:"step",t:"transition"}[kind[0]];
      if ("iIoOjJ".includes(kind[0])) signals[port] = "iIj".includes(kind[0]) ? "input" : "output";
      if (kind.includes("?")) optional.push(port);
    }
    for (const [field,value] of Object.entries(defaults)) fields[field] = value;
    parts[type] = {name,category,className,connectors,domains,signals,optional,ports:Object.keys(connectors),fields,...options};
  }
  const water = {medium:"water"}, air = {medium:"air"};
  const dynamics = "energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial";
  add("thermalResistor","熱阻",thermal,heat+"Components.ThermalResistor","h:port_a h:port_b",{R:1});
  add("heatCapacitor","熱容量",thermal,heat+"Components.HeatCapacitor","h:port",{C:1000,fixedT:false});
  add("heatInput","指定熱流","熱源與溫度邊界",heat+"Sources.PrescribedHeatFlow","i:Q_flow h:port");
  add("temperatureInput","室外指定溫度","熱源與溫度邊界","Buildings.HeatTransfer.Sources.PrescribedTemperature","i:T h?:port");
  add("heatProbe","熱端口溫度計","感測器",heat+"Sensors.TemperatureSensor","h:port o:T");
  add("waterProbe","水溫感測器","感測器",fluid+"Sensors.TemperatureTwoPort","w:port_a w:port_b o:T",{m_flow_nominal:0.1},water);
  add("waterPump","流量控制泵浦",equipment,fluid+"Movers.FlowControlled_m_flow","w:port_a w:port_b i:m_flow_in",
    {m_flow_nominal:0.1},{...water,fixed:[dynamics,"nominalValuesDefineDefaultPressureCurve=true"]});
  add("presetPump","預配置流量控制泵浦",equipment,fluid+"Movers.Preconfigured.FlowControlled_m_flow","w:port_a w:port_b i:m_flow_in",
    {m_flow_nominal:0.1,allowFlowReversal:false,use_riseTime:false},{...water,fixed:["energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState"]});
  add("pressureFan","壓差控制風機",equipment,fluid+"Movers.Preconfigured.FlowControlled_dp","a:port_a a:port_b i:dp_in",
    {m_flow_nominal:0.1,dp_nominal:200,use_riseTime:false,show_T:true},{...air,fixed:["energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState"]});
  add("radiator","散熱器",equipment,fluid+"HeatExchangers.Radiators.RadiatorEN442_2","w:port_a w:port_b h:heatPortCon h:heatPortRad",
    {Q_flow_nominal:3000,T_a_nominal:333.15,T_b_nominal:313.15,allowFlowReversal:true},{...water,fixed:[dynamics]});
  add("heater","比例加熱器",equipment,fluid+"HeatExchangers.HeaterCooler_u","w:port_a w:port_b i:u",
    {m_flow_nominal:0.1,Q_flow_nominal:3000,dp_nominal:5000,allowFlowReversal:false},{...water,fixed:["energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState"]});
  add("boiler","多項式鍋爐",equipment,fluid+"Boilers.BoilerPolynomial","w:port_a w:port_b i:y o:T",
    {m_flow_nominal:0.5,dp_nominal:2000,Q_flow_nominal:20000},{...water,fixed:[dynamics,"fue=Buildings.Fluid.Data.Fuels.HeatingOilLowerHeatingValue()"]});
  add("junction","水路三通",equipment,fluid+"FixedResistances.Junction","w:port_1 w:port_2 w:port_3",
    {flow1:1,flow2:-0.5,flow3:-0.5,dpA:0,dpB:0,dpC:0},{...water,fixed:[dynamics]});
  add("threeWay","三通調節閥",equipment,fluid+"Actuators.Valves.ThreeWayEqualPercentageLinear","w:port_1 w:port_2 w:port_3 i:y",
    {m_flow_nominal:0.1,dpValve_nominal:6000,leak1:0.01,leak2:0.01},{...water,fixed:[dynamics]});
  add("damper","指數型風門",equipment,fluid+"Actuators.Dampers.Exponential","a:port_a a:port_b i:y",
    {m_flow_nominal:0.1,dpDamper_nominal:200,from_dp:true},air);
  add("airBoundary","外部溫度空氣邊界","流體邊界",fluid+"Sources.Boundary_pT","a:ports[1] a:ports[2] i:T_in",{}, {...air,fixed:["use_T_in=true","nPorts=2"]});
  add("solarBus","氣象與日射匯流排","氣象資料","Buildings.BoundaryConditions.WeatherData.Bus","b: o:TDryBul o:HDirNor");
  add("schedule","週期時程表",logic,cdl+"Reals.Sources.TimeTable","o:y[1]",
    {time1:-6,load1:0,time2:8,load2:4000,time3:18,load3:0,timeScale:3600},
    {fixed:["extrapolation="+cdl+"Types.Extrapolation.Periodic","smoothness="+cdl+"Types.Smoothness.ConstantSegments"]});
  add("subtract","相減",logic,cdl+"Reals.Subtract","i:u1 o:y i:u2");
  add("line","線性內插",logic,cdl+"Reals.Line","i:u o:y i:x1 i:x2 i:f1 i:f2");
  add("pid","PI 控制器",logic,cdl+"Reals.PID","i:u_s o:y i:u_m",{k:0.1,Ti:120,Td:1,reverseActing:true},
    {fixed:["controllerType="+cdl+"Types.SimpleController.PI"]});
  add("gain","增益",logic,"Modelica.Blocks.Math.Gain","i:u o:y",{k:1});
  add("constant","常數訊號",logic,"Modelica.Blocks.Sources.Constant","o:y",{k:1});
  for (const [prefix,base] of [["cdl",cdl],["msl","Modelica.Blocks."]]) {
    add(prefix+"Hysteresis","遲滯控制",logic,base+(prefix==="cdl"?"Reals.":"Logical.")+"Hysteresis","i:u O:y",{uLow:0,uHigh:1});
    add(prefix+"Not","反相",logic,base+"Logical.Not","I:u O:y");
    add(prefix+"BooleanToReal","布林轉數值",logic,base+(prefix==="cdl"?"Conversions.":"Math.")+"BooleanToReal","I:u o:y",{realTrue:1,realFalse:0});
  }
  add("andGate","邏輯與",logic,cdl+"Logical.And","I:u1 O:y I:u2");
  add("orGate","邏輯或",logic,cdl+"Logical.Or","I:u1 O:y I:u2");
  add("greater","高於門檻值",logic,cdl+"Reals.GreaterThreshold","i:u O:y",{t:0});
  add("less","低於門檻值",logic,cdl+"Reals.LessThreshold","i:u O:y",{t:0});
  for (const [key,name,ports] of [
    ["BoilerReturn","鍋爐回水","i:TRet o:yVal"],["SystemOnOff","系統啟停","i:TOut O:onSys i:TRoo"],
    ["RadiatorSupply","散熱器供水","i:TRoo o:yVal i:TSup"],["EquipmentOnOff","設備啟停","i:TBoi O:onBoi I:onSys O:onPum"]
  ]) for (const prefix of ["OpenLoop",""]) add(prefix+key,(prefix?"開迴路":"閉迴路")+name,"CDL 控制器",
    "Buildings.Examples.Tutorial.CDL.Controls."+prefix+key,ports);
  const state = "Modelica.StateGraph.";
  add("stateGraphRoot","狀態機根節點","狀態機",state+"StateGraphRoot","");
  add("alternative","選擇分支","狀態機",state+"Alternative","s:inPort t:outPort s:split[1] s:split[2] t:join[1] t:join[2]");
  add("transition","條件轉移","狀態機",state+"TransitionWithSignal","s:inPort t:outPort I:condition",{enableTimer:false,waitTime:0});
  for (const [key,name] of [["Step","步驟"],["StepWithSignal","訊號步驟"],["InitialStepWithSignal","初始步驟"]])
    add(key,name,"狀態機",state+key,"t:inPort[1] s:outPort[1]"+(key==="Step"?"":" O:active"),{},{fixed:["nIn=1","nOut=1"]});

  const plant = "Buildings.Examples.ChillerPlant.DataCenter.BaseClasses.";
  const controls = plant+"Controls.";
  const fixed = "energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial";
  const mover = ["nominalValuesDefineDefaultPressureCurve=true","use_riseTime=false"];
  add("plantFan","機房流量控制風機",equipment,fluid+"Movers.FlowControlled_m_flow","a:port_a a:port_b i:m_flow_in",
    {m_flow_nominal:33,dp_nominal:750,T_start:293.15},{...air,fixed:[...mover,"dp(start=249)","m_flow(start=m_flow_nominal)","energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState"]});
  add("pressurePump","壓差控制泵浦",equipment,fluid+"Movers.FlowControlled_dp","w:port_a w:port_b i:dp_in",
    {m_flow_nominal:12,dp_nominal:130000},{...water,fixed:[...mover,fixed,"dp(start=325474)","m_flow(start=m_flow_nominal)"]});
  add("condenserPump","冷卻水泵浦",equipment,fluid+"Movers.FlowControlled_m_flow","w:port_a w:port_b i:m_flow_in",
    {m_flow_nominal:40,dp_nominal:130000},{...water,fixed:[...mover,fixed,"dp(start=214992)"]});
  add("serverRoom","資料中心機房",thermal,plant+"SimplifiedRoom","a:airPorts[1] a:airPorts[2]",
    {rooLen:50,rooWid:30,rooHei:3,m_flow_nominal:33,QRoo_flow:500000},{...air,fixed:["nPorts=2"]});
  add("expansionVessel","膨脹槽",equipment,fluid+"Storage.ExpansionVessel","w:port_a",{V_start:1},water);
  const hx = {m1_flow_nominal:40,m2_flow_nominal:12,dp1_nominal:0,dp2_nominal:0};
  const ports = "w:port_a1 w:port_b1 w:port_a2 w:port_b2";
  add("dryCoil","逆流乾式冷卻盤管",equipment,fluid+"HeatExchangers.DryCoilCounterFlow",
    "w:port_a1 w:port_b1 a:port_a2 a:port_b2",{...hx,UA_nominal:166000},
    {sides:["water","air"],fixed:[fixed,"m1_flow(start=m1_flow_nominal)","m2_flow(start=m2_flow_nominal)"]});
  add("economizer","水側自然冷卻熱交換器",equipment,fluid+"HeatExchangers.ConstantEffectiveness",
    ports,{...hx,eps:0.8},{sides:["water","water"]});
  add("electricEIR","電動冰水主機（EIR）",equipment,fluid+"Chillers.ElectricEIR",
    ports+" I:on i:TSet",hx,{sides:["water","water"],fixed:[fixed,
      "per=Buildings.Fluid.Chillers.Data.ElectricEIR.ElectricEIRChiller_Carrier_19XR_742kW_5_42COP_VSD()"]});
  for (const [type,name,cls] of [["linearValve","線性二通閥","TwoWayLinear"],["equalValve","等百分比二通閥","TwoWayEqualPercentage"]])
    add(type,name,equipment,fluid+"Actuators.Valves."+cls,"w:port_a w:port_b i:y",
      {m_flow_nominal:12,dpValve_nominal:20902,dpFixed_nominal:0,y_start:1,from_dp:false,use_strokeTime:false},water);
  add("towerData","冷卻水塔性能資料",equipment,fluid+"HeatExchangers.CoolingTowers.Data.YorkCalc.Generic","",
    {PFan_Q_flow_nominal:0.006,Q_flow_nominal:-1e6,TCooIn_nominal:295.15,TCooOut_nominal:289.15,dp_nominal:104510,TAirInWB_nominal:283.15});
  add("yorkTower","冷卻水塔（YorkCalc）",equipment,fluid+"HeatExchangers.CoolingTowers.YorkCalc",
    "w:port_a w:port_b i:TWetBul i:y",{},{...water,fixed:[fixed],reference:id=>"dat="+id("towerData")});
  add("wseControl","自然冷卻控制",logic,controls+"WSEControl","i:wseCHWST o:y1 i:TWetBul i:wseCWST i:towTApp o:y2",{dTOff:1,dTW:1});
  add("chillerSwitch","主機啟停控制",logic,controls+"ChillerSwitch","i:chiCHWST O:y i:TSet",{deaBan:2.2});
  add("resetCurve","雙輸出分段設定",logic,controls+"LinearPiecewiseTwo","i:u o:y[1] o:y[2]",
    {x0:0,x1:0.5,x2:1,y10:0.2,y11:1,y20:295.15,y21:278.71});
  add("trimRespond","連續式微調與響應控制",logic,controls+"TrimAndRespondContinuousTimeApproximation","i:u o:y");
  add("discreteTrim","離散式微調與響應控制",logic,controls+"TrimAndRespond","i:u o:y",
    {samplePeriod:120,yEqu0:0,uTri:0,yDec:-0.03,yInc:0.03});
  const power = "電力與儲能", dc = "Buildings.Electrical.DC.", ac = "Buildings.Electrical.AC.OnePhase.";
  const loadMode = {fixed:["mode=Buildings.Electrical.Types.Load.VariableZ_P_input"]};
  add("plantLoad","資料中心（連續控制）",power,plant+"DataCenterContinuousTimeControl",
    "b:weaBus o:PDC o:PAC",{},{weather:{pin0:"output"}});
  add("windTurbine","風力發電機",power,dc+"Sources.WindTurbine","i:vWin d:terminal",{scale:200000,h:50,V_nominal:480});
  add("solarArray","定向太陽光電陣列",power,dc+"Sources.PVSimpleOriented","b:weaBus d:terminal",
    {A:200000/800/0.12,til:0.34906585039887,azi:-0.78539816339745,V_nominal:480},{weather:{pin0:"input"}});
  add("battery","直流蓄電池",power,dc+"Storage.Battery","i:P d:terminal o:SOC",{EMax:7.2e9,V_nominal:480});
  add("batteryControl","電池充放電控制",power,controls+"BatteryControl","i:SOC o:y");
  add("acdc","交直流轉換器",power,ac+"Conversion.ACDCConverter","d:terminal_p c:terminal_n",{conversionFactor:1,eta:0.9});
  add("grid","單相電網",power,ac+"Sources.Grid","c:terminal",{f:60,V:480,phiSou:0});
  add("dcLoad","直流負載",power,dc+"Loads.Conductor","i:Pow d:terminal",{V_nominal:480},loadMode);
  add("acLoad","單相感性負載",power,ac+"Loads.Inductive","i:Pow c:terminal",{V_nominal:480},loadMode);
  add("kMinusU","常數減輸入",logic,controls+"KMinusU","i:u o:y",{k:1});
  add("plantFeedback","回授差值",logic,"Modelica.Blocks.Math.Feedback","i:u1 o:y i:u2");
  add("mslGreater","大於門檻",logic,"Modelica.Blocks.Logical.GreaterThreshold","i:u O:y",{threshold:0});
  add("mslOr","邏輯或（MSL）",logic,"Modelica.Blocks.Logical.Or","I:u1 O:y I:u2");
  add("energyIntegral","能量積分",logic,"Modelica.Blocks.Continuous.Integrator","i:u o:y",
    {y_start:0},{fixed:["initType=Modelica.Blocks.Types.Init.InitialState"]});
  for (const [type,name,read] of [
    ["towerApproach","冷卻水塔額定逼近溫差",id=>id("yorkTower")+".TApp_nominal"],
    ["itPower","機房資訊設備功率",id=>id("serverRoom")+".QSou.Q_flow"],
    ["hvacPower","空調系統總功率",id=>["plantFan","pressurePump","condenserPump","yorkTower","electricEIR"]
      .map(type=>id(type)+(type==="yorkTower"?".PFan":".P")).join(" + ")]
  ]) add(type,name,"感測器","Modelica.Blocks.Sources.RealExpression","o:y",{},{reference:id=>"y="+read(id)});
  // Guideline36 uses a fixed Buildings.Media.Water package inside the plant.
  add("g36Plant","Guideline 36 冰水機房",equipment,"Buildings.Examples.ChillerPlant.Guideline36.BaseClasses.Guideline36",
    "j:TChiWatSupResReq w:portCooCoiSup w:portCooCoiRet b:weaBus j:chiPlaReq",
    {mChi_flow_nominal:6,mCon_flow_nominal:6,dTChi:7},{...water,fixedMedium:true,weather:{pin3:"input"}});
  add("coilValve","盤管二通調節閥",equipment,fluid+"Actuators.Valves.TwoWayLinear","w:port_a w:port_b i:y",
    {m_flow_nominal:6,dpValve_nominal:20000,dpFixed_nominal:60000,show_T:true,use_strokeTime:true},water);
  add("airMixer","混風三通",equipment,fluid+"FixedResistances.Junction","a:port_1 a:port_2 a:port_3",
    {flow1:7,flow2:10,flow3:3,dpA:0,dpB:0,dpC:0},{...air,fixed:["energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState"]});
  add("airSink","空氣壓力邊界","流體邊界",fluid+"Sources.Boundary_pT","a:ports[1]",{},{...air,fixed:["nPorts=1"]});
  add("outdoorFlow","外氣流量源（溫度輸入）","流體邊界",fluid+"Sources.MassFlowSource_T","i:T_in a:ports[1]",
    {m_flow:3},{...air,fixed:["nPorts=1","use_T_in=true"]});
  add("returnFlow","回風流量源","流體邊界",fluid+"Sources.MassFlowSource_T","a:ports[1]",
    {m_flow:7,T:301.15},{...air,fixed:["nPorts=1"]});
  add("trueDelay","延遲啟動",logic,cdl+"Logical.TrueDelay","I:u O:y",{delayTime:120});
  add("integerSource","整數常數",logic,cdl+"Integers.Sources.Constant","J:y",{k:1});
  add("integerSwitch","整數切換器",logic,cdl+"Integers.Switch","j:u1 J:y j:u3 I:u2");
  add("requestThreshold","含遲滯的門檻判斷",logic,cdl+"Reals.GreaterThreshold","i:u O:y",{t:0.95,h:0.1});
  const labels = {
    mChi_flow_nominal:"額定冰水質量流率（kg/s）",mCon_flow_nominal:"額定冷卻水質量流率（kg/s）",dTChi:"冰水供回水溫差（K）",
    m_flow:"質量流率（kg/s）",T:"空氣溫度（K）",delayTime:"延遲時間（s）",
    samplePeriod:"取樣週期（s）",yEqu0:"啟動設定值",uTri:"觸發門檻",yDec:"每次下調量",yInc:"每次上調量",
    scale:"風機功率倍率",h:"輪轂高度（m）",V_nominal:"額定電壓（V）",A:"光電板面積（m²）",
    til:"傾角（rad）",azi:"方位角（rad）",EMax:"最大儲能（J）",conversionFactor:"電壓轉換比",
    eta:"轉換效率",f:"頻率（Hz）",V:"電網電壓（V）",phiSou:"相角（rad）",
    rooLen:"機房長度（m）",rooWid:"機房寬度（m）",rooHei:"機房高度（m）",QRoo_flow:"機房熱負載（W）",
    V_start:"初始體積（m³）",T_start:"初始溫度（K）",eps:"熱交換效率",UA_nominal:"額定熱導度（W/K）",
    PFan_Q_flow_nominal:"額定風機功率與散熱能力比",TCooIn_nominal:"額定進水溫度（K）",TCooOut_nominal:"額定出水溫度（K）",
    TAirInWB_nominal:"額定濕球溫度（K）",threshold:"門檻值",deaBan:"控制死帶（K）",dTOff:"停機溫差（K）",dTW:"啟動溫差（K）",
    m1_flow_nominal:"第一側額定質量流率（kg/s）",m2_flow_nominal:"第二側額定質量流率（kg/s）",
    dp1_nominal:"第一側額定壓降（Pa）",dp2_nominal:"第二側額定壓降（Pa）",dpFixed_nominal:"固定壓降（Pa）",
    use_strokeTime:"考慮閥門行程時間",y_start:"初始輸出",
    x0:"輸入下限",x1:"分段轉折點",x2:"輸入上限",y10:"初始壓差比例",y11:"最終壓差比例",
    y20:"初始冰水設定溫度（K）",y21:"最終冰水設定溫度（K）",
    R:"熱阻 (K/W)", C:"熱容量 (J/K)", fixedT:"固定初始溫度", m_flow_nominal:"額定質量流率 (kg/s)",
    dp_nominal:"額定壓差 (Pa)", dpValve_nominal:"閥門額定壓降 (Pa)", dpDamper_nominal:"風門額定壓降 (Pa)",
    T_a_nominal:"入口溫度 (K)",T_b_nominal:"出口溫度 (K)", Q_flow_nominal:"額定熱傳率 (W)",
    allowFlowReversal:"允許逆流", use_riseTime:"使用上升時間", show_T:"顯示溫度", from_dp:"依壓差計算流量",
    flow1:"端口 1 流率 (kg/s)",flow2:"端口 2 流率 (kg/s)",flow3:"端口 3 流率 (kg/s)",
    dpA:"端口 1 壓差 (Pa)",dpB:"端口 2 壓差 (Pa)",dpC:"端口 3 壓差 (Pa)",leak1:"閥口 1 洩漏比",leak2:"閥口 2 洩漏比",
    timeScale:"時間倍率 (s)", time1:"時刻 1",time2:"時刻 2",time3:"時刻 3",load1:"輸出 1",load2:"輸出 2",load3:"輸出 3",
    k:"增益或常數",Ti:"積分時間 (s)",Td:"微分時間 (s)",reverseActing:"反向作用",t:"門檻值",uLow:"下限",uHigh:"上限",
    realTrue:"為真時輸出",realFalse:"為假時輸出",enableTimer:"使用計時器",waitTime:"等待時間 (s)"
  };

  function register(types, media, fields) {
    for (const [type,def] of Object.entries(parts)) {
      types[type] = def;
      if (def.medium) media[type] = [{key:"mediumId", type:def.medium==="air"?"medium":"waterMedium",
        label:def.medium==="air"?"空氣介質":"水介質"}];
      if (def.sides) media[type] = def.sides.map((side,i)=>({key:"medium"+(i+1)+"Id",
        type:side==="air"?"medium":"waterMedium",label:"第 "+(i+1)+" 側"+(side==="air"?"空氣":"水")+"介質"}));
      fields[type] = Object.entries(def.fields).map(([field,value]) => ({
        field,label:type==="requestThreshold" && field==="h" ? "遲滯寬度" :
          field==="dp_nominal" && ["pressureFan","plantFan"].includes(type) ? "額定風壓 (Pa)" :
          field==="dp_nominal" && !["pressurePump","condenserPump"].includes(type) ? "額定壓降 (Pa)" :
          field==="Q_flow_nominal" ? (type==="towerData" || type==="radiator" ? "額定散熱能力 (W)" : "額定供熱能力 (W)") : labels[field] || field,
        default:value,type:typeof value==="boolean"?"boolean":"real",min:-1e12,max:1e12
      }));
    }
  }
  function modifier(type, settings, binding, starts) {
    const def = parts[type], mods = (def.fixed || []).map(mod =>
      mod.replace(/start=(m[12]?_flow_nominal)/g,(_,field)=>"start="+settings.get(field)));
    if (def.sides) mods.push("redeclare package Medium1 = "+binding.medium1Id,"redeclare package Medium2 = "+binding.medium2Id);
    else if (binding && !def.fixedMedium) mods.push("redeclare package Medium = " + binding.mediumId);
    const values = (...keys) => keys.map(k=>settings.get(k)).join(",");
    if (type==="junction" || type==="airMixer") {
      mods.push("m_flow_nominal={"+values("flow1","flow2","flow3")+"}", "dp_nominal={"+values("dpA","dpB","dpC")+"}");
    } else if (type==="schedule") {
      mods.push("table=["+[1,2,3].map(i=>values("time"+i,"load"+i)).join("; ")+"]", "timeScale="+settings.get("timeScale"));
    } else {
      if (type==="threeWay") mods.push("l={"+values("leak1","leak2")+"}");
      for (const [key,value] of settings) {
        if (type==="waterPump") {
          if (value===undefined || (key==="allowFlowReversal" && value)) continue;
          if (key==="startTemperature" || key==="startPressure") {
            mods.push((key==="startTemperature" ? "T_start=" : "p_start=")+value);
            continue;
          }
        }
        if (key==="leak1" || key==="leak2") continue;
        mods.push(key==="fixedT" ? "T(fixed="+value+")" : key+"="+value);
      }
    }
    mods.push(...starts);
    return mods.length ? "("+mods.join(", ")+")" : "";
  }
  return {parts, register, modifier};
})();
