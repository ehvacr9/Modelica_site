"use strict";

// The editable canvas owns all geometry. Playback only decorates a read-only
// snapshot, using actual Modelica connector names to look up port quantities.
const FlowReplay = (() => {
  const get = id => document.getElementById(id);
  const stopped = m => Math.abs(m) <= 1e-8;
  const temperature = k => (k-273.15).toFixed(1)+" °C";
  const pressure = p => (p/1000).toFixed(2)+" kPa";
  const rate = m => stopped(m) ? "停流" : Math.abs(m).toFixed(3)+" kg/s";
  const power = p => p.toFixed(0)+" W";
  const heat = q => (q/1000).toFixed(2)+" kW";
  const cooling = q => heat(-q);
  function color(k) {
    const f = Math.max(0,Math.min(1,(k-285.15)/16));
    return `rgb(${Math.round(28+200*f)},${Math.round(120-34*f)},${Math.round(213-175*f)})`;
  }

  // Select the last row at an event. Never interpolate across flow changes.
  function sample(times, time) {
    let lo = 0, hi = times.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (times[mid] <= time) lo = mid + 1;
      else hi = mid;
    }
    return Math.max(0, lo - 1);
  }

  function bindings(model, raw) {
    const parts = new Map(model.components.map(p=>[p.id,p]));
    const columns = new Map(raw.names.map((name,i)=>[name,raw.columns[i]]));
    const column = (part, field) => columns.get(part.id+"."+field);
    const degree = new Map();
    const key = end => end.id+"."+end.port;
    for (const wire of model.wires) for (const end of [wire.from,wire.to])
      degree.set(key(end),(degree.get(key(end)) || 0)+1);

    function port(end) {
      const part = parts.get(end.id);
      const name = CircuitEngine.connectorName(part.type,end.port,part);
      const read = field => column(part,field);
      const side = name.match(/^port_([ab][12]?)$/)?.[1];
      let temp = read(name+".T") || (side && read("sta_"+side+".T"));
      if (!temp && part.type==="temperatureSensor") temp = read("T");
      if (!temp && part.type==="heatRecovery" && side?.startsWith("a")) temp = read("T_in"+side[1]);
      if (!temp && part.type==="airFan" && side==="b") temp = read("heatPort.T");
      const flow = read(name+".m_flow");
      return {part, name, temp, flow, room:part.type==="mixingVolume" && read("T"), p:read(name+".p"),
        bulk:side && read("m"+side.slice(1)+"_flow"), sign:side?.startsWith("b")?-1:1};
    }
    const lines = new Map();
    model.wires.forEach(({from,to,branch},index)=>{
      const domain = CircuitEngine.connectorDomain(parts.get(from.id).type,from.port);
      // A trunk at a tee can carry more than one branch's flow.
      if (!["water","air"].includes(domain) || branch || degree.get(key(from))!==1 || degree.get(key(to))!==1) return;
      const a = port(from), b = port(to);
      const flow = a.flow || b.flow || a.bulk || b.bulk;
      if (!flow) return;
      // FluidPort.m_flow is positive INTO the component, whereas a path
      // runs from the first port out towards the second.
      const direction = a.flow ? -1 : b.flow ? 1 : a.bulk ? -a.sign : b.sign;
      const name = a.part.id+"."+a.name+" ↔ "+b.part.id+"."+b.name;
      lines.set(index,{a,b,flow,direction,domain,name,p:a.p||b.p});
    });

    const values = new Map();
    function add(part,field,format,kind,flow) {
      const series = column(part,field);
      if (series) values.set(part.id,{series,format,kind,flow,source:part.id+"."+field});
    }
    for (const part of parts.values()) {
      switch (part.type) {
        case "mixingVolume": add(part,"T",temperature,"room"); break;
        case "airFan": case "pressureFan": case "waterPump": case "presetPump":
          add(part,"P",power,"power"); break;
        case "heatRecovery": add(part,"Q1_flow",heat,"recovery"); break;
        case "coolingCoil": add(part,"Q2_flow",cooling,"cooling"); break;
        case "outside": add(part,"weaBus.TDryBul",temperature,"outdoor"); break;
        case "heatProbe": case "prescribedTemperature": add(part,"T",temperature,"probe"); break;
        case "temperatureSensor": add(part,"T",temperature,"sensor",
          column(part,"port_a.m_flow")||column(part,"m_flow")); break;
      }
    }
    // Water boundaries generally export enthalpy, not temperature. Only
    // annotate them when the connected port has an actual temperature.
    for (const {a,b,flow} of lines.values()) {
      for (const [end,peer] of [[a,b],[b,a]]) {
        const inlet = end.part.type==="waterSource";
        if ((inlet || end.part.type==="waterSink") && peer.temp && CircuitEngine.ports(end.part)
          .filter(p=>CircuitEngine.connectorDomain(end.part.type,p)==="water").length===1)
          values.set(end.part.id,{series:peer.temp,format:temperature,flow,
            kind:inlet?"cold":"warm",source:peer.part.id+"."+peer.name});
        if (end.part.type==="temperatureSensor" && values.has(end.part.id))
          values.get(end.part.id).flow ||= flow;
      }
    }
    return {lines,values};
  }

  function pipeReading(line,i) {
    const m = line.direction*line.flow[i];
    const upstream = m>=0 ? line.a : line.b, downstream = m>=0 ? line.b : line.a;
    const temp = upstream.temp || upstream.room || downstream.temp;
    return {m,k:!stopped(m) && temp ? temp[i] : null};
  }

  // Copy finished editor paths (including manual bends, branches and bridges)
  // and nodes, without carrying over editing handlers or duplicate SVG IDs.
  function snapshot(panel, scene, model, lines, values) {
    const world = document.createElement("div");
    world.className = "flow-world";
    const svg = get("wires").cloneNode(false);
    svg.removeAttribute("id");
    svg.classList.add("flow-routes");
    for (const child of get("wires").children)
      if (child.matches(".wire,.wire-junction,.wire-bridge,.wire-bridge-halo")) svg.append(child.cloneNode(false));
    world.append(svg);
    const nodes = new Map();
    for (const original of get("canvas-world").querySelectorAll(".node")) {
      const node = original.cloneNode(true), id = node.dataset.componentId;
      node.classList.remove("selected");
      node.querySelectorAll(".port-add,.port-name").forEach(el=>el.remove());
      node.querySelectorAll("button").forEach(el=>{ el.disabled = true; el.classList.remove("active"); });
      const gradient = node.querySelector("radialGradient");
      if (gradient) {
        const old = gradient.id;
        gradient.id = "flow-"+old;
        for (const path of node.querySelectorAll("path[style]"))
          path.style.fill = path.style.fill.replace("#"+old,"#"+gradient.id);
      }
      const caption = node.querySelector("small"), value = values.get(id);
      if (value) {
        caption.dataset.reading = value.kind;
        node.title = value.source;
        value.caption = caption;
      } else caption.remove();
      nodes.set(id,node);
      world.append(node);
    }
    panel.replaceChildren(world);
    const pipes = [];
    for (const path of svg.querySelectorAll("[data-wire]")) {
      const index = Number(path.dataset.wire), line = lines.get(index);
      if (!line || path.classList.contains("wire-unrouted")) continue;
      const ns = svg.namespaceURI;
      const group = document.createElementNS(ns,"g");
      group.classList.add("flow-pipe");
      const dots = document.createElementNS(ns,"path");
      dots.setAttribute("d",path.getAttribute("d"));
      dots.classList.add("flow-dots");
      path.replaceWith(group);
      group.append(path,dots);
      const length = path.getTotalLength();
      const mid = path.getPointAtLength(length/2), after = path.getPointAtLength(length/2+1);
      const arrow = document.createElementNS(ns,"path");
      arrow.setAttribute("d","M-10 -10L9 0L-10 10Z");
      arrow.classList.add("flow-arrow");
      const angle = Math.atan2(after.y-mid.y,after.x-mid.x)*180/Math.PI;
      arrow.setAttribute("transform",`translate(${mid.x} ${mid.y}) rotate(${angle})`);
      if (length>35) group.append(arrow);
      const reverse = arrow.cloneNode(false);
      reverse.setAttribute("transform",arrow.getAttribute("transform")+" rotate(180)");
      reverse.classList.add("back");
      if (length>35) group.append(reverse);
      const bridge = svg.querySelectorAll(`.wire-bridge[data-bridge="${index}"]`);
      const hint = document.createElementNS(ns,"title");
      group.prepend(hint);
      pipes.push({group,line,bridge,hint});
    }

    const xs=[], ys=[];
    for (const part of model.components) {
      xs.push(part.x+24,part.x+96);
      ys.push(part.y,part.y+72);
    }
    for (const route of scene.routes) for (const p of route||[]) { xs.push(p.x);ys.push(p.y); }
    const minX=Math.min(...xs), minY=Math.min(...ys);
    const width=Math.max(...xs)-minX, height=Math.max(...ys)-minY;
    // Reserve nearby space for changing readings before placing name-only labels.
    const order = [...model.components].sort((a,b)=>Number(values.has(b.id))-Number(values.has(a.id)));
    const context = document.createElement("canvas").getContext("2d");
    function fit(zoom) {
      if (!panel.clientWidth || !panel.clientHeight) return;
      const base = Math.min(panel.clientWidth/(width+195),panel.clientHeight/(height+150),1);
      const font = Math.max(14,Math.min(34,11/base));
      world.style.setProperty("--flow-font",font+"px");
      const placement = labelPlacement(model.components,scene.routes,scene.geometry);
      context.font = "500 "+font+"px system-ui";
      let x1=minX,x2=minX+width,y1=minY,y2=minY+height;
      for (const part of order) {
        const label = nodes.get(part.id).querySelector(".node-label");
        const w = Math.min(font*14,Math.max(context.measureText(part.id).width,
          values.has(part.id)?font*5:0))+16;
        const h = (values.has(part.id)?2.55:1.3)*font+6;
        const {dx,dy,box:[l,t,r,b]}=placement.component(part,w,h);
        Object.assign(label.style,{left:(60+dx)+"px",top:dy+"px",width:w+"px"});
        x1=Math.min(x1,l);x2=Math.max(x2,r);y1=Math.min(y1,t);y2=Math.max(y2,b);
      }
      const scale = zoom*Math.min((panel.clientWidth-20)/(x2-x1),(panel.clientHeight-20)/(y2-y1),1);
      const w=Math.max(panel.clientWidth,(x2-x1)*scale+20), h=Math.max(panel.clientHeight,(y2-y1)*scale+20);
      world.style.width=w+"px";
      world.style.height=h+"px";
      layer.style.transform = `translate(${(w-(x1+x2)*scale)/2}px,${(h-(y1+y2)*scale)/2}px) scale(${scale})`;
    }
    const layer = document.createElement("div");
    layer.className = "flow-layer";
    layer.append(...world.childNodes);
    world.append(layer);
    return {fit,pipes};
  }

  function mount(model, raw, controller) {
    if (model.tutorial && model.tutorial!=="SpaceCooling.System3") return null;
    const {lines,values} = bindings(model,raw);
    const t = raw.columns[raw.timeIndex], first = t[0], duration = t.at(-1)-first;
    if (!lines.size || !(duration>0)) return null;
    const find = kind => [...values.values()].find(v=>v.kind===kind);
    const room = find("room"), coil = find("cooling");
    const trace = room || coil || find("power");
    const paths = [...lines.values()];
    const fanIn = l=>[l.a,l.b].some(e=>e.part.type==="airFan" && e.name==="port_a");
    const air = paths.find(fanIn) || paths.find(l=>l.domain==="air");
    const water = paths.find(l=>[l.a,l.b].some(e=>e.part.type==="coolingCoil" && e.name==="port_a1")) ||
      paths.find(l=>l.domain==="water");
    const series = trace?.series || paths[0].flow;
    const traceTitle = trace ? trace.source : paths[0].name+" 流率";
    const panel = get("flow-replay"), speed = get("replay-speed"), previousSpeed = speed.value;
    const mode = get("flow-mode"), curve = get("curve-mode"), title = get("plot-title");
    const x = time => (time - first) / duration * 1000;
    let peak = 0, min = Infinity, max = -Infinity;
    for (let i = 0; i < t.length; i++) {
      if (coil && coil.series[i] < coil.series[peak]) peak = i;
      min = Math.min(min, series[i]);
      max = Math.max(max, series[i]);
    }
    const y = k => 45 - 38 * (k-min) / (max-min || 1);
    const points = Array.from(t,(time,i)=>x(time).toFixed(2)+","+y(series[i]).toFixed(2)).join(" ");
    const active = Array.from(t, (time,i) => water && !stopped(water.flow[i]) && i+1<t.length ?
      "M"+x(time)+" 53H"+x(t[i+1]) : "").join("");
    panel.innerHTML = `
      <div class="flow-meta"><strong></strong><span id="flow-state"></span>
        <div class="flow-scale">12 °C <i></i> 28 °C</div>
        <div class="flow-zoom"><button type="button" id="flow-out" aria-label="縮小動態畫布">−</button>
          <button type="button" id="flow-fit">全圖</button>
          <button type="button" id="flow-in" aria-label="放大動態畫布">＋</button>
          <button type="button" id="flow-expand" aria-pressed="false">展開</button></div>
      </div>
      <div class="flow-scroll" tabindex="0" aria-label="建模畫布重播，放大後可捲動"></div>
      <div class="flow-key"><span data-reading="air"></span><span data-reading="airP"></span>
        <span data-reading="water"></span><span data-reading="waterP"></span>
        <span class="flow-guide">虛線為停流 · 指向管線查看讀值</span></div>
      <div class="flow-timebar">
        <button type="button" id="flow-play">▶ 播放</button><output id="flow-clock"></output>
        <span class="flow-speed"></span><button type="button" id="flow-peak">冷卻峰值</button>
      </div>
      <div class="flow-scrub">
        <svg viewBox="0 0 1000 58" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 48 L${points} L1000 48Z" fill="#eaf3fc"/>
          <polyline points="${points}" fill="none" stroke="#2767ab" stroke-width="2"/>
          <path d="${active}" stroke-width="5" stroke="#0d9887"/>
          <path id="flow-cursor" d="M0 0V58" stroke="#153953" stroke-width="2"/>
        </svg>
        <input type="range" id="flow-seek" min="0" max="10000" aria-label="動態畫布重播進度">
      </div>
      <div class="flow-ticks"><span>0 h</span><span class="flow-traces"><b></b>　<span></span></span><span>${+(duration/3600).toFixed(2)} h</span></div>`;
    const play = get("flow-play"), seek = get("flow-seek"), clock = get("flow-clock");
    const cursor = get("flow-cursor"), state = get("flow-state"), speedLabel = panel.querySelector(".flow-speed");

    const drawing = panel.querySelector(".flow-scroll");
    panel.querySelector(".flow-meta strong").textContent = model.tutorial || "模型重播";
    panel.querySelector(".flow-traces b").textContent = room ? "室溫曲線" : traceTitle;
    panel.querySelector(".flow-traces span").textContent = water ? "水路流動時段" : "";
    const summary = Object.fromEntries([...panel.querySelectorAll("[data-reading]")].map(el=>[el.dataset.reading,el]));
    const airTitle = air && fanIn(air) ? "送風" : "空氣";
    const waterTitle = water && [water.a,water.b].some(e=>e.part.type==="coolingCoil") ? "冰水" : "水路";
    let previousIndex = -1, playing = false, scene, view, zoom = 1;
    function sync() {
      if (panel.hidden) return;
      const latest = controller.canvas();
      if (scene===latest) return;
      scene = latest;
      view = snapshot(drawing,scene,model,lines,values);
      view.fit(zoom);
      if (previousIndex>=0) paint(previousIndex);
    }
    const observer = new ResizeObserver(()=>view?.fit(zoom));
    observer.observe(drawing);
    function magnify(next) {
      const ratio = next/zoom;
      const {scrollLeft,scrollTop,clientWidth,clientHeight} = drawing;
      zoom = next;
      view.fit(zoom);
      drawing.scrollLeft = (scrollLeft+clientWidth/2)*ratio-clientWidth/2;
      drawing.scrollTop = (scrollTop+clientHeight/2)*ratio-clientHeight/2;
      get("flow-out").disabled = zoom<=1;
      get("flow-in").disabled = zoom>=4;
    }
    get("flow-out").disabled = true;
    get("flow-in").onclick = ()=>magnify(Math.min(4,zoom*1.5));
    get("flow-out").onclick = ()=>magnify(Math.max(1,zoom/1.5));
    get("flow-fit").onclick = ()=>magnify(1);
    const expand = get("flow-expand");
    function enlarge(on) {
      get("plotting").classList.toggle("flow-expanded",on);
      expand.textContent = on ? "還原" : "展開";
      expand.setAttribute("aria-pressed",String(on));
    }
    expand.onclick = ()=>enlarge(expand.getAttribute("aria-pressed")!=="true");
    function escape(event) {
      if (event.key==="Escape") enlarge(false);
    }
    document.addEventListener("keydown",escape);

    function paint(i) {
      if (water) {
        const running = !stopped(water.flow[i]);
        state.textContent = waterTitle + (running ? "流動" : "停流");
        state.classList.toggle("active",running);
      } else state.hidden = true;
      for (const [kind,line,name] of [["air",air,airTitle],["water",water,waterTitle]]) {
        if (!line) continue;
        summary[kind].textContent = name+" "+rate(line.flow[i]);
        if (line.p) summary[kind+"P"].textContent = pressure(line.p[i]);
        summary[kind].title = summary[kind+"P"].title = line.name;
      }
      for (const {series,format,flow,caption} of values.values()) {
        const text = flow && stopped(flow[i]) ? "停流" : format(series[i]);
        if (caption && caption.textContent!==text) caption.textContent=text;
      }
      for (const {group,line,bridge,hint} of view.pipes) {
        const {m,k} = pipeReading(line,i);
        const stroke = stopped(m) ? "#9baabd" : k===null ? "#566b80" : color(k);
        group.classList.toggle("stopped",stopped(m));
        group.classList.toggle("reverse",m<0);
        group.style.color = stroke;
        for (const el of bridge) el.style.stroke = stroke;
        hint.textContent = [line.name,rate(m),k!==null && temperature(k),line.p && pressure(line.p[i])].filter(Boolean).join(" · ");
      }
    }
    function update(time, isPlaying) {
      if (panel.hidden) return;
      if (playing !== isPlaying) {
        playing = isPlaying;
        panel.classList.toggle("running", playing);
        play.textContent = playing ? "Ⅱ 暫停" : "▶ 播放";
      }
      const i = sample(t,time);
      if (i !== previousIndex) { paint(i); previousIndex = i; }
      const seconds = Math.floor(time-first);
      const formatted = [Math.floor(seconds/3600), Math.floor(seconds/60)%60, seconds%60]
        .map(n=>String(n).padStart(2,"0")).join(":");
      clock.textContent = formatted;
      seek.value = String(Math.round(x(time)*10));
      seek.setAttribute("aria-valuetext", formatted);
      cursor.setAttribute("transform","translate("+x(time)+" 0)");
      speedLabel.textContent = speed.value + " 倍";
    }
    function show(on) {
      panel.hidden = !on;
      if (on) sync();
      else enlarge(false);
      get("plotting").classList.toggle("flow-open",on);
      title.textContent = on ? "模型動態畫布" : "繪圖區";
      mode.setAttribute("aria-pressed",String(on));
      curve.setAttribute("aria-pressed",String(!on));
      controller.refresh();
    }
    play.onclick = () => get(playing ? "replay-pause" : "replay-play").click();
    seek.oninput = () => controller.seek(first+duration*Number(seek.value)/10000);
    get("flow-peak").hidden = !coil || coil.series[peak] >= 0;
    get("flow-peak").onclick = () => { controller.pause(); controller.seek(t[peak]); };
    mode.onclick = () => show(true);
    curve.onclick = () => show(false);
    get("flow-modes").hidden = false;
    if (previousSpeed === "1") speed.value = "1000";
    return {update, show, sync, dispose() {
      document.removeEventListener("keydown",escape);
      enlarge(false);
      observer.disconnect();
      panel.hidden = true;
      panel.classList.remove("running");
      panel.replaceChildren();
      get("plotting").classList.remove("flow-open");
      mode.onclick = curve.onclick = null;
      get("flow-modes").hidden = true;
      title.textContent = "繪圖區";
      if (previousSpeed === "1" && speed.value === "1000") speed.value = previousSpeed;
    }};
  }
  return {mount};
})();
