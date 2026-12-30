"use strict";
// Run with node tests/guideline36.cjs [path-to-omc] and Buildings 14.0.0 installed.
const fs = require("node:fs");
const path = require("node:path");
const {execFileSync} = require("node:child_process");
const assert = require("node:assert/strict");
const dir = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "g36-events-"));
const source = fs.readFileSync(path.join(__dirname,"../guideline36.mo"), "utf8").replaceAll("\r","");
const blocks = {Timer:"Studio25", TriggeredSampler:"Studio36", TrueDelay:"Studio37",
  TrueFalseHold:"Studio42", Latch:"Studio62"};
const models = [], declarations = [], equations = [], outputs = [];
let index = 0;
for (const [key, name] of Object.entries(blocks)) {
  const start = source.indexOf("block " + name + "\n");
  const end = "end " + name + ";";
  assert(start >= 0 && source.includes(end), key);
  models.push(source.slice(start, source.indexOf(end,start)+end.length));
  const sampler = key === "TriggeredSampler";
  const original = "Buildings.Controls.OBC.CDL." + (sampler ? "Discrete." : "Logical.") + key;
  for (const init of [true,false]) for (const duration of [0,1,2]) {
    const id = ++index;
    const mods = {
      Timer:"t="+duration, TrueDelay:"delayTime="+duration+",delayOnInit="+init,
      TrueFalseHold:"trueHoldDuration="+duration+",falseHoldDuration=1",
      TriggeredSampler:"y_start=3", Latch:""
    }[key];
    const pulse = "("+init+" == (time < 1 or time >= 2 and time < 4 or time >= 4.5 and time < 7 or time >= 9))";
    for (const [type, component] of [[original,"a"+id],[name,"b"+id]]) {
      declarations.push(type+" "+component+"("+mods+");");
      equations.push(component+".u="+(sampler ? "time+4" : pulse)+";");
      if (sampler) equations.push(component+".trigger="+pulse+";");
      if (key==="Latch") equations.push(component+".clr=time >= 2 and time < 3 or time>=6 and time<8;");
    }
    for (const field of key==="Timer" ? ["y","passed"] : ["y"]) {
      const a="a"+id+"."+field, b="b"+id+"."+field;
      outputs.push([a,b]);
      const real = field==="y" && (key==="Timer" || sampler);
      const equal = real ? "abs("+a+"-"+b+") < 1e-8" : a+" == "+b;
      equations.push('assert('+equal+',"diff '+key+' '+id+' '+field+'");');
    }
  }
}
fs.writeFileSync(path.join(dir,"Micro.mo"),[...models,"model CheckEvents",...declarations,
  "equation",...equations,"end CheckEvents;"].join("\n"));
fs.writeFileSync(path.join(dir,"Micro.mos"),[
  'loadModel(Modelica,{"4.1.0"});','loadModel(Buildings,{"14.0.0"});','loadFile("Micro.mo");',
  'getErrorString();','simulate(CheckEvents,stopTime=12,numberOfIntervals=240,outputFormat="csv");',
  'getErrorString();'].join("\n"));
const log = execFileSync(process.argv[2] || "omc",["Micro.mos"],{cwd:dir,encoding:"utf8"});
assert(log.includes("simulation finished successfully") && !log.includes("Error:"),log);
const [head,...rows] = fs.readFileSync(path.join(dir,"CheckEvents_res.csv"),"utf8").trim()
  .split(/\r?\n/).map(line=>line.replaceAll('"','').split(","));
assert.equal(+rows.at(-1)[0],12);
for (const [a,b] of outputs) {
  const i=head.indexOf(a), j=head.indexOf(b);
  assert(i>=0 && j>=0,a);
  for (const row of rows) assert.equal(+row[i],+row[j],a+" at "+row[0]);
}
console.log(index+" cases, "+outputs.length+" outputs, "+rows.length+" rows passed. Files in "+dir);
