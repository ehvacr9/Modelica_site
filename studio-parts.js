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
        I:"boolean",O:"boolean",j:"integer",J:"integer",g:"gains",G:"gains",v:"vector",V:"vector",l:"vector",L:"vector",s:"step",t:"transition"}[kind[0]];
      if ("iIoOjJvVgGlL".includes(kind[0])) signals[port] = "iIjvgl".includes(kind[0]) ? "input" : "output";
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
  add("temperatureInput","指定溫度邊界","熱源與溫度邊界","Buildings.HeatTransfer.Sources.PrescribedTemperature","i:T h?:port");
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
  // FourPipe exposes three independent fluid circuits and three heating configurations.
  const g36="Buildings.Controls.OBC.ASHRAE.G36.";
  const fcuModes=["None","WaterBased","Electric"];
  const coilNames=["冷房型","熱水加熱型","電熱型"];
  for (const [i,mode] of fcuModes.entries()) {
    const hea=g36+"Types.HeatingCoil."+mode;
    const waterHeat=i===1;
    add("fcu"+mode,"風機盤管（"+coilNames[i]+"）",equipment,fluid+"ZoneEquipment.FourPipe",
      "i:uFan i:uCoo o:yFan_actual o:TAirSup a:port_air_a a:port_air_b w:port_CHW_a w:port_CHW_b"+
      (i?" i:uHea":"")+(waterHeat?" w:port_HW_a w:port_HW_b":""),
      {QCooCoi_flow_nominal:-20000,dpAir_nominal:100,mCooCoiWat_flow_nominal:1.1936,dpCooCoiWat_nominal:1000,
        mAir_flow_nominal:0.958635,...(i && {QHeaCoi_flow_nominal:10000}),
        ...(waterHeat && {mHeaCoiWat_flow_nominal:0.3582140625,dpHeaCoiWat_nominal:1000})},
      {sides:waterHeat?["air","water","water"]:["air","water"],fcu:true,fixed:["heaCoiTyp="+hea]});
    add("fcuControl"+mode,"G36 風機盤管控制器（"+coilNames[i]+"）",logic,g36+"FanCoilUnits.Controller",
      "i:warUpTim i:cooDowTim i:setAdj j:uCooDemLimLev j:uHeaDemLimLev i:tNexOcc I:u1Occ i:TOccHeaSet i:TOccCooSet "+
      "i:TUnoCooSet i:TUnoHeaSet I:u1Fan i:TZon i:TSup o:yFan o:yCooCoi"+(i?" o:yHeaCoi":""),
      {kCoo:0.1,TiCoo:60,kHea:0.05,TiHea:120,kCooCoi:0.1,TiCooCoi:120,kHeaCoi:0.005,TiHeaCoi:200,
        TSupSet_max:308.15,TSupSet_min:285.85},
      {fixed:["cooCoi="+g36+"Types.CoolingCoil.WaterBased","heaCoi="+hea,
        ...["cooConTyp","heaConTyp","cooCoiConTyp",...(i?["heaCoiConTyp"]:[])].map(k=>k+"="+cdl+"Types.SimpleController.PI")]});
  }
  add("fcuZone","混合空氣熱區（北向外窗）",thermal,"Buildings.ThermalZones.Detailed.MixedAir",
    "a:ports[1] a:ports[2] h:heaPorAir b:weaBus v?:uSha g:qGai_flow",
    {AFlo:208,hRoo:2.74,wSou:49.91,wNor:40.76,wSid:6.47,hWin:1.5,winWalRat:0.33},
    {...air,weather:{pin3:"input"}});
  for (const n of [1,3]) add("fcuWater"+n,"定壓定溫水邊界（"+n+" 接口）",equipment,fluid+"Sources.Boundary_pT",
    n===1?"w:ports[1]":"w:ports[1] w:ports[2] w:ports[3]",{p:100000,T:288.15},{...water,fixed:["nPorts="+n]});
  add("fcuWeather","芝加哥氣象資料",thermal,"Buildings.BoundaryConditions.WeatherData.ReaderTMY3","b:weaBus",{},
    {weather:{pin0:"output"},fixed:['filNam=Modelica.Utilities.Files.loadResource("modelica://Buildings/Resources/weatherdata/USA_IL_Chicago-OHare.Intl.AP.725300_TMY3.mos")',"computeWetBulbTemperature=false"]});
  add("fcuShade","遮陽訊號複製器",logic,"Modelica.Blocks.Routing.Replicator","i:u V:y",{},{fixed:["nout=1"]});
  add("fcuLoad","室內熱得比例排程",logic,"Modelica.Blocks.Sources.CombiTimeTable","L:y",{timeScale:3600},
    {fixed:["table=[0,0.05;8,0.05;9,0.9;12,0.9;12,0.8;13,0.8;13,1;17,1;19,0.1;24,0.05]","extrapolation=Modelica.Blocks.Types.Extrapolation.Periodic"]});
  add("fcuMatrix","輻射、對流與潛熱分配",logic,"Modelica.Blocks.Math.MatrixGain","l:u G:y",{density:20});
  add("fcuGain","三分量熱得增益",logic,"Modelica.Blocks.Math.Gain","g:u G:y",{k:1});
  add("fcuTimer","風機運轉確認計時器",logic,cdl+"Logical.Timer","I:u O:passed",{t:120});
  add("fcuOccupancy","使用時段排程",logic,"Buildings.Controls.SetPoints.OccupancySchedule","o:tNexOcc O:occupied",
    {occupiedStart:21600,occupiedEnd:68400});
  add("fcuSetpoint","CDL 實數常數",logic,cdl+"Reals.Sources.Constant","o:y",{k:1});
  // Air-handling systems use the same top-level connectors as Buildings 14.
  const sz="Buildings.Air.Systems.SingleZone.VAV.", mz="Buildings.Examples.VAVReheat.BaseClasses.";
  const weatherClass="Buildings.BoundaryConditions.WeatherData.ReaderTMY3";
  const airWater={sides:["air","water"],packages:["MediumA","MediumW"]};
  add("szVav","單區變風量空調箱",equipment,sz+"ChillerDXHeatingEconomizer",
    "a:supplyAir a:returnAir b:weaBus i:uHea i:TSetChi I:chiOn i:uCooVal i:uFan i:uEco o:TSup o:TMix o:PFan o:QHea_flow o:PCoo o:PPum",
    {mAir_flow_nominal:0.75,etaHea_nominal:0.99,QHea_flow_nominal:7000,QCoo_flow_nominal:-10000,TSupChi_nominal:279.15},
    {...airWater,weather:{pin2:"input"}});
  add("szZone","單區熱區（BESTEST 600）",thermal,sz+"Examples.BaseClasses.Room",
    "a:supplyAir a:returnAir b:weaBus o:TRooAir",{mAir_flow_nominal:0.75},{...air,packages:["MediumA"],weather:{pin2:"input"}});
  add("szController","G36 單區變風量控制器",logic,g36+"AHUs.SingleZone.VAV.Controller",
    "i:TOccHeaSet i:TOccCooSet i:TUnoHeaSet i:TUnoCooSet i:warUpTim i:cooDowTim j:uCooDemLimLev j:uHeaDemLimLev I:u1Win I:u1SofSwiRes I:u1Occ i:tNexOcc i:TOut i:TZon i:TAirSup i:TAirMix o:yHeaCoi o:yCooCoi o:ySupFan o:yOutDam o:TZonCooSet i:uCooCoi_actual i:uHeaCoi_actual i:uSupFan_actual",
    {kHea:0.1,kCoo:0.1,TiCoo:120,TiHea:120,TSupDew_max:297.15,maxHeaSpe:0.2,maxCooSpe:1,minSpe:0.1,kCooCoi:1,
      VOutMin_flow:0.0144,VOutDes_flow:0.025,kMod:4,TSup_max:343.15,TSup_min:286.15},
    {fixed:["eneStd=EnergyStandard.ASHRAE90_1","venStd=VentilationStandard.ASHRAE62_1","ecoHigLimCon=ControlEconomizer.FixedDryBulb",
      "ashCliZon=ASHRAEClimateZone.Zone_6B","freSta=FreezeStat.No_freeze_stat","buiPreCon=PressureControl.BarometricRelief"]
      .map(s=>s.replace("=", "="+g36+"Types.")).concat(["VAreBreZon_flow=0.0144","VPopBreZon_flow=0.0075","have_winSen=true",
        "have_CO2Sen=false","have_locAdj=false","ignDemLim=false","have_occSen=false","outDamMinFloMinSpe=0.2304",
        "outDamMinFloMaxSpe=0.02304","outDamDesFloMinSpe=0.4","outDamDesFloMaxSpe=0.04"])});
  add("szWeather","乾冷氣候氣象資料",thermal,weatherClass,"b:weaBus",{},
    {weather:{pin0:"output"},fixed:['filNam=Modelica.Utilities.Files.loadResource("modelica://Buildings/Resources/weatherdata/DRYCOLD.mos")',"computeWetBulbTemperature=false"]});
  add("ahuWeatherBus","空調箱氣象匯流排",thermal,"Buildings.BoundaryConditions.WeatherData.Bus","b: o:TDryBul");
  add("ahuFeedback","室溫偏差",logic,"Modelica.Blocks.Math.Feedback","i:u1 o:y i:u2");
  add("ahuBoolean","布林常數",logic,"Modelica.Blocks.Sources.BooleanConstant","O:y",{k:true});
  add("ahuEnergy","空調耗能加總",logic,"Modelica.Blocks.Math.MultiSum","i:u[1] i:u[2] i:u[3] i:u[4] o:y",{},{fixed:["nu=4"]});
  const zones=["Sou","Eas","Nor","Wes","Cor"];
  const ducts=(fn)=>zones.flatMap((z,i)=>fn(z,i+1)).join(" ");
  add("mzFloor","五區辦公樓層",thermal,mz+"Floor",ducts(z=>["a:ports"+z+"[1]","a:ports"+z+"[2]"])+" b:weaBus L:TRooAir",
    {sampleModel:true},{...air,weather:{pin10:"input"}});
  for (const mode of ["ASHRAE2006","Guideline36"])
    add("mz"+mode,"五區再熱變風量系統（"+mode+"）",equipment,mz+mode,
      ducts((_,i)=>["a:port_supAir["+i+"]","a:port_retAir["+i+"]"])+
      " b:weaBus l:TRoo w:portHeaCoiSup w:portHeaCoiRet w:portCooCoiSup w:portCooCoiRet w:portHeaTerSup w:portHeaTerRet",
      {ACHSou:6,ACHEas:9,ACHNor:6,ACHWes:7,ACHCor:6,THeaWatInl_nominal:318.15},
      {...airWater,weather:{pin10:"input"},floor:true});
  add("ahuPressure","室內絕對壓力感測器","感測器",fluid+"Sensors.Pressure","a:port o:p",{},air);
  add("ahuResistance","風管阻力",equipment,fluid+"FixedResistances.PressureDrop","a:port_a a:port_b",{m_flow_nominal:1,dp_nominal:100},air);
  for (const n of [2,3]) add("ahuAir"+n,"空氣壓力邊界（"+n+" 接口）","流體邊界",fluid+"Sources.Boundary_pT",
    "a:ports[1] a:ports[2]"+(n===3?" a:ports[3]":""),{},{...air,fixed:["nPorts="+n]});
  add("ahuWater","水壓力邊界（雙接口）","流體邊界",fluid+"Sources.Boundary_pT","w:ports[1] w:ports[2]",{},{...water,fixed:["nPorts=2"]});
  add("ahuWeather","芝加哥氣象資料（含濕球）",thermal,weatherClass,"b:weaBus",{},
    {weather:{pin0:"output"},fixed:[parts.fcuWeather.fixed[0]]});
  // Equipment test circuits from Buildings.Fluid. Keep source conditions editable.
  const src="Modelica.Blocks.Sources.", logical="Modelica.Blocks.Logical.";
  const bound=fluid+"Sources.Boundary_pT", pipe=fluid+"FixedResistances.PressureDrop";
  const dx=fluid+"DXSystems.Cooling.AirSource.";
  const ramp={height:5,offset:288.15,startTime:300,duration:2000};
  add("tempRamp","溫度斜坡訊號",logic,src+"Ramp","o:y",ramp);
  add("runPulse","週期脈波",logic,src+"Pulse","o:y",{period:1800,width:50});
  add("speedStep","轉速步階訊號",logic,src+"Step","o:y",{height:-1,offset:1,startTime:150});
  add("coolPID","冷卻比例積分控制器",logic,"Buildings.Controls.Continuous.LimPID","i:u_s o:y i:u_m",
    {k:1,Ti:60,Td:1,reverseActing:false,yMin:0});
  add("tempBand","溫度啟停控制器",logic,logical+"OnOffController","i:reference O:y i:u",{bandwidth:1,pre_y_start:false});
  add("realSelect","數值切換器",logic,logical+"Switch","i:u1 o:y i:u3 I:u2");
  add("waterLoss","水管阻力",equipment,pipe,"w:port_a w:port_b",{m_flow_nominal:1,dp_nominal:1000,from_dp:false},water);
  add("airLoss","風管阻力（壓差求流量）",equipment,pipe,"a:port_a a:port_b",{m_flow_nominal:1,dp_nominal:100,from_dp:true},air);
  add("testProbe","風管溫度感測器","感測器",fluid+"Sensors.TemperatureTwoPort","a:port_a a:port_b o:T",{m_flow_nominal:1,tau:1},air);
  add("testWater","水側壓力與溫度邊界","流體邊界",bound,"w:ports[1]",{p:101325,T:293.15},{...water,fixed:["nPorts=1"]});
  add("inletWater","變溫水壓力邊界","流體邊界",bound,"w:ports[1] i:T_in",{p:312000},{...water,fixed:["nPorts=1","use_T_in=true"]});
  add("returnWater","雙接口定溫水槽","流體邊界",bound,"w:ports[1] w:ports[2]",{T:293.15},{...water,fixed:["nPorts=2"]});
  add("inletAir","變溫變濕空氣邊界","流體邊界",bound,"a:ports[1] i:T_in v:X_in",{p:101625,T:303.15},
    {...air,fixed:["nPorts=1","use_T_in=true","use_X_in=true","X={0.02,0.98}"]});
  add("testAir","空氣出口邊界","流體邊界",bound,"a:ports[1]",{p:101325,T:303.15},{...air,fixed:["nPorts=1"]});
  add("humidityX","相對濕度轉質量分率",logic,"Buildings.Utilities.Psychrometrics.X_pTphi","i:phi V:X i:T",{},{fixed:["use_p_in=false"]});
  add("coilValveEq","冰水等百分比二通閥",equipment,fluid+"Actuators.Valves.TwoWayEqualPercentage","w:port_a w:port_b i:y",
    {m_flow_nominal:0.1,dpValve_nominal:6000},water);
  add("supplySchedule","送風溫度排程",logic,src+"TimeTable","o:y",{TBase:288.15,THigh:298.15,TLow:283.15},
    {custom:([a,b,c])=>["table=[0,"+a+";600,"+a+";600,"+b+";1200,"+b+";1800,"+c+";2400,"+c+";2400,"+a+"]"]});
  for (const [type,title,factor] of [
    ["ratedWetCoil","逆流濕式冷卻盤管（設計溫度）","2*"],
    ["flowWetCoil","變流量逆流濕式冷卻盤管",""]
  ]) add(type,title,equipment,fluid+"HeatExchangers.WetCoilCounterFlow",
    "w:port_a1 w:port_b1 a:port_a2 a:port_b2",{m1_flow_nominal:0.1,m2_flow_nominal:0.028,dp1_nominal:3000,dp2_nominal:200,
      T_a1_nominal:278.15,T_b1_nominal:283.15,T_a2_nominal:303.15,T_b2_nominal:288.15},
    {sides:["water","air"],fixed:[dynamics,"show_T=true","allowFlowReversal1=true","allowFlowReversal2=true"],
     custom:([m,n,p,q,a,b,c,d])=>["m1_flow_nominal="+m,"m2_flow_nominal="+n,"dp1_nominal="+p,"dp2_nominal="+q,
       "UA_nominal="+factor+"("+m+")*4200*("+a+"-("+b+"))/Buildings.Fluid.HeatExchangers.BaseClasses.lmtd("+[a,b,c,d].join(",")+")"]});
  add("eirSource","變溫定流量水源","流體邊界",fluid+"Sources.MassFlowSource_T","w:ports[1] i:T_in",{m_flow:1,T:298.15},
    {...water,fixed:["nPorts=1","use_T_in=true"]});
  add("eirMcQuay","水冷式冰水主機（McQuay 471 kW）",equipment,fluid+"Chillers.ElectricEIR",ports+" I:on i:TSet",
    {dp1_nominal:6000,dp2_nominal:6000},{sides:["water","water"],fixed:[dynamics,
      "per=Buildings.Fluid.Chillers.Data.ElectricEIR.ElectricEIRChiller_McQuay_WSC_471kW_5_89COP_Vanes()"]});
  for (const constant of [true,false]) add(constant?"fixedSpeedPump":"speedPump",constant?"定速泵浦":"變速泵浦",equipment,
    fluid+"Movers.SpeedControlled_y","w:port_a w:port_b"+(constant?"":" i:y"),{VMax:0.001,dpMax:8000},
    {...water,fixed:[dynamics,...(constant?["inputType=Buildings.Fluid.Types.InputType.Constant"]:[])],
     custom:([v,p])=>["per(pressure(V_flow={0,"+v+"},dp={"+p+",0}))"]});
  add("testTower","冷卻水塔（出水溫度回授）",equipment,fluid+"HeatExchangers.CoolingTowers.YorkCalc",
    "w:port_a w:port_b i:TWetBul i:y o:TLvg",{Q_flow_nominal:-11676,dp_nominal:6000},
    {...water,fixed:[dynamics,"show_T=true"],custom:([q,p])=>["dat=Buildings.Fluid.HeatExchangers.CoolingTowers.Data.YorkCalc.Generic(Q_flow_nominal="+q+",dp_nominal="+p+")"]});
  add("sfWeather","舊金山氣象資料（含濕球）",thermal,weatherClass,"b:weaBus",{},
    {weather:{pin0:"output"},fixed:['filNam=Modelica.Utilities.Files.loadResource("modelica://Buildings/Resources/weatherdata/USA_CA_San.Francisco.Intl.AP.724940_TMY3.mos")',"computeWetBulbTemperature=true"]});
  add("wetBus","濕球溫度匯流排",thermal,"Buildings.BoundaryConditions.WeatherData.Bus","b: o:TWetBul");
  add("towerVolume","三接口混合水槽",equipment,fluid+"MixingVolumes.MixingVolume","w:ports[1] w:ports[2] w:ports[3] h:heatPort",
    {V:0.5,m_flow_nominal:0.5},{...water,fixed:[dynamics,"nPorts=3"]});
  add("testHeat","定熱負載","熱源與溫度邊界",heat+"Sources.FixedHeatFlow","h:port",{Q_flow:5250});
  add("dxWeather","芝加哥氣象資料（固定大氣壓）",thermal,weatherClass,"b:weaBus",{TDryBul:303.15},
    {weather:{pin0:"output"},fixed:[parts.fcuWeather.fixed[0],"pAtmSou=Buildings.BoundaryConditions.Types.DataSource.Parameter"]});
  add("dxOutside","室外空氣（六接口）","流體邊界",fluid+"Sources.Outside",
    "a:ports[1] a:ports[2] a:ports[3] a:ports[4] a:ports[5] a:ports[6] b:weaBus",{},{...air,weather:{pin6:"input"},fixed:["nPorts=6"]});
  add("dxRoom","直膨空調測試房間",thermal,dx+"Examples.SpaceCooling.SimpleRoom","a:ports[1] a:ports[2] i:TOutDryBul o:TRoo",
    {QRooInt_flow:1000,mA_flow_nominal:0.65},{...air,fixed:["nPorts=2"]});
  add("dxFan","穩態流量控制風機",equipment,fluid+"Movers.FlowControlled_m_flow","a:port_a a:port_b i:m_flow_in",
    {m_flow_nominal:0.65},{...air,fixed:["energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState"]});
  add("dxRecovery","定效率空氣熱回收器",equipment,fluid+"HeatExchangers.ConstantEffectiveness",
    "a:port_a1 a:port_b1 a:port_a2 a:port_b2",{m1_flow_nominal:0.65,m2_flow_nominal:0.65,dp1_nominal:200,dp2_nominal:200,eps:0.8},{sides:["air","air"]});
  add("twoStage","雙段式壓縮機控制器",logic,dx+"Examples.SpaceCooling.ControllerTwoStage","i:reference J:stage i:u",{bandwidth:1});
  add("dxP","變頻壓縮機比例控制器",logic,"Buildings.Controls.Continuous.LimPID","i:u_s o:y i:u_m",{k:1},
    {fixed:["controllerType=Modelica.Blocks.Types.SimpleController.P","Ti=1","Td=1","reverseActing=false"]});
  add("dxEnergy","壓縮機耗電量積分",logic,"Modelica.Blocks.Continuous.Integrator","i:u o:y",{k:1},{fixed:['y(unit="J")']});
  for (const [kind,title,input] of [["SingleSpeed","定頻","I:on"],["MultiStage","多段式","j:stage"],["VariableSpeed","變頻","i:speRat"]]) {
    add("dx"+kind,title+"直膨冷卻盤管",equipment,dx+kind,"a:port_a a:port_b i:TOut "+input+" o:P",
      {Q_flow_nominal:-9000,m_flow_nominal:0.65,COP_nominal:3,SHR_nominal:0.7,dp_nominal:400},
      {...air,fixed:[dynamics,...(kind==="VariableSpeed"?["minSpeRat=0.2"]:[])],record:([q,m,cop,shr])=>{
        const base=dx+"Data.Generic.BaseClasses.";
        const speeds=kind==="SingleSpeed"?[1800]:[900,2400];
        const stages=speeds.map(speed=>{
          const ratio=speed===900?"*900/2400":"";
          return base+"Stage(spe="+speed+"/60, nomVal="+base+"NominalValues(Q_flow_nominal=("+q+")"+ratio+
            ",COP_nominal="+cop+",SHR_nominal="+shr+",m_flow_nominal=("+m+")"+ratio+"),perCur="+dx+"Examples.PerformanceCurves.Curve_I())";
        });
        return dx+"Data.Generic.DXCoil @name(nSta="+speeds.length+",sta={"+stages.join(",")+"})";
      }});
  }
  // VAV and static pressure experiments.
  const fanTypes=fluid+"Movers.BaseClasses.Types.";
  const fanMethod=method=>"etaHydMet="+fanTypes+"HydraulicEfficiencyMethod."+method+
    ", etaMotMet="+fanTypes+"MotorEfficiencyMethod.NotProvided";
  const speedFan=fluid+"Movers.SpeedControlled_y";
  const fanPins="a:port_a a:port_b i:y";
  add("curveFan","變速風機（實測功率曲線）",equipment,speedFan,fanPins,{},
    {...air,fixed:[dynamics,"redeclare "+fluid+"Movers.Examples.Data.EnglanderNorford1992 per("+fanMethod("Power_VolumeFlowRate")+")"]});
  for (const euler of [true,false]) {
    add(euler?"eulerFan":"efficiencyFan",euler?"變速風機（歐拉數法）":"變速風機（固定效率）",equipment,speedFan,fanPins,
      euler?{peakFlow:23.022856,peakDp:1211.1604,peakEta:0.74030644}:{peakEta:0.7},
      {...air,fixed:[dynamics],custom:()=>[],
       reference:(id,settings)=>{
         const values=[...settings.values()];
         const method=euler?"peak(V_flow="+values[0]+",dp="+values[1]+",eta="+values[2]+")":"efficiency(eta={"+values[0]+"})";
         const per=id("curveFan")+".per.";
         return "per("+method+",powerOrEfficiencyIsHydraulic="+per+"powerOrEfficiencyIsHydraulic,pressure="+per+"pressure,"+
           fanMethod(euler?"EulerNumber":"Efficiency_VolumeFlowRate")+")";
       }});
  }
  // A calibration point on a pressure curve need not equal the fan design flow.
  add("ductReference","風管阻力（基準流量）",equipment,pipe,"a:port_a a:port_b",
    {referenceFlow:1,dp_nominal:100,from_dp:true},
    {...air,custom:([m,p,f])=>["m_flow_nominal="+m,"dp_nominal="+p,"from_dp="+f]});
  add("airSix","空氣壓力邊界（六接口）","流體邊界",bound,Array.from({length:6},(_,i)=>"a:ports["+(i+1)+"]").join(" "),
    {p:101325,T:293.15},{...air,fixed:["nPorts=6"]});
  add("resetDamper","變風量箱風門",equipment,fluid+"Actuators.Dampers.Exponential",fanPins,
    {m_flow_nominal:1,dpDamper_nominal:200,y_start:0},air);
  add("damperRamp","風門開度斜坡訊號",logic,src+"Ramp","o:y",{height:1,duration:3600,offset:0});
  for (const gas of [true,false]) add(gas?"ductPressure":"waterPressure",gas?"風管壓差感測器":"水管壓差感測器",
    "感測器",fluid+"Sensors.RelativePressure",gas?"a:port_a a:port_b o:p_rel":"w:port_a w:port_b o:p_rel",{},gas?air:water);
  add("co2Suite","多室 CO₂ 變風量控制區",thermal,"Buildings.Examples.VAVCO2.BaseClasses.Suite",
    "a:port_aSup a:port_bExh i:p o:p_rel",{scaM_flow:1,l:0.0006708204},air);
  add("mixingBox","外氣回風混合箱",equipment,fluid+"Actuators.Dampers.MixingBox",
    "a:port_Out a:port_Sup a:port_Ret a:port_Exh i:y",
    {mOut_flow_nominal:1,mRec_flow_nominal:1,mExh_flow_nominal:1,dpDamExh_nominal:0.27,dpDamOut_nominal:0.27,
      dpDamRec_nominal:0.27,dpFixExh_nominal:0.467,dpFixOut_nominal:0.467,dpFixRec_nominal:0.665,l:0.0006708204},
    {...air,fixed:["allowFlowReversal=true","from_dp=false","use_strokeTime=false"]});
  add("outsidePressure","雙接口外氣壓力輸入","流體邊界",bound,"a:ports[1] a:ports[2] i:p_in",{T:293.15},
    {...air,fixed:["nPorts=2","use_p_in=true"]});
  for (const supply of [true,false]) add(supply?"supplyDpFan":"returnDpFan",supply?"壓差控制送風機":"壓差控制回風機",equipment,
    fluid+"Movers.FlowControlled_dp","a:port_a a:port_b i:dp_in",{m_flow_nominal:10.5252},
    {...air,fixed:[dynamics,"use_riseTime=false","init=Modelica.Blocks.Types.Init.InitialState",
      "per(pressure(final V_flow="+(supply?"{0,11.08,14.9}, dp={1508,743,100}":"{2.676,11.05}, dp={600,100}")+"))"]});
  add("ductP","風壓比例控制器",logic,"Buildings.Controls.Continuous.LimPID","i:u_s o:y i:u_m",
    {k:0.1,yMin:0,yMax:1},{fixed:["controllerType=Modelica.Blocks.Types.SimpleController.P","Ti=60","Td=60"]});
  add("onPulse","週期啟停排程",logic,src+"BooleanPulse","O:y",{period:86400,startTime:21600,width:50});
  add("rateLimiter","上升速率限制器",logic,cdl+"Reals.LimitSlewRate","i:u o:y",{raisingSlewRate:1/120});

  const hyd=fluid+"HydronicConfigurations.";
  const active=hyd+"ActiveNetworks.";
  const cooling=hyd+"Types.Control.Cooling";
  add("waterRef","雙接口水壓基準","流體邊界",bound,"w:ports[1] w:ports[2]",{p:200000,T:276.15},
    {...water,fixed:["nPorts=2"]});
  add("primaryPump","一次側變流量泵浦",equipment,hyd+"Components.Pump","w:port_a w:port_b i:y I:y1",
    {m_flow_nominal:1,dp_nominal:15000},{...water,fixed:[dynamics,"addPowerToMedium=false","use_riseTime=true"]});
  add("liquidProbe","水溫感測器（含初始水溫）","感測器",fluid+"Sensors.TemperatureTwoPort","w:port_a w:port_b o:T",
    {m_flow_nominal:1,T_start:276.15,tau:1},water);
  for (const n of [3,4]) add("returnDelay"+n,"回水混合延遲（"+n+" 接口）",equipment,fluid+"Delays.DelayFirstOrder",
    Array.from({length:n},(_,i)=>"w:ports["+(i+1)+"]").join(" "),{m_flow_nominal:1},{...water,fixed:[dynamics,"nPorts="+n]});
  add("injection","二通閥變流量注入迴路",equipment,active+"InjectionTwoWay",
    ports+" j:mode i:set i:yPum",{m1_flow_nominal:1,m2_flow_nominal:1,dp1_nominal:10000,dp2_nominal:65000,dpBal1_nominal:0},
    {...water,fixed:[dynamics,"use_lumFloRes=true","typCtl="+cooling,"pum(addPowerToMedium=false)",
      "typPum="+hyd+"Types.Pump.VariableInput","typVar="+hyd+"Types.ControlVariable.SupplyTemperature"]});
  // Redeclaring both loads in InjectionTwoWayVariable restores the terminal
  // default mAir_flow_nominal = abs(Q_flow_nominal)/10/1015.
  add("branchLoad","二通閥冷卻末端",equipment,active+"Examples.BaseClasses.LoadTwoWayValveControl",
    "w:port_a w:port_b i:u j:mode o:yVal_actual",
    {mLiq_flow_nominal:2.46,TAirEnt_nominal:298.75,phiAirEnt_nominal:0.5,
      TLiqEnt_nominal:277.55,TLiqLvg_nominal:286.65,dpTer_nominal:30000,dpValve_nominal:30000,dpBal1_nominal:0},
    {...water,packages:["MediumLiq"],fixed:[dynamics,"typ="+cooling]});
  add("hydMode","水路運轉時段",logic,cdl+"Integers.Sources.TimeTable","J:y[1]",{startHour:6,endHour:22},
    {custom:([a,b])=>["table=[0,0;"+a+",0;"+a+",1;"+b+",1;"+b+",0;24,0]","timeScale=3600","period=86400"]});
  add("hydLoads","雙區負載排程",logic,cdl+"Reals.Sources.TimeTable","o:y[1] o:y[2]",{load1:1,load2:1},
    {custom:([a,b])=>["table=[0,0,0;6,0,0;6.1,"+a+","+b+";8,"+a+","+b+";9,"+a+",0;14,0.5*("+a+"),0;14.5,0,0;16,0,0;17,0,"+b+";21,0,"+b+";22,0,0;24,0,0]","timeScale=3600"]});
  add("modeEnabled","水路啟用判斷",logic,cdl+"Integers.GreaterThreshold","j:u O:y",{},{fixed:["t="+hyd+"Controls.OperatingModes.disabled"]});
  add("pumpReset","一次側泵浦壓差控制器",logic,cdl+"Reals.PIDWithReset","i:u_s o:y i:u_m I:trigger",{k:0.1,Ti:60,r:10000,y_reset:0});
  add("modePID","含運轉模式的水路控制器",logic,hyd+"Controls.PIDWithOperatingMode","i:u_s o:y i:u_m j:mode",
    {k:0.1,Ti:60,r:10000,y_reset:0,reverseActing:true});
  add("valveMax","最大閥門開度",logic,cdl+"Reals.Max","i:u1 o:y i:u2");
  add("temperaturePass","水溫設定值傳遞",logic,"Modelica.Blocks.Routing.RealPassThrough","i:u o:y");
  // Convert actual inlet volume to wet-air mass at standard atmospheric pressure.
  // Buildings.Media.Air uses a simplified density, so use the gas mixture here.
  add("moistAirSupply","濕空氣體積流量源（標準大氣壓）","流體邊界",fluid+"Sources.MassFlowSource_T","a:ports[1]",
    {VIn:1,TIn:293.15,phiIn:0.5},{...air,fixed:["nPorts=1"],custom:([v,t,phi])=>{
      const x="Buildings.Utilities.Psychrometrics.Functions.X_pTphi(101325,"+t+","+phi+")";
      return ["T="+t,"X={"+x+",1-"+x+"}","m_flow=("+v+")*101325/((287.05+(461.52-287.05)*"+x+")*("+t+"))"];
    }});
  // Only library classes. Each port is a connector of the named MSL / Buildings block.
  const psy="Buildings.Utilities.Psychrometrics.";
  add("inverse","反算約束",logic,"Modelica.Blocks.Math.InverseBlockConstraints","i:u1 i:u2 o:y1 o:y2");
  add("division","除法器",logic,"Modelica.Blocks.Math.Division","i:u1 i:u2 o:y",{},
    {description:"輸出 y = u1 / u2，分母不可為零。例題 3-8 將潛熱負荷（W）除以水蒸氣比焓（J/kg），得到室內水蒸氣產生率（kg/s）。"});
  add("vaporProperty","常數（空氣中水蒸氣比焓）",logic,src+"Constant","o:y",{TRoom:298.15},{
    custom:([t])=>["k=Buildings.Media.Air.enthalpyOfCondensingGas("+t+")"],
    description:"採用 Modelica 常數訊號，將 k 設為 Buildings.Media.Air.enthalpyOfCondensingGas(TRoom)。輸入溫度為 K，輸出為濕空氣模型中水蒸氣的比焓（J/kg），與室內能量平衡使用相同焓基準。"});
  add("product","乘法器",logic,"Modelica.Blocks.Math.Product","i:u1 i:u2 o:y");
  add("wetTemperature","濕球溫度",logic,psy+"TWetBul_TDryBulPhi","i:TDryBul i:phi i:p o:TWetBul",{},
    {fixed:["redeclare package Medium=Buildings.Media.Air","approximateWetBulb=false"]});
  add("airDensity","濕空氣密度",logic,psy+"Density_pTX","i:T i:X_w i:p o:d");
  add("airFractions","濕空氣質量分率",logic,psy+"X_pTphi","i:T i:phi V:X o:X[1]",{},{fixed:["use_p_in=false"]});
  add("airFlowTX","定溫變流量空氣源（含濕度輸入）","流體邊界",fluid+"Sources.MassFlowSource_T",
    "a:ports[1] i:m_flow_in v:X_in",{T:293.15},{...air,fixed:["nPorts=1","use_m_flow_in=true","use_X_in=true"]});
  add("mixAirVolume","三接口空氣混合容積",thermal,fluid+"MixingVolumes.MixingVolume",
    "a:ports[1] a:ports[2] a:ports[3] h?:heatPort",{V:1,m_flow_nominal:1},
    {...air,fixed:["nPorts=3","energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState"]});
  add("waterFractionProbe","風管水蒸氣質量分率感測器","感測器",fluid+"Sensors.MassFractionTwoPort",
    "a:port_a a:port_b o:X",{m_flow_nominal:1,tau:1},air);
  add("dryAirRatio","乾基含濕比換算",logic,psy+"ToDryAir","i:XiTotalAir o:XiDry");
  parts.mixAirVolume.description="三接口共用同一混合狀態，流向由各端口質量流率決定。採穩態質量與能量平衡，未接 heatPort 時視為絕熱。出口含濕比依乾空氣流率加權（教材式 3-46）。額定流率用於數值計算，實際流率由外部風路決定。";
  parts.waterFractionProbe.description="量測流經風管的水蒸氣質量分率 X（kg 水蒸氣/kg 濕空氣）。時間常數設為 0 秒時直接讀取穩態值。若要與濕空氣線圖比對，請將 X 接至乾基含濕比換算元件。";
  parts.dryAirRatio.description="將水蒸氣質量分率 XiTotalAir 換算為乾基含濕比 XiDry = XiTotalAir / (1 − XiTotalAir)，單位為 kg 水蒸氣/kg 乾空氣。輸入範圍為 0 至小於 1，不能直接輸入相對濕度。";
  add("moistVolume","濕空氣混合容積",thermal,fluid+"MixingVolumes.MixingVolumeMoistAir",
    "a:ports[1] a:ports[2] i:mWat_flow h:heatPort o:X_w",{V:1,m_flow_nominal:1},
    {...air,fixed:["nPorts=2","simplify_mWat_flow=false","prescribedHeatFlowRate=false",
      "energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState","massDynamics=Modelica.Fluid.Types.Dynamics.SteadyState"]});
  add("heatMeter","熱流率計","感測器",heat+"Sensors.HeatFlowSensor","h:port_a h:port_b o:Q_flow");
  add("airHeaterU","比例式空氣加熱器",equipment,fluid+"HeatExchangers.HeaterCooler_u","a:port_a a:port_b i:u",
    {m_flow_nominal:1,Q_flow_nominal:30000,dp_nominal:0},{...air,fixed:["energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState","show_T=true"]});
  // Property calls are constant parameter bindings of MSL sources, not local classes.
  add("steamProperty","常數（飽和蒸氣比焓）",logic,src+"Constant","o:y",{TSteam:373.15},
    {custom:([t])=>["k=Modelica.Media.Water.StandardWater.dewEnthalpy(Modelica.Media.Water.StandardWater.setSat_T("+t+"))"]});
  add("waterProperty","常數（液態水比焓）",logic,src+"Constant","o:y",{TDrain:288.15},
    {custom:([t])=>["k=Buildings.Media.Air.enthalpyOfLiquid("+t+")"]});
  add("supplyAirHeater","送風溫度控制加熱器",equipment,fluid+"HeatExchangers.Heater_T",
    "a:port_a a:port_b i:TSet",{m_flow_nominal:1,dp_nominal:0},
    {...air,fixed:["energyDynamics=Modelica.Fluid.Types.Dynamics.SteadyState","show_T=true"]});
  parts.airFlowTX.description="入口乾球溫度 T（K）固定，m_flow_in 為濕空氣質量流率（kg/s），X_in 為水蒸氣與乾空氣的質量分率向量，兩者相加須為 1。若已知體積流率，先乘以入口濕空氣密度。";
  parts.airDensity.description="以乾球溫度 T（K）、絕對壓力 p（Pa）和濕基水蒸氣質量分率 X_w 計算濕空氣密度 d（kg/m³），用來將實際風量換算為質量流率。";
  parts.airFractions.description="由乾球溫度 T（K）和相對濕度 phi（0～1）求標準大氣壓下的質量分率。X[1] 是水蒸氣占濕空氣的比例，完整向量 X 可接到濕空氣源。";
  parts.testProbe.description="量測風管內通過的空氣乾球溫度 T（K），不產生壓降。時間常數 tau（秒）為額定流率下的感測延遲，設為 0 時直接顯示穩態值。";
  parts.moistAirSupply.description="以入口實際風量 VIn（m³/s）、乾球溫度 TIn（K）與相對濕度 phiIn（0～1）指定濕空氣源。用 Buildings 的 X_pTphi 求水蒸氣質量分率 X，再用混合氣體常數 R = 287.05(1−X) + 461.52X 換算質量流率 VIn × 101325 / (R × TIn)。僅適用於標準大氣壓，輸出為濕空氣總質量流率（kg/s）。";
  parts.supplyAirHeater.description="以 TSet（K）指定送風乾球溫度。加熱器由進出口比焓差與質量流率決定 Q_flow（W），不增加水分。等濕加熱時含濕比保持不變，相對濕度會下降。此元件不提供冷卻。";
  parts.airHeaterU.description="穩態熱交換器以無因次訊號 u 乘上額定熱量 Q_flow_nominal（W）得到供熱量，正值代表加熱。例題 3-6 由加濕後的溫度限制反求 u，蒸氣帶入的熱量另計。";
  parts.wetTemperature.description="由乾球溫度 TDryBul（K）、相對濕度 phi（0～1）與絕對壓力 p（Pa）求濕球溫度 TWetBul（K）。使用 Buildings 的濕空氣能量平衡。搭配逆向約束可由已知乾濕球反求相對濕度，濕球不可高於乾球。";
  parts.inverse.description="逆向約束使 u1 = u2、y1 = y2。將目標值接到 u1、模型預測值接到 u2，並用 y2 驅動待求輸入，從 y1 讀取解。兩組等式各自的單位需一致。若目標超出物理範圍，模型可能無解。";
  parts.moistVolume.description="穩態濕空氣控制體。mWat_flow（kg/s）正值表示加濕、負值表示除濕，X_w 為水蒸氣占濕空氣的質量分率。水分與熱量須分開計算，heatPort 用來指定熱交換或蒸氣帶入的熱量。";
  parts.steamProperty.description="由乾飽和蒸氣溫度 TSteam（K），透過 StandardWater.setSat_T 與 dewEnthalpy 求比焓 y（J/kg）。乘以蒸氣流率即為帶入的熱量（W）。不適用於過熱蒸氣或含液滴的濕蒸氣。";
  parts.waterProperty.description="以凝結水排出溫度 TDrain（K）代入 Buildings.Media.Air.enthalpyOfLiquid，輸出液態水比焓 y（J/kg）。乘以凝結水流率後，自空氣側冷卻量扣除可得淨冷卻量。";
  add("plateNTU","逆流板式熱交換器",equipment,fluid+"HeatExchangers.PlateHeatExchangerEffectivenessNTU",
    "w:port_a1 w:port_b1 w:port_a2 w:port_b2",{m1_flow_nominal:0.01,m2_flow_nominal:0.005,eps_nominal:0.5,dp1_nominal:0,dp2_nominal:3000},
    {sides:["water","water"],fixed:["show_T=true","use_Q_flow_nominal=false","configuration=Buildings.Fluid.Types.HeatExchangerConfiguration.CounterFlow"]});
  add("plateValve","熱水等百分比二通閥",equipment,fluid+"Actuators.Valves.TwoWayEqualPercentage","w:port_a w:port_b i:y",
    {l:0.005,m_flow_nominal:0.01,dpFixed_nominal:5000,dpValve_nominal:6000},water);
  add("hotPID","加熱溫度控制器",logic,"Buildings.Controls.Continuous.LimPID","i:u_s o:y i:u_m",{k:0.1,Ti:30,Td:1});
  add("tempPulse","溫度脈波",logic,src+"Pulse","o:y",{amplitude:5,period:3600,offset:295.15});
  for(const enhanced of [false,true]) add(enhanced?"tankEnhanced":"tankLayers",enhanced?"強化分層蓄熱水槽":"分層蓄熱水槽",equipment,
    fluid+"Storage.Stratified"+(enhanced?"Enhanced":""),"w:port_a w:port_b h?:heaPorSid h?:heaPorTop",
    {hTan:3,dIns:0.3,m_flow_nominal:0.1,VTan:3},{...water,fixed:["nSeg=10"]});
  add("tankSupply","雙接口變溫水源","流體邊界",bound,"w:ports[1] w:ports[2] i:T_in",{p:305000,T:323.15},{...water,fixed:["nPorts=2","use_T_in=true"]});
  add("tankReturn","雙接口變壓水源","流體邊界",bound,"w:ports[1] w:ports[2] i:p_in",{p:300000,T:293.15},{...water,fixed:["nPorts=2","use_p_in=true"]});
  add("enthalpyMeter","焓流率計","感測器",fluid+"Sensors.EnthalpyFlowRate","w:port_a w:port_b o:H_flow",{m_flow_nominal:0.1},water);
  add("integralSignal","積分器",logic,"Modelica.Blocks.Continuous.Integrator","i:u o:y",{k:1});
  add("weightedSum","加權加法器",logic,"Modelica.Blocks.Math.Add","i:u1 o:y i:u2",{k1:1,k2:-1});
  add("ambientWave","環境溫度正弦波",logic,src+"Sine","o:y",{f:1/86400,amplitude:10,offset:293.15});
  for(const [id,name,table,timeScale] of [
    ["tankTemp","蓄熱水溫排程","0,313.15;3600,313.15;3600,293.15;7200,293.15",1],
    ["tankPressure","水槽壓力排程","0,300000;4200,300000;4200,305000;7200,305000;7200,310000;10800,310000;10800,305000",1],
    ["coilFlowWater","盤管水量排程","0,1;0.1,1;0.2,0.01;0.3,0.01",3600],
    ["coilFlowAir","盤管風量反轉排程","0,1;0.5,1;0.6,-1;0.7,0;1,0",3600]
  ]) add(id,name,logic,src+"TimeTable","o:y",{timeScale},{fixed:["table=["+table+"]"]});
  add("humidityProbe","風管相對濕度感測器","感測器",fluid+"Sensors.RelativeHumidityTwoPort","a:port_a a:port_b o:phi",{m_flow_nominal:0.14,tau:1},air);
  parts.humidityProbe.description="以流經風管的空氣狀態求相對濕度 phi（0～1），例如 0.8 表示 80% RH。時間常數 tau（秒）設為 0 可消除感測延遲，適合穩流例題。";
  for(const [id,name,code,medium] of [["variableAirSink","變流量空氣邊界","a",air],["variableWaterSink","變流量水側邊界","w",water]])
    add(id,name,"流體邊界",fluid+"Sources.MassFlowSource_T",code+":ports[1] i:m_flow_in",{T:293.15},{...medium,fixed:["use_m_flow_in=true","nPorts=1"]});
  add("flowOpening","通風開口",equipment,"Buildings.Airflow.Multizone.Orifice","a:port_a a:port_b",{A:0.1,m:0.5,dp_turbulent:0.1},air);
  add("airColumn","垂直空氣柱",equipment,"Buildings.Airflow.Multizone.MediumColumn","a:port_a a:port_b",{h:3},
    {...air,fixed:["densitySelection=Buildings.Airflow.Multizone.Types.densitySelection.fromBottom"]});
  add("airSpace","雙接口空氣容積",thermal,fluid+"MixingVolumes.MixingVolume","a:ports[1] a:ports[2] h?:heatPort",
    {V:125,T_start:291.15,m_flow_nominal:0.001},{...air,fixed:["nPorts=2",dynamics]});
  add("heatStep","熱負載階躍",logic,src+"Step","o:y",{height:-100,offset:100,startTime:3600});
  // Buildings 14.0.0 DualFanDualDuct.ClosedLoop: preset declarations and physical connections.
  const ductDefaults={
    "yFan_start": 0,
    "VRooCor": 2698,
    "VRooSou": 568.77,
    "VRooNor": 568.77,
    "VRooEas": 360.08,
    "VRooWes": 360.08,
    "conv": 0.0003333333333333333,
    "m0_flow_cor": 2.698,
    "m0_flow_sou": 1.5167199999999998,
    "m0_flow_eas": 1.0802399999999999,
    "m0_flow_nor": 2.0854899999999996,
    "m0_flow_wes": 1.2002666666666666,
    "m_flow_nominal": 8.580716666666666,
    "mAirOut_flow_nominal": 2.5742149999999997,
    "mAirHot_flow_nominal": 2.5742149999999997,
    "mAirCol_flow_nominal": 8.580716666666666,
    "mWatPre_flow_nominal": 1.1440955555555554,
    "mWatCol_flow_nominal": 2.655936111111111,
    "mWatHot_flow_nominal": 1.307537777777778,
    "TMixHea_nominal": 281.15,
    "TMixCoo_nominal": 301.24999999999994,
    "TSupCol_nominal": 285.15
  };
  const ductParts=[
    ["amb","室外邊界","Buildings.Fluid.Sources.Outside","a:ports[1] a:ports[2] b:weaBus",{"medium":"air"},"nPorts=2",0,2],
    ["fil","過濾器","Buildings.Fluid.FixedResistances.PressureDrop","a:port_a a:port_b",{"medium":"air"},"m_flow_nominal=@m_flow_nominal, dp_nominal=200 + 200 + 200 + 100, from_dp=true, linearized=false",2,3],
    ["preHeaCoi","預熱盤管","Buildings.Fluid.HeatExchangers.DryCoilEffectivenessNTU","a:port_a1 a:port_b1 w:port_a2 w:port_b2",{"sides":["air","water"]},"allowFlowReversal2=false, dp2_nominal=6000, m1_flow_nominal=@m_flow_nominal, m2_flow_nominal=@mWatPre_flow_nominal, dp1_nominal=0, Q_flow_nominal=@mAirOut_flow_nominal*1006*(@TMixHea_nominal - @TSupCol_nominal), T_a1_nominal=281.65, T_a2_nominal=323.15, configuration=Buildings.Fluid.Types.HeatExchangerConfiguration.ParallelFlow",3,3],
    ["cooCoi","冷卻盤管","Buildings.Fluid.HeatExchangers.WetCoilEffectivenessNTU","w:port_a1 w:port_b1 a:port_a2 a:port_b2",{"sides":["water","air"]},"m1_flow_nominal=@mWatCol_flow_nominal, m2_flow_nominal=@mAirCol_flow_nominal, UA_nominal=-@mAirCol_flow_nominal*1000*15/ Buildings.Fluid.HeatExchangers.BaseClasses.lmtd( T_a1=6, T_b1=12, T_a2=28, T_b2=13), dp2_nominal=0, from_dp2=true, linearizeFlowResistance2=false, dp1_nominal=0, energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial",4,6],
    ["fanSupHot","熱風機","Buildings.Fluid.Movers.SpeedControlled_y","a:port_a a:port_b i:y",{"medium":"air"},"per(pressure(V_flow=@mAirHot_flow_nominal/1.2*{0,2}, dp=600*{2,0})), energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial",3,5],
    ["fanSupCol","冷風機","Buildings.Fluid.Movers.Preconfigured.SpeedControlled_y","a:port_a a:port_b i:y",{"medium":"air"},"m_flow_nominal=@mAirCol_flow_nominal, dp_nominal=600, energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial",3,6],
    ["fanRet","回風機","Buildings.Fluid.Movers.Preconfigured.SpeedControlled_y","a:port_a a:port_b i:y",{"medium":"air"},"m_flow_nominal=@m_flow_nominal, dp_nominal=100, energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial",7,3],
    ["sinHea","熱水回水","Buildings.Fluid.Sources.Boundary_pT","w:ports[1] w:ports[2]",{"medium":"water"},"nPorts=2, p=300000, T=308.15",0,5],
    ["sinCoo","冰水回水","Buildings.Fluid.Sources.Boundary_pT","w:ports[1]",{"medium":"water"},"p=300000, T=285.15, nPorts=1",2,6],
    ["TOut","外氣溫度","Modelica.Blocks.Routing.RealPassThrough","o:y i:u",{},"",2,1],
    ["TSupSetHea","預熱設定","Buildings.Examples.DualFanDualDuct.Controls.HeatingCoilTemperatureSetpoint","o:TSet b:controlBus",{},"TOn=284.15, TOff=279.15",4,2],
    ["conFanSupHot","熱風機控制","Buildings.Examples.VAVReheat.BaseClasses.Controls.FanVFD","i:u_m i:u o:y I:uFan",{},"initType=Modelica.Blocks.Types.Init.InitialState, y_start=@yFan_start, xSet_nominal = 30, r_N_min=0.2, controllerType=Modelica.Blocks.Types.SimpleController.P, k=1",1,7],
    ["occSch","使用排程","Buildings.Controls.SetPoints.OccupancySchedule","o:tNexOcc O:occupied",{},"occupancy=3600*{6,19}",3,1],
    ["modeSelector","運轉模式","Buildings.Examples.VAVReheat.BaseClasses.Controls.ModeSelector","b:cb O:yFan O:yEco",{},"",4,1],
    ["controlBus","控制匯流排","Buildings.Examples.VAVReheat.BaseClasses.Controls.ControlBus","b: i:dTNexOcc i:TOut I:occupied i:TRooMin i:TRooAve",{},"",5,1],
    ["TPreHeaCoi","預熱出口溫度","Buildings.Fluid.Sensors.TemperatureTwoPort","a:port_a a:port_b o:T",{"medium":"air"},"m_flow_nominal=@m_flow_nominal",4,3],
    ["min","最低室溫","Buildings.Utilities.Math.Min","o:y v:u",{},"nin=5",7,1],
    ["ave","平均室溫","Buildings.Utilities.Math.Average","o:y v:u",{},"nin=5",8,1],
    ["valCoo","冰水閥","Buildings.Fluid.Actuators.Valves.TwoWayLinear","w:port_a w:port_b i:y",{"medium":"water"},"CvData=Buildings.Fluid.Types.CvTypes.OpPoint, m_flow_nominal=@m_flow_nominal*1000*15/4200/10, dpValve_nominal=6000, from_dp=true, dpFixed_nominal=6000, use_strokeTime=false",1,6],
    ["souCoo","冰水供水","Buildings.Fluid.Sources.Boundary_pT","w:ports[1]",{"medium":"water"},"p=3E5 + 12000, nPorts=1, T=279.15",0,6],
    ["conEco","外氣冷卻控制","Buildings.Examples.VAVReheat.BaseClasses.Controls.Economizer","i:TRet i:TMix b:controlBus o:yOA i:VOut_flow I:uEna i:uOATSup",{},"have_frePro=true, VOut_flow_min=0.3*@m_flow_nominal/1.2, k=0.05, Ti=1200",2,2],
    ["TRet","回風溫度","Buildings.Fluid.Sensors.TemperatureTwoPort","a:port_a a:port_b o:T",{"medium":"air"},"m_flow_nominal=@m_flow_nominal",6,3],
    ["TMix","混風溫度","Buildings.Fluid.Sensors.TemperatureTwoPort","a:port_a a:port_b o:T",{"medium":"air"},"m_flow_nominal=@m_flow_nominal",1,3],
    ["TSetRoo","室溫設定","Buildings.Examples.VAVReheat.BaseClasses.Controls.RoomTemperatureSetpoint","b:controlBus",{},"THeaOff= 289.15",6,1],
    ["souHea","熱水供水","Buildings.Fluid.Sources.Boundary_pT","w:ports[1] w:ports[2]",{"medium":"water"},"p = 300000 + 12000, T=318.15, nPorts=2",0,4],
    ["eco","混風箱","Buildings.Fluid.Actuators.Dampers.MixingBox","i:y a:port_Exh a:port_Out a:port_Sup a:port_Ret",{"medium":"air"},"mOut_flow_nominal=@m_flow_nominal, mRec_flow_nominal=@m_flow_nominal, mExh_flow_nominal=@m_flow_nominal, from_dp=true, linearized=true, strokeTime=15, y_start=0, dpDamExh_nominal=0.27, dpDamOut_nominal=0.27, dpDamRec_nominal=0.27, dpFixExh_nominal=10, dpFixOut_nominal=10, dpFixRec_nominal=10",0,3],
    ["TCoiCoo","冷風溫度","Buildings.Fluid.Sensors.TemperatureTwoPort","a:port_a a:port_b o:T",{"medium":"air"},"m_flow_nominal=@mAirCol_flow_nominal",5,6],
    ["VOut1","外氣風量計","Buildings.Fluid.Sensors.VolumeFlowRate","a:port_a a:port_b o:V_flow",{"medium":"air"},"m_flow_nominal=@m_flow_nominal, tau=1",1,2],
    ["cor","核心區雙風管末端","Buildings.Examples.DualFanDualDuct.ThermalZones.SupplyBranch","a:port_b b:controlBus i:TRoo a:port_aHot a:port_aCol I:yFan",{"medium":"air","packages":["MediumA"]},"m_flow_nominal=@m0_flow_cor, VRoo=2698, from_dp=true",1,10],
    ["sou","南區雙風管末端","Buildings.Examples.DualFanDualDuct.ThermalZones.SupplyBranch","a:port_b b:controlBus i:TRoo a:port_aHot a:port_aCol I:yFan",{"medium":"air","packages":["MediumA"]},"m_flow_nominal=@m0_flow_sou, VRoo=568.77, from_dp=true",3,10],
    ["eas","東區雙風管末端","Buildings.Examples.DualFanDualDuct.ThermalZones.SupplyBranch","a:port_b b:controlBus i:TRoo a:port_aHot a:port_aCol I:yFan",{"medium":"air","packages":["MediumA"]},"m_flow_nominal=@m0_flow_eas, VRoo=360.08, from_dp=true",5,10],
    ["nor","北區雙風管末端","Buildings.Examples.DualFanDualDuct.ThermalZones.SupplyBranch","a:port_b b:controlBus i:TRoo a:port_aHot a:port_aCol o:p_relHot o:p_relCol I:yFan",{"medium":"air","packages":["MediumA"]},"m_flow_nominal=@m0_flow_nor, VRoo=568.77, from_dp=true",7,10],
    ["wes","西區雙風管末端","Buildings.Examples.DualFanDualDuct.ThermalZones.SupplyBranch","a:port_b b:controlBus i:TRoo a:port_aHot a:port_aCol I:yFan",{"medium":"air","packages":["MediumA"]},"m_flow_nominal=@m0_flow_wes, VRoo=360.08, from_dp=true",9,10],
    ["conFanRet","回風機控制","Buildings.Examples.VAVReheat.BaseClasses.Controls.FanVFD","i:u_m o:y i:u I:uFan",{},"xSet_nominal = 30, initType=Modelica.Blocks.Types.Init.InitialState, y_start=@yFan_start, r_N_min=0.2, k=1, Ti=15, controllerType=Modelica.Blocks.Types.SimpleController.P",6,2],
    ["splRetRoo1","核心區回風合流","Buildings.Fluid.FixedResistances.Junction","a:port_2 a:port_3 a:port_1",{"medium":"air"},"m_flow_nominal={@m_flow_nominal,@m_flow_nominal - @m0_flow_cor,@m0_flow_cor}, from_dp=true, linearized=false, dp_nominal = {30,0,70}, energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial",1,11],
    ["splRetSou","南區回風合流","Buildings.Fluid.FixedResistances.Junction","a:port_2 a:port_1 a:port_3",{"medium":"air"},"m_flow_nominal={@m0_flow_sou + @m0_flow_eas + @m0_flow_nor + @m0_flow_wes, @m0_flow_eas + @m0_flow_nor + @m0_flow_wes,@m0_flow_sou}, from_dp=true, linearized=false, dp_nominal = {20,0,50}, energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial",3,11],
    ["splRetEas","東區回風合流","Buildings.Fluid.FixedResistances.Junction","a:port_2 a:port_1 a:port_3",{"medium":"air"},"m_flow_nominal={@m0_flow_eas + @m0_flow_nor + @m0_flow_wes,@m0_flow_nor + @m0_flow_wes,@m0_flow_eas}, from_dp=true, linearized=false, dp_nominal = {20,0,30}, energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial",5,11],
    ["splRetNor","北區回風合流","Buildings.Fluid.FixedResistances.Junction","a:port_1 a:port_3 a:port_2",{"medium":"air"},"m_flow_nominal={@m0_flow_nor + @m0_flow_wes,@m0_flow_wes,@m0_flow_nor}, from_dp=true, linearized=false, dp_nominal = {20,10,10}, energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial",7,11],
    ["splSupRoo1Hot","核心區熱風分流","Buildings.Fluid.FixedResistances.Junction","a:port_2 a:port_3 a:port_1",{"medium":"air"},"m_flow_nominal={@m_flow_nominal,@m_flow_nominal - @m0_flow_cor,@m0_flow_cor}, from_dp=true, linearized=false, dp_nominal = {240,0,-80}, energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial",1,8],
    ["splSupSouHot","南區熱風分流","Buildings.Fluid.FixedResistances.Junction","a:port_1 a:port_2 a:port_3",{"medium":"air"},"m_flow_nominal={@m0_flow_sou + @m0_flow_eas + @m0_flow_nor + @m0_flow_wes, @m0_flow_eas + @m0_flow_nor + @m0_flow_wes,@m0_flow_sou}, from_dp=true, linearized=false, dp_nominal={20,0,-60}, energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial",3,8],
    ["splSupEasHot","東區熱風分流","Buildings.Fluid.FixedResistances.Junction","a:port_1 a:port_2 a:port_3",{"medium":"air"},"m_flow_nominal={@m0_flow_eas + @m0_flow_nor + @m0_flow_wes,@m0_flow_nor + @m0_flow_wes,@m0_flow_eas}, from_dp=true, linearized=false, dp_nominal={20,0,-40}, energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial",5,8],
    ["splSupNorHot","北區熱風分流","Buildings.Fluid.FixedResistances.Junction","a:port_1 a:port_3 a:port_2",{"medium":"air"},"m_flow_nominal={@m0_flow_nor + @m0_flow_wes,@m0_flow_wes,@m0_flow_nor}, from_dp=true, linearized=false, dp_nominal={20,0,-20}, energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial",7,8],
    ["TSetCoo","冷風設定","Buildings.Examples.DualFanDualDuct.Controls.CoolingCoilTemperatureSetpoint","o:TSet b:controlBus",{},"TOn=285.15, TOff=313.15",5,2],
    ["weaDat","芝加哥氣象","Buildings.BoundaryConditions.WeatherData.ReaderTMY3","b:weaBus",{},"filNam=Modelica.Utilities.Files.loadResource(\"modelica://Buildings/Resources/weatherdata/USA_IL_Chicago-OHare.Intl.AP.725300_TMY3.mos\")",0,1],
    ["weaBus","氣象匯流排","Buildings.BoundaryConditions.WeatherData.Bus","b: o:TDryBul",{},"",1,1],
    ["flo","五區樓層","Buildings.Examples.VAVReheat.BaseClasses.Floor","a:portsCor[1] a:portsCor[2] a:portsSou[1] a:portsSou[2] a:portsEas[1] a:portsEas[2] a:portsNor[1] a:portsNor[2] a:portsWes[1] a:portsWes[2] b:weaBus V:TRooAir o:p_rel",{"medium":"air"},"",8,11],
    ["TRooAir","五區溫度分配","Modelica.Blocks.Routing.DeMultiplex5","o:y1[1] o:y2[1] o:y3[1] o:y4[1] o:y5[1] v:u",{},"",9,1],
    ["heaCoi","加熱盤管","Buildings.Fluid.HeatExchangers.DryCoilEffectivenessNTU","w:port_a1 w:port_b1 a:port_a2 a:port_b2",{"sides":["water","air"]},"m1_flow_nominal=@mWatHot_flow_nominal, m2_flow_nominal=@mAirHot_flow_nominal, Q_flow_nominal=@mAirHot_flow_nominal*1000*(12 - 45), configuration=Buildings.Fluid.Types.HeatExchangerConfiguration.CounterFlow, dp2_nominal=0, from_dp2=true, linearizeFlowResistance2=false, dp1_nominal=0, T_a1_nominal=285.15, T_a2_nominal=318.15",4,5],
    ["TCoiHea","熱風溫度","Buildings.Fluid.Sensors.TemperatureTwoPort","a:port_a a:port_b o:T",{"medium":"air"},"m_flow_nominal=@mAirHot_flow_nominal",5,5],
    ["splHotColDec","冷熱風分流","Buildings.Fluid.FixedResistances.Junction","a:port_3 a:port_1 a:port_2",{"medium":"air"},"m_flow_nominal=@m_flow_nominal*{1,1,1}, from_dp=true, linearized=false, energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial, dp_nominal = {5,5,0}",5,3],
    ["valPreHea","預熱閥","Buildings.Fluid.Actuators.Valves.TwoWayEqualPercentage","w:port_a w:port_b i:y",{"medium":"water"},"CvData=Buildings.Fluid.Types.CvTypes.OpPoint, dpValve_nominal=6000, from_dp=true, m_flow_nominal=@mWatPre_flow_nominal, use_strokeTime=false",1,4],
    ["pumPreHea","預熱泵","Buildings.Fluid.Movers.FlowControlled_m_flow","w:port_a w:port_b i:m_flow_in",{"medium":"water"},"energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial, m_flow_nominal=@mWatPre_flow_nominal, inputType=Buildings.Fluid.Types.InputType.Continuous, nominalValuesDefineDefaultPressureCurve=true, dp_nominal=6000",3,4],
    ["splCol1","預熱混水","Buildings.Fluid.FixedResistances.Junction","w:port_1 w:port_2 w:port_3",{"medium":"water"},"from_dp=true, energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial, linearized=true, dp_nominal = {0,0,0}, m_flow_nominal=@mWatPre_flow_nominal*{1,1,1}",2,4],
    ["splCol2","預熱分流","Buildings.Fluid.FixedResistances.Junction","w:port_3 w:port_1 w:port_2",{"medium":"water"},"from_dp=true, energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial, linearized=true, dp_nominal = {0,0,0}, m_flow_nominal=@mWatPre_flow_nominal*{1,1,1}",2,5],
    ["valHea","加熱閥","Buildings.Fluid.Actuators.Valves.TwoWayLinear","w:port_a w:port_b i:y",{"medium":"water"},"CvData=Buildings.Fluid.Types.CvTypes.OpPoint, dpValve_nominal=6000, from_dp=true, m_flow_nominal=@mWatPre_flow_nominal, dpFixed_nominal=6000, use_strokeTime=false",1,5],
    ["heaCoiCon","加熱控制","Buildings.Controls.Continuous.LimPID","i:u_s i:u_m o:y",{},"Td=60, initType=Modelica.Blocks.Types.Init.InitialState, yMax=1, yMin=0, Ti=120, controllerType=Modelica.Blocks.Types.SimpleController.P, k=1",6,5],
    ["TSetHot","熱風設定","Buildings.Controls.SetPoints.Table","o:y i:u",{},"table=[273.15 + 5,273.15 + 40; 273.15 + 22,273.15 + 22]",7,5],
    ["splSupRoo1Col","核心區冷風分流","Buildings.Fluid.FixedResistances.Junction","a:port_2 a:port_3 a:port_1",{"medium":"air"},"m_flow_nominal={@m_flow_nominal,@m_flow_nominal - @m0_flow_cor,@m0_flow_cor}, from_dp=true, linearized=false, dp_nominal = {240,0,-80}, energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial",1,9],
    ["splSupSouCol","南區冷風分流","Buildings.Fluid.FixedResistances.Junction","a:port_1 a:port_2 a:port_3",{"medium":"air"},"m_flow_nominal={@m0_flow_sou + @m0_flow_eas + @m0_flow_nor + @m0_flow_wes, @m0_flow_eas + @m0_flow_nor + @m0_flow_wes,@m0_flow_sou}, from_dp=true, linearized=false, dp_nominal={20,0,-60}, energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial",3,9],
    ["splSupEasCol","東區冷風分流","Buildings.Fluid.FixedResistances.Junction","a:port_1 a:port_2 a:port_3",{"medium":"air"},"m_flow_nominal={@m0_flow_eas + @m0_flow_nor + @m0_flow_wes,@m0_flow_nor + @m0_flow_wes,@m0_flow_eas}, from_dp=true, linearized=false, dp_nominal={20,0,-40}, energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial",5,9],
    ["splSupNorCol","北區冷風分流","Buildings.Fluid.FixedResistances.Junction","a:port_1 a:port_3 a:port_2",{"medium":"air"},"m_flow_nominal={@m0_flow_nor + @m0_flow_wes,@m0_flow_wes,@m0_flow_nor}, from_dp=true, linearized=false, dp_nominal={20,0,-20}, energyDynamics=Modelica.Fluid.Types.Dynamics.FixedInitial",7,9],
    ["pStaPre_Set","風管靜壓設定","Modelica.Blocks.Sources.Constant","o:y",{},"k=30",0,7],
    ["conFanSupCol","冷風機控制","Buildings.Examples.VAVReheat.BaseClasses.Controls.FanVFD","i:u i:u_m o:y I:uFan",{},"initType=Modelica.Blocks.Types.Init.InitialState, y_start=@yFan_start, xSet_nominal = 30, r_N_min=0.2",2,7],
    ["pStaBui_Set","建築壓差設定","Modelica.Blocks.Sources.Constant","o:y",{},"k=30",7,2],
    ["conPreHeatCoi","預熱控制","Buildings.Examples.DualFanDualDuct.Controls.PreHeatCoil","o:yPum i:TSupSetHea i:TMix i:TAirSup o:yVal",{},"",4,4],
    ["gaiPumPreCoi","泵流量增益","Modelica.Blocks.Math.Gain","o:y i:u",{},"k=@mWatPre_flow_nominal",5,4],
    ["conCooCoi","冷卻控制","Buildings.Controls.Continuous.LimPID","o:y i:u_m i:u_s",{},"Td=60, initType=Modelica.Blocks.Types.Init.InitialState, yMax=1, yMin=0, Ti=120, controllerType=Modelica.Blocks.Types.SimpleController.P, k=1, reverseActing=false",6,6],
    ["TMixSet","混風設定","Buildings.Examples.DualFanDualDuct.Controls.MixedAirTemperatureSetpoint","b:controlBus i:TSupHeaSet i:TSupCooSet o:TSet",{},"",3,2],
    ["conTMix","混風控制","Buildings.Controls.OBC.CDL.Reals.PID","o:y i:u_s i:u_m",{},"k=0.05, Ti=1200, reverseActing=false",6,4]
  ];
  const ductLinks=[
    ["fil.port_b","preHeaCoi.port_a1"],
    ["controlBus","modeSelector.cb"],
    ["occSch.tNexOcc","controlBus.dTNexOcc"],
    ["TOut.y","controlBus.TOut"],
    ["occSch.occupied","controlBus.occupied"],
    ["min.y","controlBus.TRooMin"],
    ["ave.y","controlBus.TRooAve"],
    ["TRet.T","conEco.TRet"],
    ["TMix.T","conEco.TMix"],
    ["controlBus","conEco.controlBus"],
    ["TSetRoo.controlBus","controlBus"],
    ["fil.port_a","TMix.port_b"],
    ["cor.controlBus","controlBus"],
    ["sou.controlBus","controlBus"],
    ["eas.controlBus","controlBus"],
    ["nor.controlBus","controlBus"],
    ["wes.controlBus","controlBus"],
    ["conEco.yOA","eco.y"],
    ["eco.port_Exh","amb.ports[1]"],
    ["amb.ports[2]","VOut1.port_a"],
    ["VOut1.port_b","eco.port_Out"],
    ["eco.port_Sup","TMix.port_a"],
    ["preHeaCoi.port_b1","TPreHeaCoi.port_a"],
    ["TRet.port_b","eco.port_Ret"],
    ["splRetNor.port_1","splRetEas.port_2"],
    ["splRetEas.port_1","splRetSou.port_2"],
    ["splRetSou.port_1","splRetRoo1.port_2"],
    ["splSupRoo1Hot.port_2","splSupSouHot.port_1"],
    ["splSupSouHot.port_2","splSupEasHot.port_1"],
    ["splSupEasHot.port_2","splSupNorHot.port_1"],
    ["cooCoi.port_b2","TCoiCoo.port_a"],
    ["valCoo.port_b","cooCoi.port_a1"],
    ["cooCoi.port_b1","sinCoo.ports[1]"],
    ["conEco.VOut_flow","VOut1.V_flow"],
    ["weaDat.weaBus","weaBus"],
    ["weaBus.TDryBul","TOut.u"],
    ["amb.weaBus","weaBus"],
    ["cor.port_b","flo.portsCor[1]"],
    ["splRetRoo1.port_3","flo.portsCor[2]"],
    ["sou.port_b","flo.portsSou[1]"],
    ["splRetSou.port_3","flo.portsSou[2]"],
    ["eas.port_b","flo.portsEas[1]"],
    ["splRetEas.port_3","flo.portsEas[2]"],
    ["nor.port_b","flo.portsNor[1]"],
    ["splRetNor.port_3","flo.portsNor[2]"],
    ["wes.port_b","flo.portsWes[1]"],
    ["splRetNor.port_2","flo.portsWes[2]"],
    ["weaBus","flo.weaBus"],
    ["flo.TRooAir","min.u"],
    ["flo.TRooAir","ave.u"],
    ["TRooAir.y1[1]","sou.TRoo"],
    ["TRooAir.y2[1]","eas.TRoo"],
    ["TRooAir.y3[1]","nor.TRoo"],
    ["TRooAir.y4[1]","wes.TRoo"],
    ["TRooAir.y5[1]","cor.TRoo"],
    ["TRooAir.u","flo.TRooAir"],
    ["fanSupCol.port_b","cooCoi.port_a2"],
    ["fanSupHot.port_b","heaCoi.port_a2"],
    ["heaCoi.port_b2","TCoiHea.port_a"],
    ["TPreHeaCoi.port_b","splHotColDec.port_3"],
    ["splHotColDec.port_1","fanSupCol.port_a"],
    ["pumPreHea.port_b","preHeaCoi.port_a2"],
    ["souHea.ports[1]","valPreHea.port_a"],
    ["valPreHea.port_b","splCol1.port_1"],
    ["splCol1.port_2","pumPreHea.port_a"],
    ["splCol2.port_3","splCol1.port_3"],
    ["splCol2.port_1","preHeaCoi.port_b2"],
    ["splCol2.port_2","sinHea.ports[1]"],
    ["heaCoi.port_a1","valHea.port_b"],
    ["valHea.port_a","souHea.ports[2]"],
    ["heaCoi.port_b1","sinHea.ports[2]"],
    ["TSetHot.y","heaCoiCon.u_s"],
    ["heaCoiCon.u_m","TCoiHea.T"],
    ["heaCoiCon.y","valHea.y"],
    ["valCoo.port_a","souCoo.ports[1]"],
    ["splSupRoo1Col.port_2","splSupSouCol.port_1"],
    ["splSupSouCol.port_2","splSupEasCol.port_1"],
    ["splSupEasCol.port_2","splSupNorCol.port_1"],
    ["cor.port_aHot","splSupRoo1Hot.port_3"],
    ["cor.port_aCol","splSupRoo1Col.port_3"],
    ["sou.port_aHot","splSupSouHot.port_3"],
    ["sou.port_aCol","splSupSouCol.port_3"],
    ["eas.port_aHot","splSupEasHot.port_3"],
    ["eas.port_aCol","splSupEasCol.port_3"],
    ["nor.port_aHot","splSupNorHot.port_3"],
    ["nor.port_aCol","splSupNorCol.port_3"],
    ["splSupNorHot.port_2","wes.port_aHot"],
    ["splSupNorCol.port_2","wes.port_aCol"],
    ["nor.p_relHot","conFanSupHot.u_m"],
    ["pStaPre_Set.y","conFanSupHot.u"],
    ["pStaPre_Set.y","conFanSupCol.u"],
    ["nor.p_relCol","conFanSupCol.u_m"],
    ["flo.p_rel","conFanRet.u_m"],
    ["controlBus.TOut","TSetHot.u"],
    ["conFanRet.y","fanRet.y"],
    ["conFanSupHot.y","fanSupHot.y"],
    ["conFanSupCol.y","fanSupCol.y"],
    ["pStaBui_Set.y","conFanRet.u"],
    ["TCoiCoo.port_b","splSupRoo1Col.port_1"],
    ["TCoiHea.port_b","splSupRoo1Hot.port_1"],
    ["splRetRoo1.port_1","fanRet.port_a"],
    ["TRet.port_a","fanRet.port_b"],
    ["splHotColDec.port_2","fanSupHot.port_a"],
    ["gaiPumPreCoi.y","pumPreHea.m_flow_in"],
    ["conPreHeatCoi.yPum","gaiPumPreCoi.u"],
    ["conPreHeatCoi.TSupSetHea","TSupSetHea.TSet"],
    ["conPreHeatCoi.TMix","TMix.T"],
    ["TPreHeaCoi.T","conPreHeatCoi.TAirSup"],
    ["conPreHeatCoi.yVal","valPreHea.y"],
    ["modeSelector.yFan","conFanSupCol.uFan"],
    ["modeSelector.yFan","conFanSupHot.uFan"],
    ["modeSelector.yFan","conFanRet.uFan"],
    ["cor.yFan","modeSelector.yFan"],
    ["modeSelector.yFan","sou.yFan"],
    ["modeSelector.yFan","eas.yFan"],
    ["modeSelector.yFan","nor.yFan"],
    ["modeSelector.yFan","wes.yFan"],
    ["modeSelector.yEco","conEco.uEna"],
    ["conCooCoi.y","valCoo.y"],
    ["TCoiCoo.T","conCooCoi.u_m"],
    ["TSetCoo.TSet","conCooCoi.u_s"],
    ["controlBus","TSetCoo.controlBus"],
    ["controlBus","TSupSetHea.controlBus"],
    ["controlBus","TMixSet.controlBus"],
    ["TSupSetHea.TSet","TMixSet.TSupHeaSet"],
    ["TSetCoo.TSet","TMixSet.TSupCooSet"],
    ["conTMix.y","conEco.uOATSup"],
    ["TMixSet.TSet","conTMix.u_s"],
    ["TMix.T","conTMix.u_m"]
  ];
  for(const [id,name,cls,pins,options,template] of ductParts) {
    // Only parameter references in the built-in modifiers can be substituted.
    const keys=[...new Set(Array.from(template.matchAll(/@(\w+)/g),m=>m[1]))];
    const fields=Object.fromEntries(keys.map(k=>[k,ductDefaults[k]]));
    add("dd_"+id,name,equipment,cls,pins,fields,{...options,custom:args=>template?
      [template.replace(/@(\w+)/g,(_,k)=>"("+args[keys.indexOf(k)]+")")]:[]});
  }
  function equipmentCircuit(spec) {
    const components=[];
    const hydronic=spec.key.startsWith("HydronicConfigurations.");
    const stacked=spec.key==="Movers.StaticReset" || spec.key==="DXSystems.SpaceCooling";
    const dual=spec.key==="DualFanDualDuct.ClosedLoop";
    const column=dual?264:hydronic?156:168, row=dual?216:stacked?120:hydronic?132:144;
    const put=(id,type,x,y,values={},rotation=270)=>components.push({id,type,x:x*column,y:y*row,rotation,...values});
    const source=(id,x,y,k)=>put(id,"constant",x,y,{k},90);
    const flow=m_flow_nominal=>({m_flow_nominal});
    let links;
    const family=spec.key.split(".")[0];
    // Wet/dry bulb inputs share the same three rows in cooling and mixing.
    function airInlet(suffix,y,dry,wet,rate) {
      // Preserve each example's original Modelica declaration order.
      const inputs=[["dryBulb",y+1,dry],["wetBulb",y,wet]];
      if (suffix) inputs.reverse();
      for (const [id,row,k] of inputs) source(id+suffix,0,row,k);
      source("pressure"+suffix,0,y+2,101325);
      put("solveRH"+suffix,"inverse",1,y);
      put("psychrometer"+suffix,"wetTemperature",1,y+1);
      put("composition"+suffix,"airFractions",2,y);
      put("density"+suffix,"airDensity",2,y+2);
      put("massFlow"+suffix,"gain",3,y+2,{k:rate});
      put("inlet"+suffix,"airFlowTX",4,y+1,{T:dry});
    }
    if (spec.key==="McQuiston.Example3_8") {
      put("MediumA","medium",0,1,{pDefault:101325,tDefault:293.15,xWater:0.01},0);
      put("supply","moistAirSupply",1,2,{VIn:"VIn",TIn:"TIn",phiIn:"phiIn"},90);
      put("room","moistVolume",2,2,flow("mDesign"));
      put("roomT","testProbe",3,2,{...flow("mDesign"),tau:0});
      put("roomRH","humidityProbe",4,2,{...flow("mDesign"),tau:0});
      put("outlet","airSink",5,2);
      put("targetT","constant",5,3,{k:"TRoom"});
      put("setRoomT","temperatureInput",4,3,{},90);
      put("total","heatMeter",3,3,{},90);
      put("sensible","gain",3,4.5,{k:"SHF"});
      put("latent","weightedSum",5,4.5);
      put("vapor","vaporProperty",6,1,{TRoom:"TRoom"});
      put("moisture","division",5,1,{},90);
      return assembleCircuit(spec,components,[
        ["supply.ports[1]","room.ports[1]"],["room.ports[2]","roomT.port_a"],
        ["roomT.port_b","roomRH.port_a"],["roomRH.port_b","outlet.ports[1]"],
        ["targetT.y","setRoomT.T"],["setRoomT.port","total.port_a"],["total.port_b","room.heatPort"],
        ["total.Q_flow","sensible.u"],["total.Q_flow","latent.u1"],["sensible.y","latent.u2"],
        ["latent.y","moisture.u1"],["vapor.y","moisture.u2"],["moisture.y","room.mWat_flow"]
      ]);
    }
    if (spec.key==="McQuiston.Example3_7") {
      put("MediumA","medium",0,3,{pDefault:101325,tDefault:293.15,xWater:0.01},0);
      links=[];
      for(const i of [1,2]) {
        airInlet(i,i===1?0:4,"TDry"+i,"TWet"+i,"VIn"+i);
        links.push(...[
          ["wetBulb.y","solveRH.u1"],["psychrometer.TWetBul","solveRH.u2"],["solveRH.y2","psychrometer.phi"],
          ["solveRH.y1","composition.phi"],["dryBulb.y","psychrometer.TDryBul"],["pressure.y","psychrometer.p"],
          ["dryBulb.y","composition.T"],["composition.X[1]","density.X_w"],["pressure.y","density.p"],["dryBulb.y","density.T"],
          ["density.d","massFlow.u"],["massFlow.y","inlet.m_flow_in"],["composition.X","inlet.X_in"]
        ].map(pair=>pair.map(pin=>pin.replace(".",i+"."))));
        links.push(["inlet"+i+".ports[1]","mix.ports["+i+"]"]);
      }
      put("mix","mixAirVolume",5,3,flow("mDesign"));
      put("outletT","testProbe",6,3,{...flow("mDesign"),tau:0});
      put("outletRH","humidityProbe",7,3,{...flow("mDesign"),tau:0});
      put("water","waterFractionProbe",8,3,{...flow("mDesign"),tau:0});
      put("outlet","airSink",9,3);
      put("mixedWet","wetTemperature",6.5,2,{},0);
      put("ratio","dryAirRatio",9,2);
      links.push(["mix.ports[3]","outletT.port_a"],["outletT.port_b","outletRH.port_a"],
        ["outletRH.port_b","water.port_a"],["water.port_b","outlet.ports[1]"],["water.X","ratio.XiTotalAir"],
        ["outletT.T","mixedWet.TDryBul"],["outletRH.phi","mixedWet.phi"],["pressure1.y","mixedWet.p"]);
      return assembleCircuit(spec,components,links);
    }
    if (["McQuiston.Example3_5","McQuiston.Example3_6"].includes(spec.key)) {
      const cool=spec.key.endsWith("_5"), x=cool?5:3;
      put("MediumA","medium",0,0,{pDefault:101325,tDefault:293.15,xWater:0.01},0);
      put("volume","moistVolume",x,3,flow("mDesign"));
      put("outletT","testProbe",x+1,3,flow("mDesign"));
      put("outletRH","humidityProbe",x+2,3,flow("mDesign"));
      put("outlet","airSink",x+3,3);
      source("targetT",cool?x-2:60/column,1,"TLeave");
      source("targetRH",x-2,0,"phiLeave");
      put("targetX","airFractions",x-1,0.5);
      put("waterBalance","inverse",x,0.5);
      links=[["volume.ports[2]","outletT.port_a"],["outletT.port_b","outletRH.port_a"],["outletRH.port_b","outlet.ports[1]"],
        ["targetT.y","targetX.T"],["targetRH.y","targetX.phi"],["targetX.X[1]","waterBalance.u1"],
        ["volume.X_w","waterBalance.u2"],["waterBalance.y2","volume.mWat_flow"]];
      if (cool) {
        airInlet("",2,"TIn","TWet","VIn");
        put("condensate","gain",x+1,0.5,{k:-1});
        put("drain","waterProperty",x+1,1.5, {TDrain:"TDrain"},90);
        put("drainHeat","product",x+2,1);
        put("airHeat","heatMeter",x,4,{},0);
        put("coldSide","temperatureInput",x-1,4);
        put("netCooling","weightedSum",x+3,4);
        links.push(["wetBulb.y","solveRH.u1"],["psychrometer.TWetBul","solveRH.u2"],["solveRH.y2","psychrometer.phi"],
          ["solveRH.y1","composition.phi"],["dryBulb.y","psychrometer.TDryBul"],["pressure.y","psychrometer.p"],
          ["dryBulb.y","composition.T"],["composition.X[1]","density.X_w"],["pressure.y","density.p"],["dryBulb.y","density.T"],
          ["density.d","massFlow.u"],["massFlow.y","inlet.m_flow_in"],["composition.X","inlet.X_in"],
          ["inlet.ports[1]","volume.ports[1]"],["waterBalance.y1","condensate.u"],["condensate.y","drainHeat.u1"],
          ["drain.y","drainHeat.u2"],["volume.heatPort","airHeat.port_a"],["airHeat.port_b","coldSide.port"],
          ["targetT.y","coldSide.T"],["airHeat.Q_flow","netCooling.u1"],["drainHeat.y","netCooling.u2"]);
      } else {
        const steamColumn=x+2-48/column;
        put("inlet","moistAirSupply",0,3,{VIn:"VIn",TIn:"TIn",phiIn:"phiIn"},90);
        put("heater","airHeaterU",1,3,flow("mDesign"));
        put("tempBalance","inverse",1,2);
        put("airTemp","heatProbe",2,4,{},90);
        put("steam","steamProperty",steamColumn-1,1.5,{TSteam:"TSteam"},90);
        put("steamHeat","product",steamColumn,1);
        put("injection","heatInput",steamColumn,4,{},90);
        links.push(["inlet.ports[1]","heater.port_a"],["heater.port_b","volume.ports[1]"],
          ["targetT.y","tempBalance.u1"],["volume.heatPort","airTemp.port"],["airTemp.T","tempBalance.u2"],
          ["tempBalance.y2","heater.u"],["waterBalance.y1","steamHeat.u1"],["steam.y","steamHeat.u2"],
          ["steamHeat.y","injection.Q_flow"],["injection.port","volume.heatPort"]);
      }
      return assembleCircuit(spec,components,links);
    }
    if (family==="McQuiston") {
      put("MediumA","medium",0,0,{pDefault:101325,tDefault:293.15,xWater:0.01},0);
      put("inlet","moistAirSupply",0,1,{VIn:"VIn",TIn:"TIn",phiIn:"phiIn"},90);
      put("heater","supplyAirHeater",1,1,flow("mDesign"));
      put("setPoint","constant",1,0,{k:"TSetAir"},180);
      put("outletT","testProbe",2,1,flow("mDesign"));
      put("outletRH","humidityProbe",3,1,flow("mDesign"));
      put("outlet","airSink",4,1);
      return assembleCircuit(spec,components,[["inlet.ports[1]","heater.port_a"],["setPoint.y","heater.TSet"],
        ["heater.port_b","outletT.port_a"],["outletT.port_b","outletRH.port_a"],["outletRH.port_b","outlet.ports[1]"]]);
    }
    if (!["DXSystems","VAVCO2","Multizone","DualFanDualDuct"].includes(family) && spec.key!=="Movers.StaticReset") put("MediumW","waterMedium",0,0,{},0);
    if (["DXSystems","HeatExchangers","VAVCO2","Multizone"].includes(family) && !spec.key.includes("PlateHeat") || spec.key==="Movers.StaticReset") put("MediumA","medium",family==="VAVCO2"?7:1,0,{pDefault:101325,tDefault:293.15,xWater:0.01},0);
    if(family==="DualFanDualDuct") {
      put("MediumA","medium",0,0,{pDefault:101325,tDefault:293.15,xWater:0.01},0);
      put("MediumW","waterMedium",1,0,{},0);
      for(const [id,,,,,,x,y] of ductParts) {
        const type="dd_"+id;
        put(id,type,x,y,Object.fromEntries(Object.keys(parts[type].fields).map(k=>[k,k])),["modeSelector","controlBus"].includes(id)?180:["fanRet","TRet"].includes(id)?90:270);
      }
      return assembleCircuit(spec,components,ductLinks);
    } else if (family==="Multizone") {
      put("volA","airSpace",2,2,{V:"roomVolume",T_start:"indoorStart"});
      put("volOut","airSpace",6,2,{V:1e10,T_start:"outdoorStart"},270);
      put("oriOutBot","flowOpening",4,3,{A:"openingArea"});
      put("oriOutTop","flowOpening",4,0,{A:"openingArea"});
      put("colOut","airColumn",6,0.5,{h:"columnHeight"},0);
      put("colRooTop","airColumn",2,0.5,{h:"columnHeight"},0);
      put("preHeaFlo","heatInput",1,2);
      put("q_flow","heatStep",0,2,{},90);
      links=["q_flow.y preHeaFlo.Q_flow","oriOutBot.port_b volOut.ports[1]","preHeaFlo.port volA.heatPort",
        "volA.ports[1] oriOutBot.port_a","volA.ports[2] colRooTop.port_b","colRooTop.port_a oriOutTop.port_a",
        "volOut.ports[2] colOut.port_b","colOut.port_a oriOutTop.port_b"];
    } else if (family==="Storage") {
      put("TWat","tankTemp",0,3,{},90);
      put("sou_1","tankSupply",1,3,{},90);
      put("sin_1","tankReturn",7,3);
      put("P","tankPressure",8,3);
      put("sine","ambientWave",2,0,{},90);
      put("add","weightedSum",4,3);
      put("dH","integralSignal",5,3);
      links=["TWat.y sou_1.T_in","P.y sin_1.p_in","add.y dH.u"];
      for(const i of [1,2]) {
        const y=i===1?2:5, tank=i===1?"tanSim":"tanEnh", meter=i===1?"HOut_flow":"HOut_flow1";
        put(tank,i===1?"tankLayers":"tankEnhanced",3,y,{hTan:"tankHeight",dIns:"insulation",m_flow_nominal:"mDesign",VTan:"tankVolume"});
        put(meter,"enthalpyMeter",4,y,flow("mDesign"));
        put("res_"+i,"waterLoss",6,y,{...flow("mDesign"),dp_nominal:5000,from_dp:true});
        links.push("sou_1.ports["+i+"] "+tank+".port_a",tank+".port_b "+meter+".port_a",meter+".port_b res_"+i+".port_a",
          "res_"+i+".port_b sin_1.ports["+i+"]",meter+".H_flow add.u"+i);
        for(const side of ["Sid","Top"]) {
          const id="TBC"+side+i;
          put(id,"temperatureInput",side==="Sid"?2:3,y-1,{},180);
          links.push("sine.y "+id+".T",id+".port "+tank+".heaPor"+side);
        }
      }
    } else if (spec.key==="HeatExchangers.PlateHeatExchangerEffectivenessNTUPControl") {
      const m="m1_flow_nominal",n="m2_flow_nominal";
      put("sou_1","testWater",0,2,{p:309000,T:"T_a1_nominal"},90);
      put("val","plateValve",2,2,flow(m));
      put("hex","plateNTU",3,2,{m1_flow_nominal:m,m2_flow_nominal:n});
      put("sin_1","testWater",5,2,{p:300000,T:293.15});
      put("sou_2","testWater",5,3,{p:305000,T:"T_a2_nominal"});
      put("temSen","waterProbe",2,3,flow(n),90);
      put("sin_2","testWater",0,3,{p:300000,T:303.15},90);
      put("TSet","tempPulse",1,1,{},90);
      put("P","hotPID",2,1);
      links=["val.port_b hex.port_a1","sou_1.ports[1] val.port_a","sou_2.ports[1] hex.port_a2",
        "hex.port_b2 temSen.port_a","TSet.y P.u_s","temSen.T P.u_m","P.y val.y","hex.port_b1 sin_1.ports[1]","temSen.port_b sin_2.ports[1]"];
    } else if (spec.key==="HeatExchangers.WetCoilCounterFlowMassFlow") {
      put("sou_1","testWater",2,2,{p:300000,T:"T_a1_nominal"},90);
      put("hex","flowWetCoil",3,2,Object.fromEntries(Object.keys(spec.parameters).filter(k=>k!=="phiIn").map(k=>[k,k])));
      put("sin_1","variableWaterSink",5,2,{T:"T_a1_nominal"});
      put("sou_2","inletAir",5,3,{p:101325,T:"T_a2_nominal"});
      put("senRelHum","humidityProbe",2,3,flow("m2_flow_nominal"),90);
      put("sin_2","variableAirSink",1,3,{T:"T_a2_nominal"},90);
      put("relHum","constant",7,4,{k:"phiIn"});put("temSou_2","constant",7,3,{k:"T_a2_nominal"});
      put("x_pTphi","humidityX",6,4,{},90);
      put("mWatGai","coilFlowWater",3,1,{},90);
      put("mAirGai","coilFlowAir",3,5);
      put("mWat_flow","gain",5,1,{k:"-m1_flow_nominal"});
      put("mAir_flow","gain",1,5,{k:"-m2_flow_nominal"},90);
      links=["x_pTphi.X sou_2.X_in","relHum.y x_pTphi.phi","temSou_2.y x_pTphi.T","temSou_2.y sou_2.T_in",
        "mWatGai.y mWat_flow.u","mWat_flow.y sin_1.m_flow_in","mAirGai.y mAir_flow.u","mAir_flow.y sin_2.m_flow_in",
        "sou_1.ports[1] hex.port_a1","hex.port_b1 sin_1.ports[1]","hex.port_a2 sou_2.ports[1]",
        "hex.port_b2 senRelHum.port_a","senRelHum.port_b sin_2.ports[1]"];
    } else if (family==="VAVCO2") {
      put("PAtm","constant",0,2,{k:"pAtm"},180);put("yDam","constant",1,4,{k:"damperRatio"},0);
      put("bouIn","outsidePressure",1-24/column,3-24/row);
      put("mixBox","mixingBox",2,3+36/row,{l:"leakRatio",mOut_flow_nominal:"ductFlow",mRec_flow_nominal:"ductFlow",mExh_flow_nominal:"ductFlow"});
      put("roo","co2Suite",6,3,{scaM_flow:"scaM_flow",l:"leakRatio"});
      for(const [id,x,y,dp,from_dp] of [["res31",3,2,0.546,true],["res33",5,2,0.164,false],["res57",3,4,0.118,true]])
        put(id,"ductReference",x,y,{referenceFlow:"ductFlow",dp_nominal:dp,from_dp},y===4?90:270);
      put("fan32","supplyDpFan",4,2,flow("fanFlow"));
      put("fan56","returnDpFan",5,4,flow("fanFlow"),90);
      put("onSig","onPulse",0,0,{period:"fanPeriod",startTime:"fanStart"},90);
      put("booToRea","cdlBooleanToReal",1,0,{realTrue:"staticSet"});
      put("conSupFan","ductP",2,0);put("switch1","realSelect",3,0);
      source("off",2,1,0);put("ramLim","rateLimiter",4,0);
      put("dp32","gain",4,1,{k:150},0);put("dp56","gain",5,1,{k:60},0);
      links=[
        "PAtm.y bouIn.p_in",
        "roo.p_rel conSupFan.u_m",
        "yDam.y mixBox.y",
        "roo.p PAtm.y",
        "mixBox.port_Sup res31.port_a",
        "res31.port_b fan32.port_a",
        "res57.port_b mixBox.port_Ret",
        "res33.port_b roo.port_aSup",
        "bouIn.ports[1] mixBox.port_Out",
        "bouIn.ports[2] mixBox.port_Exh",
        "fan56.port_b res57.port_a",
        "fan32.port_b res33.port_a",
        "fan56.port_a roo.port_bExh",
        "dp32.y fan32.dp_in",
        "dp56.y fan56.dp_in",
        "switch1.u1 conSupFan.y",
        "off.y switch1.u3",
        "conSupFan.u_s booToRea.y",
        "onSig.y booToRea.u",
        "onSig.y switch1.u2",
        "switch1.y ramLim.u",
        "dp32.u ramLim.y",
        "dp56.u ramLim.y"
      ];
    } else if (spec.key==="Movers.StaticReset") {
      put("sou","airSix",0,4);put("sin","ahuAir3",7,4);
      source("y",0,0,1);put("yDam","damperRamp",6,0,{duration:"rampTime"},180);
      for(const i of [1,2,3]) {
        const y=3*i-2;
        put("fan"+i,["curveFan","eulerFan","efficiencyFan"][i-1],2,y+1);
        put("conPID"+i,"coolPID",2,y,{k:0.5,Ti:15,reverseActing:true});
        put("gai"+i,"gain",3,y,{k:"pressureGain"},90);
        put("pDucSta"+i,"ductPressure",4,y);
        for (const j of [1,2]) put("dp"+i+j,"airLoss",j*2+1,y+1,{...flow("mDesign"),dp_nominal:"dpSection",from_dp:false});
        put("damExp"+i,"resetDamper",6,y+1,{...flow("mDesign"),dpDamper_nominal:"dpSection"});
      }
      links=[
        "y.y conPID3.u_s",
        "pDucSta3.p_rel gai3.u",
        "gai3.y conPID3.u_m",
        "conPID3.y fan3.y",
        "fan3.port_b dp31.port_a",
        "dp31.port_b dp32.port_a",
        "fan2.port_b dp21.port_a",
        "dp21.port_b dp22.port_a",
        "pDucSta2.p_rel gai2.u",
        "gai2.y conPID2.u_m",
        "pDucSta2.port_a dp22.port_a",
        "y.y conPID2.u_s",
        "conPID2.y fan2.y",
        "fan1.port_b dp11.port_a",
        "dp11.port_b dp12.port_a",
        "pDucSta1.p_rel gai1.u",
        "gai1.y conPID1.u_m",
        "y.y conPID1.u_s",
        "pDucSta1.port_a dp12.port_a",
        "conPID1.y fan1.y",
        "pDucSta3.port_a dp32.port_a",
        "fan3.port_a sou.ports[1]",
        "fan2.port_a sou.ports[2]",
        "fan1.port_a sou.ports[3]",
        "pDucSta3.port_b sou.ports[4]",
        "pDucSta2.port_b sou.ports[5]",
        "pDucSta1.port_b sou.ports[6]",
        "dp12.port_b damExp1.port_a",
        "damExp1.port_b sin.ports[1]",
        "yDam.y damExp1.y",
        "dp22.port_b damExp2.port_a",
        "damExp2.port_b sin.ports[2]",
        "dp32.port_b damExp3.port_a",
        "damExp3.port_b sin.ports[3]",
        "yDam.y damExp2.y",
        "yDam.y damExp3.y"
      ];
    } else if (family==="HydronicConfigurations") {
      const set=(id,x,y,k)=>put(id,"fcuSetpoint",x,y,{k},90);
      put("ref","waterRef",0,4,{p:200000,T:"TSup"});
      put("pum","primaryPump",1,3,{...flow("mPump"),dp_nominal:"dpPump1"});
      for(const [id,y] of [["T1Sup",3],["T1Ret",5]]) put(id,"liquidProbe",2,y,{...flow("mPump"),T_start:"TSup"},y===3?270:90);
      put("dT1","subtract",2,4);
      put("res1","waterLoss",3,3,{...flow("mPump"),dp_nominal:"dpPipe"});
      put("res2","waterLoss",9,3,{...flow("mBranch"),dp_nominal:"dpPipe"});
      put("del1","returnDelay3",4,5,flow("mPump"),90);put("del2","returnDelay4",8,5,flow("mSecondary"),90);
      put("mode","hydMode",5,0,{},90); put("isEna","modeEnabled",1,1,{},90);
      put("con","injection",6,4,{m1_flow_nominal:"mPrimary",m2_flow_nominal:"mSecondary",dp1_nominal:"dpPrimary",dp2_nominal:"dpPump2"});
      for (const i of [1,2]) {
        put("dp"+i,"waterPressure",i===1?4:11,4);
        put("resEnd"+i,"waterLoss",i===1?5:12,4,{...flow("bypass"+i),dp_nominal:i===1?"dpPrimary":"dpSecondary"},0);
        put("ctlPum"+i,i===1?"pumpReset":"modePID",i===1?2:10,1,{},i===1?90:270);
        set("dp"+i+"SetVal",i===1?3:9,1,i===1?"dpPrimary":"dpSecondary");
        put(i===1?"loa":"loa1","branchLoad",i===1?8:10,4,{mLiq_flow_nominal:"mTer",
          TAirEnt_nominal:"TAir",phiAirEnt_nominal:"phiIn",TLiqEnt_nominal:"TEnt",TLiqLvg_nominal:"TRet",
          dpTer_nominal:"dpTerminal",dpValve_nominal:"dpValve",dpBal1_nominal:i===1?"dpPipe":0},0);
      }
      put("fraLoa","hydLoads",9,2);
      set("T2SetLim1",4,2,"TEnt");put("T2SetCst","temperaturePass",5,2);put("T2Set","temperaturePass",6,2);
      put("yValMax","valveMax",9,6);set("yValSet",8,7,0.9);
      put("resT2","modePID",10,7,{k:1,r:1,reverseActing:false,y_reset:1});
      links=[
        "pum.port_b T1Sup.port_a",
        "T1Sup.port_b res1.port_a",
        "T1Ret.T dT1.u1",
        "T1Sup.T dT1.u2",
        "ref.ports[1] pum.port_a",
        "ref.ports[2] T1Ret.port_b",
        "T1Ret.port_a del1.ports[1]",
        "con.port_b1 dp1.port_b",
        "con.port_a1 dp1.port_a",
        "dp1SetVal.y ctlPum1.u_s",
        "dp1.p_rel ctlPum1.u_m",
        "mode.y[1] con.mode",
        "del2.ports[1] con.port_a2",
        "res1.port_b dp1.port_a",
        "res1.port_b resEnd1.port_a",
        "dp1.port_b del1.ports[2]",
        "resEnd1.port_b del1.ports[3]",
        "ctlPum1.y pum.y",
        "isEna.y pum.y1",
        "mode.y[1] isEna.u",
        "isEna.y ctlPum1.trigger",
        "fraLoa.y[1] loa.u",
        "fraLoa.y[2] loa1.u",
        "con.port_b2 loa.port_a",
        "del2.ports[2] loa1.port_b",
        "loa.port_b del2.ports[3]",
        "con.port_b2 res2.port_a",
        "res2.port_b loa1.port_a",
        "loa.yVal_actual yValMax.u2",
        "loa1.yVal_actual yValMax.u1",
        "yValMax.y resT2.u_m",
        "mode.y[1] resT2.mode",
        "yValSet.y resT2.u_s",
        "T2SetLim1.y T2SetCst.u",
        "T2SetCst.y T2Set.u",
        "T2Set.y con.set",
        "mode.y[1] loa.mode",
        "mode.y[1] loa1.mode",
        "dp2.port_a loa1.port_a",
        "dp2.port_b loa1.port_b",
        "resEnd2.port_b del2.ports[4]",
        "dp2SetVal.y ctlPum2.u_s",
        "mode.y[1] ctlPum2.mode",
        "dp2.p_rel ctlPum2.u_m",
        "ctlPum2.y con.yPum",
        "res2.port_b resEnd2.port_a"
      ];
    } else if (family==="HeatExchangers") {
      const m="m1_flow_nominal",n="m2_flow_nominal";
      put("TWat","tempRamp",0,1,{offset:"T_a1_nominal"},90);
      put("sou_1","inletWater",1,1,{},90);
      put("val","coilValveEq",3,1,flow(m));
      put("hex","ratedWetCoil",4,2,Object.fromEntries(Object.keys(spec.parameters).filter(k=>k!=="phiIn").map(k=>[k,k])));
      put("res_1","waterLoss",5,1,{...flow(m),dp_nominal:3000,from_dp:true});
      put("sin_1","testWater",6,1,{p:300000});
      source("const",0,3,"phiIn");source("const1",0,4,"T_a2_nominal");
      put("x_pTphi","humidityX",1,3);
      put("sou_2","inletAir",2,3,{T:"T_a2_nominal"},90);
      put("temSen","testProbe",5,3,flow(n));
      put("res_2","airLoss",6,3,flow(n));
      put("sin_2","testAir",7,3);
      put("con","coolPID",3,0,{k:0.1});
      put("TSet","supplySchedule",2,0,{},90);
      links=[
        "hex.port_b1 res_1.port_a",
        "val.port_b hex.port_a1",
        "sou_1.ports[1] val.port_a",
        "sin_1.ports[1] res_1.port_b",
        "sin_2.ports[1] res_2.port_b",
        "sou_2.ports[1] hex.port_a2",
        "hex.port_b2 temSen.port_a",
        "temSen.port_b res_2.port_a",
        "x_pTphi.X sou_2.X_in",
        "const.y x_pTphi.phi",
        "const1.y x_pTphi.T",
        "const1.y sou_2.T_in",
        "TWat.y sou_1.T_in",
        "con.u_m temSen.T",
        "TSet.y con.u_s",
        "con.y val.y"
      ];
    } else if (family==="Chillers") {
      for(const [i,m,T] of [[1,"mCon_flow_nominal",298.15],[2,"mEva_flow_nominal",291.15]]) {
        const y=i*2-1;
        put(i===1?"TCon_in":"TEva_in","tempRamp",0,y,{offset:i===1?293.15:288.15,height:i===1?10:5,duration:3600,startTime:i===1?7200:3600},90);
        put("sou"+i,"eirSource",1,y,{m_flow:m,T},90);
        put("res"+i,"waterLoss",4,y,{...flow(m),dp_nominal:"dpWater"});
        put("sin"+i,"testWater",5,y);
      }
      put("chi","eirMcQuay",3,2,{dp1_nominal:"dpWater",dp2_nominal:"dpWater"});
      put("TSet","tempRamp",3,4,{duration:3600,startTime:10800,height:8,offset:283.15},0);
      put("pulse","runPulse",2,0,{period:"cycleTime"},90);
      put("greaterThreshold","mslGreater",3,0,{threshold:0.5},0);
      links=[
        "TCon_in.y sou1.T_in",
        "TEva_in.y sou2.T_in",
        "greaterThreshold.u pulse.y",
        "res1.port_b sin1.ports[1]",
        "res2.port_b sin2.ports[1]",
        "sou1.ports[1] chi.port_a1",
        "chi.port_b1 res1.port_a",
        "sou2.ports[1] chi.port_a2",
        "chi.port_b2 res2.port_a",
        "chi.on greaterThreshold.y",
        "chi.TSet TSet.y"
      ];
    } else if (family==="Movers") {
      put("sou","returnWater",3,4);
      put("dpIn","waterLoss",1,2,flow("mDesign"));
      put("dpOut3","waterLoss",5,2,flow("mDesign"));
      for(const i of [1,2]) {
        const y=i*2-1;
        put("dpIn"+i,"waterLoss",2,y,flow("branchFlow"));
        put("floMac"+i,i===1?"speedPump":"fixedSpeedPump",3,y,{VMax:"VMax",dpMax:"dpMax"});
        put("dpOut"+i,"waterLoss",4,y,flow("branchFlow"));
      }
      put("const1","speedStep",3,0,{startTime:"tStop"},180);
      links=[
        "dpIn1.port_b floMac1.port_a",
        "floMac1.port_b dpOut1.port_a",
        "sou.ports[1] dpIn.port_a",
        "dpIn.port_b dpIn1.port_a",
        "dpOut1.port_b dpOut3.port_a",
        "dpOut3.port_b sou.ports[2]",
        "dpIn2.port_b floMac2.port_a",
        "floMac2.port_b dpOut2.port_a",
        "dpIn.port_b dpIn2.port_a",
        "dpOut2.port_b dpOut3.port_a",
        "const1.y floMac1.y"
      ];
    } else if (family==="CoolingTowers") {
      put("vol","towerVolume",3,3,flow("mDesign"));
      put("pum","waterPump",4,3,flow("mDesign"));
      put("TEnt","waterProbe",5,3,flow("mDesign"));
      put("tow","testTower",6,3,{Q_flow_nominal:"towerLoad"});
      put("weaDat","sfWeather",7,0,{},180);put("weaBus","wetBus",7,1,{},0);
      source("TSetLea",5,1,"TLeaving");put("conFan","coolPID",6,1,{Td:10});
      put("exp","testWater",2,4,{},90);put("fixHeaFlo","testHeat",1,3,{Q_flow:"waterHeat"},90);
      put("TVol","heatProbe",2,2,{},180);
      source("TSwi",0,1,"TSwitch");put("onOffCon","tempBand",2,1,{bandwidth:2},180);
      source("zer",3,0,0);put("m_flow","constant",3,2,{k:"mDesign"},0);put("swi","realSelect",4,1);
      links=[
        "weaDat.weaBus weaBus",
        "onOffCon.y swi.u2",
        "zer.y swi.u3",
        "m_flow.y swi.u1",
        "vol.ports[1] pum.port_a",
        "fixHeaFlo.port vol.heatPort",
        "vol.heatPort TVol.port",
        "tow.port_b vol.ports[2]",
        "onOffCon.u TSwi.y",
        "TVol.T onOffCon.reference",
        "swi.y pum.m_flow_in",
        "exp.ports[1] vol.ports[3]",
        "pum.port_b TEnt.port_a",
        "TEnt.port_b tow.port_a",
        "TSetLea.y conFan.u_s",
        "conFan.y tow.y",
        "tow.TLvg conFan.u_m",
        "weaBus.TWetBul tow.TWetBul"
      ];
    } else {
      const m="mA_flow_nominal";
      put("weaDat","dxWeather",0,1,{TDryBul:"TOut_nominal"},90);put("weaBus","ahuWeatherBus",2,1);
      put("out","dxOutside",0,5);
      source("TRooSetPoi",7,0,"TRooSet");source("mAir_flow",5,0,m);
      for(const [i,id,type,room,power,control] of [
        [0,"sinSpeDX","SingleSpeed","rooSinSpe","sinSpePow","con"],
        [1,"mulStaDX","MultiStage","rooMulSpe","mulSpePow","mulSpeCon"],
        [2,"varSpeDX","VariableSpeed","rooVarSpe","varSpePow","conVarSpe"]]) {
        const y=i*3+2,s=i||"";
        put("hex"+s,"dxRecovery",1,y,{m1_flow_nominal:m,m2_flow_nominal:m,eps:"eps"});
        put("senTemHXEvaOut"+s,"testProbe",2,y,flow(m));
        put(id,"dx"+type,3,y,{...flow(m),Q_flow_nominal:"QCoiC_flow_nominal",COP_nominal:"COPDesign",SHR_nominal:"SHRDesign"});
        put("senTemSupAir"+s,"testProbe",4,y,flow(m));
        put("fan"+s,"dxFan",5,y,flow(m));
        put(room,"dxRoom",6,y,{QRooInt_flow:"QRooInt_flow",mA_flow_nominal:m});
        put(power,"dxEnergy",3,y+1,{},0);
        put(control,["tempBand","twoStage","dxP"][i],6,y-1,i===0?{pre_y_start:true}:{},90);
      }
      put("not1","mslNot",4,1,{},90);
      links=[
        "out.ports[1] hex.port_a1",
        "out.ports[2] hex.port_b2",
        "weaDat.weaBus out.weaBus",
        "weaDat.weaBus weaBus",
        "fan.m_flow_in mAir_flow.y",
        "hex.port_b1 senTemHXEvaOut.port_a",
        "senTemSupAir.port_b fan.port_a",
        "senTemHXEvaOut.port_b sinSpeDX.port_a",
        "sinSpeDX.port_b senTemSupAir.port_a",
        "sinSpeDX.TOut weaBus.TDryBul",
        "fan.port_b rooSinSpe.ports[1]",
        "rooSinSpe.ports[2] hex.port_a2",
        "hex1.port_b1 senTemHXEvaOut1.port_a",
        "senTemSupAir1.port_b fan1.port_a",
        "senTemHXEvaOut1.port_b mulStaDX.port_a",
        "mulStaDX.port_b senTemSupAir1.port_a",
        "mulStaDX.TOut weaBus.TDryBul",
        "fan1.port_b rooMulSpe.ports[1]",
        "rooMulSpe.ports[2] hex1.port_a2",
        "rooMulSpe.TOutDryBul weaBus.TDryBul",
        "mulSpeCon.stage mulStaDX.stage",
        "rooVarSpe.TOutDryBul weaBus.TDryBul",
        "senTemSupAir2.port_b fan2.port_a",
        "varSpeDX.port_b senTemSupAir2.port_a",
        "senTemHXEvaOut2.port_b varSpeDX.port_a",
        "varSpeDX.TOut weaBus.TDryBul",
        "hex2.port_b1 senTemHXEvaOut2.port_a",
        "out.ports[3] hex1.port_a1",
        "out.ports[4] hex1.port_b2",
        "out.ports[5] hex2.port_a1",
        "out.ports[6] hex2.port_b2",
        "fan2.port_b rooVarSpe.ports[1]",
        "rooVarSpe.ports[2] hex2.port_a2",
        "mAir_flow.y fan1.m_flow_in",
        "mAir_flow.y fan2.m_flow_in",
        "rooSinSpe.TOutDryBul weaBus.TDryBul",
        "sinSpePow.u sinSpeDX.P",
        "mulSpePow.u mulStaDX.P",
        "varSpeDX.P varSpePow.u",
        "TRooSetPoi.y con.reference",
        "rooSinSpe.TRoo con.u",
        "not1.u con.y",
        "not1.y sinSpeDX.on",
        "mulSpeCon.reference TRooSetPoi.y",
        "rooMulSpe.TRoo mulSpeCon.u",
        "TRooSetPoi.y conVarSpe.u_s",
        "conVarSpe.u_m rooVarSpe.TRoo",
        "conVarSpe.y varSpeDX.speRat"
      ];
    }
    return assembleCircuit(spec,components,links.map(link=>link.split(" ")));
  }
  function assembleCircuit(spec,components,links) {
    const wires=links.map(([a,b])=>{
      return {from:terminal(a),to:terminal(b)};
    });
    function terminal(path) {
      const [id,connector=""]=path.split(".");
      const def=parts[components.find(p=>p.id===id).type];
      const port=def.ports.find(pin=>def.connectors[pin]===connector);
      if (!port) throw Error("無法解析空調箱端口 "+path);
      return {id,port};
    }
    return {tutorial:spec.key,editable:true,diagramVersion:2,components,wires,parameters:{...spec.parameters},stopTime:spec.stopTime};
  }
  function ahu(spec) {
    const components=[];
    const put=(id,type,x,y,values={},rotation=270)=>components.push({id,type,x:x*216,y:y*168,rotation,...values});
    put("MediumA","medium",0,0,{pDefault:101325,tDefault:293.15,xWater:0.01},0);
    put("MediumW","waterMedium",1,0,{},0);
    let links;
    if (spec.key.startsWith("SingleZone.")) {
      put("hvac","szVav",5,3,{mAir_flow_nominal:"mAir",QCoo_flow_nominal:"QCoo",QHea_flow_nominal:"QHea",TSupChi_nominal:"TSupChi_nominal"});
      put("zon","szZone",7,3,{mAir_flow_nominal:"mAir"});
      put("con","szController",3,3);
      put("weaDat","szWeather",4,0,{},90);
      put("weaBus","ahuWeatherBus",5,0);
      put("hysChiPla","cdlHysteresis",5,5,{uLow:-1,uHigh:0},0);
      put("errTRooCoo","ahuFeedback",4,5);
      put("occSch","fcuOccupancy",2,1,{occupiedStart:"occStart",occupiedEnd:"occEnd"});
      put("TSetSupChiConst","constant",4,1,{k:"TSupChi_nominal"},180);
      put("demLim","integerSource",1,5,{k:0},90);
      put("cooWarTim","fcuSetpoint",1,4,{k:0},90);
      put("uWin","ahuBoolean",2,5,{},90);
      put("freRes","ahuBoolean",2,6,{},90);
      for (const [i,id] of ["TOccHeaSet","TOccCooSet","TUnoHeaSet","TUnoCooSet"].entries())
        put(id,"fcuSetpoint",0,i+1,{k:id+"Val"},90);
      for (const [i,id] of ["EFan","EHea","ECoo","EPum"].entries()) put(id,"energyIntegral",8,i+1);
      put("EHVAC","ahuEnergy",9,3);
      links=[
        ["weaDat.weaBus","weaBus"],
        ["hvac.supplyAir","zon.supplyAir"],
        ["hvac.returnAir","zon.returnAir"],
        ["hvac.weaBus","weaBus"],
        ["zon.weaBus","weaBus"],
        ["hvac.PFan","EFan.u"],
        ["hvac.QHea_flow","EHea.u"],
        ["hvac.PCoo","ECoo.u"],
        ["hvac.PPum","EPum.u"],
        ["EFan.y","EHVAC.u[1]"],
        ["EHea.y","EHVAC.u[2]"],
        ["ECoo.y","EHVAC.u[3]"],
        ["EPum.y","EHVAC.u[4]"],
        ["con.yHeaCoi","hvac.uHea"],
        ["TSetSupChiConst.y","hvac.TSetChi"],
        ["errTRooCoo.y","hysChiPla.u"],
        ["zon.TRooAir","errTRooCoo.u1"],
        ["hysChiPla.y","hvac.chiOn"],
        ["zon.TRooAir","con.TZon"],
        ["occSch.tNexOcc","con.tNexOcc"],
        ["con.TZonCooSet","errTRooCoo.u2"],
        ["demLim.y","con.uCooDemLimLev"],
        ["demLim.y","con.uHeaDemLimLev"],
        ["cooWarTim.y","con.warUpTim"],
        ["cooWarTim.y","con.cooDowTim"],
        ["con.yCooCoi","hvac.uCooVal"],
        ["TOccHeaSet.y","con.TOccHeaSet"],
        ["TOccCooSet.y","con.TOccCooSet"],
        ["TUnoHeaSet.y","con.TUnoHeaSet"],
        ["TUnoCooSet.y","con.TUnoCooSet"],
        ["weaBus.TDryBul","con.TOut"],
        ["uWin.y","con.u1Win"],
        ["occSch.occupied","con.u1Occ"],
        ["hvac.TSup","con.TAirSup"],
        ["hvac.TMix","con.TAirMix"],
        ["con.ySupFan","hvac.uFan"],
        ["con.yCooCoi","con.uCooCoi_actual"],
        ["con.yHeaCoi","con.uHeaCoi_actual"],
        ["freRes.y","con.u1SofSwiRes"],
        ["con.yOutDam","hvac.uEco"],
        ["con.ySupFan","con.uSupFan_actual"]
      ];
    } else {
      put("hvac","mz"+spec.key.split(".")[1],3,2,{...Object.fromEntries(zones.map(z=>["ACH"+z,"ACH"+z])),THeaWatInl_nominal:"THot"});
      put("flo","mzFloor",6,2);
      put("weaDat","fcuWeather",4,0,{},180);
      for (const [j,suffix] of ["Hea","Coo","HeaTer"].entries()) {
        const T=suffix==="Coo"?"TCold":"THot";
        put("sou"+suffix,"fcuWater1",j*2,4,{T,p:"pSup"},0);
        put("sin"+suffix,"fcuWater1",j*2+1,4,{T,p:"pRet"},0);
      }
      links=[
        ["souHea.ports[1]","hvac.portHeaCoiSup"],
        ["sinHea.ports[1]","hvac.portHeaCoiRet"],
        ["hvac.portHeaTerSup","souHeaTer.ports[1]"],
        ["hvac.portHeaTerRet","sinHeaTer.ports[1]"],
        ["weaDat.weaBus","hvac.weaBus"],
        ["flo.TRooAir","hvac.TRoo"],
        ["hvac.port_supAir[1]","flo.portsSou[1]"],
        ["hvac.port_supAir[2]","flo.portsEas[1]"],
        ["hvac.port_supAir[3]","flo.portsNor[1]"],
        ["hvac.port_supAir[4]","flo.portsWes[1]"],
        ["hvac.port_supAir[5]","flo.portsCor[1]"],
        ["hvac.port_retAir[1]","flo.portsSou[2]"],
        ["hvac.port_retAir[2]","flo.portsEas[2]"],
        ["hvac.port_retAir[3]","flo.portsNor[2]"],
        ["hvac.port_retAir[4]","flo.portsWes[2]"],
        ["hvac.port_retAir[5]","flo.portsCor[2]"],
        ["weaDat.weaBus","flo.weaBus"],
        ["souCoo.ports[1]","hvac.portCooCoiSup"],
        ["sinCoo.ports[1]","hvac.portCooCoiRet"]
      ];
    }
    return assembleCircuit(spec,components,links);
  }
  function fourPipe(spec) {
    const components=[],wires=[];
    function put(id,type,col,row,values={},rotation=270) {
      components.push({id,type,x:col*216,y:row*168,rotation,...values});
    }
    put("MediumA","medium",0,0,{pDefault:101325,tDefault:293.15,xWater:0.01},0);
    put("MediumW","waterMedium",1,0,{},0);
    put("souHea","fcuWater1",5,4,{p:103000,T:333.15});
    put("sinHea","fcuWater1",6,4,{p:100000,T:328.15});
    put("sinCoo","fcuWater3",6,0,{p:100000,T:288.15},180);
    put("souCoo","fcuWater3",5,0,{p:103000,T:279.15},180);
    put("weaDat","fcuWeather",9,0,{},90);
    put("uSha","constant",7,0,{k:0},90);
    put("replicator","fcuShade",8,0);
    put("intGaiFra","fcuLoad",7,9,{},90);
    put("gai","fcuMatrix",8,9);
    put("gaiInt","fcuGain",9,8,{k:"kInt"});
    put("gaiInt1","fcuGain",9,2,{k:"4.75*kInt"});
    put("limLev","integerSource",0,3,{k:0},90);
    put("occSch","fcuOccupancy",0,4);
    for (const [i,[id,k]] of [["cooWarTim",3600],["TSetAdj",0],["TOccHeaSetPoi",293.15],
      ["TOccCooSetPoi",297.15],["TUnOccCooSet",303.15],["TUnOccHeaSet",285.15]].entries())
      put(id,"fcuSetpoint",0,[1,2,5,6,7,8][i],{k},90);
    for (const [index,mode] of fcuModes.entries()) {
      const n=index+1, y=2+3*index;
      put("conFCU"+n,"fcuControl"+mode,3,y,[{},
        {kCoo:0.25,kHea:0.25,TiHea:60,kHeaCoi:0.1,TiHeaCoi:120},
        {TiCoo:120,kHea:0.1,kHeaCoi:0.025,TiHeaCoi:90}][index]);
      put("fanCoiUni"+n,"fcu"+mode,5,y,{mAir_flow_nominal:n===1?"0.21303*2*3":"0.21303*3*1.5",
        mCooCoiWat_flow_nominal:"4*0.2984",...(n===2 && {mHeaCoiWat_flow_nominal:"0.75*3.75*0.50946*0.25"})});
      put("zon"+n,"fcuZone",7,y,Object.fromEntries(["wSou","wNor","wSid","hRoo","AFlo","hWin","winWalRat"].map(k=>[k,k])));
      put("senTRooAir"+n,"heatProbe",7,y-1,{},0);
      put("greThr"+n,"requestThreshold",4,y+1,{t:0.05,h:0.025},90);
      put("tim"+n,"fcuTimer",3,y+1,{},90);
    }
    function endpoint(name) {
      const [id,connector]=name.split(".");
      const def=parts[components.find(p=>p.id===id).type];
      const port=def.ports.find(pin=>def.connectors[pin]===connector);
      if (!port) throw Error(name);
      return {id,port};
    }
    function link(a,b) { wires.push({from:endpoint(a),to:endpoint(b)}); }
    link("uSha.y","replicator.u");
    link("intGaiFra.y","gai.u");
    link("gai.y","gaiInt.u");
    link("gai.y","gaiInt1.u");
    link("souHea.ports[1]","fanCoiUni2.port_HW_a");
    link("sinHea.ports[1]","fanCoiUni2.port_HW_b");
    for (const n of [1,2,3]) {
      const ctrl="conFCU"+n+".",unit="fanCoiUni"+n+".",zone="zon"+n+".";
      for (const [a,b] of [["yFan","uFan"],["yCooCoi","uCoo"],...(n===1?[]:[["yHeaCoi","uHea"]])]) link(ctrl+a,unit+b);
      link(unit+"TAirSup",ctrl+"TSup");
      link(unit+"yFan_actual","greThr"+n+".u");
      link("greThr"+n+".y","tim"+n+".u");
      link("tim"+n+".passed",ctrl+"u1Fan");
      link("souCoo.ports["+(4-n)+"]",unit+"port_CHW_a");
      link("sinCoo.ports["+(4-n)+"]",unit+"port_CHW_b");
      link(unit+"port_air_b",zone+"ports[1]");
      link(unit+"port_air_a",zone+"ports[2]");
      link(zone+"heaPorAir","senTRooAir"+n+".port");
      link("senTRooAir"+n+".T",ctrl+"TZon");
      if (n!==3) link("replicator.y",zone+"uSha");
      link("weaDat.weaBus",zone+"weaBus");
      link(n===1?"gaiInt1.y":"gaiInt.y",zone+"qGai_flow");
      for (const [input,source] of Object.entries({warUpTim:"cooWarTim.y",cooDowTim:"cooWarTim.y",setAdj:"TSetAdj.y",
        uCooDemLimLev:"limLev.y",uHeaDemLimLev:"limLev.y",tNexOcc:"occSch.tNexOcc",u1Occ:"occSch.occupied",
        TOccHeaSet:"TOccHeaSetPoi.y",TOccCooSet:"TOccCooSetPoi.y",TUnoCooSet:"TUnOccCooSet.y",TUnoHeaSet:"TUnOccHeaSet.y"}))
        link(source,ctrl+input);
    }
    return {tutorial:spec.key,editable:true,diagramVersion:2,components,wires,parameters:{...spec.parameters},stopTime:spec.stopTime};
  }
  function zoneModifiers(s) {
    const data="Buildings.HeatTransfer.Data.";
    const solid=(type,values)=>data+"Solids."+type+"("+values+")";
    const wall=(...layers)=>data+"OpaqueConstructions.Generic(nLay="+layers.length+",material={"+layers.join(",")+"})";
    const ext=wall(solid("Plywood","x=0.01,k=0.11,d=544,nStaRef=1"),solid("Generic","x=0.087,k=0.049,c=836.8,d=265,nStaRef=5"),
      solid("GypsumBoard","x=0.0127,k=0.16,c=830,d=784,nStaRef=2"));
    const floor=wall(solid("Concrete","x=0.1,k=1.311,c=836,nStaRef=5"));
    const inner=wall(solid("GypsumBoard","x=0.025,k=0.16,c=830,d=784,nStaRef=2"));
    const furniture=wall(solid("Plywood","x=0.15,nStaRef=5"));
    const glass=data+"GlazingSystems.DoubleClearAir13Clear(UFra=2,shade="+data+"Shades.Gray(),haveInteriorShade=false,haveExteriorShade=false)";
    const v=key=>"("+s.get(key)+")";
    const area=v("wSou")+"*"+v("hRoo");
    return ["nPorts=2","AFlo="+v("AFlo"),"hRoo="+v("hRoo"),"nConExt=0","nConExtWin=1","nConPar=3","nConBou=0","nSurBou=0",
      "datConExtWin(layers={"+ext+"},A={"+area+"},glaSys={"+glass+"},wWin={"+v("winWalRat")+"*"+area+"/"+v("hWin")+"},"+
        "hWin={"+v("hWin")+"},fFra={0.1},til={Buildings.Types.Tilt.Wall},azi={Buildings.Types.Azimuth.N})",
      "datConPar(layers={"+[floor,inner,furniture].join(",")+"},A={"+v("AFlo")+",(2*"+v("wSid")+"+"+v("wNor")+")/2*"+v("hRoo")+
        ",414.68},til={Buildings.Types.Tilt.Floor,Buildings.Types.Tilt.Wall,Buildings.Types.Tilt.Wall})",
      "intConMod=Buildings.HeatTransfer.Types.InteriorConvection.Temperature",dynamics];
  }
  const labels = {
    QHea_flow_nominal:"額定供熱能力（W）",QCoo_flow_nominal:"額定冷卻能力（W）",
    TSupDew_max:"送風露點溫度上限（K）",maxHeaSpe:"暖房最高風機轉速比",maxCooSpe:"冷房最高風機轉速比",minSpe:"最低風機轉速比",
    VOutMin_flow:"最小外氣量（m³/s）",VOutDes_flow:"設計外氣量（m³/s）",kMod:"外氣冷房調節增益",
    TSup_max:"送風溫度上限（K）",TSup_min:"送風溫度下限（K）",yFan_start:"風機初始轉速比",
    mWatPre_flow_nominal:"預熱盤管額定水流率（kg/s）",mWatCol_flow_nominal:"冷卻盤管額定水流率（kg/s）",mWatHot_flow_nominal:"加熱盤管額定水流率（kg/s）",
    mAirOut_flow_nominal:"額定外氣質量流率（kg/s）",mAirCol_flow_nominal:"冷風額定質量流率（kg/s）",mAirHot_flow_nominal:"熱風額定質量流率（kg/s）",
    TMixHea_nominal:"暖房額定混風溫度（K）",TSupCol_nominal:"冷風額定送風溫度（K）",
    m0_flow_cor:"核心區送風質量流率（kg/s）",m0_flow_sou:"南區送風質量流率（kg/s）",m0_flow_nor:"北區送風質量流率（kg/s）",
    m0_flow_eas:"東區送風質量流率（kg/s）",m0_flow_wes:"西區送風質量流率（kg/s）",
    hTan:"水槽高度（m）",VTan:"水槽容積（m³）",dIns:"保溫厚度（m）",dp_turbulent:"紊流轉換壓差（Pa）",eps_nominal:"額定熱交換效率",
    referenceFlow:"風管基準質量流率（kg/s）",peakFlow:"最高效率點風量（m³/s）",peakDp:"最高效率點壓差（Pa）",peakEta:"風機效率",
    scaM_flow:"風量倍率",l:"洩漏比",mOut_flow_nominal:"額定外氣流率（kg/s）",mRec_flow_nominal:"額定再循環流率（kg/s）",
    mExh_flow_nominal:"額定排氣流率（kg/s）",dpDamExh_nominal:"排氣風門壓降（Pa）",dpDamOut_nominal:"外氣風門壓降（Pa）",
    dpDamRec_nominal:"回風風門壓降（Pa）",dpFixExh_nominal:"排氣固定壓降（Pa）",dpFixOut_nominal:"外氣固定壓降（Pa）",
    dpFixRec_nominal:"回風固定壓降（Pa）",yMax:"輸出上限",raisingSlewRate:"最大上升速率（1/s）",tau:"時間常數（s）",
    dpBal1_nominal:"平衡閥額定壓降（Pa）",mLiq_flow_nominal:"額定冰水流率（kg/s）",TAirEnt_nominal:"額定進風溫度（K）",
    phiAirEnt_nominal:"額定進風相對濕度",TLiqEnt_nominal:"設計進水溫度（K）",TLiqLvg_nominal:"設計出水溫度（K）",
    dpTer_nominal:"末端額定壓降（Pa）",startHour:"啟用時刻（h）",endHour:"停用時刻（h）",r:"控制誤差尺度",y_reset:"重設輸出值",
    Q_flow:"熱負載（W）",mA_flow_nominal:"額定空氣質量流率（kg/s）",
    VIn1:"氣流 1 體積流率（m³/s）",VIn2:"氣流 2 體積流率（m³/s）",TDry1:"氣流 1 乾球溫度（K）",TDry2:"氣流 2 乾球溫度（K）",
    TWet1:"氣流 1 濕球溫度（K）",TWet2:"氣流 2 濕球溫度（K）",
    TRoom:"室內乾球溫度（K）",TSteam:"乾飽和蒸氣溫度（K）",TWet:"入口濕球溫度（K）",TLeave:"出口乾球溫度（K）",phiLeave:"出口相對濕度 0 至 1",TDrain:"凝結水排出溫度（K）",
    VIn:"入口體積流率（m³/s）",TIn:"入口乾球溫度（K）",phiIn:"入口相對濕度 0 至 1",
    T_a1_nominal:"設計冰水入口溫度（K）",T_b1_nominal:"設計冰水出口溫度（K）",
    T_a2_nominal:"設計空氣入口溫度（K）",T_b2_nominal:"設計空氣出口溫度（K）",
    VMax:"零揚程體積流率（m³/s）",dpMax:"截止壓差（Pa）",height:"變化量",offset:"初始值",
    period:"週期（s）",width:"脈波寬度（%）",duration:"變化時間（s）",startTime:"開始時間（s）",
    bandwidth:"啟停溫差（K）",pre_y_start:"初始啟動狀態",yMin:"輸出下限",
    TBase:"基準送風溫度（K）",THigh:"高溫設定（K）",TLow:"低溫設定（K）",TDryBul:"乾球溫度（K）",
    COP_nominal:"額定性能係數",SHR_nominal:"額定顯熱比",QRooInt_flow:"室內熱負載（W）",
    ACHSou:"南區換氣次數 (1/h)",ACHEas:"東區換氣次數 (1/h)",ACHNor:"北區換氣次數 (1/h)",ACHWes:"西區換氣次數 (1/h)",ACHCor:"核心區換氣次數 (1/h)",
    THeaWatInl_nominal:"再熱盤管額定進水溫度 (K)",TSupChi_nominal:"冰水出水溫度 (K)",etaHea_nominal:"額定加熱效率",sampleModel:"離散取樣",
    QCooCoi_flow_nominal:"額定冷卻能力 (W)",QHeaCoi_flow_nominal:"額定加熱能力 (W)",mAir_flow_nominal:"額定送風質量流率 (kg/s)",
    mCooCoiWat_flow_nominal:"額定冰水質量流率 (kg/s)",mHeaCoiWat_flow_nominal:"額定熱水質量流率 (kg/s)",
    dpCooCoiWat_nominal:"冰水盤管額定壓降 (Pa)",dpHeaCoiWat_nominal:"熱水盤管額定壓降 (Pa)",dpAir_nominal:"空氣側額定壓降 (Pa)",
    kCoo:"冷房比例增益",kHea:"暖房比例增益",TiCoo:"冷房積分時間 (s)",TiHea:"暖房積分時間 (s)",
    kCooCoi:"冷卻盤管比例增益",kHeaCoi:"加熱盤管比例增益",TiCooCoi:"冷卻盤管積分時間 (s)",TiHeaCoi:"加熱盤管積分時間 (s)",
    TSupSet_min:"最低送風溫度 (K)",TSupSet_max:"最高送風溫度 (K)",occupiedStart:"使用開始時間 (s)",occupiedEnd:"使用結束時間 (s)",
    AFlo:"樓地板面積 (m²)",hRoo:"房間高度 (m)",p:"邊界壓力 (Pa)",density:"室內熱得密度 (W/m²)",wSou:"南側寬度 (m)",wNor:"北側寬度 (m)",wSid:"側牆長度 (m)",hWin:"窗高 (m)",winWalRat:"窗牆比",
    mChi_flow_nominal:"額定冰水質量流率（kg/s）",mCon_flow_nominal:"額定冷卻水質量流率（kg/s）",dTChi:"冰水供回水溫差（K）",
    m_flow:"質量流率（kg/s）",delayTime:"延遲時間（s）",
    samplePeriod:"取樣週期（s）",yEqu0:"啟動設定值",uTri:"觸發門檻",yDec:"每次下調量",yInc:"每次上調量",
    scale:"風機功率倍率",V_nominal:"額定電壓（V）",
    til:"傾角（rad）",azi:"方位角（rad）",EMax:"最大儲能（J）",conversionFactor:"電壓轉換比",
    eta:"轉換效率",phiSou:"相角（rad）",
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

  // Short Modelica identifiers are local to a class. Only share labels whose
  // physical meaning is independent of the component and its medium.
  const componentLabels = {
    grid:{V:"電網電壓（V）",f:"電網頻率（Hz）"},
    towerVolume:{V:"水槽容積（m³）"},
    moistVolume:{V:"濕空氣混合容積（m³）"},
    mixAirVolume:{V:"空氣混合容積（m³）"},
    airSpace:{V:"空氣容積（m³）"},
    solarArray:{A:"光電板面積（m²）"},
    flowOpening:{A:"通風開口面積（m²）",m:"流量指數"},
    windTurbine:{h:"輪轂高度（m）"},
    airColumn:{h:"空氣柱高度（m）"},
    requestThreshold:{h:"遲滯寬度"},
    fcuTimer:{t:"確認時間 (s)"},
    tempRamp:{offset:"起始溫度（K）",height:"溫度變化量（K）"},
    tempPulse:{offset:"基準溫度（K）",amplitude:"溫度脈波振幅（K）"},
    ambientWave:{offset:"平均溫度（K）",amplitude:"溫度振幅（K）",f:"波形頻率（Hz）"},
    heatStep:{offset:"初始熱負載（W）",height:"熱負載變化量（W）"},
    speedStep:{offset:"初始轉速比",height:"轉速比變化量"},
    damperRamp:{offset:"初始風門開度",height:"風門開度變化量"},
    energyIntegral:{y_start:"初始累積能量（J）"},
    ahuBoolean:{k:"布林常數"},integerSource:{k:"整數常數"},constant:{k:"常數值"},fcuSetpoint:{k:"常數值"},
    weightedSum:{k1:"輸入 1 增益",k2:"輸入 2 增益"},
    airHeaterU:{Q_flow_nominal:"額定熱傳率（W）"}
  };
  function fieldLabel(type,def,field) {
    const local=componentLabels[type]?.[field];
    if (local) return local;
    if (field==="T") return def.medium==="water" ? "水溫（K）" : "空氣溫度（K）";
    if (field==="dp_nominal") {
      if (["pressureFan","plantFan"].includes(type)) return "額定風壓 (Pa)";
      if (["pressurePump","condenserPump","primaryPump"].includes(type)) return "額定壓差 (Pa)";
      return "額定壓降 (Pa)";
    }
    if (field==="Q_flow_nominal") {
      if (type.startsWith("dx")) return "額定冷卻能力（W，負值）";
      return ["testTower","towerData","radiator"].includes(type) ? "額定散熱能力 (W)" : "額定供熱能力 (W)";
    }
    return labels[field] || field;
  }

  function register(types, media, fields) {
    for (const [type,def] of Object.entries(parts)) {
      types[type] = def;
      if (def.medium) media[type] = [{key:"mediumId", type:def.medium==="air"?"medium":"waterMedium",
        label:def.medium==="air"?"空氣介質":"水介質"}];
      if (def.sides) media[type] = def.sides.map((side,i)=>({key:"medium"+(i+1)+"Id",
        type:side==="air"?"medium":"waterMedium",label:def.packages ? ({MediumW:"水介質",MediumA:"空氣介質"})[def.packages[i]] : def.fcu?["空氣介質","冰水介質","熱水介質"][i]:"第 "+(i+1)+" 側"+(side==="air"?"空氣":"水")+"介質"}));
      fields[type] = Object.entries(def.fields).map(([field,value]) => ({
        field,label:fieldLabel(type,def,field),
        default:value,type:typeof value==="boolean"?"boolean":"real",min:field==="tau" || type==="moistAirSupply"?0:-1e12,max:["phiIn","phiLeave"].includes(field)?1:1e12
      }));
    }
  }
  function modifier(type, settings, binding, starts) {
    const def = parts[type], mods = (def.fixed || []).map(mod =>
      mod.replace(/start=(m[12]?_flow_nominal)/g,(_,field)=>"start="+settings.get(field)));
    if (def.packages) def.packages.forEach((pkg,i)=>mods.push("redeclare package "+pkg+" = "+binding[def.sides?"medium"+(i+1)+"Id":"mediumId"]+
      (pkg==="MediumA" && (type==="szVav" || type==="szZone") ? '(extraPropertiesNames={"CO2"})' : "")));
    else if (def.fcu) mods.push("redeclare package MediumA = "+binding.medium1Id,
      "redeclare package MediumCHW = "+binding.medium2Id,"redeclare package MediumHW = "+(binding.medium3Id || binding.medium2Id));
    else if (def.sides) mods.push("redeclare package Medium1 = "+binding.medium1Id,"redeclare package Medium2 = "+binding.medium2Id);
    else if (binding && !def.fixedMedium) mods.push("redeclare package Medium = " + binding.mediumId);
    const values = (...keys) => keys.map(k=>settings.get(k)).join(",");
    if (def.record) mods.push("dp_nominal="+settings.get("dp_nominal"));
    else if (def.custom) mods.push(...def.custom([...settings.values()]));
    else if (type==="fcuZone") mods.push(...zoneModifiers(settings));
    else if (type==="fcuMatrix") mods.push("K=("+settings.get("density")+")*[0.4;0.4;0.2]");
    else if (type==="fcuGain") mods.push("each k="+settings.get("k"));
    else if (type==="fcuOccupancy") mods.push("occupancy={"+values("occupiedStart","occupiedEnd")+"}");
    else if (type==="junction" || type==="airMixer") {
      mods.push("m_flow_nominal={"+values("flow1","flow2","flow3")+"}", "dp_nominal={"+values("dpA","dpB","dpC")+"}");
    } else if (type==="schedule") {
      mods.push("table=["+[1,2,3].map(i=>values("time"+i,"load"+i)).join("; ")+"]", "timeScale="+settings.get("timeScale"));
    } else {
      if (type==="threeWay") mods.push("l={"+values("leak1","leak2")+"}");
      for (const [key,value] of settings) {
        if (def.floor && key.startsWith("ACH")) continue;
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
  return {parts, register, modifier, fourPipe, ahu, equipmentCircuit};
})();
