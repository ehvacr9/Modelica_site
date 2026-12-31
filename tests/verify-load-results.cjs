"use strict";
// node tests/verify-load-results.cjs <directory with .json + _res.csv model pairs>
const fs=require("node:fs"), path=require("node:path"), vm=require("node:vm"), assert=require("node:assert/strict");
const dir=process.argv[2];
assert(dir,"請指定模擬輸出資料夾");
const context=vm.createContext({TextDecoder,structuredClone});
for (const file of ["tutorial-diagrams","studio-parts","engine"])
  vm.runInContext(fs.readFileSync(path.join(__dirname,"..",file+".js"),"utf8"),context,{filename:file});
const engine=vm.runInContext("CircuitEngine",context);
const cases=["SpaceCooling.System1","SpaceCooling.System2",...engine.tutorials.keys()];
assert.equal(cases.length,27);
const close=(a,b)=>assert(Math.abs(a-b)<=1e-7*Math.max(1,Math.abs(b)),a+" != "+b);

function verify(name,key) {
  const file=path.join(dir,name);
  const model=JSON.parse(fs.readFileSync(file+".json","utf8"));
  const raw=engine.parseCsv(fs.readFileSync(file+"_res.csv"));
  const t=raw.columns[raw.timeIndex], start=engine.tutorials.get(key)?.startTime??0, stop=model.stopTime;
  assert.equal(t[0],start,name);
  assert.equal(t.at(-1),stop,name);
  assert.equal(stop,engine.tutorials.get(key)?.stopTime??(key?10800:1e6));
  assert(t.every((s,i)=>!i || s>=t[i-1]));
  const grid=new Set();
  for (const s of t) {
    const k=Math.round(500*(s-start)/(stop-start));
    if (Math.abs(s-start-k*(stop-start)/500)<1e-6) grid.add(k);
  }
  assert.equal(grid.size,501,name);
  assert(raw.columns.every(col=>col.every(Number.isFinite)),name);
  const before=engine.generate(model,true);
  const checks=engine.checkModel(model), report=engine.checkModel(model,raw);
  assert.equal(engine.generate(model,true),before);
  assert(!checks.some(i=>i.level==="error" || (key && i.level==="warning")),name);
  assert(!report.some(i=>i.level==="error" || i.title.includes("資料不足")),name+" "+JSON.stringify(report.filter(i=>!i.metrics)));
  const rows=report.filter(i=>i.metrics);
  assert(rows.length || key==="SimpleHouse.SimpleHouse0",name);
  for (const {metrics:m} of rows) {
    // Recompute from original signed columns, independently of the reporting code.
    const load=new Float64Array(t.length);
    for (const f of m.fields) {
      const col=raw.columns[raw.names.indexOf(f)];
      const type=model.components.find(p=>p.id===f.split(".")[0]).type;
      const negative=/\.QEva_flow$/.test(f) || /\.Q_flow$/.test(f) &&
        (type==="radiator" || type==="yorkTower" || f.includes(".cooTow"));
      const absolute=m.unit==="kg/s" || /\.port(_a)?\.Q_flow$|\.Pow$|\.QSou\.Q_flow$/.test(f);
      for (let i=0;i<t.length;i++)
        load[i]+=(absolute?Math.abs(col[i]):Math.max(0,negative?-col[i]:col[i]))/(m.unit==="kg/s"?1:1000);
    }
    const peak=Math.max(...load);
    close(m.peak,peak);
    assert(t.some((s,i)=>Math.abs(s-start-m.at)<1e-6 && Math.abs(load[i]-peak)<1e-6));
    let area=0;
    for (let i=0;i<t.length;i++) area+=load[i]*((t[i+1]??t[i])-(t[i-1]??t[i]))/2;
    close(m.average,area/(stop-start));
    for (const [limit,duration] of [[m.total,m.above],[m.reserve,m.risk]]) {
      if (limit===undefined) continue;
      let seconds=0;
      for (let i=1;i<t.length;i++) {
        const left=load[i-1], right=load[i];
        if (left>limit && right>limit) seconds+=t[i]-t[i-1];
        else if ((left>limit)!==(right>limit)) {
          const cross=t[i-1]+(t[i]-t[i-1])*(limit-left)/(right-left);
          seconds+=left>limit?cross-t[i-1]:t[i]-cross;
        }
      }
      close(duration,seconds);
    }
  }
  console.log(name,t.length,rows.length,report.filter(i=>i.level==="warning").length,
    rows.map(i=>i.title+"="+Number(i.metrics.peak.toPrecision(5))).join(" | "));
  return rows;
}
for (const key of cases) {
  const name=(engine.tutorials.has(key)?"Studio":"")+key.replaceAll(".","");
  verify(name,key);
}
if (fs.existsSync(path.join(dir,"TwinHeat.json"))) {
  for (const [name,power] of [["TwinHeat",3],["LargestOff",1]]) {
    const m=verify(name).find(i=>i.title.includes("供熱設備")).metrics;
    close(m.total,3); close(m.reserve,1); close(m.peak,power);
  }
}
