// Run with node tests/verify-tutorial-results.cjs <directory containing the four result folders>.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const root = process.argv[2];
assert(root, "請指定模擬輸出資料夾");
for (const file of ["studio-parts", "engine", "tutorial-diagrams", "result-units", "result-view"]) {
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, "..", file+".js"), "utf8"), {filename:file});
}
const {engine,view} = vm.runInThisContext("({engine:CircuitEngine,view:ResultView})");
const cases = new Map([["SpaceCooling.System1", null], ["SpaceCooling.System2", null], ...engine.tutorials]);
assert.equal(cases.size,27);

function check(name, spec, desktop) {
  const suffix = desktop ? "-omc" : "";
  const file = name + (desktop ? "_res.csv" : ".csv");
  const load = phase => engine.parseCsv(fs.readFileSync(path.join(root,phase+suffix,file)));
  const before = load("before"), after = load("after");
  const time = after.columns[after.timeIndex];
  const start = spec?.startTime ?? 0, stop = spec?.stopTime ?? 10800;
  assert.equal(time[0], start, file);
  assert.equal(time.at(-1), stop, file);
  const grid = new Set();
  for (const t of time) {
    const i = Math.round((t-start)*500/(stop-start));
    if (Math.abs(t-(start+i*(stop-start)/500)) <= 1e-7) grid.add(i);
  }
  assert.equal(grid.size,501,file);
  assert.equal(before.names.length,after.names.length,file);
  const ids = new Map(before.names.map((key,i) => [key,i]));
  assert.equal(ids.size,before.names.length,file);
  after.names.forEach((key,i) => {
    const x = before.columns[ids.get(key)], y = after.columns[i];
    assert(x && x.length === y.length,file + " " + key);
    ids.delete(key);
    for (let j=0; j<x.length; j++) {
      if (!Number.isFinite(y[j]) || x[j] !== y[j])
        assert.fail(file + " " + key + " row " + j + ": " + x[j] + " → " + y[j]);
    }
  });
  return after;
}

let webCount = 0, desktopCount = 0;
for (const [key,spec] of cases) {
  const name = (spec ? "Studio" : "") + key.replaceAll(".", "");
  // Archives predating the plant have no baseline. A partial baseline must still fail.
  if (key.startsWith("ChillerPlant.") &&
      !fs.existsSync(path.join(root,"before",name+".csv")) &&
      !fs.existsSync(path.join(root,"before-omc",name+"_res.csv"))) {
    console.log(key, "SKIP (no baseline)");
    continue;
  }
  const data = spec ? engine.createTutorial(key) : {components:[],wires:[]};
  const web = check(name,spec,false), desktop = check(name,spec,true);
  webCount += web.names.length * web.columns[web.timeIndex].length;
  desktopCount += desktop.names.length * desktop.columns[desktop.timeIndex].length;
  const a = view.prepare(web,data), b = view.prepare(desktop,data);
  const {points,rows} = view.compare(a,b);
  const events = rows.filter(r => a.steps.has(r.name));
  for (const r of events) {
    assert.equal(r.unmatched,0,key + " " + r.name);
    assert.equal(r.max,0,key + " " + r.name);
  }
  const stopped = rows.filter(r => r.skipped);
  assert(!stopped.some(r => r.flowMismatch),key);
  console.log(key, "OK", points, "common timestamps,", events.length, "schedule columns,",
    stopped.length, "port columns with stops");
}
console.log("Identical numeric entries including time", {webCount,desktopCount});
