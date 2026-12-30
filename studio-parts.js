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
      domains[port] = {h:"heat",w:"water",a:"air",b:"weather",i:"signal",o:"signal",
        I:"boolean",O:"boolean",s:"step",t:"transition"}[kind[0]];
      if ("iIoO".includes(kind[0])) signals[port] = "iI".includes(kind[0]) ? "input" : "output";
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
  add("waterPump","定流量水泵",equipment,fluid+"Movers.FlowControlled_m_flow","w:port_a w:port_b i:m_flow_in",
    {m_flow_nominal:0.1},{...water,fixed:[dynamics,"nominalValuesDefineDefaultPressureCurve=true"]});
  add("presetPump","預設流量水泵",equipment,fluid+"Movers.Preconfigured.FlowControlled_m_flow","w:port_a w:port_b i:m_flow_in",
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
  add("solarBus","氣象與日射匯流排","天氣資料","Buildings.BoundaryConditions.WeatherData.Bus","b: o:TDryBul o:HDirNor");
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
  add("greater","高於閾值",logic,cdl+"Reals.GreaterThreshold","i:u O:y",{t:0});
  add("less","低於閾值",logic,cdl+"Reals.LessThreshold","i:u O:y",{t:0});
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

  const labels = {
    R:"熱阻 (K/W)", C:"熱容量 (J/K)", fixedT:"固定初始溫度", m_flow_nominal:"額定質量流率 (kg/s)",
    dp_nominal:"額定壓差 (Pa)", dpValve_nominal:"額定閥壓差 (Pa)", dpDamper_nominal:"風門額定壓差 (Pa)",
    T_a_nominal:"入口溫度 (K)",T_b_nominal:"出口溫度 (K)", Q_flow_nominal:"額定熱流率 (W)",
    allowFlowReversal:"允許逆流", use_riseTime:"使用上升時間", show_T:"顯示溫度", from_dp:"依壓差計算流量",
    flow1:"端口 1 流率 (kg/s)",flow2:"端口 2 流率 (kg/s)",flow3:"端口 3 流率 (kg/s)",
    dpA:"端口 1 壓差 (Pa)",dpB:"端口 2 壓差 (Pa)",dpC:"端口 3 壓差 (Pa)",leak1:"閥口 1 洩漏比",leak2:"閥口 2 洩漏比",
    timeScale:"時間倍率 (s)", time1:"時刻 1",time2:"時刻 2",time3:"時刻 3",load1:"輸出 1",load2:"輸出 2",load3:"輸出 3",
    k:"增益或常數",Ti:"積分時間 (s)",Td:"微分時間 (s)",reverseActing:"反向作用",t:"閾值",uLow:"下限",uHigh:"上限",
    realTrue:"為真時輸出",realFalse:"為假時輸出",enableTimer:"使用計時器",waitTime:"等待時間 (s)"
  };

  function register(types, media, fields) {
    for (const [type,def] of Object.entries(parts)) {
      types[type] = def;
      if (def.medium) media[type] = [{key:"mediumId", type:def.medium==="air"?"medium":"waterMedium",
        label:def.medium==="air"?"空氣介質":"水介質"}];
      fields[type] = Object.entries(def.fields).map(([field,value]) => ({
        field,label:labels[field],default:value,type:typeof value==="boolean"?"boolean":"real",min:-1e12,max:1e12
      }));
    }
  }
  function modifier(type, settings, binding, starts) {
    const def = parts[type], mods = [...(def.fixed || [])];
    if (binding) mods.push("redeclare package Medium = " + binding.mediumId);
    const values = (...keys) => keys.map(k=>settings.get(k)).join(",");
    if (type==="junction") {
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
