"use strict";

// A display-only projection. Never replace a solver column, change a sample
// or forward a reconstructed value to the Modelica generator.
const ResultView = (() => {
  const zeroFlow = 1e-8; // kg/s, display threshold only
  function prepare(raw, model) {
    const names = raw.names.slice(), columns = raw.columns.slice();
    const index = new Map(names.map((name, i) => [name, i]));
    const sources = new Map(), stopped = new Map(), units = new Map();
    const parts = new Map(model.components.map(p => [p.id, p]));
    const steps = new Set(model.components.filter(p => p.type === "schedule").map(p => p.id + ".y[1]"));
    const n = columns[raw.timeIndex].length;
    const layout = resultLayouts[model.tutorial];
    const template = layout && CircuitEngine.createTutorial(model.tutorial);
    const verified = template && model.wires.length === template.wires.length &&
      model.components.length === template.components.length &&
      CircuitEngine.generate(model,false) === CircuitEngine.generate(template,false);
    let parameters;
    function add(name, values, source, unit) {
      if (unit) units.set(name, unit);
      if (index.has(name)) return;
      sources.set(name, source);
      index.set(name, names.length);
      names.push(name);
      columns.push(values);
    }

    // Only recover constant outputs with a directly connected, known input.
    // Preserve the original parameter expression (including user edits).
    const endpoint = end => {
      const part = parts.get(end.id);
      return {part, port:CircuitEngine.connectorName(part.type, end.port, part)};
    };
    for (const wire of model.wires) {
      let a = endpoint(wire.from), b = endpoint(wire.to);
      if (b.part.type === "schedule") [a,b] = [b,a];
      if (a.part.type === "schedule" && a.port === "y[1]") {
        steps.add(b.part.id + "." + b.port);
        if (b.part.type === "heatInput" && b.port === "Q_flow") steps.add(b.part.id + ".port.Q_flow");
      }
      if (b.port === "y") [a,b] = [b,a];
      if (a.port !== "y" || !["constant","realConstant"].includes(a.part.type)) continue;
      const pump = ["waterPump","presetPump"].includes(b.part.type) && b.port === "m_flow_in";
      const pid = b.part.type === "pid" && b.port === "u_s";
      const switched = b.part.type==="realSelect" && ["u1","u3"].includes(b.port);
      if (!pump && !pid && !switched) continue;
      const y = a.part.id + ".y", u = b.part.id + "." + b.port;
      const setting = a.part.type === "constant" ? a.part.k ?? 1 : a.part.value;
      if (!pump) parameters ??= CircuitEngine.parameterResults(model);
      const unit = pump ? "kg/s" : parameters.get(setting)?.unit || "";
      let values = columns[index.get(y)] || columns[index.get(u)];
      if (!values) {
        const value = CircuitEngine.evaluateParameter(model, setting);
        if (!Number.isFinite(value)) continue;
        values = Array(n).fill(value);
      }
      add(y, values, "常數設定 " + a.part.id + ".k", unit);
      add(u, values, "直接連線 " + y, unit);
      if (pid) add(b.part.id + ".controlError.u1", values, "控制器別名 " + u, unit);
    }

    // Buildings 14.0.0: the unfiltered steady pump imposes a constant flow
    // in this exact water circuit. Check the entire generated model, not
    // just the example ID, before expanding the compiler-eliminated fields.
    if (verified && model.tutorial === "SimpleHouse.SimpleHouse4" && index.has("pum.m_flow_in")) {
      const positive = columns[index.get("pum.m_flow_in")], negative = positive.map(v => -v);
      const flow = (name, sign = 1) => add(name, sign === 1 ? positive : negative,
        "已驗證固定流率 " + (sign === 1 ? "" : "−") + "pum.m_flow_in", "kg/s");
      for (const part of ["pum","rad","heaWat","heaWat.preDro"]) {
        flow(part + ".m_flow");
        flow(part + ".port_a.m_flow");
        flow(part + ".port_b.m_flow", -1);
      }
      flow("pum.m_flow_actual");
      for (const vol of ["heaWat.vol", ...Array.from({length:5}, (_,i) => "rad.vol[" + (i+1) + "]")]) {
        flow(vol + ".ports[1].m_flow");
        flow(vol + ".ports[2].m_flow", -1);
      }
    }
    for (const [name,i] of index) {
      const match = /^(.+)\.sta_([ab])([12]?)\.T$/.exec(name);
      // YorkCalc derives range and approach from stream temperatures.
      // The measured outlet TLvg remains a valid volume state when stopped.
      const tower = /^(.+)\.(?:TRan|TAppAct)$/.exec(name);
      if (!match && !(tower && ["testTower","yorkTower"].includes(parts.get(tower[1])?.type))) continue;
      const [,base,side,circuit] = match || [name,tower[1],"a",""];
      const port = base + ".port_" + side + circuit + ".m_flow";
      const rate = index.has(port) ? port : base + ".m" + circuit + "_flow";
      if (!index.has(rate)) {
        sources.set(name,"無對應流率，保留原始端口溫度");
        continue;
      }
      const mask = columns[index.get(rate)].map(v => Math.abs(v) <= zeroFlow);
      if (mask.some(Boolean)) stopped.set(i, {mask,rate});
    }
    for (const part of parts.values()) {
      const name = part.id + ".rho";
      if (part.type === "damper" && index.has(name)) {
        sources.set(name, "網頁原始值，桌面版使用 " + name + "_default 別名");
        units.set(name,"kg/m³");
      }
    }
    // Only apply a reference order to the model it was verified against.
    // Retain web-only fields in the workspace and the original CSV.
    let order = names.map((_,i) => i);
    if (verified && names.length === layout.count + layout.excluded.length &&
        layout.insert.every(([,name]) => index.has(name)) && layout.excluded.every(name => index.has(name))) {
      const omit = new Set([...layout.excluded,...layout.insert.map(([,name]) => name)]);
      order = order.filter(i => !omit.has(names[i]));
      for (const [position,name] of layout.insert) order.splice(position,0,index.get(name));
    }
    return {names,columns,timeIndex:raw.timeIndex,sources,units,stopped,steps,order,original:raw};
  }
  function comparisonCsv({order,names,columns,timeIndex}) {
    const rows = [order.map(i => '"' + names[i].replaceAll('"','""') + '"').join(",")];
    const selected = order.map(i => columns[i]);
    for (let j=0; j<columns[timeIndex].length; j++)
      rows.push(selected.map(values => values[j]).join(","));
    return rows.join("\r\n") + "\r\n";
  }
  // Compare raw shared variables only. Group duplicate event samples without
  // rounding timestamps or interpolating across a discontinuity.
  function timeline(view) {
    const groups = [];
    view.columns[view.timeIndex].forEach((time,i) => {
      const last = groups.at(-1);
      if (last && time < last.time) throw Error("CSV 時間順序錯誤");
      if (last?.time === time) last.end = i;
      else groups.push({time,start:i,end:i});
    });
    return groups;
  }
  function matchedEvents(a,b,x,y) {
    const jumps = (groups,v) => groups.filter(g => v[g.start] !== v[g.end]);
    const left = jumps(a,x), right = jumps(b,y);
    const pairs = [];
    for (const l of left) {
      const candidates = right.filter(r => Math.abs(l.time-r.time) <= 0.001);
      if (candidates.length !== 1) continue;
      const r = candidates[0];
      if (left.some(other => other !== l && Math.abs(other.time-r.time) <= 0.001)) continue;
      if (x[l.start] === y[r.start] && x[l.end] === y[r.end]) pairs.push([l,r]);
    }
    return {pairs,unmatched:left.length + right.length - 2*pairs.length};
  }
  function compare(web, desktop) {
    const a = timeline(web), b = timeline(desktop);
    const common = [];
    for (let i=0,j=0; i<a.length && j<b.length;) {
      const dt = a[i].time-b[j].time;
      if (Math.abs(dt) <= 1e-7) common.push([a[i++],b[j++]]);
      else if (dt < 0) i++;
      else j++;
    }
    if (!common.length) throw Error("找不到共同時間點");
    const ids = new Map(desktop.original.names.map((name,i) => [name,i]));
    const rows = [];
    web.original.names.forEach((name,i) => {
      const j = ids.get(name);
      if (j === undefined || i === web.timeIndex) return;
      const x = web.columns[i], y = desktop.columns[j];
      const mx = web.stopped.get(i)?.mask, my = desktop.stopped.get(j)?.mask;
      const row = {name,count:0,skipped:0,flowMismatch:0,rawMax:0,max:null,offset:0,unmatched:0};
      const measure = (u,v) => {
        if (mx?.[u] || my?.[v]) {
          row.skipped++;
          if (!!mx?.[u] !== !!my?.[v]) row.flowMismatch++;
          return;
        }
        row.count++;
        row.max = Math.max(row.max,Math.abs(x[u]-y[v]));
      };
      const aligned = new Set();
      if (web.steps.has(name)) {
        const {pairs,unmatched} = matchedEvents(a,b,x,y);
        row.unmatched = unmatched;
        for (const [l,r] of pairs) {
          row.offset = Math.max(row.offset, Math.abs(l.time-r.time));
          measure(l.start,r.start);
          measure(l.end,r.end);
          aligned.add(l);
          aligned.add(r);
        }
      }
      for (const [l,r] of common) {
        row.rawMax = Math.max(row.rawMax,Math.abs(x[l.end]-y[r.end]));
        // Only align the event itself, never an adjacent regular sample.
        if (aligned.has(l) || aligned.has(r)) continue;
        measure(l.end,r.end);
      }
      rows.push(row);
    });
    if (!rows.length) throw Error("找不到共同變數");
    return {rows,points:common.length,webOnly:web.original.names.length-1-rows.length,
      desktopOnly:desktop.original.names.length-1-rows.length};
  }
  return {prepare,zeroFlow,comparisonCsv,compare};
})();
