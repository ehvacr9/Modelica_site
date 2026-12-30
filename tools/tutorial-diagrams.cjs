const fs = require("node:fs");
// Usage: node tools/tutorial-diagrams.cjs <Buildings 14.0.0/Examples/Tutorial>
// Extract top-level placement and line annotations, without copying equations.
const root = process.argv[2];
const read = key => fs.readFileSync(root + "/" + key + ".mo", "utf8");
const diagrams = {};
const keys = ["SpaceCooling/System3",
  ...Array.from({length:7}, (_,i) => "Boiler/System" + (i+1)),
  ...Array.from({length:6}, (_,i) => "CDL/System" + (i+1)),
  ...Array.from({length:7}, (_,i) => "SimpleHouse/SimpleHouse" + i)];

// Retain the editable bindings for the supported declarations in this pinned release.
function settings(part,id) {
  const decl = part.split(/annotation\s*\(/)[0].replaceAll("§",";").replace(/^\s*\/\/.*$/gm,"").trim();
  const start = decl.search(new RegExp("\\b"+id+"\\b"));
  const config = decl.slice(start+id.length).replace(/\s*"[^"]*"\s*$/,"").replace(/\s*if use_constantHeater$/,"").trim();
  if (!config) return {};
  if (!config.startsWith("(") || !config.endsWith(")")) throw Error(id+config);
  const result = {};
  const entries = config.slice(1,-1).replace(/\s/g,"").replace('k(unit="m2")','k')
    .replace(/redeclare(?:final)?package/g,"").replace(/final/g,"")
    .split(/,(?=[a-zA-Z]\w*=|T\(fixed=)/);
  for (const entry of entries) {
    const [field,value] = entry.split("=");
    if (field==="T(fixed") result.fixedT=true;
    else if (field==="T(displayUnit" || ["filNam","pAtmSou","TDryBulSou","controllerType","fue","extrapolation","smoothness","nIn","nOut","use_T_in","use_m_flow_in","use_Q_flow_nominal"].includes(field)) continue;
    else if (field==="table") result.load2="QRooInt_flow";
    else if (value.includes("{")) {
      const [factor,array]=value.split("{");
      const fields=field==="m_flow_nominal"?["flow1","flow2","flow3"]:field==="dp_nominal"?["dpA","dpB","dpC"]:["leak1","leak2"];
      array.slice(0,-1).split(",").forEach((item,i)=>result[fields[i]]=factor?"("+factor.slice(0,-1)+")*("+item+")":item);
    } else if (field==="energyDynamics") result[field]=value.split(".").pop();
    else result[field]=value==="true"?true:value==="false"?false:isNaN(+value)?value:+value;
  }
  return result;
}
function extract(key, plant = false) {
  const code = read(key).split(/\bannotation\s*\(\s*(?:__Dymola|experiment|Documentation|Diagram|Icon)/)[0];
  const nodes = [], edges = [];
  for (const part of code.replace(/\[[^\]]*\]/g, s => s.replaceAll(";",",")).split(";")) {
    const placement = part.match(/Placement\s*\(\s*transformation\s*\(([^)]*)/);
    if (placement) {
      const id = part.match(/^\s*(?:(?:inner|outer|replaceable|final|parameter)\s+)*([\w.]+)\s+(\w+)\s*(?=[(";\n])/m);
      const extent = placement[1].match(/extent\s*=\s*\{\{([^}]+)\},\s*\{([^}]+)\}/);
      if (!id || !extent) throw Error(key + part.slice(0,180));
      const [x,y,r,b] = (extent[1]+","+extent[2]).split(",").map(Number);
      const [ox,oy] = (placement[1].match(/origin\s*=\s*\{([^}]+)\}/)?.[1] || "0,0").split(",").map(Number);
      const rad = Number(placement[1].match(/rotation\s*=\s*(-?[\d.]+)/)?.[1] || 0)*Math.PI/180;
      nodes.push([id[2].trim(),id[1],Math.round(ox+((x+r)*Math.cos(rad)-(y+b)*Math.sin(rad))/2),
        -Math.round(oy+((x+r)*Math.sin(rad)+(y+b)*Math.cos(rad))/2),plant ? plantSettings(part) : settings(part,id[2].trim())]);
    }
    const link = part.match(/connect\s*\(\s*([^,]+),\s*([^)]+)\)/);
    if (link) {
      const points = part.match(/points\s*=\s*(\{\{[^;]*?\}\})/)?.[1];
      if (!points) throw Error(key + " missing line " + part.slice(0,140));
      const coords = points.match(/-?[\d.]+(?:[Ee][+-]?\d+)?/g)
        .map((v,i) => Math.abs(v)<1e-9 ? 0 : i%2 ? -v : +v);
      if (coords.length < 4 || coords.length % 2 || !coords.every(Number.isFinite)) throw Error(key + " invalid line");
      edges.push([link[1].replace(/\s/g,""),link[2].replace(/\s/g,""),coords]);
    }
  }
  return {nodes,edges};
}
for (const key of [...keys,"CDL/BaseClasses/PartialOpenLoop"]) {
  const {nodes,edges} = extract(key);
  diagrams[key.replaceAll("/",".")] = {nodes,edges};
}

// Fixed record constructors, start modifiers and output expressions are supplied
// by StudioParts. Only scalar bindings belong in the editable diagram.
function plantSettings(part) {
  const fields = {};
  const decl = part.split(/annotation\s*\(/)[0].replace(/\(displayUnit="\w+"\)/g,"").replace(/\bfinal\s+/g,"").replace(/\s/g,"");
  for (const [,name,expr] of decl.matchAll(/[(,](?:redeclarepackage)?(\w+)=([\w.+*/-]+)(?=[,)])/g)) {
    if (["energyDynamics","initType","dat","y","nPorts","start","nominalValuesDefineDefaultPressureCurve","use_riseTime","mode"].includes(name)) continue;
    fields[name] = expr==="true" || expr==="false" ? expr==="true" : isNaN(+expr) ? expr : +expr;
  }
  return fields;
}
const base = "../ChillerPlant/DataCenter/";
const plant = extract(base+"BaseClasses/DataCenter",true);
diagrams["ChillerPlant.DataCenter.BaseClasses.DataCenter"] = plant;
for (const name of ["ContinuousTimeControl","DiscreteTimeControl","Renewables"])
  diagrams["ChillerPlant.DataCenter."+name] = extract(base+name,true);
diagrams["ChillerPlant.Guideline36.ClosedLoop"] = extract("../ChillerPlant/Guideline36/ClosedLoop",true);

const output = Object.entries(diagrams).map(([key, {nodes, edges}]) =>
  `  "${key}": {\n    nodes: [\n      ${nodes.map(n=>JSON.stringify(n)).join(",\n      ")}\n    ],\n    edges: [\n      ${edges.map(e=>JSON.stringify(e)).join(",\n      ")}\n    ]\n  }`);
fs.writeFileSync("tutorial-diagrams.js", "// Generated by tools/tutorial-diagrams.cjs from Buildings 14.0.0.\nconst tutorialDiagrams = {\n" + output.join(",\n") + "\n};\n");
