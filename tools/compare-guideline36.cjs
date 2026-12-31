"use strict";
// node tools/compare-guideline36.cjs desktop.csv web.csv desktop_init.xml > comparison.json
const fs = require("node:fs");
const assert = require("node:assert/strict");
const start = 15638400, duration = 259200, step = duration/500;
const isGrid = t => Math.abs(t - Math.round(t/step)*step) < 1e-6;
// The scheduled times are exactly representable. A separate root occurs
// only 0.17 microseconds after the 11820 s tick and must not be merged.
const isClock = t => t%30===0;

function read(file) {
  const [head,...lines] = fs.readFileSync(file,"utf8").trim().split(/\r?\n/);
  const keys = [...head.matchAll(/"([^"]+)"|([^,]+)/g)].map(m=>m[1]||m[2]);
  const time = keys.indexOf("time"), groups = [], rows = [], counts = {};
  assert(time>=0 && new Set(keys).size===keys.length);
  for (const line of lines) {
    const row = line.split(",").map(x=>x.trim()==="" ? NaN : Number(x));
    assert(row.length===keys.length && row.every(Number.isFinite));
    const t = row[time]-start;
    rows.push(row);
    const prev = groups.at(-1);
    assert(!prev || prev.t<=t);
    if (prev?.t===t) {
      prev.right = row;
      prev.count++;
    } else groups.push({t,left:row,right:row,count:1});
  }
  assert(groups[0].t===0 && groups.at(-1).t===duration);
  for (const {t,count} of groups) {
    const kind = isClock(t) ? "clock" : isGrid(t) ? "gridOnly" : "other";
    const key = kind+"x"+count;
    counts[key] = (counts[key]||0)+1;
  }
  return {keys,rows,groups,time,counts};
}

function transitions(data,index) {
  const changes = [];
  let value = data.rows[0][index];
  for (const row of data.rows) if (row[index]!==value) {
    value = row[index];
    changes.push([row[data.time]-start,value]);
  }
  return changes;
}

// At each union knot keep the pre-event and post-event values separate.
// Interpolate only between the right side of one knot and the next left side.
function sample(groups,index,t) {
  let i = index;
  while (groups[i].t<t) i++;
  const g = groups[i];
  if (g.t===t) return {i,g};
  const prev = groups[i-1];
  return {i,prev,g,f:(t-prev.t)/(g.t-prev.t)};
}
function pair(p,j,held) {
  if (!p.prev) return [p.g.left[j],p.g.right[j]];
  const x = p.prev.right[j];
  const v = held ? x : x+(p.g.left[j]-x)*p.f;
  return [v,v];
}
// Check the observed pattern independently of matching event times by proximity.
// Never discard these records from the trajectory or controller comparisons.
function eventAudit(d,w,metrics) {
  const audit={}, groups=[];
  for (const [side,data] of [["desktop",d],["web",w]]) {
    const starts=[1,2].flatMap(i=>metrics["chiPla.chiPlaCon.yChi["+i+"]"].events[side]
      .filter(([,v])=>v===1).map(([t])=>({t:t+300,chiller:i})));
    const byTime=new Map(data.groups.map(g=>[g.t,g]));
    const checks=[{t:2,chiller:null},...starts].map(({t,chiller})=>{
      const g=byTime.get(t);
      return {t,chiller,rows:g?.count||0,identical:g?.count===2 && g.left.every((x,i)=>x===g.right[i])};
    });
    const byChange=new Map();
    let changes=0;
    for (const [name,m] of Object.entries(metrics)) {
      for (const [t,value] of m.events?.[side]||[]) {
        if (!byChange.has(t)) byChange.set(t,[]);
        byChange.get(t).push([name,value]);
        changes++;
      }
    }
    groups.push([...byChange].sort(([a],[b])=>a-b));
    audit[side]={checks,changes,changeTimes:byChange.size};
  }
  const [a,b]=groups;
  audit.sameGroups=a.length===b.length && a.every(([,v],i)=>JSON.stringify(v)===JSON.stringify(b[i][1]));
  if (audit.sameGroups) audit.maxShift=Math.max(0,...a.map(([t],i)=>Math.abs(t-b[i][0])));
  return audit;
}

function compare(d,w,xml) {
  const discrete = new Set([...xml.matchAll(/<ScalarVariable\b[^>]*?\bname\s*=\s*"([^"]+)"[^>]*?\bisDiscrete\s*=\s*"true"/g)].map(m=>m[1]));
  assert(discrete.has("chiPlaReq.y"));
  const times = [...new Set([...d.groups,...w.groups].map(g=>g.t))].sort((a,b)=>a-b);
  let di=0, wi=0, shared=0, grid=0, clock=0;
  const knots = times.map(t=>{
    const a=sample(d.groups,di,t), b=sample(w.groups,wi,t);
    di=a.i; wi=b.i;
    const common=!a.prev&&!b.prev;
    if (common) {shared++;if(isGrid(t))grid++;if(isClock(t))clock++;}
    return {t,a,b,common};
  });
  const metrics = Object.create(null);
  for (const [i,name] of d.keys.entries()) {
    const j=w.keys.indexOf(name);
    if (name==="time" || j<0) continue;
    const held=discrete.has(name);
    let prior=0,last=0,area=0,integralD=0,integralW=0,prevD=0,prevW=0;
    const m=metrics[name]={held,gridMax:0,sharedMax:0,peak:0,at:0};
    for (const {t,a,b,common} of knots) {
      const [dl,dr]=pair(a,i,held), [wl,wr]=pair(b,j,held);
      const l=dl-wl,r=dr-wr,dt=t-last;
      const max=Math.max(Math.abs(l),Math.abs(r));
      if (common) {
        m.sharedMax=Math.max(m.sharedMax,max);
        if (isGrid(t)) m.gridMax=Math.max(m.gridMax,Math.abs(r));
      }
      if (max>m.peak) {m.peak=max;m.at=t;}
      area+=dt*(prior*l<0 ? (prior*prior+l*l)/(Math.abs(prior)+Math.abs(l)) : Math.abs(prior)+Math.abs(l))/2;
      integralD+=dt*(prevD+dl)/2;
      integralW+=dt*(prevW+wl)/2;
      prevD=dr;prevW=wr;
      prior=r;last=t;
    }
    Object.assign(m,{mae:area/duration,meanD:integralD/duration,meanW:integralW/duration});
    if (held) {
      const x=transitions(d,i), y=transitions(w,j);
      const same=d.rows[0][i]===w.rows[0][j] && x.length===y.length && x.every((e,k)=>e[1]===y[k][1]);
      m.events={desktop:x,web:y,same,maxShift:same?Math.max(0,...x.map((e,k)=>Math.abs(e[0]-y[k][0]))):null};
    }
  }
  const summary = data=>({rows:data.rows.length,counts:data.counts,columns:data.keys.length,
    extra:data.keys.filter(k=>k!=="time"&&!Object.hasOwn(metrics,k)),
    offGrid:data.groups.filter(g=>!isClock(g.t)&&!isGrid(g.t)).map(g=>g.t)});
  return {desktop:summary(d),web:summary(w),shared,grid,clock,metrics,audit:eventAudit(d,w,metrics)};
}
if (require.main===module) {
  const [, ,desktop,web,xml] = process.argv;
  console.log(JSON.stringify(compare(read(desktop),read(web),fs.readFileSync(xml,"utf8"))));
}
module.exports = {read,compare};
