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
      ports: ["p", "n", "signal"], connectors: {p: "ports[1]", n: "ports[2]", fluid3: "ports[3]", signal: "weaBus"},
      domains: {p: "air", n: "air", fluid3: "air", signal: "weather"}, weather: {signal: "input"}},
    waterSource: {className: "Buildings.Fluid.Sources.MassFlowSource_T",
      ports: ["p", "n"], connectors: {p: "ports[1]", fluid2: "ports[2]", fluid3: "ports[3]", n: "m_flow_in"},
      domains: {p: "water", fluid2: "water", fluid3: "water"}, signals: {n: "input"}},
    waterSink: {className: "Buildings.Fluid.Sources.Boundary_pT",
      ports: ["p"], connectors: {p: "ports[1]", fluid2: "ports[2]", fluid3: "ports[3]"},
      domains: {p: "water", fluid2: "water", fluid3: "water"}},
    weatherReader: {className: "Buildings.BoundaryConditions.WeatherData.ReaderTMY3",
      ports: ["p"], connectors: {p: "weaBus", pressure: "pAtm_in", temperature: "TDryBul_in"},
      domains: {p: "weather"}, signals: {pressure: "input", temperature: "input"}, weather: {p: "output"}},
    weatherBus: {className: "Buildings.BoundaryConditions.WeatherData.Bus",
      ports: ["p", "n"], connectors: {p: "", n: "TDryBul"}, domains: {p: "weather"},
      weather: {p: "input"}, signals: {n: "output"}},
    medium: {className: "Buildings.Media.Air", ports: []},
    waterMedium: {className: "Buildings.Media.Water", ports: []}
  };
  const air = [{key:"mediumId", type:"medium", label:"空氣介質"}];
  const water = [{key:"mediumId", type:"waterMedium", label:"水介質"}];
  const mediumFields = {
    mixingVolume:air, temperatureSensor:air, airFan:air, outside:air,
    waterSource:water, waterSink:water,
    heatRecovery:[
      {key:"medium1Id", type:"medium", label:"第 1 側空氣介質（Medium1）"},
      {key:"medium2Id", type:"medium", label:"第 2 側空氣介質（Medium2）"}
    ],
    coolingCoil:[
      {key:"medium1Id", type:"waterMedium", label:"水側介質（Medium1）"},
      {key:"medium2Id", type:"medium", label:"空氣側介質（Medium2）"}
    ]
  };

  function fluidSide(part,port) {
    const fields=mediumFields[part?.type];
    if (!fields || !["air","water"].includes(connectorDomain(part.type,port))) return;
    if (types[part.type].packages && fields.length>1) {
      return fields[connectorDomain(part.type,port)==="air" ? 0 : 1];
    }
    if (types[part.type].fcu) return fields[Number(port.slice(3))>=9 ? 2 : Number(port.slice(3))>=6 ? 1 : 0];
    return fields[fields.length===2 && ["fluid1","fluid2","pin2","pin3"].includes(port) ? 1 : 0];
  }

  // Each fluid side is one node. Heat transfer and signal wires never join circuits.
  function mediumCircuits(data) {
    const byId = new Map(data.components.filter(Boolean).map(part => [part.id, part]));
    const nodes = new Map(), groups = [];
    for (const part of byId.values()) {
      const fields = Object.hasOwn(mediumFields, part.type) ? mediumFields[part.type] : [];
      for (const key of ["mediumId","medium1Id","medium2Id","medium3Id"]) {
        if (part[key] !== undefined && !fields.some(field => field.key === key))
          throw new Error(part.id + " 的介質欄位無效。");
      }
      if (!fields.length) continue;
      for (const field of fields) {
        const id = part[field.key];
        if (id !== undefined && (typeof id !== "string" || byId.get(id)?.type !== field.type))
          throw new Error(part.id + " 的" + field.label + "不存在或類型不相容。");
        nodes.set(part.id + "." + field.key, {part, field, id, neighbors:[]});
      }
    }
    function side(end) {
      const part = byId.get(end?.id);
      const field=fluidSide(part,end?.port);
      if (field) return nodes.get(part.id+"."+field.key);
    }
    for (const wire of data.wires) {
      const a = side(wire?.from), b = side(wire?.to);
      if (!a || !b || a.field.type !== b.field.type) continue;
      a.neighbors.push(b);
      b.neighbors.push(a);
    }
    const visited = new Set();
    for (const start of nodes.values()) {
      if (visited.has(start)) continue;
      const group = new Set([start]);
      for (const node of group) {
        visited.add(node);
        for (const next of node.neighbors) group.add(next);
      }
      groups.push(Array.from(group, ({part, field, id}) => ({part, field, id})));
    }
    return groups;
  }

  const system2Types = ["airFan", "heatRecovery", "coolingCoil", "outside", "waterSource", "waterSink", "weatherReader", "weatherBus", "waterMedium"];

  function resolveCircuit(data,group,result) {
    const start = group[0];
    let chosen;
    for (const node of group) {
      if (node.id === undefined) continue;
      if (chosen && chosen.id !== node.id)
        throw new Error(`同一流體迴路的介質不一致。${chosen.part.id} 指定 ${chosen.id}，${node.part.id} 指定 ${node.id}。請先將兩端切換為相同介質。`);
      chosen = node;
    }
    const id = chosen?.id ?? data.components.find(part => part?.type === start.field.type)?.id;
    if (!id) throw new Error(start.part.id + " 需要" + start.field.label + "。");
    if (group.some(({part})=>types[part.type].fixedMedium) &&
        (data.components.find(p=>p.id===id)?.mediumClass ?? waterMediumClasses[0]) !== "Buildings.Media.Water")
      throw new Error("Guideline 36 冰水機房的介質固定為 Buildings.Media.Water。");
    for (const {part,field} of group) {
      if (!result.has(part.id)) result.set(part.id, {});
      result.get(part.id)[field.key] = id;
    }
  }

  function resolveMedia(data) {
    const result = new Map();
    for (const group of mediumCircuits(data)) resolveCircuit(data,group,result);
    return result;
  }
  const keywords = new Set("algorithm and annotation block break class connect connector constant constrainedby der discrete each else elseif elsewhen encapsulated end enumeration equation expandable extends external false final flow for function if impure import in initial inner input loop model not operator or outer output package parameter partial protected public pure record redeclare replaceable return stream then true type when while within".split(" "));
  const weatherSignals = ["TDryBul", "TWetBul", "TDewPoi", "TBlaSky", "relHum", "HDirNor", "HGloHor",
    "HDifHor", "HHorIR", "winDir", "winSpe", "ceiHei", "nOpa", "nTot", "lat", "lon", "alt", "pAtm",
    "solAlt", "solDec", "solHouAng", "solZen", "solTim", "cloTim"];
  const dynamics = ["DynamicFreeInitial", "FixedInitial", "SteadyStateInitial", "SteadyState"];
  const defaultWeatherFile = "modelica://Buildings/Resources/weatherdata/USA_IL_Chicago-OHare.Intl.AP.725300_TMY3.mos";
  const waterMediumClasses = ["Buildings.Media.Water", "Buildings.Media.Specialized.Water.TemperatureDependentDensity"];
  const arrayPorts = {
    mixingVolume: {names:["fluid1", "fluid2", "fluid3"], defaultCount:0, domain:"air"},
    outside: {names:["p", "n", "fluid3"], defaultCount:2, domain:"air"},
    waterSource: {names:["p", "fluid2", "fluid3"], defaultCount:1, domain:"water"},
    waterSink: {names:["p", "fluid2", "fluid3"], defaultCount:1, domain:"water"}
  };
  const fluidInitialization = [
    {field:"startTemperature", label:"初始溫度 T_start", unit:"K", group:"Initialization", type:"real", optional:true, defaultLabel:"介質預設溫度", min:1e-12, max:1e4},
    {field:"startPressure", label:"初始壓力 p_start", unit:"Pa", group:"Initialization", type:"real", optional:true, defaultLabel:"介質預設壓力", min:1e-12, max:1e8}
  ];
  const editableParameters = {
    mixingVolume: [
      {field:"mSenFac", label:"等效熱容量倍率 mSenFac", unit:"1", group:"Dynamics", type:"real", default:3, min:1e-12, max:1e12},
      {field:"energyDynamics", label:"能量初始條件", group:"Dynamics", type:"dynamics", default:"FixedInitial", options:dynamics},
      ...fluidInitialization
    ],
    airFan: [
      {field:"nominalValuesDefineDefaultPressureCurve", label:"使用額定值建立預設壓力曲線", group:"Nominal", type:"boolean", default:true},
      {field:"energyDynamics", label:"能量初始條件", group:"Dynamics", type:"dynamics", default:"SteadyState", options:dynamics},
      ...fluidInitialization
    ],
    heatRecovery: [
      {field:"secondAirFlow", label:"第二側額定質量流率 m2_flow_nominal", unit:"kg/s", group:"Nominal", type:"real", fallback:"value", min:1e-12, max:1e12},
      {field:"dp1", label:"第一側額定壓降 dp1_nominal", unit:"Pa", group:"Nominal", type:"real", default:200, min:0, max:1e12},
      {field:"dp2", label:"第二側額定壓降 dp2_nominal", unit:"Pa", group:"Nominal", type:"real", default:200, min:0, max:1e12}
    ],
    coolingCoil: [
      {field:"dp1", label:"水側額定壓降 dp1_nominal", unit:"Pa", group:"Nominal", type:"real", default:6000, min:0, max:1e12},
      {field:"dp2", label:"空氣側額定壓降 dp2_nominal", unit:"Pa", group:"Nominal", type:"real", default:200, min:0, max:1e12},
      {field:"useQFlowNominal", label:"以額定冷卻能力設定盤管（否則使用 UA）", group:"Nominal", type:"boolean", default:true},
      {field:"uaNominal", label:"額定熱導度 UA_nominal（使用 UA 時）", unit:"W/K", group:"Nominal", type:"real", default:1000, min:1e-12, max:1e12},
      {field:"showTemperature", label:"顯示溫度", type:"boolean", default:true},
      {field:"energyDynamics", label:"能量初始條件", group:"Dynamics", type:"dynamics", default:"FixedInitial", options:dynamics}
    ],
    waterSource: [
      {field:"useMassFlowInput", label:"由訊號指定水流率 use_m_flow_in", type:"boolean", default:true},
      {field:"massFlow", label:"固定水流率 m_flow（未使用輸入時）", unit:"kg/s", type:"real", default:0, min:-1e12, max:1e12}
    ],
    weatherReader: [
      {field:"pressureSource", label:"大氣壓力資料來源", type:"enum", default:"Parameter", options:["Parameter", "File", "Input"]},
      {field:"dryBulbSource", label:"乾球溫度資料來源", type:"enum", default:"Parameter", options:["Parameter", "File", "Input"]},
      {field:"atmosphericPressure", label:"大氣壓力 pAtm", unit:"Pa", type:"real", default:101325, min:1e-12, max:1e8}
    ]
  };
  StudioParts.register(types, mediumFields, editableParameters);
  editableParameters.waterPump.push(...fluidInitialization,
    {field:"allowFlowReversal", label:"允許逆流", type:"boolean", default:true, group:"Dynamics"});
  editableParameters.temperatureSensor = [{field:"tau",label:"時間常數",type:"real",unit:"s",optional:true,min:0,max:1e9}];
  editableParameters.waterSink = [{field:"boundaryT",label:"邊界溫度",type:"real",unit:"K",optional:true,min:1e-9,max:1e4}];
  function parameterSetting(part, definition) {
    if (part[definition.field]==="" && !activeInput(part,definition.field)) return definition.default;
    return part[definition.field] === undefined ?
      definition.fallback ? part[definition.fallback] : definition.default : part[definition.field];
  }
  function defaultRoomFlow(part, useVolumeParameter) {
    const volume = useVolumeParameter ? "V" : part.value;
    return `${!useVolumeParameter && typeof volume !== "number" ? `(${volume})` : volume}*1.2*6/3600`;
  }

  const expressionFunctions = new Map([
    ["abs", [1, Math.abs]], ["sqrt", [1, Math.sqrt]],
    ["sin", [1, Math.sin]], ["cos", [1, Math.cos]], ["tan", [1, Math.tan]],
    ["asin", [1, Math.asin]], ["acos", [1, Math.acos]], ["atan", [1, Math.atan]],
    ["atan2", [2, Math.atan2]], ["sinh", [1, Math.sinh]], ["cosh", [1, Math.cosh]],
    ["tanh", [1, Math.tanh]], ["exp", [1, Math.exp]], ["log", [1, Math.log]],
    ["log10", [1, Math.log10]], ["min", [2, Math.min]], ["max", [2, Math.max]]
  ]);
  const expressionConstants = new Map([["pi", Math.PI], ["e", Math.E]]);

  // Symbols are normalized to SI before Modelica generation. Keep named units
  // for the display, but compare their base dimensions when combining terms.
  const dimensions = {
    Hz:{s:-1}, N:{kg:1,m:1,s:-2}, Pa:{kg:1,m:-1,s:-2}, J:{kg:1,m:2,s:-2},
    W:{kg:1,m:2,s:-3}, V:{kg:1,m:2,s:-3,A:-1}, C:{A:1,s:1}, Ω:{kg:1,m:2,s:-3,A:-2}
  };
  const unitScales = new Map([
    ...["m","kg","s","K","A","mol","cd","rad",...Object.keys(dimensions)].map(key => [key,[key,1]]),
    ["1",["",1]], ["%",["",0.01]], ["g",["kg",0.001]], ["min",["s",60]], ["h",["s",3600]],
    ["L",["m",0.001,3]], ["bar",["Pa",1e5]], ["mm",["m",1e-3]], ["cm",["m",0.01]],
    ["km",["m",1000]], ["ms",["s",1e-3]], ["mW",["W",1e-3]], ["kW",["W",1000]],
    ["MW",["W",1e6]], ["kJ",["J",1000]], ["MJ",["J",1e6]], ["kPa",["Pa",1e3]],
    ["MPa",["Pa",1e6]], ["Wh",["J",3600]], ["kWh",["J",3.6e6]]
  ]);
  function combine(left, right, sign = 1) {
    const powers = {...left};
    for (const [key, exponent] of Object.entries(right)) {
      powers[key] = (powers[key] || 0) + sign * exponent;
      if (!powers[key]) delete powers[key];
    }
    return powers;
  }
  function basePowers(powers) {
    let base = {};
    for (const [key,power] of Object.entries(powers))
      base = combine(base, dimensions[key] || {[key]:1}, power);
    return base;
  }
  function sameUnit(a,b) {
    return !Object.keys(combine(basePowers(a), basePowers(b), -1)).length;
  }
  function formatUnit(powers) {
    // Prefer a simpler equivalent for derived expressions such as W·kg/J.
    if (Object.keys(powers).length > 1) {
      const base = basePowers(powers);
      for (const [symbol, dims] of Object.entries(dimensions))
        if (sameUnit(base, dims)) return symbol;
      if (Object.keys(base).length < Object.keys(powers).length) powers = base;
    }
    const top = [], bottom = [];
    for (const [key, exponent] of Object.entries(powers)) {
      const n = Math.abs(exponent);
      const suffix = n === 1 ? "" : Number.isInteger(n) ?
        String(n).replace(/\d/g, d => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]) : "^" + n;
      (exponent > 0 ? top : bottom).push(key + suffix);
    }
    const divisor = bottom.join("·");
    if (!top.length && !bottom.length) return "";
    return (top.join("·") || "1") + (!divisor ? "" : bottom.length > 1 ? "/(" + divisor + ")" : "/" + divisor);
  }
  function parseUnit(text) {
    const source = text.replace(/[·⋅]/g,"*").replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, digits =>
      "^" + [...digits].map(d => "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(d)).join("")).trim();
    if (["degC","°C"].includes(source)) return {powers:{K:1}, scale:1, offset:273.15};
    const tokens = source.match(/_[A-Za-z0-9]+|[A-Za-zΩ]+|[-+]?\d+|\S/g) || [];
    let index = 0;
    function factor() {
      const symbol = tokens[index++];
      let result;
      if (symbol === "(") {
        result = product();
        if (tokens[index++] !== ")") throw new Error("單位括號不匹配。");
      } else {
        if (!unitScales.has(symbol)) throw new Error("無法辨識單位 [" + text + "]。");
        const [key,scale,power = 1] = unitScales.get(symbol);
        const suffix = tokens[index]?.startsWith("_") ? tokens[index++] : "";
        result = {powers:key ? {[key + suffix]:power} : {}, scale};
      }
      if (tokens[index] === "^") {
        index++;
        const n = Number(tokens[index++]);
        if (!Number.isInteger(n) || Math.abs(n) > 12) throw new Error("單位次方須為 −12 到 12 的整數。");
        result = {powers:combine({},result.powers,n), scale:result.scale ** n};
      }
      return result;
    }
    function product() {
      let result = factor();
      while (tokens[index] === "*" || tokens[index] === "/") {
        const sign = tokens[index++] === "*" ? 1 : -1;
        const next = factor();
        result = {powers:combine(result.powers,next.powers,sign), scale:result.scale * next.scale ** sign};
      }
      return result;
    }
    const unit = product();
    if (index !== tokens.length || !Number.isFinite(unit.scale) || unit.scale <= 0)
      throw new Error("單位格式無效，請使用 *、/、^ 或括號。");
    if (/^kg\s*\/\s*kg$/.test(source)) unit.label = "kg/kg";
    return unit;
  }

  // @ references are editable design inputs, never Modelica runtime variables.
  // Resolve on a copy before export so a saved case keeps its live formulas.
  const inputUnits = {
    fixedTemperature:{value:"K"}, thermalConductor:{value:"W/K"}, fixedHeatFlow:{value:"W"},
    waterSource:{value:"K"}, weatherReader:{value:"K"}, mixingVolume:{value:"m^3",mFlow:"kg/s"},
    airFan:{value:"kg/s"},temperatureSensor:{value:"kg/s"},heatRecovery:{value:"kg/s",effectiveness:"1"},
    coolingCoil:{value:"kg/s",waterFlow:"kg/s",coolingCapacity:"W",waterTemperature:"K",airTemperature:"K",airHumidity:"1"},
    medium:{pDefault:"Pa",tDefault:"K",xWater:"1"},realConstant:{value:""}
  };
  // Only newly inserted parts get explicit blank design fields. An absent
  // setting still means "use the existing default" in saved cases and examples.
  function designFields(type) {
    const keys = Object.keys(inputUnits[type] || {}).filter(()=>type!=="medium");
    for (const {field,type:kind} of editableParameters[type] || []) {
      if (kind!=="real") continue;
      if (/(_nominal|^m_flow$|^flow[123]$|^dp[ABC12]$|^uaNominal$|^eps$|^massFlow$|^mSenFac$)/.test(field) ||
          ["thermalResistor","heatCapacitor","serverRoom","fcuZone","fcuWater1","fcuWater3","fcuSetpoint",
           "constant","gain","kMinusU","integerSource","returnFlow","expansionVessel","solarArray","battery","towerData","g36Plant"].includes(type))
        keys.push(field);
    }
    return keys;
  }
  function activeInput(p,key) {
    if (p.type==="coolingCoil") {
      if (key==="uaNominal") return p.useQFlowNominal===false;
      if (["coolingCapacity","waterTemperature","airTemperature","airHumidity"].includes(key)) return p.useQFlowNominal!==false;
    }
    if (p.type==="waterSource" && key==="massFlow") return p.useMassFlowInput===false;
    if (p.type==="weatherReader" && key==="value") return (p.dryBulbSource ?? "Parameter")==="Parameter";
    return true;
  }
  function missingDesignInputs(data) {
    return data.components.flatMap(p=>p ? designFields(p.type).filter(k=>p[k]==="" && activeInput(p,k)).map(k=>p.id+"."+k) : []);
  }
  function inputSpec(p,key) {
    if (Object.hasOwn(inputUnits,p.type) && Object.hasOwn(inputUnits[p.type],key))
      return {field:key,unit:inputUnits[p.type][key]};
    const setting=editableParameters[p.type]?.find(s=>s.field===key && s.type==="real");
    if (!setting) return;
    const suffix=setting.label.match(/[(（]([^()（）]+)[)）]$/)?.[1];
    const unit=setting.unit || designUnits[key] || suffix?.replace("³","^3").replace("²","^2");
    return {...setting,unit};
  }
  function linkedInputs(data) {
    let context, changed=false;
    const components=data.components.map(p=>{
      if (!p) return p;
      let copy=p;
      for (const [key,value] of Object.entries(p)) {
        if (typeof value!=="string" || !value.includes("@")) continue;
        const spec=inputSpec(p,key);
        if (!spec) continue;
        context ??= expressionContext(data);
        const actual=context.measure(value);
        if (actual.unit && spec.unit && !sameUnit(actual.unit,parseUnit(spec.unit).powers))
          throw new Error(p.id+"."+key+" 的關聯單位不符，預期 "+spec.unit+"。");
        if (copy===p) copy={...p};
        copy[key]=actual.number;
        changed=true;
      }
      return copy;
    });
    return changed ? {...data,components} : data;
  }

  function parameterDefinitions(data) {
    const definitions = new Map();
    const volumes = data.components.filter(part => part && part.type === "mixingVolume");
    const heatFlows = data.components.filter(part => part && part.type === "fixedHeatFlow");
    if (volumes.length === 1) {
      const automaticVolume = volumes[0].value!=="" && !data.tutorial && !Object.hasOwn(data.parameters || {}, "V");
      if (automaticVolume) definitions.set("V", volumes[0].value);
      if (volumes[0].value!=="" && volumes[0].mFlow!=="" && !data.tutorial && !Object.hasOwn(data.parameters || {}, "mA_flow_nominal"))
        definitions.set("mA_flow_nominal", volumes[0].mFlow === undefined ?
          defaultRoomFlow(volumes[0], automaticVolume) : volumes[0].mFlow);
    }
    if (data.parameters !== undefined && (!data.parameters || Array.isArray(data.parameters) || typeof data.parameters !== "object"))
      throw new Error("模型參數格式無效。");
    const parameters = Object.entries(data.parameters || {});
    if (volumes.length && heatFlows.length === 1 && heatFlows[0].value!=="" && !Object.hasOwn(data.parameters || {}, "QRooInt_flow"))
      definitions.set("QRooInt_flow", heatFlows[0].value);
    if (parameters.length > 100) throw new Error("模型參數數量超過上限。");
    for (const [name, value] of parameters) {
      if (!/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(name) || keywords.has(name) ||
          name === "system" || definitions.has(name) || data.components.some(part => part && part.id === name))
        throw new Error(`模型參數名稱 ${name} 無效或重複。`);
      definitions.set(name, value);
    }
    return definitions;
  }

  function expressionContext(data, preview = false) {
    const compiled = new Map();
    const scalar = number => ({number});
    function compatible(a,b) {
      if (a.unit && b.unit && !sameUnit(a.unit,b.unit)) throw new Error("相加或比較的單位不相容。");
      return a.unit || b.unit;
    }

    const definitions=parameterDefinitions(data), resolving=new Set(), cache=new Map();
    const parameters=Object.entries(data.parameters || {});
    function resolve(name) {
      if (!definitions.has(name)) throw new Error(`未定義模型參數 ${name}。`);
      if (resolving.has(name)) throw new Error(`模型參數 ${name} 有循環參照。`);
      if (cache.has(name)) return cache.get(name);
      resolving.add(name);
      try {
        const value = evaluate(definitions.get(name), Object.hasOwn(data.parameters || {}, name) ? name : null);
        cache.set(name, value);
        return value;
      } finally {
        resolving.delete(name);
      }
    }
    function evaluate(value, parameter) {
      if (typeof value === "number") {
        if (!Number.isFinite(value)) throw new Error("參數必須是有限數值。");
        return scalar(value);
      }
      if (typeof value !== "string" || value.length > 200 || !value.trim())
        throw new Error("參數表達式格式無效。");
      const tokens = value.match(/\[[^\[\]\r\n]*\]|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z][A-Za-z0-9_]*|[+\-*/^(),]|\s+|./g) || [];
      const list = tokens.filter(token => !/^\s+$/.test(token));
      const output = value.includes("[") ? list.slice() : null;
      let index = 0;
      function finite(result) {
        if (!Number.isFinite(result)) throw new Error("參數表達式的運算結果不是有限數值。");
        return result;
      }
      function atom() {
        const token = list[index++];
        if (token === "(") {
          const result = sum();
          if (list[index++] !== ")") throw new Error("參數表達式括號不匹配。");
          return result;
        }
        if (/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(token || "")) return scalar(finite(Number(token)));
        if (token==="@" && !parameter) {
          const id=list[index++];
          if (["flow","heat","vent"].includes(id) && list[index]==="(") {
            index++;
            const args=[];
            const units=id==="vent" ? ["m^3","1","kg/m^3"] : [id==="flow" ? "W" : "kg/s","K","J/(kg*K)"];
            for (const unit of units) {
              const input=sum();
              if (input.unit && !sameUnit(input.unit,parseUnit(unit).powers))
                throw new Error("熱平衡輸入單位不符，預期 "+unit+"。");
              args.push(input.number);
              if (list[index++]!==(args.length===3 ? ")" : ",")) throw new Error("熱平衡公式格式錯誤。");
            }
            const [load,delta,cp]=args;
            if (id==="vent") {
              if (!(load>0 && delta>0 && cp>0)) throw new Error("體積、每小時換氣次數與密度必須大於零。");
              return {number:finite(load*delta*cp/3600),unit:parseUnit("kg/s").powers};
            }
            if (!(delta>0 && cp>0)) throw new Error("設計溫差與比熱必須大於零。");
            return {number:finite(id==="flow" ? Math.abs(load)/(cp*delta) : Math.abs(load)*cp*delta),
              unit:parseUnit(id==="flow" ? "kg/s" : "W").powers};
          }
          if (list[index++]!==".") throw new Error("請使用 @元件名稱.欄位。");
          const key=list[index++], name="@"+id+"."+key;
          if (cache.has(name)) return cache.get(name);
          if (resolving.has(name)) throw new Error(name+" 有循環參照。");
          const part=data.components.find(p=>p.id===id), spec=part && inputSpec(part,key);
          if (!spec) throw new Error("找不到關聯的元件屬性 "+name+"。");
          const raw=parameterSetting(part,spec);
          if (raw===undefined) throw new Error(name+" 尚未設定。");
          resolving.add(name);
          try {
            const result=evaluate(raw);
            const unit=spec.unit ? parseUnit(spec.unit).powers : result.unit;
            if (unit && result.unit && !sameUnit(unit,result.unit)) throw new Error(name+" 的來源單位不符。");
            const measured={number:result.number,unit};
            cache.set(name,measured);
            return measured;
          } finally { resolving.delete(name); }
        }
        if (token === "Modelica" && list[index] === ".") {
          if (definitions.has(token) || data.components.some(part => part && part.id === token))
            throw new Error("Modelica 名稱已被模型元件或參數使用，無法引用標準常數。");
          if (list[index + 1] !== "Constants" || list[index + 2] !== "." || !expressionConstants.has(list[index + 3]))
            throw new Error("僅支援 Modelica.Constants.pi 與 Modelica.Constants.e。");
          index += 4;
          return scalar(expressionConstants.get(list[index - 1]));
        }
        if (/^[A-Za-z][A-Za-z0-9_]*$/.test(token || "")) {
          if (list[index] !== "(") return resolve(token);
          const definition = expressionFunctions.get(token);
          if (!definition || definitions.has(token) || data.components.some(part => part && part.id === token))
            throw new Error(`不支援或名稱衝突的參數函式 ${token}。`);
          index++;
          const args = [];
          if (list[index] !== ")") {
            args.push(sum());
            while (list[index] === ",") { index++; args.push(sum()); }
          }
          if (list[index++] !== ")" || args.length !== definition[0])
            throw new Error(`${token} 的參數數量或括號無效。`);
          let unit;
          if (token === "abs") unit = args[0].unit;
          if (token === "sqrt" && args[0].unit) unit = combine({}, args[0].unit, 0.5);
          if (token === "min" || token === "max") unit = compatible(...args);
          return {number:finite(definition[1](...args.map(arg => arg.number))), unit};
        }
        throw new Error("參數表達式包含不支援的語法。");
      }
      function primary() {
        const start = index;
        const result = atom();
        if (!list[index]?.startsWith("[")) return result;
        if (!parameter) throw new Error("請在參數表的 Expression 欄輸入單位。");
        const unit = parseUnit(list[index].slice(1,-1));
        if (result.unit && Object.keys(result.unit).length)
          throw new Error("已有單位的運算結果不可重複指定單位。");
        const offset = unit.offset || 0;
        const number = finite(result.number * unit.scale + offset);
        output[index] = "";
        if (unit.scale !== 1 || offset) {
          if (index === start + 1 && /^[-.0-9]/.test(list[start])) output[start] = String(number);
          else {
            output[start] = "((" + output[start];
            output[index] = ")*" + unit.scale + (offset ? "+" + offset : "") + ")";
          }
        }
        index++;
        return {number, unit:unit.powers, label:unit.label};
      }
      function power() {
        const left = primary();
        if (list[index] !== "^") return left;
        index++;
        const right = primary();
        if (right.unit && Object.keys(right.unit).length) throw new Error("指數不可帶有單位。");
        return {number:finite(Math.pow(left.number, right.number)),
          unit:left.unit && combine({}, left.unit, right.number)};
      }
      function product() {
        let result = power();
        while (list[index] === "*" || list[index] === "/") {
          const multiply = list[index++] === "*", right = power();
          const unit = result.unit || right.unit ? combine(result.unit, right.unit || {}, multiply ? 1 : -1) : undefined;
          result = {number:finite(multiply ? result.number * right.number : result.number / right.number), unit};
        }
        return result;
      }
      function sum() {
        let sign = 1;
        if (list[index] === "-" && /^[.0-9]/.test(list[index+1]) && /^\[(degC|°C)\]$/.test(list[index+2])) {
          output[index++] = "";
          list[index] = "-" + list[index];
        } else if (list[index] === "+" || list[index] === "-") sign = list[index++] === "-" ? -1 : 1;
        const first = product();
        let result = {...first, number:sign * first.number};
        while (list[index] === "+" || list[index] === "-") {
          const operator = list[index++], right = product();
          result = {number:finite(operator === "+" ? result.number + right.number : result.number - right.number),
            unit:compatible(result,right)};
        }
        return result;
      }
      const result = sum();
      if (index !== list.length || !Number.isFinite(result.number))
        throw new Error("參數表達式無效或結果不是有限數值。");
      if (parameter && output) compiled.set(parameter, output.join(""));
      return result;
    }
    if (preview) {
      const results = new Map();
      for (const [name] of parameters) {
        try {
          const {number,unit,label} = resolve(name);
          results.set(name,{number,unit:label || (unit ? formatUnit(unit) : "")});
        } catch (error) { results.set(name, {error:error.message}); }
      }
      return results;
    }
    for (const [name] of parameters) resolve(name);
    return {
      measure:evaluate, evaluate:value => evaluate(value).number, resolve:name => resolve(name).number,
      parameters:parameters.map(([name,value]) => [name,compiled.get(name) ?? value])
    };
  }

  function ports(part) {
    const definition = types[part.type];
    if (!definition) return [];
    if (part.type === "weatherReader") return ["p",
      ...(part.pressureSource === "Input" ? ["pressure"] : []),
      ...(part.dryBulbSource === "Input" ? ["temperature"] : [])];
    const array = arrayPorts[part.type];
    if (!array) return [...definition.ports];
    const arrayNames = array.names.slice(0, part.nPorts ?? array.defaultCount);
    if (part.type === "mixingVolume") return ["p", ...arrayNames];
    return [...arrayNames, ...definition.ports.filter(port => !array.names.includes(port) &&
      !(part.type === "waterSource" && port === "n" && part.useMassFlowInput === false))];
  }

  function connectorDomain(type, port) {
    const definition = types[type];
    return definition?.domains?.[port] || (definition?.signals?.[port] ? "signal" : "heat");
  }

  function connectorName(type, port, part) {
    if (type === "weatherBus" && port === "n") return part?.weatherSignal ?? "TDryBul";
    const definition = types[type];
    return definition?.connectors?.[port] ?? port;
  }

  function connectorDirection(type, port) {
    return types[type]?.signals?.[port] || null;
  }

  function componentAnnotation(data, part) {
    if (part.value==="") return "";
    const definition = types[part.type];
    if (definition.fields) {
      const key = Object.keys(definition.fields).find(k=>typeof definition.fields[k] === "number");
      return key && part[key]!=="" ? key+"="+(part[key] ?? definition.fields[key]) : "";
    }
    if (definition.parameter) {
      const roomHeatFlow = part.type === "fixedHeatFlow" &&
        data.components.filter(item => item && item.type === "mixingVolume").length > 0 &&
        data.components.filter(item => item && item.type === "fixedHeatFlow").length === 1 &&
        !Object.hasOwn(data.parameters || {}, "QRooInt_flow");
      return `${definition.parameter}=${roomHeatFlow ? "QRooInt_flow" : part.value}`;
    }
    if (part.type === "mixingVolume")
      return `V=${!data.tutorial && data.components.filter(item => item && item.type === "mixingVolume").length === 1 &&
        !Object.hasOwn(data.parameters || {}, "V") ? "V" : part.value}`;
    if (part.type === "heatRecovery") return `eps=${part.effectiveness}`;
    if (["temperatureSensor", "airFan"].includes(part.type)) return `m_flow_nominal=${part.value}`;
    if (part.type === "coolingCoil") return `m2_flow_nominal=${part.value}`;
    if (part.type === "waterSource") return `T=${part.value}`;
    if (part.type === "weatherReader") return `TDryBul=${part.value}`;
    return "";
  }

  // Buildings 14.0.0 experiment settings and initial parameter expressions.
  const tutorials = new Map();
  function tutorial(key, title, parameters, startTime, duration, tolerance = 1e-6) {
    tutorials.set(key, {key, title, parameters, startTime, stopTime:startTime + duration, tolerance});
  }
  tutorial("SpaceCooling.System3", "送風與冷卻盤管閉迴路控制", {
    V: "6*10*3[m^3]",
    eps: "0.8[1]",
    TASup_nominal: "291.15[K]",
    wASup_nominal: "0.012[kg/kg]",
    TRooSet: "297.15[K]",
    TOut_nominal: "303.15[K]",
    THeaRecLvg: "TOut_nominal - eps*(TOut_nominal - TRooSet)",
    wHeaRecLvg: "0.0135[kg/kg]",
    QRooInt_flow: "1000[W]",
    QRooC_flow_nominal: "-QRooInt_flow - 10E3[W/K]/30*(TOut_nominal - TRooSet)",
    mA_flow_nominal: "1.3*QRooC_flow_nominal/1006[J/kg/K]/(TASup_nominal - TRooSet)",
    dTFan: "2[K]",
    QCoiC_flow_nominal: "mA_flow_nominal*(TASup_nominal - THeaRecLvg - dTFan)*1006[J/kg/K] + mA_flow_nominal*(wASup_nominal - wHeaRecLvg)*2458.3e3[J/kg]",
    TWSup_nominal: "285.15[K]",
    TWRet_nominal: "289.15[K]",
    mW_flow_nominal: "-QCoiC_flow_nominal/(TWRet_nominal - TWSup_nominal)/4200[J/kg/K]"
  }, 15552000, 86400);
  const room = {V:"6*10*3[m^3]", mA_flow_nominal:"V*1.2[kg/m^3]*6/3600[s]", QRooInt_flow:"4000[W]"};
  const radiator = {Q_flow_nominal:"20000[W]", TRadSup_nominal:"273.15[K]+50[K]", TRadRet_nominal:"273.15[K]+40[K]",
    mRad_flow_nominal:"Q_flow_nominal/4200[J/kg/K]/(TRadSup_nominal-TRadRet_nominal)"};
  const boiler = {TBoiSup_nominal:"273.15[K]+70[K]", TBoiRet_min:"273.15[K]+60[K]",
    mBoi_flow_nominal:"Q_flow_nominal/4200[J/kg/K]/(TBoiSup_nominal-TBoiRet_min)",
    mRadVal_flow_nominal:"Q_flow_nominal/4200[J/kg/K]/(TBoiSup_nominal-TRadRet_nominal)"};
  ["房間熱傳", "散熱器供暖", "鍋爐迴路與開迴路控制", "泵浦與鍋爐閉迴路控制", "閥門閉迴路控制",
    "氣象資料與 PI 控制", "狀態機啟停控制"].forEach((title, i) =>
    tutorial("Boiler.System" + (i+1), title, {...room, ...(i >= 1 && radiator), ...(i >= 2 && boiler)}, 0, 172800, i === 6 ? 1e-7 : [1,3].includes(i) ? 1e-8 : 1e-6));
  ["開迴路供暖系統", "建立控制架構", "鍋爐回水溫度控制", "設備啟停控制", "系統啟停控制", "完整閉迴路控制"]
    .forEach((title, i) => tutorial("CDL.System" + (i+1), title, {...room, ...radiator, ...boiler}, 1296000, 86400, i >= 4 ? 1e-9 : 1e-6));
  const house = {AWall:"100[m^2]", dWall:"0.25[m]", kWall:"0.04[W/m/K]", rhoWall:"2000[kg/m^3]", cpWall:"1000[J/kg/K]"};
  ["氣象資料與建築基礎", "牆體熱傳", "窗戶熱傳", "室內空氣", "供暖系統", "供暖控制器", "室外空氣自然冷卻"]
    .forEach((title, i) => {
      if (i === 2) house.AWin = "2[m^2]";
      if (i === 3) Object.assign(house, {VZone:"8*8*3[m^3]", mAir_flow_nominal:"1[kg/s]", hWall:"2[W/m^2/K]"});
      if (i === 4) Object.assign(house, {QHea_flow_nominal:"3000[W]", mWat_flow_nominal:"0.1[kg/s]"});
      if (i === 6) Object.assign(house, {dpAir_nominal:"200[Pa]", mAir_flow_nominal:"0.1[kg/s]", AWin:"6[m^2]"});
      tutorial("SimpleHouse.SimpleHouse" + i, title, {...house}, 0, 1e6, [3,4,6].includes(i) ? 1e-9 : 1e-6);
    });

  const dataCenter = "ChillerPlant.DataCenter.ContinuousTimeControl";
  const discrete = "ChillerPlant.DataCenter.DiscreteTimeControl";
  const renewables = "ChillerPlant.DataCenter.Renewables";
  tutorial(dataCenter,"資料中心冰水系統與連續時間控制",{
    QRoo_flow:"500000[W]",mAir_flow_nominal:"QRoo_flow/(1005[W*s/kg/K]*15[K])",
    mCHW_flow_nominal:"2*QRoo_flow/(4200[W*s/kg/K]*20[K])",mCW_flow_nominal:"2*QRoo_flow/(4200[W*s/kg/K]*6[K])",
    towerHeatFlow:"-mCW_flow_nominal*4200[W*s/kg/K]*6[K]",coilUA:"mAir_flow_nominal*1006[W*s/kg/K]*5"
  },13046400,604800);
  tutorial(discrete,"資料中心冰水系統與離散時間控制",{
    ...tutorials.get(dataCenter).parameters,controlPeriod:"120[s]"
  },13046400,604800);
  tutorial(renewables,"資料中心再生能源供電與電池儲能",{
    VGrid:"480[V]",VDC:"480[V]",PVArea:"(200000/800/0.12)[m^2]",batteryEnergy:"2000[kWh]"
  },0,604800);
  const closedLoop = "ChillerPlant.Guideline36.ClosedLoop";
  const controllerUrl = typeof document !== "undefined" && document.currentScript ?
    new URL("./guideline36.mo?v=2", document.currentScript.src) : "./guideline36.mo";
  const vavSuiteUrl = typeof document !== "undefined" && document.currentScript ?
    new URL("./vavco2.mo?v=1",document.currentScript.src) : "./vavco2.mo";
  const fourPipeUrl = typeof document !== "undefined" && document.currentScript ?
    new URL("./fourpipe.mo?v=1", document.currentScript.src) : "./fourpipe.mo";
  const plantClass = "Buildings.Examples.ChillerPlant.Guideline36.BaseClasses.Guideline36";
  // Include top-level component outputs and plant commands without writing every
  // internal controller signal at each 30-second scheduling event.
  // The demand ratio is protected. Exclude the compiler's $cse temporaries.
  const plantFilter = "time|[^.$]+[.][^.]+|chiPla[.]chiPlaCon[.](y.*|TChiWatSupSet.*|dpChiWatSet.*)|chiPla[.](chiWatSupTem|chiWatRetTem|conWatRetTem|conWatSupTem)[.]T" +
    "|chiPla[.]chi[12][.](PLR1|QEva_flow|QCon_flow)|chiPla[.]cooTow[12][.](Q_flow|PFan)" +
    "|chiPla[.]chiPlaCon[.](staSetCon[.]yCapReq|towCon[.]towFanSpe[.]fanSpeRetTem[.]parLoaRat[.]y)";

  async function executableModel(data, simulation = false, signal) {
    const pending=missingDesignInputs(data);
    if (pending.length) throw new Error("請先填寫必填參數："+pending.join("、"));
    let code = generate(data, simulation);
    if (simulation && data.components.some(p=>p.type==="co2Suite")) {
      const response = await fetch(vavSuiteUrl, {signal});
      const adapter = response.ok && (await response.text()).trim();
      if (!adapter || !adapter.endsWith("end StudioVAVSuite;")) throw Error("無法載入 CO₂ 風管模型");
      code = adapter+"\n"+code.replaceAll("Buildings.Examples.VAVCO2.BaseClasses.Suite ","StudioVAVSuite ");
    }
    // Desktop OMC already evaluates the forward pressure law. Keep exports native.
    if (simulation && data.components.some(p=>types[p.type]?.fcu)) {
      const response = await fetch(fourPipeUrl, {signal});
      if (!response.ok) throw new Error("無法載入 FourPipe 風阻相容模型。");
      const adapter = await response.text();
      if (!adapter.trimEnd().endsWith("end StudioFourPipe;")) throw new Error("FourPipe 風阻相容模型不完整。");
      code = adapter + "\n" + code.replaceAll("Buildings.Fluid.ZoneEquipment.FourPipe ", "StudioFourPipe ");
    }
    if (data.tutorial !== closedLoop || !code.includes(plantClass)) return code;
    const response = await fetch(controllerUrl, {signal});
    if (!response.ok) throw new Error("無法載入 Guideline 36 相容模型。");
    const definitions = await response.text();
    if (!definitions.trimEnd().endsWith("end Studio2;")) throw new Error("Guideline 36 相容模型不完整。");
    const model = code.replaceAll(plantClass, "Studio2");
    // OMC accepts multiple classes in loadString. OMEdit expects a single
    // top-level class in a .mo file, so keep the dependencies inside it.
    if (simulation) return definitions + "\n" + model;
    return model.replace("\n", () => "\n" + definitions + "\n");
  }
  tutorial(closedLoop,"Guideline 36 冰水機房閉迴路控制",{
    TRet:"301.15[K]",mAir_flow_nominal:"10[kg/s]",mWater_flow_nominal:"6[kg/s]",UA_nominal:"4748[W/K]",
    TSupSet:"18[degC]",requestDelay:"120[s]"
  },15638400,259200);
  tutorial("FanCoils.FourPipe","四管式風機盤管與 ASHRAE Guideline 36 控制",{
    wSou:"49.91[m]",wNor:"40.76[m]",wSid:"6.47[m]",dRoo:"sqrt(wSid^2-((wSou-wNor)/2)^2)",
    hRoo:"2.74[m]",AFlo:"(wSou+wNor)/2*dRoo",VRoo:"AFlo*hRoo",winWalRat:0.33,hWin:"1.5[m]",kInt:1
  },0,86400);
  const closedLoopTypes = new Map(Object.entries({sinAir:"airSink",cooCoiVal:"coilValve",mixAir:"airMixer",
    outAir:"outdoorFlow",retAir:"returnFlow",greThr:"requestThreshold",greThr1:"requestThreshold"}));
  tutorial("SingleZone.VAV.Examples.Guideline36","單區變風量空調箱與 Guideline 36 控制",{
    mAir:"0.75[kg/s]",QCoo:"-10000[W]",QHea:"7000[W]",TSupChi_nominal:"279.15[K]",
    occStart:"28800[s]",occEnd:"64800[s]",TOccHeaSetVal:"293.15[K]",TOccCooSetVal:"298.15[K]",
    TUnoHeaSetVal:"288.15[K]",TUnoCooSetVal:"303.15[K]"
  },0,864000);
  for (const [mode,title] of [["ASHRAE2006","傳統多區變風量控制"],["Guideline36","多區變風量節能控制"]])
    tutorial("VAVReheat."+mode,title,{
      ACHCor:6,ACHSou:6,ACHEas:9,ACHNor:6,ACHWes:7,THot:"318.15[K]",TCold:"279.15[K]",pSup:"306000[Pa]",pRet:"300000[Pa]"
    },0,172800);
  // Preserve the source experiment periods. The coil and cycling systems use
  // tighter DASSL tolerances to limit accumulated event timing drift.
  const equipmentExamples = new Map();
  function equipmentExample(key, title, parameters, start, duration, tolerance) {
    tutorial(key,title,parameters,start,duration,tolerance);
    equipmentExamples.set(key, tutorials.get(key));
  }
  equipmentExample("McQuiston.Example3_4","例題 3-4　濕空氣等濕加熱",{
    VIn:"1500*0.0004719474432[m^3/s]",TIn:"(60-32)*5/9+273.15[K]",phiIn:0.9,
    TSetAir:"(110-32)*5/9+273.15[K]",mDesign:"VIn*1.2[kg/m^3]"
  },0,60,1e-8);
  equipmentExample("McQuiston.Example3_5","例題 3-5　濕空氣的冷卻與除濕",{
    VIn:"2000*0.0004719474432[m^3/s]",TIn:"(80-32)*5/9+273.15[K]",TWet:"(67-32)*5/9+273.15[K]",
    TLeave:"(58-32)*5/9+273.15[K]",phiLeave:0.8,TDrain:"(60-32)*5/9+273.15[K]",mDesign:"VIn*1.2[kg/m^3]"
  },0,60,1e-8);
  equipmentExample("McQuiston.Example3_6","例題 3-6　濕空氣的加熱與加濕",{
    VIn:"1600*0.0004719474432[m^3/s]",TIn:"(60-32)*5/9+273.15[K]",phiIn:0.2,
    TLeave:"(115-32)*5/9+273.15[K]",phiLeave:0.3,TSteam:"(212-32)*5/9+273.15[K]",mDesign:"VIn*1.2[kg/m^3]"
  },0,60,1e-8);
  equipmentExample("HeatExchangers.PlateHeatExchangerEffectivenessNTUPControl","板式熱交換器出口溫度控制",{
    T_a1_nominal:"333.15[K]",T_b1_nominal:"323.15[K]",T_a2_nominal:"293.15[K]",T_b2_nominal:"313.15[K]",
    m1_flow_nominal:"0.01[kg/s]",m2_flow_nominal:"m1_flow_nominal*(T_a1_nominal-T_b1_nominal)/(T_b2_nominal-T_a2_nominal)"
  },0,3600);
  equipmentExample("Storage.Stratified","分層式蓄熱水槽比較",{
    tankVolume:"3[m^3]",tankHeight:"3[m]",insulation:"0.3[m]",mDesign:"0.1[kg/s]"
  },0,10800,1e-8);
  equipmentExample("HeatExchangers.WetCoilCounterFlowMassFlow","逆流濕式冷卻盤管變流量",{
    T_a1_nominal:"278.15[K]",T_b1_nominal:"283.15[K]",T_a2_nominal:"303.15[K]",T_b2_nominal:"288.15[K]",
    m1_flow_nominal:"0.1[kg/s]",m2_flow_nominal:"m1_flow_nominal*4200/1000*(T_a1_nominal-T_b1_nominal)/(T_b2_nominal-T_a2_nominal)",phiIn:0.8
  },0,3600,1e-8);
  equipmentExample("DualFanDualDuct.ClosedLoop","五區雙風機雙風管空調",{
    yFan_start:"0.0",
    VRooCor:"2698",
    VRooSou:"568.77",
    VRooNor:"568.77",
    VRooEas:"360.08",
    VRooWes:"360.08",
    conv:"1.2/3600",
    m0_flow_cor:"3*VRooCor*conv",
    m0_flow_sou:"8*VRooSou*conv",
    m0_flow_eas:"9*VRooEas*conv",
    m0_flow_nor:"11*VRooNor*conv",
    m0_flow_wes:"10*VRooWes*conv",
    m_flow_nominal:"m0_flow_cor + m0_flow_sou + m0_flow_eas + m0_flow_nor + m0_flow_wes",
    mAirOut_flow_nominal:"0.3* m_flow_nominal",
    mAirHot_flow_nominal:"0.3* m_flow_nominal",
    mAirCol_flow_nominal:"m_flow_nominal",
    mWatPre_flow_nominal:"( TMixHea_nominal - 273.15 - (-20))*1000/15/4200*mAirOut_flow_nominal",
    mWatCol_flow_nominal:"(28 - 13)*1000* 1.3/4200/15*mAirCol_flow_nominal",
    mWatHot_flow_nominal:"(40 - ( TMixHea_nominal - 273.15))*1000/15/4200*mAirHot_flow_nominal",
    TMixHea_nominal:"0.3*(273.15 + (-20)) + 0.7*(273.15 + 20)",
    TMixCoo_nominal:"0.3*(273.15 + (33)) + 0.7*(273.15 + 26)",
    TSupCol_nominal:"12 + 273.15"
  },0,172800);
  equipmentExample("Multizone.NaturalVentilation","自然通風與氣流反轉",{
    openingArea:"0.1[m^2]",columnHeight:"3[m]",roomVolume:"125[m^3]",indoorStart:"291.15[K]",outdoorStart:"293.15[K]"
  },0,7200);
  equipmentExample("HeatExchangers.WetCoilCounterFlowPControl","濕式冷卻盤管送風溫度控制",{
    T_a1_nominal:"278.15[K]",T_b1_nominal:"283.15[K]",T_a2_nominal:"303.15[K]",T_b2_nominal:"288.15[K]",
    m1_flow_nominal:"0.1[kg/s]",m2_flow_nominal:"0.2*m1_flow_nominal*4200/1000*(T_a1_nominal-T_b1_nominal)/(T_b2_nominal-T_a2_nominal)",phiIn:0.8
  },0,3600,1e-8);
  equipmentExample("Chillers.ElectricEIR","水冷式冰水主機部分負載性能",{
    mCon_flow_nominal:"19.24[kg/s]",mEva_flow_nominal:"10.35[kg/s]",dpWater:"6000[Pa]",cycleTime:"1800[s]"
  },0,14400);
  equipmentExample("Movers.PumpsParallel","並聯泵浦停機與逆流",{
    mDesign:"1[kg/s]",rhoDesign:"1000[kg/m^3]",branchFlow:"0.5*mDesign",VMax:"mDesign/rhoDesign",dpMax:"8000[Pa]",tStop:"150[s]"
  },0,300);
  equipmentExample("CoolingTowers.YorkCalc","冷卻水塔風機與水泵控制",{
    mDesign:"0.5[kg/s]",towerLoad:"-mDesign*4200[J/kg/K]*(35[K]-29.44[K])",waterHeat:"0.5*mDesign*4200[J/kg/K]*5[K]",
    TLeaving:"291.15[K]",TSwitch:"295.15[K]"
  },15552000,86400,1e-8);
  equipmentExample("DXSystems.SpaceCooling","定頻、多段式與變頻直膨空調比較",{
    eps:0.8,TASup_nominal:"291.15[K]",TRooSet:"297.15[K]",TOut_nominal:"303.15[K]",
    THeaRecLvg:"TOut_nominal-eps*(TOut_nominal-TRooSet)",QRooInt_flow:"1000[W]",
    QRooC_flow_nominal:"-QRooInt_flow-10E3[W/K]/30*(TOut_nominal-TRooSet)",
    mA_flow_nominal:"1.3*QRooC_flow_nominal/1006[J/kg/K]/(TASup_nominal-TRooSet)",dTFan:"2[K]",
    QCoiC_flow_nominal:"QRooC_flow_nominal+mA_flow_nominal*(TASup_nominal-THeaRecLvg-dTFan)*1006[J/kg/K]",COPDesign:3,SHRDesign:0.7
  },15811200,604800,1e-8);
  equipmentExample("VAVCO2.VAVSystemCTControl","多室 CO₂ 需求控制通風",{
    scaM_flow:1,leakRatio:0.0006708204,ductFlow:"scaM_flow*1[kg/s]",
    fanFlow:"scaM_flow*(5.196+2.8428+1.0044+0.9612+0.3624+0.1584)*1[kg/s]",
    pAtm:"101325[Pa]",damperRatio:0.5,staticSet:"120[Pa]",fanStart:"21600[s]",fanPeriod:"86400[s]"
  },0,172800,1e-8);
  equipmentExample("HydronicConfigurations.InjectionTwoWayVariable","二通閥變流量注入水路",{
    mTer:"2.46[kg/s]",TAir:"298.75[K]",phiIn:0.5,TSup:"276.15[K]",TEnt:"277.55[K]",TRet:"286.65[K]",
    dpPrimary:"10000[Pa]",dpPipe:"5000[Pa]",dpTerminal:"30000[Pa]",dpValve:"dpTerminal",dpSecondary:"dpTerminal+dpValve",
    dpPump1:"dpPipe+dpPrimary",dpPump2:"dpPipe+dpSecondary",mSecondary:"2*mTer/0.9",
    mPrimary:"mSecondary*(TEnt-TRet)/(TSup-TRet)",mPump:"mPrimary/0.9",bypass1:"0.1*mPump",bypass2:"0.1*mSecondary",
    mBranch:"mSecondary-mTer"
  },0,86400,1e-8);
  equipmentExample("Movers.StaticReset","風管靜壓重設與風機功率比較",{
    VDesign:"21.8[m^3/s]",mDesign:"VDesign/1.2[m^3/kg]",dpDesign:"1244.2[Pa]",
    dpSection:"dpDesign/3",pressureGain:"2/dpDesign",rampTime:"3600[s]"
  },0,3600,1e-8);
  const isAhu = key=>/^(SingleZone|VAVReheat)\./.test(key);
  const plantTypes = new Map(Object.entries({fan:"plantFan",pumCW:"condenserPump",wse:"economizer",
    expTowTApp:"towerApproach",PHVAC:"hvacPower",PIT:"itPower"}));
  function tutorialGraph(key) {
    const layers = [];
    if (key===dataCenter || key===discrete) layers.push(tutorialDiagrams["ChillerPlant.DataCenter.BaseClasses.DataCenter"]);
    if (key.startsWith("CDL.")) layers.push(tutorialDiagrams["CDL.BaseClasses.PartialOpenLoop"]);
    if (key.startsWith("SimpleHouse.")) {
      for (let i = 0; i < Number(key.at(-1)); i++) layers.push(tutorialDiagrams["SimpleHouse.SimpleHouse" + i]);
    }
    layers.push(tutorialDiagrams[key]);
    const hidden = /SimpleHouse[56]$/.test(key) ? ["conHea","conPum"] : [];
    const nodes = layers.flatMap(layer => layer.nodes).filter(([id]) => !hidden.includes(id));
    const edges = layers.flatMap(layer => layer.edges).filter(([a,b]) =>
      !hidden.some(id => a.startsWith(id + ".") || b.startsWith(id + ".")));
    // SimpleHouse6 repeats the pump command inherited from SimpleHouse5.
    const seen = new Set();
    return {nodes, edges:edges.filter(([a,b]) => {
      const pair = [a,b].sort().join("|");
      if (seen.has(pair)) return false;
      seen.add(pair);
      return true;
    })};
  }
  function createTutorial(key) {
    const spec = tutorials.get(key);
    if (!spec) throw new Error("未知的教學範例。");
    if (equipmentExamples.has(key)) return StudioParts.equipmentCircuit(spec);
    if (isAhu(key)) return StudioParts.ahu(spec);
    if (key==="FanCoils.FourPipe") return StudioParts.fourPipe(spec);
    const {nodes,edges} = tutorialGraph(key);
    const components = [], wires = [];
    const x0 = Math.min(...nodes.map(n=>n[2])), y0 = Math.min(...nodes.map(n=>n[3]));
    const media = new Map();
    for (const [id,raw,x,y,settings] of nodes) {
      const cls = raw.startsWith("BaseClasses.") ? "Buildings.Examples.ChillerPlant.DataCenter."+raw :
        /^(Buildings|Modelica)\./.test(raw) ? raw :
        (/^Controls\.(?!OBC)/.test(raw) ? "Buildings.Examples.Tutorial.CDL." : "Buildings.") + raw;
      const waterSide = ["MediumW","MediumWater"].includes(settings.Medium);
      let type = (key===closedLoop && closedLoopTypes.get(id)) ||
        ((key===dataCenter || key===discrete) && plantTypes.get(id)) || Object.keys(types).find(k=>types[k].className===cls);
      if (type==="airFan" && waterSide) type = "waterPump";
      if (type==="temperatureSensor" && waterSide) type = "waterProbe";
      if (type==="waterSink" && !waterSide) type = "airBoundary";
      if (type==="weatherBus" && edges.some(e=>e.includes(id+".HDirNor"))) type = "solarBus";
      if (!type) throw new Error("不支援的類別 "+cls);
      const part = {type,id,x:Math.round((x-x0)*0.68)*12,y:Math.round((y-y0)*0.55)*12+144,rotation:270};
      const s = settings;
      for (const field of Object.keys(types[type].fields || {}))
        if (Object.hasOwn(s,field)) part[field]=s[field];
      if (types[type].parameter) part.value = s[types[type].parameter];
      if (type==="mixingVolume") Object.assign(part,{value:s.V,mFlow:s.m_flow_nominal,
        nPorts:id==="zon" && key.endsWith("6") ? 2 : s.nPorts || 0,mSenFac:s.mSenFac || 1,energyDynamics:s.energyDynamics});
      if (type==="temperatureSensor" || type==="airFan") part.value=s.m_flow_nominal;
      if (type==="temperatureSensor" && s.tau!==undefined) part.tau=s.tau;
      if (type==="heatRecovery" || type==="coolingCoil") {
        Object.assign(part,{dp1:s.dp1_nominal,dp2:s.dp2_nominal});
        if (type==="heatRecovery") Object.assign(part,{value:s.m1_flow_nominal,secondAirFlow:s.m2_flow_nominal,effectiveness:s.eps});
        else Object.assign(part,{value:s.m2_flow_nominal,waterFlow:s.m1_flow_nominal,coolingCapacity:s.Q_flow_nominal,
          waterTemperature:s.T_a1_nominal,airTemperature:s.T_a2_nominal,airHumidity:s.w_a2_nominal});
      }
      if (type==="waterSource") part.value=s.T;
      if (type==="waterSink" && s.T!==undefined) part.boundaryT=s.T;
      if (type==="weatherReader") Object.assign(part,{value:s.TDryBul??293.15,dryBulbSource:"File"});
      if (key===closedLoop) {
        if (type==="coolingCoil") Object.assign(part,{useQFlowNominal:false,uaNominal:s.UA_nominal,
          showTemperature:s.show_T,energyDynamics:"SteadyState"});
        if (type==="airMixer") Object.assign(part,{flow1:"0.7*mAir_flow_nominal",flow2:"mAir_flow_nominal",flow3:"0.3*mAir_flow_nominal"});
        if (type==="pid") part.Td=0.1;
        if (type==="trueDelay") part.delayTime="requestDelay";
        if (type==="realConstant") part.value="TSupSet";
      }
      if (key===renewables) {
        if (type==="weatherBus") part.weatherSignal="winSpe";
        if (type==="grid") part.V="VGrid";
        if (type==="acdc") part.conversionFactor="VDC/VGrid";
        if (s.V_nominal!==undefined) part.V_nominal=type==="acLoad"?"VGrid":"VDC";
        if (type==="solarArray") part.A="PVArea";
        if (type==="battery") part.EMax="batteryEnergy";
      }
      if (key===dataCenter || key===discrete) {
        if (type==="discreteTrim") part.samplePeriod="controlPeriod";
        if (type==="weatherBus") part.weatherSignal="TWetBul";
        if (type==="weatherReader") Object.assign(part,{pressureSource:"Parameter",
          weatherFile:"modelica://Buildings/Resources/weatherdata/USA_CA_San.Francisco.Intl.AP.724940_TMY3.mos"});
        if (type==="serverRoom") part.QRoo_flow="QRoo_flow";
        if (type==="towerData") Object.assign(part,{Q_flow_nominal:"towerHeatFlow",PFan_Q_flow_nominal:"-6000/(mCW_flow_nominal*4200*6)"});
        if (type==="dryCoil") part.UA_nominal="coilUA";
      }
      for (const field of mediumFields[type] || []) {
        const medium = types[type].fixedMedium ? "MediumW" : s[field.key.replace("medium","Medium").replace("Id","")];
        if (!media.has(medium)) media.set(medium,{type:field.type,id:medium,x:media.size*216,y:0,rotation:0,
          ...(field.type==="medium"?{pDefault:101325,tDefault:293.15,xWater:0.01}:{})});
      }
      components.push(part);
    }
    function endpoint(path) {
      const [id,...rest] = path.split(".");
      const part = components.find(c=>c.id===id);
      const port = ports(part).find(p=>connectorName(part.type,p,part)===rest.join("."));
      if (!port) throw new Error("未知端口 "+path);
      return {id,port};
    }
    for (const [from,to] of edges) wires.push({from:endpoint(from),to:endpoint(to)});
    return {tutorial:key,editable:true,diagramVersion:2,components:[...media.values(),...components],wires,
      parameters:{...spec.parameters},stopTime:spec.stopTime};
  }

  function modelName(data) {
    if (tutorials.has(data.tutorial)) return "Studio" + data.tutorial.replaceAll(".", "");
    if (data.components.some(part => part && system2Types.includes(part.type))) return "SpaceCoolingSystem2";
    return data.components.some(part => part && part.type === "mixingVolume") ? "SpaceCoolingSystem1" : "CircuitPrototype";
  }

  const intervals = 500, tolerance = 1e-8;
  function outputInterval(duration) {
    // OMC truncates duration / Interval (10800 / 21.6 rounds down to 499 intervals).
    const step = duration / intervals;
    return duration / step < intervals ? step * (1 - Number.EPSILON) : step;
  }

  // Buildings 14.0.0. Set only guesses and scales on inherited variables.
  // In Buildings.Media.Air the mass fractions are water and dry air, in that order.
  // Normally keep the heat recovery a1/b2 defaults: in System2 these ports set the
  // nominal of the coil and room humidity states and affect DASSL step sizes.
  const portScales = ports => ports.map(port => `port_${port}(Xi_outflow(each nominal=0.01))`);
  const airScales = ports => ports.map(port => `state_${port}_inflow(X(nominal={0.01, 1}))`);
  const sourceScale = ["h_internal(nominal=Medium.h_default)"];
  const aliasModifiers = {
    // Only synchronize unfixed port guesses. Retain the existing state,
    // fixed flags and solver scales even when a nominal conflict remains.
    heater: ["preHea(port(T(start=T_start)))"],
    // Both sides of the casing connection must share the same guess.
    // Use the inherited inlet enthalpy so changes of medium propagate.
    boiler: ["heatPort(T(start=T_start))", "preDro(port_a(h_outflow(start=h_outflow_start)))",
      "heaCapDry(port(T(start=T_start)))", "UAOve(port_a(T(start=T_start)), port_b(T(start=T_start)))",
      "preHeaFlo(port(T(start=T_start)))", "temSen(port(T(start=T_start)))"],
    radiator: ["preRad(each port(T(start=T_start)))", "preCon(each port(T(start=T_start)))",
      ...["Con","Rad"].flatMap(side => [
        "heatPort" + side + "(T(start=studio" + side + "Start))",
        "preSum" + side + "(port(T(start=studio" + side + "Start)))"
      ])],
    mixingVolume: ["hOut_internal(nominal=Medium.h_default)"],
    airFan: ["heatPort(T(start=T_start))", "prePow(port(T(start=T_start)))"],
    waterPump: ["a","b"].map(side => "port_" + side + "(h_outflow(start=Medium.h_default))"),
    humidityProbe: ["Xi_a(each nominal=0.01)"],
    outside: sourceScale,
    waterSource: sourceScale,
    waterSink: sourceScale,
    airBoundary: sourceScale,
    heatRecovery: [...portScales(["b1", "a2"]), ...airScales(["a1", "b1", "a2", "b2"])],
    coolingCoil: [...portScales(["a2", "b2"]), ...airScales(["a2", "b2"]),
      "heaCooHum_u(heatPort(T(start=Medium2.T_default)))", "preHea(port(T(start=Medium2.T_default)))"]
  };

  // Only two-terminal nets have an unambiguous partner. Rebuild from the
  // current graph on each export, including after editing or reconnecting.
  function selectiveScales(data, bindings, findNet) {
    const parts = new Map(data.components.map(p => [p.id, p]));
    const nets = new Map(), scales = new Map();
    for (const wire of data.wires) {
      for (const end of [wire.from, wire.to]) {
        const key = end.id + "." + end.port, net = findNet(key);
        if (!nets.has(net)) nets.set(net, new Map());
        nets.get(net).set(key, {part:parts.get(end.id), port:end.port});
      }
    }
    function branch({part, port}) {
      if (part?.type !== "junction" && part?.type !== "threeWay") return;
      const index = types[part.type].ports.indexOf(port) + 1;
      if (index < 1 || index > 3 || (part.type === "threeWay" && index === 2)) return;
      const medium = parts.get(bindings.get(part.id)?.mediumId);
      if (!medium || (medium.mediumClass ?? waterMediumClasses[0]) !== "Buildings.Media.Water") return;
      const flow = part.type === "junction" ? part["flow" + index] : part.m_flow_nominal;
      if (typeof flow !== "string") return;
      // The tutorial importer also represents a signed parameter as (q)*(-1).
      // Never fold a difference of two flows or equate matching numeric values.
      const match = /^-?([A-Za-z]\w*)$|^\(([A-Za-z]\w*)\)\*\(-?1\)$/.exec(flow.trim());
      const q = match && (match[1] || match[2]);
      if (q && Object.hasOwn(data.parameters || {}, q)) return {part, index, medium, q};
    }
    for (const net of nets.values()) {
      if (net.size !== 2) continue;
      const [a,b] = [...net.values()].map(branch);
      if (!a || !b || a.part === b.part || a.medium !== b.medium || a.q !== b.q) continue;
      // Tested paths are junction 1–2 / 3–3 and junction–valve 2–1 / 3–3.
      if (a.part.type !== "junction" && b.part.type !== "junction") continue;
      if (a.index + b.index !== 3 && !(a.index === 3 && b.index === 3)) continue;
      for (const {part,index,q} of [a,b]) {
        if (!scales.has(part)) scales.set(part, []);
        scales.get(part)[index] = `res${index}(m_flow(nominal=if abs(${q}) > Modelica.Constants.eps then abs(${q}) else 1))`;
      }
    }
    function peer(part, port, type, peerPort) {
      const key = part.id + "." + port, net = nets.get(findNet(key));
      if (net?.size !== 2) return;
      for (const [other,end] of net)
        if (other !== key && end.part?.type === type && end.port === peerPort) return end.part;
    }
    function scaleRecovery(part) {
      if (data.tutorial !== "SimpleHouse.SimpleHouse6" || part.type !== "heatRecovery") return false;
      const {medium1Id,medium2Id} = bindings.get(part.id);
      const air = parts.get(medium1Id);
      const boundary = peer(part,"fluid1","airBoundary","pin0");
      const sensor = peer(part,"fluid2","temperatureSensor","p");
      const room = peer(part,"p","mixingVolume","fluid1");
      return medium1Id === medium2Id && air?.xWater === 0.01 &&
        air.pDefault === 101325 && air.tDefault === 293.15 &&
        !!room && room.mFlow === part.value && part.value === part.secondAirFlow &&
        !!boundary && boundary === peer(part,"n","airBoundary","pin1") &&
        !!sensor && !!peer(sensor,"n","pressureFan","pin0");
    }
    return {scales, scaleRecovery};
  }

  function derivedClasses(data, lines, bindings, scaleRecovery) {
    const names = new Set([...data.components.map(part => part?.id), ...Object.keys(data.parameters || {})]);
    const classes = new Map(), instances = new Map();
    for (const part of data.components) {
      const type = part?.type;
      const local=StudioParts.parts[type];
      if (local?.body) {
        if (!classes.has(type)) {
          let name=local.className;
          while (names.has(name)) name+="_";
          names.add(name);
          classes.set(type,name);
          lines.push("  model "+name+local.body,"  end "+name+";");
        }
        instances.set(part,classes.get(type));
        continue;
      }
      if (!Object.hasOwn(aliasModifiers, type)) continue;
      if (type==="humidityProbe" && !data.components.some(p=>["dryingCooler","steamHumidifier"].includes(p?.type) &&
          bindings.get(p.id)?.mediumId===bindings.get(part.id)?.mediumId)) continue;
      // Limit this guess to the tested FixedInitial configuration. Keep the
      // library's state-dependent guess for other media or custom starts.
      if (type === "waterPump") {
        const medium = data.components.find(m => m.id === bindings.get(part.id).mediumId);
        if ((medium.mediumClass ?? waterMediumClasses[0]) !== "Buildings.Media.Water" ||
            part.startTemperature !== undefined || part.startPressure !== undefined ||
            part.allowFlowReversal === false) continue;
      }
      const fullAir = scaleRecovery(part);
      const variant = fullAir ? "heatRecoveryFullAir" : type;
      if (classes.has(variant)) {
        instances.set(part, classes.get(variant));
        continue;
      }
      const base = types[type].className;
      let name = "Studio" + base.split(".").pop();
      while (names.has(name)) name += "_";
      names.add(name);
      classes.set(variant, name);
      instances.set(part, name);
      lines.push(`  model ${name}`);
      if (type === "radiator") lines.push("    parameter Modelica.Units.SI.Temperature studioConStart=288.15, studioRadStart=288.15;");
      const mods = fullAir ? [...portScales(["a1","b2"]), ...aliasModifiers[type]] : aliasModifiers[type];
      lines.push(`    extends ${base}(\n      ${mods.join(",\n      ")});`, `  end ${name};`);
    }
    return instances;
  }

  // Use the very same nets for the interactive report and Modelica validation.
  function connectionState(data) {
    const parents = new Map(), degree = new Map();
    function find(key) {
      if (!parents.has(key)) return key;
      const root = find(parents.get(key));
      parents.set(key,root);
      return root;
    }
    for (const wire of data.wires) {
      if (!wire?.from || !wire?.to) throw new Error("連線包含不存在的元件或端點。");
      const [a,b] = [wire.from,wire.to].map(e=>find(e.id+"."+e.port));
      if (a!==b) parents.set(a,b);
      for (const e of [wire.from,wire.to]) {
        const key = e.id+"."+e.port;
        degree.set(key,(degree.get(key)||0)+1);
      }
    }
    return {find,degree};
  }

  // Build the source map once per connection gesture, including unconnected outputs.
  function connectionTargets(data,start,skip=-1) {
    const parts=new Map(data.components.map(p=>[p.id,p]));
    const origin=parts.get(start.id);
    if (!origin) return ()=>false;
    const {find}=connectionState(skip<0 ? data : {wires:data.wires.filter((_,i)=>i!==skip)});
    const domain=connectorDomain(origin.type,start.port);
    const root=find(start.id+"."+start.port);
    const sources=new Set();
    for (const part of data.components) {
      const type=types[part.type];
      for (const port of ports(part)) {
        if ((type.signals?.[port] || type.weather?.[port])==="output")
          sources.add(find(part.id+"."+port));
      }
    }
    return (part,port)=>{
      if (connectorDomain(part.type,port)!==domain) return false;
      const net=find(part.id+"."+port);
      return net!==root && !(sources.has(root) && sources.has(net));
    };
  }

  function portChecks(data, {find,degree}) {
    const sources = new Map(), inputs = [], missing = [], conflicts = [];
    for (const part of data.components) {
      const type = types[part.type];
      for (const port of ports(part)) {
        const key = part.id+"."+port;
        const direction = type.signals?.[port] || type.weather?.[port];
        const entry = {part,port,key,net:find(key),direction};
        if (direction==="output") {
          if (!degree.has(key)) continue;
          if (!sources.has(entry.net)) sources.set(entry.net,[]);
          sources.get(entry.net).push(entry);
        } else if (!type.optional?.includes(port)) inputs.push(entry);
      }
    }
    for (const group of sources.values()) if (group.length>1) conflicts.push(group);
    for (const input of inputs) {
      if (!degree.has(input.key) || (input.direction==="input" && !sources.has(input.net))) missing.push(input);
    }
    return {missing,conflicts};
  }

  // These ratings belong to the component definitions, independently of the canvas/example.
  const designUnits = {
    m_flow_nominal:"kg/s",m1_flow_nominal:"kg/s",m2_flow_nominal:"kg/s",mChi_flow_nominal:"kg/s",
    mCon_flow_nominal:"kg/s",m_flow:"kg/s",flow1:"kg/s",flow2:"kg/s",flow3:"kg/s",
    Q_flow_nominal:"W",QRoo_flow:"W",UA_nominal:"W/K",dTChi:"K",T_a_nominal:"K",T_b_nominal:"K",
    TCooIn_nominal:"K",TCooOut_nominal:"K",TAirInWB_nominal:"K"
  };

  const chiller={power:742000,cop:5.42};
  // Merge pipes and passive inline fittings for topology only. Keep exchanger
  // sides, sources, loads and each machine separate. The order of the two
  // headers matters: machines facing one another in a loop are not parallel.
  function capacityChecks(data,values,circuits,add,result) {
    const links=data.wires.slice();
    const key=(p,port)=>p.id+"."+port;
    for (const p of data.components) {
      let ports=[];
      if (["junction","airMixer"].includes(p.type)) ports=["pin0","pin1","pin2"];
      if (["waterProbe","linearValve","equalValve","coilValve","damper"].includes(p.type)) ports=["pin0","pin1"];
      if (p.type==="temperatureSensor") ports=["p","n"];
      for (const port of ports.slice(1)) links.push({from:{id:p.id,port:ports[0]},to:{id:p.id,port}});
    }
    const fluid=connectionState({wires:links});
    // A dedicated branch pump separates the exchanger from the header, but
    // must not join the inlet and outlet when assessing the pump bank itself.
    const movers=new Set(["waterPump","presetPump","pressurePump","condenserPump","pressureFan","plantFan","airFan"]);
    for (const {type,id} of data.components) if (movers.has(type)) {
      const [a,b]=type==="airFan"?["p","n"]:["pin0","pin1"];
      links.push({from:{id,port:a},to:{id,port:b}});
    }
    const thermal=connectionState({wires:links});
    const groups=new Map(), towers=data.components.filter(p=>p.type==="towerData");
    const tower=towers.length===1 && values.get(towers[0]);
    const kw=x=>+x.toPrecision(5);
    function unit(p,kind,capacity,field,sign=1,ports,unit="kW",label=p.id) {
      const network=movers.has(p.type)?fluid:thermal;
      const headers=ports?.map(port=>network.find(key(p,port)));
      const id=headers && headers[0]!==headers[1] ? [kind,...headers] : [kind,label];
      const hash=JSON.stringify(id);
      if (!groups.has(hash)) groups.set(hash,{kind,unit,items:[]});
      groups.get(hash).items.push({p,capacity,field:key(p,field),sign,label});
    }
    const main=["pin0","pin1"], second=["pin2","pin3"];
    for (const [p,v] of values) {
      const t=p.type, q=v.Q_flow_nominal/1000;
      if (t==="boiler" || t==="heater") {
        const cold=t==="heater" && q<0;
        unit(p,cold?"冷卻器":"供熱設備",Math.abs(q),t==="boiler"?"QWat_flow":"Q_flow",cold?-1:1,main);
      }
      if (t==="radiator") unit(p,q<0?"冷卻末端":"散熱器",Math.abs(q),"Q_flow",q<0?1:-1,main);
      if (t==="electricEIR") {
        unit(p,"冰水主機",chiller.power/1000,"QEva_flow",-1,second);
        unit(p,"冷凝側排熱",chiller.power/1000*(1+1/chiller.cop),"QCon_flow",1,main);
      }
      if (t==="yorkTower" && tower) unit(p,"冷卻水塔",-tower.Q_flow_nominal/1000,"Q_flow",-1,main);
      if (t==="coolingCoil" || t==="dryCoil")
        unit(p,"冷卻盤管",-v.coolingCapacity/1000,"Q1_flow",1,t==="dryCoil"?main:["p","n"]);
      if (t==="g36Plant") {
        for (let i=1;i<=2;i++) {
          unit(p,"冰水主機",chiller.power/1000,"chi"+i+".QEva_flow",-1,["internalSupply","internalReturn"],"kW",p.id+".chi"+i);
          unit(p,"冷卻水塔",v.mCon_flow_nominal*4.2*6,"cooTow"+i+".Q_flow",-1,["internalHot","internalCold"],"kW",p.id+".cooTow"+i);
        }
        unit(p,"控制器冷房需求",2*v.mChi_flow_nominal*v.dTChi*4.198,"chiPlaCon.staSetCon.yCapReq");
      }
      if (movers.has(t)) {
        const fan=["pressureFan","plantFan","airFan"].includes(t);
        unit(p,fan?"風機":"泵浦",t==="airFan"?v.value:v.m_flow_nominal,"m_flow",0,t==="airFan"?["p","n"]:main,"kg/s");
      }
      if (t==="heatInput" || t==="fixedHeatFlow") unit(p,"熱源負載",undefined,"port.Q_flow",0);
      if (t==="thermalResistor" || t==="thermalConductor") unit(p,"熱傳率",undefined,"port_a.Q_flow",0);
      if (t==="acLoad" || t==="dcLoad") unit(p,"用電負載",undefined,"Pow",0);
      if (t==="serverRoom") unit(p,"機房熱負載",v.QRoo_flow/1000,"QSou.Q_flow",0);
    }
    const banks=[...groups.values()];
    for (const bank of banks) {
      const {items,kind}=bank;
      bank.first=items[0].p;
      bank.names=items.map(x=>x.label).join("、");
      if (items.every(x=>Number.isFinite(x.capacity) && x.capacity>0)) {
        bank.total=items.reduce((s,x)=>s+x.capacity,0);
        if (items.length>1) bank.reserve=bank.total-Math.max(...items.map(x=>x.capacity));
      }
      if (result || items.length<2 || !bank.total) continue;
      const unit=bank.unit;
      add("info",kind+"並聯 · "+items.length+" 台",
        `${bank.names} 合計 ${kw(bank.total)} ${unit}，最大一台停機後的 N−1 可用${unit==="kg/s"?"質量流率":"容量"} ${kw(bank.reserve)} ${unit}。`+
        (unit==="kg/s"?"流量為額定值合計，實際分流需核對壓差與設備曲線。":"此為容量試算，未驗證切換控制。"),bank.first);
    }
    // Match loads only on an unambiguous fluid circuit. Nameplate load is
    // a simultaneous design scenario. Actual load uses the same output rows.
    for (const group of circuits) {
      const match=(kind,side)=>banks.filter(b=>b.kind===kind && b.items.every(x=>group.some(n=>
        n.part===x.p && (!side || n.part.type!=="electricEIR" || n.field.key===side))));
      for (const [supply,load,side] of [["供熱設備","散熱器"],["冰水主機","冷卻盤管","medium2Id"],["冷卻水塔","冷凝側排熱","medium1Id"]]) {
        const sources=match(supply,side), loads=match(load);
        if (group[0].field.type!=="waterMedium" || sources.length!==1 || !loads.length) continue;
        const source=sources[0];
        if (!source.total || source.first.type==="g36Plant") continue;
        const demand=loads.flatMap(b=>b.items);
        source.demand=demand;
        if (result || !loads.every(b=>b.total)) continue;
        const need=loads.reduce((sum,b)=>sum+b.total,0);
        const multi=source.items.length>1 || demand.length>1;
        if (!multi) {
          if (need>source.total*1.1) add("warning",source.names+" · 額定容量需確認",
            `${source.names} 為 ${kw(source.total)} kW，${loads[0].names} 的額定需求約 ${kw(need)} kW。請核對同時負載與設計條件。`,source.first);
          continue;
        }
        const shortage=need>source.total, atRisk=need>source.reserve;
        const spare=source.reserve===undefined?"":`最大一台停機後${atRisk?"不足":"餘裕"} ${kw(Math.abs(source.reserve-need))} kW。`;
        add(shortage || atRisk?"warning":"info",supply+" · 同時滿載試算",
          `${source.names} 共 ${kw(source.total)} kW，${loads.map(b=>b.names).join("、")} 同時滿載約 ${kw(need)} kW。${spare}`,source.first);
      }
    }
    if (!result) return;
    const time=result.columns[result.timeIndex], columns=new Map(result.names.map((name,i)=>[name,result.columns[i]]));
    const start=tutorials.get(data.tutorial)?.startTime??0;
    if (!time || time.length<2 || time[0]!==start || time.at(-1)!==data.stopTime ||
        time.some((t,i)=>!Number.isFinite(t) || (i && t<time[i-1]))) {
      add("warning","模擬時段不完整","時間軸必須涵蓋設定的起訖時間並依序排列，無法判斷全期負載。");
      return;
    }
    // Repeated event timestamps contribute no duration. Use both sides for
    // peak detection and interpolate between adjacent samples for crossings.
    function stats(items,unit,total,reserve) {
      const traces=items.map(x=>columns.get(x.field));
      if (traces.some(c=>c?.length!==time.length)) return;
      let peak=-Infinity, at=0, previous=0, above=0, risk=0, integral=0;
      const individual=items.map(()=>0);
      const ratedWindow={both:0,crossing:0}, reserveWindow={both:0,crossing:0};
      function duration(a,b,limit,dt,window) {
        if (!(limit>=0) || !dt) return 0;
        if (a>limit && b>limit) {window.both+=dt; return dt;}
        if (a<=limit && b<=limit) return 0;
        window.crossing+=dt;
        return dt*(Math.max(a,b)-limit)/Math.abs(a-b);
      }
      for (let i=0;i<time.length;i++) {
        let y=0;
        for (let j=0;j<traces.length;j++) {
          const value=traces[j][i], sign=items[j].sign;
          if (!Number.isFinite(value)) return;
          const output=sign===0 ? Math.abs(value) : Math.max(0,value*sign);
          individual[j]=Math.max(individual[j],output);
          y+=unit==="kg/s"?value:output;
        }
        y=unit==="kW" ? y/1000 : Math.abs(y);
        if (y>peak) { peak=y; at=time[i]-start; }
        if (i) {
          const dt=time[i]-time[i-1];
          above+=duration(previous,y,total,dt,ratedWindow);
          risk+=duration(previous,y,reserve,dt,reserveWindow);
          integral+=(previous+y)*0.5*dt;
        }
        previous=y;
      }
      return {peak,at,above,risk,ratedWindow,reserveWindow,average:integral/(time.at(-1)-start),
        individual:individual.map(v=>unit==="kW"?v/1000:v)};
    }
    const seconds=s=>s>=3600 ? kw(s/3600)+" 小時" : kw(s)+" 秒";
    function elapsed(estimate,window) {
      if (window.crossing>estimate*0.25)
        return `時長未定，依取樣區間約 ${seconds(window.both)} 至 ${seconds(window.both+window.crossing)}，建議縮短輸出間隔`;
      return "約 "+seconds(estimate);
    }
    let records=0;
    for (const b of banks) {
      const {kind,items,total,reserve,unit,first,names}=b;
      function report(traces,title,description) {
        const metrics=stats(traces,unit,total,reserve);
        if (!metrics) {
          add("info",title+" · 資料不足","缺少完整有效的輸出，未估算峰值或備援。請核對 "+traces.map(x=>x.field).join("、"),first);
          return;
        }
        records++;
        const {peak,at,above,risk,average}=metrics;
        let detail=`${description}峰值 ${kw(peak)} ${unit}（啟動後 ${+at.toFixed(3)} 秒），全期平均 ${kw(average)} ${unit}。`;
        if (traces===items && items.length>1)
          detail+="各台個別峰值 "+metrics.individual.map(x=>kw(x)).join("、")+" "+unit+"。";
        if (total) {
          detail+=`占${kind==="控制器冷房需求"?"控制設計值":"額定值"} ${kw(total)} ${unit} 的 ${kw(100*peak/total)}%，超額${elapsed(above,metrics.ratedWindow)}。`;
          if (reserve!==undefined) {
            const margin=Math.abs(peak-reserve)<=reserve*0.001;
            detail+=`N−1 可用${unit==="kg/s"?"質量流率":"容量"} ${kw(reserve)} ${unit}，`;
            if (margin) detail+="峰值接近 N−1 可用上限（差距在 0.1% 內），請留意餘裕。";
            else if (peak>reserve) detail+=`峰值缺口 ${kw(peak-reserve)} ${unit}，超出${elapsed(risk,metrics.reserveWindow)}。`;
            else detail+="可涵蓋此峰值。";
          }
        }
        // Retain exact crossings in metrics, but do not treat a near-equal
        // transient heat balance as evidence of a backup shortfall.
        const alert=peak>total*1.1 || (risk>0 && peak>reserve*1.001);
        if (alert) {
          if (kind==="冷卻盤管") detail+="請核對設計與運轉時的進水、進氣條件。";
          if (kind==="冷卻水塔") detail+="請核對濕球溫度、水流量及冷凝側排熱。";
          if (kind==="控制器冷房需求") detail+="請另核對主機額定容量。";
        }
        add(alert?"warning":"info",title,detail,first,undefined,
          {...metrics,total,reserve,unit,fields:traces.map(x=>x.field)});
      }
      report(items,names+" · "+kind,(items.length>1?"同步合計":"")+(items[0].sign===0?"絕對值":""));
      if (items.length>1 && first.type==="g36Plant" && kind==="冷卻水塔")
        report(items.map((x,i)=>({...x,field:key(first,"chi"+(i+1)+".QCon_flow"),sign:1})),names+" · 冷凝側排熱","主機同步排熱");
      if (kind==="冰水主機" && first.type==="g36Plant") {
        const demand=banks.find(a=>a.first===first && a.kind==="控制器冷房需求");
        report(demand.items,names+" · 需求與主機容量","機房需求");
      }
      if (b.demand) report(b.demand,names+" · 負載側",b.demand.map(x=>x.label).join("、")+" 合計");
    }
    if (!records) add("info","沒有可評估的負載曲線","此模型未提供可辨識的設備熱傳率或流量輸出，無法判定動態餘裕。");
  }

  // Boundary ports terminate paths independently even when they share a medium.
  function traceCircuits(circuits,state,values,rates,towerData,add) {
    const references = new Set(["airSix","waterRef","outsidePressure","waterSink","outside","airBoundary","airSink","expansionVessel","fcuWater1","fcuWater3","fcuZone"]);
    const sources = new Set(["waterSource","outdoorFlow","returnFlow"]);
    const movers = new Set(["pressureFan","plantFan","pressurePump","condenserPump"]);
    const fmt = n => +n.toPrecision(5);
    for (const group of circuits) {
      const graph = new Map(), edges = [], boundaries = new Set();
      const vertex = (key,label) => {
        if (!graph.has(key)) graph.set(key,{label,edges:[]});
        return graph.get(key);
      };
      let missing=0;
      for (const {part:p,field} of group) {
        const multi = mediumFields[p.type].length>1;
        const name = p.id+(multi ? "〔第"+field.key[6]+"側〕" : "");
        const boundary = references.has(p.type) || sources.has(p.type);
        if (references.has(p.type) || p.type==="g36Plant") boundaries.add(p.id);
        for (const port of ports(p)) {
          if (fluidSide(p,port)!==field) continue;
          const key=p.id+"."+port;
          if (!state.degree.has(key)) missing++;
          const net=vertex("net:"+state.find(key),state.degree.has(key) ? "" : "未接 "+connectorName(p.type,port,p));
          const device=vertex("part:"+(boundary ? key : name),name);
          const edge={net,device,p,field,port,rate:rates.get(key)?.value};
          net.edges.push(edge);
          device.edges.push(edge);
          edges.push(edge);
        }
      }
      if (!edges.length) continue;
      const nodes=[...graph.values()];
      // A pair of machines may share an inlet and outlet without header
      // components. Two opposing ports in a normal series run stay joined.
      function portSign({p,port}) {
        const connector=connectorName(p.type,port,p);
        return /^port_a|^portCooCoiRet/.test(connector) ? 1 :
          /^port_b|^portCooCoiSup/.test(connector) ? -1 : 0;
      }
      let branches=0;
      for (const node of nodes) {
        const [a,b]=node.edges;
        const shared=node.edges.length===2 && a.net===node && a.device!==b.device &&
          portSign(a)!==0 && portSign(a)===portSign(b);
        node.stop=node.edges.length!==2 || shared;
        if (!shared && node.edges.length<=2) continue;
        branches++;
        if (!node.label) node.label="分支點"+branches;
      }
      // Follow maximal series paths. Visit remaining degree-two rings once.
      const paths=[], seen=new Set();
      function walk(start,edge) {
        if (seen.has(edge)) return;
        let node=start, direction=0, mixed=false, loss=0, head=0;
        const steps=[], flows=[], drives=[];
        do {
          seen.add(edge);
          const {p,device,net,field,rate}=edge;
          const entering=node===net;
          if (node.label) steps.push(node.label);
          if (rate) flows.push(rate);
          // Junction dp_nominal is signed relative to each port. Each
          // arm belongs to exactly one path, including the starting arm.
          if (p.type==="junction" || p.type==="airMixer") {
            const key={pin0:"dpA",pin1:"dpB",pin2:"dpC"}[edge.port];
            loss+=Math.abs(values.get(p)?.[key] ?? 0);
          }
          if (entering && device.edges.length===2) {
            const sign=portSign(edge);
            if (direction && sign && direction!==sign) mixed=true;
            direction ||= sign;
            const v=values.get(p) || {};
            if (movers.has(p.type)) {
              drives.push(p);
              head+=v.dp_nominal || 0;
            }
            else if (p.type==="yorkTower") loss+=towerData?.dp_nominal ?? 0;
            else if (field.key!=="mediumId") {
              const side=field.key[6];
              loss+=v["dp"+side] ?? v["dp"+side+"_nominal"] ?? 0;
            } else loss+=(v.dp_nominal||0)+(v.dpValve_nominal||0)+(v.dpFixed_nominal||0)+(v.dpDamper_nominal||0);
          }
          node=entering ? device : net;
          edge=node.edges.find(e=>!seen.has(e));
        } while (node!==start && !node.stop && edge);
        if (node.label && node!==start) steps.push(node.label);
        if (direction<0) steps.reverse();
        const a=direction<0 ? node : start, b=direction<0 ? start : node;
        const notes=[];
        if (flows.length) {
          const min=fmt(Math.min(...flows)), max=fmt(Math.max(...flows));
          notes.push((min===max ? min : min+"–"+max)+" kg/s");
        }
        if (loss>0) notes.push("已知額定壓降 "+fmt(loss/1000)+" kPa");
        if (head>0) notes.push((drives.every(p=>["plantFan","pressureFan","airFan"].includes(p.type)) ? "額定風壓 " : "額定壓差 ")+fmt(head/1000)+" kPa");
        if (!mixed && head>0 && loss>head) notes.push("此段壓降超過設備可提供的壓差，請核對其他動力來源");
        paths.push({a,b,steps,notes,oriented:!!direction && !mixed});
      }
      for (const node of nodes) if (node.stop) for (const edge of node.edges) walk(node,edge);
      for (const edge of edges) walk(edge.net,edge);
      const lines=paths.map(path=>{
        const {a,b,steps,notes,oriented}=path;
        const parallel=oriented && a!==b && paths.some(other=>other!==path && other.oriented && other.a===a && other.b===b);
        const kind=a===b ? "環路" : parallel ? "並聯支路" : steps.length>2 ? "串聯路徑" : "連接";
        if (a===b) steps.push(steps[0]);
        return kind+"　"+steps.join(oriented ? " → " : " — ")+(notes.length ? " · "+notes.join("、") : "");
      });
      for (const node of nodes) {
        if (node.edges.length<3 || !node.edges.every(e=>e.rate && e.net===node)) continue;
        const flows=node.edges.map(e=>e.rate).sort((a,b)=>b-a);
        const sum=flows.slice(1).reduce((a,b)=>a+b,0);
        if (flows[0]>sum*1.1) add("info",node.label+" · 請核對支路流量",
          "最大額定流率 "+fmt(flows[0])+" kg/s 超過其餘支路合計 "+fmt(sum)+" kg/s 的 110%。",node.edges.find(e=>e.rate===flows[0]).p);
      }
      const domain=group[0].field.type==="medium" ? "風路" : "水路";
      const reference=boundaries.size ? "壓力邊界或參考設備："+[...boundaries].join("、") :
        "未辨識到外部壓力參考，請核對容積或設備內部的壓力設定。";
      add("info",domain+"拓撲 · "+new Set(group.map(n=>n.part)).size+" 個元件 · "+branches+" 個分支點",
        (missing ? missing+" 個端口未接。":"")+reference,group[0].part,undefined,undefined,lines);
    }
  }

  function checkRatings(data,state,values,circuits,add) {
    const waterCp=4184, airCp=1006; // J/(kg K), liquid water and dry-air estimates
    const fmt=x=>Number.isFinite(x) ? +x.toPrecision(5) : "超出範圍";
    const differs=(a,b)=>Math.max(a,b)>1.10*Math.min(a,b);
    const rates=new Map(), towers=data.components.filter(p=>p.type==="towerData");
    const constants=new Map(), towerData=towers.length===1 && values.get(towers[0]);
    for (const p of data.components) {
      const port={constant:"pin0",realConstant:"p"}[p.type];
      if (port && values.has(p)) constants.set(state.find(p.id+"."+port),values.get(p)[p.type==="constant"?"k":"value"]);
    }
    for (const [p,v] of values) {
      const warn=(title,detail)=>add("warning",p.id+" · "+title,detail,p);
      const info=(title,detail)=>add("info",p.id+" · "+title,detail,p);
      const rate=(port,value,derived=false)=>{
        if (Number.isFinite(value) && value>0) rates.set(p.id+"."+port,{p,value,derived,domain:connectorDomain(p.type,port)});
      };
      const pair=(a,b,value,derived)=>{rate(a,value,derived);rate(b,value,derived);};
      const t=p.type, q=v.Q_flow_nominal;
      if (types[t]?.fcu) {
        pair("pin4","pin5",v.mAir_flow_nominal);
        pair("pin6","pin7",v.mCooCoiWat_flow_nominal);
        if (t==="fcuWaterBased") pair("pin9","pin10",v.mHeaCoiWat_flow_nominal);
      }
      if (t==="yorkTower" && towerData) {
        const {Q_flow_nominal:power,TCooOut_nominal:outlet,TCooIn_nominal:inlet}=towerData;
        if (power<0 && outlet<inlet) pair("pin0","pin1",power/(outlet-inlet)/waterCp,true);
      }
      for (const field of ["m_flow_nominal","m1_flow_nominal","m2_flow_nominal","mChi_flow_nominal","mCon_flow_nominal"]) {
        if (v[field]<=0) warn("額定流量應為正值",field+" 為 "+v[field]+" kg/s。請以正值設定設計流量，逆流請另核對端口方向。");
      }
      // Delay volumes use total flow for sizing, not the flow at every branch.
      if (v.m_flow_nominal>0 && !["returnDelay3","returnDelay4"].includes(t)) {
        for (const port of ports(p)) if (["air","water"].includes(connectorDomain(t,port))) rate(port,v.m_flow_nominal);
      }
      if ("m1_flow_nominal" in v) {
        pair("pin0","pin1",v.m1_flow_nominal);
        pair("pin2","pin3",v.m2_flow_nominal);
      }
      if (t==="junction" || t==="airMixer") {
        // Junction nominal values can be signed or absolute branch sizing values.
        const flows=[v.flow1,v.flow2,v.flow3].map(Math.abs);
        flows.forEach((f,i)=>rate("pin"+i,f));
        const [a,b,c]=flows.sort((x,y)=>y-x);
        if (!c || a>1.1*(b+c)) warn("三通流量需確認","請核對各端口的額定流量。最大支路不宜超過其餘兩路合計的 110%，也請確認零流量端口。");
      }
      if (t==="outdoorFlow" || t==="returnFlow") rate(t==="outdoorFlow"?"pin1":"pin0",Math.abs(v.m_flow));
      if (t==="waterSource" && (p.nPorts??1)===1) {
        const m=p.useMassFlowInput===false ? v.massFlow : constants.get(state.find(p.id+".n"));
        rate("p",Math.abs(m));
      }
      if (["airFan","temperatureSensor","heatRecovery"].includes(t)) pair("p","n",v.value);
      if (t==="mixingVolume" && p.nPorts===2)
        pair("fluid1","fluid2",v.mFlow??v.value*1.2*6/3600,v.mFlow===undefined);
      if (t==="heatRecovery") pair("fluid1","fluid2",v.secondAirFlow);
      if (t==="coolingCoil") {
        pair("p","n",v.waterFlow);
        pair("fluid1","fluid2",v.value);
        if (p.useQFlowNominal!==false && v.waterFlow>0) {
          const rise=-v.coolingCapacity/(waterCp*v.waterFlow), span=v.airTemperature-v.waterTemperature;
          if (!(span>0) || rise>=span)
            warn("盤管水側溫升與入口條件不符",`額定負載推算水溫升約 ${fmt(rise)} K，進氣與進水溫差為 ${fmt(span)} K。請核對冷卻負載、水流率與入口溫度。`);
          else info("盤管水側溫升",`${fmt(-v.coolingCapacity/1000)} kW、${fmt(v.waterFlow)} kg/s 對應約 ${fmt(rise)} K。濕盤管空氣側含潛熱，未以純顯熱估算。`);
        }
      }
      if (v.UA_nominal<=0) warn("額定熱導度無效","請將 UA_nominal 設為正值，單位為 W/K。");
      if (v.eps<0 || v.eps>1) warn("熱交換效率超出範圍","請將效率設在 0 到 1 之間。");
      if (t==="radiator" || t==="towerData") {
        const rad=t==="radiator", dt=rad?v.T_a_nominal-v.T_b_nominal:v.TCooIn_nominal-v.TCooOut_nominal;
        if (rad ? !(q*dt>0) : !(q<0 && dt>0))
          warn("額定容量與水溫差方向不符",`額定熱傳率 ${fmt(q/1000)} kW，進水減出水為 ${fmt(dt)} K。`+
            (rad?"散熱時熱傳率與溫降均應為正，冷卻時均為負。":"冷卻水塔排熱應採負熱傳率，進水應比出水熱。"));
        else {
          const m=Math.abs(q/dt)/waterCp;
          const extreme=Math.abs(dt)<0.1 || Math.abs(dt)>=100;
          (extreme?warn:info)(extreme?"額定水溫差需確認":"額定水流量試算",
            `${fmt(Math.abs(q)/1000)} kW、溫差 ${fmt(Math.abs(dt))} K 對應約 ${fmt(m)} kg/s。`+
            (extreme?"請核對進出水溫度及流量單位。":""));
          if (rad) pair("pin0","pin1",m,true);
        }
        if (!rad && v.TCooOut_nominal<=v.TAirInWB_nominal)
          warn("冷卻水塔逼近溫差不足","額定出水溫度應高於進氣濕球溫度，請核對出水與濕球設定。");
      }
      if (t==="boiler" || t==="heater" || t==="serverRoom") {
        const room=t==="serverRoom", power=room?v.QRoo_flow:q;
        if (!power || (t!=="heater" && power<0)) warn("額定熱傳率需確認",t==="heater"?"額定熱傳率為零，請核對加熱或冷卻需求。":"請核對熱傳率大小、正負號與 W 單位。");
        else if (v.m_flow_nominal>0) {
          const dt=power/((room?airCp:waterCp)*v.m_flow_nominal);
          const note=`${fmt(power/1000)} kW、${fmt(v.m_flow_nominal)} kg/s 對應約 ${fmt(dt)} K。`;
          if (Math.abs(dt)>=100) warn(room?"機房溫升偏大":"水側溫差偏大",note+"請確認流量與容量單位。");
          else info(room?"機房顯熱溫升":"額定水側溫差",note);
        }
      }
      if (t==="electricEIR" && v.m1_flow_nominal>0 && v.m2_flow_nominal>0) {
        const evap=chiller.power/waterCp/v.m2_flow_nominal, cond=chiller.power*(1+1/chiller.cop)/waterCp/v.m1_flow_nominal;
        (Math.max(evap,cond)>=100 ? warn : info)("冰水主機額定溫差",`依 ${chiller.power/1000} kW、COP ${chiller.cop} 估算，冰水降溫約 ${fmt(evap)} K，冷卻水升溫約 ${fmt(cond)} K。請核對兩側流量。`);
      }
      if (t==="g36Plant") {
        pair("pin1","pin2",v.mChi_flow_nominal);
        if (v.dTChi<=0) warn("冰水溫差無效","供回水設計溫差應大於 0 K。");
        const design=v.mChi_flow_nominal*v.dTChi*4198; // Guideline36.chiDesCap
        if (v.dTChi>=100) warn("冰水溫差偏大","冰水供回水溫差達 100 K 以上，請核對是否誤填絕對溫度。");
        if (v.dTChi>0 && design>0 && Math.abs(design-chiller.power)>10)
          info("冰水機房設計基準",`控制器每台採用 ${fmt(design/1000)} kW，主機性能資料每台為 ${chiller.power/1000} kW。請核對額定流量與溫差。`);
      }
      const input=types[t].signals && Object.keys(types[t].signals).find(port=>types[t].connectors[port]==="m_flow_in");
      const command=input && constants.get(state.find(p.id+"."+input));
      const nominal=t==="airFan"?v.value:v.m_flow_nominal;
      if (nominal>0 && Math.abs(command)>nominal*1.1)
        warn("固定流量指令超過額定值",`指令為 ${fmt(command)} kg/s，額定為 ${fmt(nominal)} kg/s。請核對訊號來源與設備額定流量。`);
    }
    traceCircuits(circuits,state,values,rates,towerData,add);
    capacityChecks(data,values,circuits,add);
    const seen=new Set();
    for (const {from,to} of data.wires) {
      const keys=[from,to].map(e=>e.id+"."+e.port);
      if (keys.some(k=>state.degree.get(k)!==1)) continue;
      const [a,b]=keys.map(k=>rates.get(k));
      if (!a || !b || a.domain!==b.domain || !differs(a.value,b.value)) continue;
      const key=JSON.stringify([a,b].map(x=>[x.p.id,x.value]).sort());
      if (seen.has(key)) continue;
      seen.add(key);
      const derived=a.derived || b.derived;
      add(derived?"info":"warning",derived?"推算與設定流率相差超過 10%":"相連設備的額定流率相差超過 10%",
        `${keys[0]} 約 ${fmt(a.value)} kg/s，${keys[1]} 約 ${fmt(b.value)} kg/s。請核對設計條件與共用參數。`,b.p,to.port);
    }
  }

  function checkModel(data,result) {
    try { return inspectModel(data,result); }
    catch (e) { return [{level:"error",title:"模型設定",detail:e.message}]; }
  }

  function inspectModel(data,result) {
    const issues = [];
    const add = (level,title,detail,part,port,metrics,paths) => issues.push({level,title,detail,id:part?.id,port,metrics,paths});
    const error = (title,detail,part,port) => add("error",title,detail,part,port);
    const warn = (title,detail,part) => add("warning",title,detail,part);
    if (!data.components.some(p=>!["medium","waterMedium","stateGraphRoot","towerData"].includes(p.type)))
      error("尚未建立可模擬的模型","從左側元件庫加入設備或載入範例。");
    const start = tutorials.get(data.tutorial)?.startTime ?? 0;
    if (!Number.isFinite(data.stopTime) || data.stopTime<=start || data.stopTime-start>1e6)
      error("模擬時間無效",`請在模擬設定中將結束時間設為大於 ${start} 且不超過 ${start+1e6} 秒。`);
    const state = connectionState(data);
    const {missing,conflicts} = portChecks(data,state);
    const domains = {water:"水",air:"空氣",heat:"熱傳",weather:"氣象",signal:"控制訊號",boolean:"布林訊號",integer:"整數訊號"};
    for (const {part,port,key,direction} of missing) {
      const domain = connectorDomain(part.type,port);
      const name = connectorName(part.type,port,part) || port;
      const wired = state.degree.has(key);
      const target = domain==="weather" ? "氣象資料來源" : direction==="input" ? "相容的訊號輸出" : "相容的端口";
      error(`${part.id} · ${name} ${wired?"缺少來源":"尚未連接"}`,
        `${domains[domain]||"此"}端口需接到${target}。${wired?"只連接輸入端無法提供訊號。":""}`,part,port);
    }
    for (const group of conflicts) {
      error("同一線路有多個來源",group.map(e=>e.key).join("、")+"。請保留單一輸出或加入切換元件。",group[0].part,group[0].port);
    }
    const circuits=[];
    try {
      for (const group of mediumCircuits(data)) {
        try { resolveCircuit(data,group,new Map()); circuits.push(group); }
        catch (e) { error("介質設定",e.message,group[0].part); }
      }
    } catch (e) { error("介質設定",e.message); }

    let context;
    try { context=expressionContext(data); }
    catch (e) {
      for (const [name,item] of expressionContext(data,true)) {
        if (item.error) error("參數 · "+name,item.error);
      }
    }
    if (context) {
      const values=new Map();
      const primaryFields = {
        airFan:["額定空氣質量流率","kg/s"],heatRecovery:["第一側額定質量流率","kg/s"],
        temperatureSensor:["額定空氣質量流率","kg/s"],coolingCoil:["額定空氣質量流率","kg/s"],
        mixingVolume:["房間體積","m^3"],fixedTemperature:["固定溫度","K"],
        fixedHeatFlow:["熱傳率","W"],thermalConductor:["熱導度","W/K"],waterSource:["供水溫度","K"]
      };
      const temperatureNets=new Map();
      for (const part of data.components) {
        if (["fixedTemperature","prescribedTemperature"].includes(part.type)) {
          const net=state.find(part.id+".p");
          if (temperatureNets.has(net))
            warn("同一熱傳節點有多個溫度來源",temperatureNets.get(net)+" 與 "+part.id+" 同時指定溫度，可能造成方程式過度約束。請確認是否需要在兩者之間加入熱阻。",part);
          else temperatureNets.set(net,part.id);
        }
        const fields = [...(editableParameters[part.type]||[])];
        const settings={}, firstFieldIssue=issues.length;
        if (part.type==="realConstant") real("value","常數");
        if (part.type==="weatherReader") real("value","室外乾球溫度","K");
        function real(field,label,unit,min,max) { fields.push({field,label,unit,min,max,type:"real"}); }
        if (primaryFields[part.type]) real("value",...primaryFields[part.type]);
        if (part.type==="coolingCoil") {
          real("waterFlow","額定水質量流率","kg/s",1e-12,1e12);
          if (part.useQFlowNominal!==false) {
            real("coolingCapacity","額定冷卻能力","W",-1e12,-1e-12);
            real("waterTemperature","額定進水溫度","K",1e-12,1e4);
            real("airTemperature","額定進氣溫度","K",1e-12,1e4);
            real("airHumidity","額定進氣含濕量","1",0,1);
          }
        }
        if (part.type==="heatRecovery") real("effectiveness","熱交換效率","1",0,1);
        if (part.type==="mixingVolume" && part.mFlow!==undefined)
          fields.push({field:"mFlow",label:"額定空氣質量流率",unit:"kg/s",type:"real"});
        for (const field of fields) {
          if (field.type!=="real" || !activeInput(part,field.field)) continue;
          const value = parameterSetting(part,field);
          if (value===undefined && field.optional) continue;
          if (value==="") {
            if (!field.fallback) error(part.id+" · "+field.label,"請輸入數值或選擇參數。",part);
            continue;
          }
          let actual;
          try { actual=context.measure(value); }
          catch (e) { error(part.id+" · "+field.label,e.message,part); continue; }
          settings[field.field]=actual.number;
          if (actual.number<field.min || actual.number>field.max)
            error(part.id+" · "+field.label,`請將數值設在 ${field.min} 至 ${field.max} 之間。`,part);
          const unit=field.unit || designUnits[field.field];
          if (actual.unit && unit) {
            let expected;
            try { expected=parseUnit(unit).powers; }
            catch { continue; } // Some display-only units are not expression symbols.
            if (!sameUnit(actual.unit,expected))
              warn(part.id+" · "+field.label,`目前代入 ${formatUnit(actual.unit)||"無因次"}，此欄預期 ${unit}。請核對參數單位。`,part);
          }
        }
        if (!issues.slice(firstFieldIssue).some(i=>i.level==="error")) values.set(part,settings);
      }
      if (result) {
        capacityChecks(data,values,circuits,add,result);
        return issues;
      }
      checkRatings(data,state,values,circuits,add);
    }
    // Include generator constraints such as branch references, enums and dependencies.
    try { generate(data,true); }
    catch (e) {
      if (!issues.some(i=>i.level==="error")) {
        const part=data.components.find(p=>e.message.startsWith(p.id+" "));
        error("模型設定",e.message,part);
      }
    }
    return issues;
  }

  function generate(data, simulation = false) {
    if (!data || !Array.isArray(data.components) || !Array.isArray(data.wires) ||
        data.components.length > 100 || data.wires.length > 300) throw new Error("元件或連線格式無效，或超出數量上限。");
    const pending=missingDesignInputs(data);
    if (simulation && pending.length) throw new Error("請先填寫必填參數："+pending.join("、"));
    data=linkedInputs(data);
    const parts = new Map(), pairs = new Set();
    const spec = tutorials.get(data.tutorial);
    if (data.tutorial !== undefined && !spec) throw new Error("未知的教學範例。");
    const startTime = spec?.startTime ?? 0;
    if (spec && (!Number.isFinite(data.stopTime) || data.stopTime <= startTime || data.stopTime - startTime > 1e6))
      throw new Error("教學範例結束時間無效。");
    const volumes = data.components.filter(part => part && part.type === "mixingVolume");
    // Build the connector nets before declarations so all aliases of a room's
    // heat port can use the same temperature guess, even on branched wires.
    const state = connectionState(data);
    const findNet = state.find;
    const roomStarts = new Map();
    for (const volume of volumes) {
      const net = findNet(volume.id + ".p");
      // Multiple volumes on the same net may have independent initial conditions.
      roomStarts.set(net, roomStarts.has(net) ? null : volume.id + ".T_start");
    }
    // Buildings weather buses give TDryBul a 293.15 K guess. Match that
    // guess only where it actually drives a prescribed thermal boundary.
    const dryBulbNets = new Set();
    for (const part of data.components) {
      if (part?.type !== "weatherBus" && part?.type !== "solarBus") continue;
      for (const port of ports(part)) {
        if (connectorName(part.type,port,part) === "TDryBul")
          dryBulbNets.add(findNet(part.id + "." + port));
      }
    }
    for (const part of data.components) {
      if (part?.type !== "temperatureInput" && part?.type !== "prescribedTemperature") continue;
      const [signal,thermal] = part.type === "temperatureInput" ? ["pin0","pin1"] : ["n","p"];
      if (!dryBulbNets.has(findNet(part.id + "." + signal))) continue;
      const net = findNet(part.id + "." + thermal);
      if (!roomStarts.has(net)) roomStarts.set(net,"293.15");
    }
    const heatFlows = data.components.filter(part => part && part.type === "fixedHeatFlow");
    const roomModel = volumes.length > 0;
    const bindings = resolveMedia(data);
    const singleVolume = !spec && volumes.length === 1;
    const automaticVolume = singleVolume && volumes[0].value!=="" && !Object.hasOwn(data.parameters || {}, "V");
    const automaticAirFlow = singleVolume && volumes[0].mFlow!=="" && volumes[0].value!=="" && !Object.hasOwn(data.parameters || {}, "mA_flow_nominal");
    const roomHeatFlow = roomModel && heatFlows.length === 1;
    const automaticHeatFlow = roomHeatFlow && heatFlows[0].value!=="" && !Object.hasOwn(data.parameters || {}, "QRooInt_flow");
    const media = data.components.filter(part => part && part.type === "medium");
    const waterMedia = data.components.filter(part => part && part.type === "waterMedium");
    const name = modelName(data);
    const lines = [`model ${name}`];
    const expressions = expressionContext(data);
    // Validate wiring and the other inputs while a draft is incomplete.
    const numeric = value => pending.length && value==="" ? NaN : expressions.evaluate(value);
    const {scales, scaleRecovery} = selectiveScales(data, bindings, findNet);
    const classes = derivedClasses(data, lines, bindings, scaleRecovery);
    const inRange = (value, min, max) => {
      if (pending.length && value==="") return true;
      const result = numeric(value);
      return result >= min && result <= max;
    };
    for (const medium of media) {
      if (numeric(medium.pDefault) <= 0 || numeric(medium.pDefault) > 1e8 ||
          numeric(medium.tDefault) <= 0 || numeric(medium.tDefault) > 1e4 ||
          !inRange(medium.xWater, 0, 1))
        throw new Error(`${medium.id || "MediumA"} 的空氣性質設定無效。`);
      const dryAir = typeof medium.xWater === "number" ? 1 - medium.xWater : `1-(${medium.xWater})`;
      const co2 = data.components.some(p=>p.type==="co2Suite" && bindings.get(p.id)?.mediumId===medium.id);
      lines.push(`  replaceable package ${medium.id} = Buildings.Media.Air(${co2?'extraPropertiesNames={"CO2"}, ':""}p_default=${medium.pDefault}, T_default=${medium.tDefault}, X_default={${medium.xWater}, ${dryAir}}) "Medium for air";`);
    }
    for (const medium of waterMedia) {
      const mediumClass = medium.mediumClass ?? waterMediumClasses[0];
      if (!waterMediumClasses.includes(mediumClass)) throw new Error("水介質類型無效。");
      lines.push(`  replaceable package ${medium.id} = ${mediumClass} "Medium for water";`);
    }
    for (const [parameter, value] of expressions.parameters)
      lines.push(`  parameter Real ${parameter}=${value};`);
    if (bindings.size) {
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
        if (automaticVolume)
          lines.push(`  parameter Modelica.Units.SI.Volume V=${volumes[0].value} "Room volume";`);
        if (automaticAirFlow)
          lines.push(`  parameter Modelica.Units.SI.MassFlowRate mA_flow_nominal=${volumes[0].mFlow === undefined ? defaultRoomFlow(volumes[0], automaticVolume) : volumes[0].mFlow} "Nominal mass flow rate";`);
      }
      if (automaticHeatFlow)
        lines.push(`  parameter Modelica.Units.SI.HeatFlowRate QRooInt_flow=${heatFlows[0].value} "Internal heat gains of the room";`);
    }
    for (const part of data.components) {
      if (!part || typeof part.id !== "string" || !/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(part.id) || keywords.has(part.id) ||
          parts.has(part.id) || !Object.hasOwn(types, part.type)) throw new Error("元件名稱重複或類型無效。");
      const definition = types[part.type];
      const binding = bindings.get(part.id);
      if (part.type === "weatherBus" && part.weatherSignal !== undefined && !weatherSignals.includes(part.weatherSignal))
        throw new Error(`${part.id} 的氣象訊號無效。`);
      const settings = new Map();
      for (const setting of editableParameters[part.type] || []) {
        const value = parameterSetting(part, setting);
        if (setting.type === "real" && !(setting.optional && value === undefined) && !inRange(value, setting.min, setting.max) ||
            setting.type === "boolean" && typeof value !== "boolean" ||
            (setting.type === "dynamics" || setting.type === "enum") && !setting.options.includes(value))
          throw new Error(`${part.id} 的 ${setting.label} 設定無效。`);
        settings.set(setting.field, value);
      }
      if (part.type === "stateGraphRoot" && part.id !== "stateGraphRoot")
        throw new Error("狀態機根節點必須命名為 stateGraphRoot。");
      if (Object.hasOwn(StudioParts.parts, part.type)) {
        const read = key => numeric(settings.get(key));
        for (const key of ["C", "R", "timeScale", "Ti","samplePeriod","EMax","V_nominal","V","A","f","conversionFactor"]) {
          if (settings.has(key) && read(key) <= 0) throw new Error(part.id + " 的 " + key + " 必須大於零。");
        }
        if (part.type==="satSteamEnthalpy" && (read("TSteam")<273.16 || read("TSteam")>=647.096))
          throw Error(part.id+" 的飽和蒸氣溫度須介於水的三相點與臨界點之間。");
        if (part.type==="steamHumidifier" && (read("TLeave")<273.15 || read("TLeave")>=373.15))
          throw Error(part.id+" 的出口乾球溫度須在 0 至 100 °C 之間（不含 100 °C）。");
        if (part.type==="wetBulbSupply" && (read("VIn")<=0 || read("TWet")<273.15 || read("TWet")>read("TIn") || read("TIn")>=373.15))
          throw Error(part.id+" 的風量須大於零，且須符合 273.15 K ≤ 濕球溫度 ≤ 乾球溫度 < 373.15 K。");
        if (part.type==="dryingCooler" && ["TLeave","TDrain"].some(k=>read(k)<273.15 || read(k)>=373.15))
          throw Error(part.id+" 的出口及凝結水溫度須在 0 至 100 °C 之間（不含 100 °C）。");
        if (definition.record && (read("Q_flow_nominal")>=0 || read("m_flow_nominal")<=0 ||
            read("COP_nominal")<=0 || read("SHR_nominal")<=0 || read("SHR_nominal")>1))
          throw Error(part.id+" 的冷卻能力須為負值，風量與性能係數須為正值，顯熱比須大於 0 且不超過 1。");
        if (definition.fcu) {
          if (read("QCooCoi_flow_nominal")>=0 || settings.has("QHeaCoi_flow_nominal") && read("QHeaCoi_flow_nominal")<=0)
            throw Error(part.id+" 的額定冷卻能力須為負值，加熱能力須為正值。");
          for (const key of ["mAir_flow_nominal","mCooCoiWat_flow_nominal","mHeaCoiWat_flow_nominal"])
            if (settings.has(key) && read(key)<=0) throw Error(part.id+" 的額定流量須為正值。");
        }
        if (part.type==="fcuZone" && (["wSou","wNor","wSid","AFlo","hRoo","hWin"].some(k=>read(k)<=0) ||
            read("winWalRat")<0.01 || read("winWalRat")>0.99))
          throw Error(part.id+" 的熱區尺寸須為正值，窗牆比須介於 0.01 至 0.99。");
        if (part.type==="fcuOccupancy" && !(read("occupiedStart")>=0 && read("occupiedStart")<read("occupiedEnd") && read("occupiedEnd")<=86400))
          throw Error(part.id+" 的使用時段須在一天內，且結束時間須晚於開始時間。");
        if (part.type==="integerSource" && part.k!=="") {
          const k = read("k");
          if (!Number.isSafeInteger(k)) throw new Error(part.id+" 需要整數常數。");
          settings.set("k", k);
        }
        if (part.type==="trueDelay" && read("delayTime")<0) throw new Error("延遲時間不可為負。");
        if (part.type==="requestThreshold" && read("h")<0) throw new Error("遲滯寬度不可為負。");
        if (part.type==="discreteTrim" && (read("yDec")>0 || read("yInc")<0))
          throw new Error("下調量不可為正，上調量不可為負。");
        if (part.type==="acdc" && !(read("eta")>0 && read("eta")<=1)) throw new Error("轉換效率須大於 0 且不超過 1。");
        if (part.type === "schedule" && !(read("time1") < read("time2") && read("time2") < read("time3")))
          throw new Error(part.id + " 的三個時刻須依序遞增。");
        if (settings.has("uLow") && read("uLow") >= read("uHigh"))
          throw new Error(part.id + " 的遲滯下限須小於上限。");
      }
      const dynamicSetting = () => `Modelica.Fluid.Types.Dynamics.${settings.get("energyDynamics")}`;
      const initializationSettings = () =>
        `${settings.get("startTemperature") === undefined ? "" : `, T_start=${settings.get("startTemperature")}`}${settings.get("startPressure") === undefined ? "" : `, p_start=${settings.get("startPressure")}`}`;
      if (arrayPorts[part.type] && part.nPorts !== undefined &&
          (!Number.isInteger(part.nPorts) || part.nPorts < 0 || part.nPorts > 3))
        throw new Error(`${part.id} 的流體端口數必須為 0、1、2 或 3。`);
      parts.set(part.id, {kind: part.type, ports: ports(part), part});
      if (part.type === "medium" || part.type === "waterMedium") continue;
      let modifier = "";
      if (Object.hasOwn(StudioParts.parts,part.type)) {
        const extra = scales.get(part)?.filter(Boolean) || [];
        for (const port of definition.ports) {
          if (definition.domains[port] !== "heat") continue;
          const start = roomStarts.get(findNet(part.id + "." + port));
          if (!start) continue;
          const connector = definition.connectors[port];
          extra.push(part.type === "radiator" ?
            "studio" + connector.slice(-3) + "Start=" + start : connector + "(T(start=" + start + "))");
        }
        if (definition.floor) {
          const floors=data.components.filter(p=>p.type==="mzFloor");
          if (simulation && floors.length!==1) throw Error(part.id+" 需要一個五區辦公樓層。");
          const id=floors[0]?.id || "flo";
          const array=fn=>"{"+["Sou","Eas","Nor","Wes","Cor"].map(fn).join(",")+"}";
          extra.push("VRoo="+array(z=>id+".VRoo"+z),"AFlo="+array(z=>id+".AFlo"+z),
            "mCooVAV_flow_nominal="+array(z=>"("+settings.get("ACH"+z)+")*"+id+".VRoo"+z+"*(1.2/3600)"));
        }
        if (definition.reference) extra.push(definition.reference(type=>{
          const matches = data.components.filter(p=>p.type===type);
          if (matches.length!==1 || !/^[a-zA-Z_]\w*$/.test(matches[0].id)) {
            if (simulation) throw new Error(part.id+" 需要唯一的「"+types[type].name+"」元件。");
            return type;
          }
          return matches[0].id;
        },settings));
        if (definition.record) {
          let id=part.id+"_data";
          while (data.components.some(p=>p.id===id) || Object.hasOwn(data.parameters || {},id)) id+="_";
          lines.push("  parameter "+definition.record([...settings.values()]).replace("@name",id)+";");
          extra.push("datCoi="+id);
        }
        modifier = StudioParts.modifier(part.type, settings, binding, extra);
      }
      else if (part.type === "prescribedTemperature") {
        const start = roomStarts.get(findNet(part.id + ".p"));
        if (start === "293.15") modifier = "(port(T(start=293.15)))";
      }
      else if (definition.parameter) {
        const value = part.value;
        const actual = part.type === "fixedHeatFlow" && automaticHeatFlow ? expressions.resolve("QRooInt_flow") : numeric(value);
        if (Math.abs(actual) > 1e12 ||
            (["thermalConductor", "fixedTemperature"].includes(part.type) && actual <= 0))
          throw new Error(`${part.id} 的參數無效。`);
        const modifiers = [componentAnnotation(data, part)];
        if (part.type === "thermalConductor" || part.type === "fixedHeatFlow") {
          for (const port of definition.ports) {
            const start = roomStarts.get(findNet(part.id + "." + port));
            if (start) modifiers.push(`${definition.connectors[port]}(T(start=${start}))`);
          }
        }
        modifier = `(${modifiers.join(", ")})`;
      } else if (part.type === "mixingVolume") {
        const value = part.value;
        const actual = automaticVolume ? expressions.resolve("V") : numeric(value);
        if (actual <= 0 || actual > 1e12)
          throw new Error(`${part.id} 的房間體積無效。`);
        if (part.mFlow !== undefined) {
          const flow = automaticAirFlow ? expressions.resolve("mA_flow_nominal") : numeric(part.mFlow);
          if (flow <= 0 || flow > 1e12) throw new Error(`${part.id} 的額定質量流率無效。`);
        }
        const roomFlow = automaticAirFlow ? "mA_flow_nominal" : part.mFlow !== undefined ? part.mFlow :
          defaultRoomFlow(part, automaticVolume);
        modifier = `(\n    redeclare package Medium = ${binding.mediumId},\n    m_flow_nominal=${roomFlow},\n    V=${automaticVolume ? "V" : value},${part.nPorts ? `\n    nPorts=${part.nPorts},` : ""}\n    energyDynamics=${dynamicSetting()},\n    T(start=${part.id}.T_start),\n    mSenFac=${settings.get("mSenFac")}${initializationSettings()}\n  )`;
      } else if (part.type === "temperatureSensor") {
        if (numeric(part.value) <= 0 || numeric(part.value) > 1e12)
          throw new Error(`${part.id} 的額定質量流率無效。`);
        modifier = `(redeclare package Medium = ${binding.mediumId}, m_flow_nominal=${part.value}${part.tau === undefined ? "" : ", tau="+part.tau})`;
      } else if (["airFan", "heatRecovery", "coolingCoil", "waterSource", "weatherReader"].includes(part.type)) {
        const valid = (field, min, max) => {
          const value = part[field];
          if (!inRange(value, min, max))
            throw new Error(`${part.id} 的 ${field} 參數無效。`);
          return value;
        };
        if (part.type === "airFan")
          modifier = `(redeclare package Medium = ${binding.mediumId}, nominalValuesDefineDefaultPressureCurve=${settings.get("nominalValuesDefineDefaultPressureCurve")}, m_flow_nominal=${valid("value", 1e-12, 1e12)}, energyDynamics=${dynamicSetting()}${initializationSettings()})`;
        else if (part.type === "heatRecovery")
          modifier = `(redeclare package Medium1 = ${binding.medium1Id}, redeclare package Medium2 = ${binding.medium2Id}, m1_flow_nominal=${valid("value", 1e-12, 1e12)}, m2_flow_nominal=${settings.get("secondAirFlow")}, dp1_nominal=${settings.get("dp1")}, dp2_nominal=${settings.get("dp2")}, eps=${valid("effectiveness", 0, 1)})`;
        else if (part.type === "coolingCoil")
          modifier = `(redeclare package Medium1 = ${binding.medium1Id}, redeclare package Medium2 = ${binding.medium2Id}, m1_flow_nominal=${valid("waterFlow", 1e-12, 1e12)}, m2_flow_nominal=${valid("value", 1e-12, 1e12)}, dp1_nominal=${settings.get("dp1")}, dp2_nominal=${settings.get("dp2")}, use_Q_flow_nominal=${settings.get("useQFlowNominal")}, ${settings.get("useQFlowNominal") ? `Q_flow_nominal=${valid("coolingCapacity", -1e12, -1e-12)}, T_a1_nominal=${valid("waterTemperature", 1e-12, 1e4)}, T_a2_nominal=${valid("airTemperature", 1e-12, 1e4)}, w_a2_nominal=${valid("airHumidity", 0, 1)}` : `UA_nominal=${settings.get("uaNominal")}`}, show_T=${settings.get("showTemperature")}, energyDynamics=${dynamicSetting()})`;
        else if (part.type === "waterSource")
          modifier = `(nPorts=${part.nPorts ?? 1}, redeclare package Medium = ${binding.mediumId}, use_m_flow_in=${settings.get("useMassFlowInput")}${settings.get("useMassFlowInput") ? "" : `, m_flow=${settings.get("massFlow")}`}, T=${valid("value", 1e-12, 1e4)})`;
        else {
          const file = part.weatherFile ?? defaultWeatherFile;
          if (typeof file !== "string" || file.includes("..") || file.length > 240 ||
              !/^modelica:\/\/Buildings\/Resources\/weatherdata\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.mos$/.test(file))
            throw new Error(`${part.id} 的氣象資料檔必須是 Buildings 氣象資源的 modelica:// 路徑。`);
          const source = field => `Buildings.BoundaryConditions.Types.DataSource.${settings.get(field)}`;
          modifier = `(pAtmSou=${source("pressureSource")}, TDryBulSou=${source("dryBulbSource")}${part.value==="" && !activeInput(part,"value") ? "" : ", TDryBul="+valid("value", 1e-12, 1e4)}${part.atmosphericPressure === undefined ? "" : `, pAtm=${settings.get("atmosphericPressure")}`}, filNam=Modelica.Utilities.Files.loadResource(${JSON.stringify(file)}))`;
        }
      } else if (part.type === "outside") {
        modifier = `(nPorts=${part.nPorts ?? 2}, redeclare package Medium = ${binding.mediumId})`;
      } else if (part.type === "waterSink") {
        modifier = `(nPorts=${part.nPorts ?? 1}, redeclare package Medium = ${binding.mediumId}${part.boundaryT === undefined ? "" : ", T="+part.boundaryT})`;
      }
      const prefix = part.type==="stateGraphRoot" ? "inner " : part.type==="towerData" ? "parameter " : "";
      lines.push(`  ${prefix}${classes.get(part) || definition.className} ${part.id}${part.type==="fcuGain"?"[3]":""}${modifier};`);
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
      if (domains[0] !== domains[1]) throw new Error("交流、直流、熱、空氣、水、氣象與控制訊號接點不可跨類型連接。");
      const [a, b] = endpoints.map(end => {
        const connector = connectorName(parts.get(end.id).kind, end.port, parts.get(end.id).part);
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
      pairs.add(pair);
      lines.push(`  connect(${a}, ${b});`);
    }
    const {missing,conflicts} = portChecks(data,state);
    for (const [source] of conflicts) {
      if (connectorDomain(source.part.type,source.port)==="weather")
        throw new Error("同一個氣象匯流排不可連接多個氣象資料來源。");
      throw new Error("同一條控制訊號線不可連接多個輸出。");
    }
    if (data.components.length && Number.isFinite(data.stopTime) && data.stopTime > 0) {
      lines.push(`  annotation(experiment(StartTime=${startTime}, StopTime=${data.stopTime}, Interval=${outputInterval(data.stopTime-startTime)}, Tolerance=${spec?.tolerance ?? tolerance}));`);
    }
    lines.push(`end ${name};`);
    if (simulation) {
      if (missing.length) throw new Error("模擬前請連接所有端點：" + missing.map(e=>e.key).join(", "));
      if (typeof data.stopTime !== "number" || !Number.isFinite(data.stopTime) || data.stopTime <= startTime || data.stopTime-startTime > 1e6)
        throw new Error("模擬時間必須大於 0 且不超過 1000000 秒。");
    }
    if (pending.length) return "// 尚待填寫："+pending.join("、")+"\n"+lines.join("\n").replace(/^/gm,"// ");
    return lines.join("\n") + "\n";
  }

  function parseCsv(bytes) {
    const text = new TextDecoder().decode(bytes);
    const rows = [];
    const newline = text.search(/[\r\n]/);
    // OMC normally quotes only the header. Parse numeric rows one at a time.
    const numericStart = newline >= 0 && text.lastIndexOf('"') < newline
      ? newline + (text.startsWith("\r\n", newline) ? 2 : 1) : 0;
    let fields = [], field = "", quoted = false, closedQuote = false;
    for (let i = 0; i < (numericStart || text.length); i++) {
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
    const lines = numericStart ? text.slice(numericStart).split(/\r\n|\r|\n/) : [];
    if (lines.at(-1) === "") lines.pop();
    const count = rows.length + lines.length;
    // Discrete controls can emit both sides of each event (10,574 rows
    // in a single week). Preserve the previous 10,000 × 2,000 cell budget.
    if (count < 2 || count > 50001) throw new Error("模擬結果點數無效。");
    const headers = rows.shift();
    if ((count-1)*headers.length > 20000000)
      throw new Error("模擬結果超過 2,000 萬個數值，請縮短模擬期間或加長取樣週期。");
    if (headers.length > 2000 || new Set(headers).size !== headers.length || headers.some(name => !name))
      throw new Error("模擬結果變數名稱無效或超出數量上限。");
    const timeIndex = headers.indexOf("time");
    if (timeIndex < 0) throw new Error("模擬結果缺少時間欄位。");
    const columns = headers.map(() => []);
    for (let index = 0; index < count - 1; index++) {
      const row = numericStart ? lines[index].split(",") : rows[index];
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
    const modules = await import("./vendor/simulation-modules.js?v=2");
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
    const modules = await import("./vendor/simulation-modules.js?v=2");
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
    const modules = await import("./vendor/simulation-modules.js?v=2");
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
    if (isAhu(data.tutorial) || data.components.some(p=>["co2Suite","curveFan","injection","branchLoad","primaryPump","modePID"].includes(p.type) || types[p.type]?.className?.includes(".DXSystems.") || types[p.type]?.packages || p.type==="fcuZone" || types[p.type]?.fcu || p.type.startsWith("fcuControl"))) {
      if (preparedSession?.projected) releaseSession();
      return runAttempt(data,status,allowDownloads,signal,false);
    }
    try {
      return await runAttempt(data, status, allowDownloads, signal, true);
    } catch (error) {
      if (!error.retryFull || signal?.aborted) throw error;
      status("重新載入完整 Buildings 函式庫…");
      return runAttempt(data, status, allowDownloads, signal, false);
    }
  }

  async function runAttempt(data, status, allowDownloads, signal, fast) {
    signal?.throwIfAborted();
    const code = await executableModel(data, true, signal);
    signal?.throwIfAborted();
    const plant = data.tutorial === closedLoop;
    const fanCoils=data.tutorial==="FanCoils.FourPipe";
    const ahu=isAhu(data.tutorial) || data.tutorial==="DualFanDualDuct.ClosedLoop";
    const filter = ahu ? ',variableFilter="time|[^.$]+[.][^.]+|[^.$]+[.]port[^.]*[.](p|m_flow)|[^.$]+[.][^.]+[.](T|P|y_actual|Q_flow|m_flow)"' : fanCoils ? ',variableFilter="time|[^.$]+[.][^.]+|[^.$]+[.](port_.*|ports.*)[.](m_flow|p)"' : plant ? `,variableFilter="${plantFilter}",simflags="-emit_protected"` : "";
    const name = modelName(data);
    const spec = tutorials.get(data.tutorial);
    const needsBuildings = !!spec || data.components.some(part => part && types[part.type].className.startsWith("Buildings."));
    if (allowDownloads) releaseSession();
    const session = preparedSession;
    preparedSession = null;
    const commands = session ? [] : ['loadModel(Modelica, {"4.1.0"})'];
    const loadBuildings = needsBuildings && !session?.buildings;
    if (loadBuildings) commands.push('installPackage(Buildings, "14.0.0")', "loadModel(Buildings)");
    commands.push(`loadString(${JSON.stringify(code)})`,
      `simulate(${name}, ${spec ? "startTime=" + spec.startTime + ", " : ""}stopTime=${data.stopTime}, numberOfIntervals=${intervals}, tolerance=${spec?.tolerance ?? tolerance}, method="dassl", outputFormat="csv"${filter})`);
    const stages = [...(session ? [] : ["載入 Modelica 函式庫"]),
      ...(loadBuildings ? ["準備 Buildings 函式庫", "載入 Buildings 函式庫"] : []),
      "載入模型", "編譯與執行模擬"];
    const worker = session?.worker ||
      new Worker(new URL("./vendor/omc_worker.js?v=20261231-12", document.baseURI), {type: "module"});
    let timer, initTimer, abort, complete = false;
    const diagnostics = [];
    let projected = !!session?.projected;
    let currentStage = "初始化引擎";
    const report = (text, percent) => {
      currentStage = text;
      status(text, percent);
    };
    try {
      const response = await new Promise((resolve, reject) => {
        let stage = 0;
        const compilerFailure = message => {
          // A source path in this diagnostic does not mean the package is missing.
          if (/non-linear equations within when-equations/i.test(message)) {
            const detail = message.split("\n").find(line=>/non-linear equations within when-equations/i.test(line));
            const error = new Error("OpenModelica 無法編譯事件迴路中的非線性 when 方程式。模型仍可編輯及匯出。\n"+detail);
            error.diagnostics = message;
            reject(error);
            return;
          }
          const error = new Error(message);
          error.retryFull = projected && (commands[stage] === "loadModel(Buildings)" ||
            /not found|no prebuilt|no wasm library|failed to load|cannot find|could not find|not installed|not available|not defined|missing .*file|\/studio\/Buildings\//i.test(message));
          reject(error);
        };
        const runCommand = () => {
          report(stages[stage]);
          worker.postMessage({cmd: "eval", src: commands[stage], projectBuildings: fast && commands[stage].startsWith("installPackage(Buildings")});
        };
        abort = () => reject(new DOMException("模擬已中斷。", "AbortError"));
        signal?.addEventListener("abort", abort, {once: true});
        if (signal?.aborted) { abort(); return; }
        const seconds = equipmentExamples.has(data.tutorial) || plant || fanCoils || ahu ? 21600 : 600;
        timer = setTimeout(() => reject(new Error(`OpenModelica 執行逾時（${seconds} 秒）。最後階段：${currentStage}。已停止運算，可重新執行。`)), seconds * 1000);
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
            if (msg.error?.trim()) diagnostics.push(msg.error.trim());
            if (msg.projected) projected = true;
            if (stage < commands.length - 1) {
              if (msg.result !== "true") { compilerFailure(msg.error || msg.result || "載入模型失敗。"); return; }
              stage++;
              runCommand();
            } else {
              if (!/resultFile\s*=\s*"[^"]+_res\.csv"/.test(msg.result || "")) {
                compilerFailure(`OpenModelica 模擬失敗：\n${msg.error || msg.result || "未產生結果"}`); return;
              }
              report("讀取模擬結果");
              worker.postMessage({cmd: "vfsGet", id: 1, path: `${name}_res.csv`, consume: !!spec});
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
      if (plant && result.columns[result.timeIndex].at(-1) !== Number(data.stopTime))
        throw new Error("ClosedLoop 未執行至指定終點，請查看模擬紀錄。");
      if (diagnostics.length) Object.defineProperty(result, "diagnostics", {value:diagnostics.join("\n")});
      report("OpenModelica 模擬完成（使用已下載資源包）", 100);
      complete = true;
      return result;
    } finally {
      clearTimeout(timer);
      clearTimeout(initTimer);
      if (abort) signal?.removeEventListener("abort", abort);
      worker.onmessage = null;
      worker.onmessageerror = null;
      if (complete) {
        preparedSession = {worker, projected, buildings: needsBuildings || !!session?.buildings};
        worker.onerror = event => {
          if (preparedSession?.worker === worker) releaseSession();
          console.error("OpenModelica 閒置引擎失敗：", event.message);
        };
      } else {
        worker.terminate();
      }
    }
  }
  return {generate, equipmentExamples, isAhu, designFields, activeInput, missingDesignInputs, parameterDefinitions, inputSpec, connectionTargets, checkModel, executableModel, tutorials, createTutorial, tutorialGraph, mediumFields, mediumCircuits, resolveMedia, simulate, installModules, clearModules, parseCsv, connectorName, connectorDomain, connectorDirection, componentAnnotation, ports, arrayPorts, editableParameters, parameterSetting, weatherSignals, defaultWeatherFile, waterMediumClasses,
    parameterResults: data => expressionContext(data,true),
    evaluateParameter: (data, value) => expressionContext(data).evaluate(value)};
})();
