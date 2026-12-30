"use strict";

// A read-only process view for the validated SpaceCooling.System3 circuit.
// Positions can change in the editor. A different circuit needs a different map.
const FlowReplay = (() => {
  const key = "SpaceCooling.System3";
  const stopped = m => Math.abs(m) <= 1e-8;
  function compatible(model) {
    if (model.tutorial !== key) return false;
    const reference = CircuitEngine.createTutorial(key);
    const signature = data => {
      const point = p => p.id + "." + p.port;
      return JSON.stringify([
        data.components.map(p => p.id + ":" + p.type).sort(),
        data.wires.map(w => [point(w.from), point(w.to)].sort().join("/")).sort()
      ]);
    };
    return signature(model) === signature(reference);
  }

  // Choose the last sample at a duplicate event time. Do not interpolate
  // through a valve transition or between a stopped and a flowing sample.
  function sample(times, time) {
    let lo = 0, hi = times.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (times[mid] <= time) lo = mid + 1;
      else hi = mid;
    }
    return Math.max(0, lo - 1);
  }

  const fields = {
    room:"vol.T", outdoor:"TOut.T", inlet:"senTemHXOut.T", supply:"senTemSupAir.T",
    returnAir:"hex.T_in2", fanTemp:"fan.heatPort.T", air:"fan.m_flow",
    intake:"hex.port_a1.m_flow", exhaust:"hex.port_a2.m_flow",
    water:"cooCoi.port_a1.m_flow", cold:"cooCoi.sta_a1.T", warm:"cooCoi.sta_b1.T",
    airP:"fan.port_a.p", outletP:"fan.port_b.p", waterP:"cooCoi.port_a1.p",
    power:"fan.P", cooling:"cooCoi.Q2_flow", recovery:"hex.Q1_flow"
  };
  const descriptions = {
    outdoor:"室外乾球溫度", room:"房間空氣溫度", inlet:"熱回收器出口空氣溫度",
    supply:"盤管出口、風機入口空氣溫度", airP:"風機入口絕對壓力", outletP:"風機出口絕對壓力",
    waterP:"盤管冰水入口絕對壓力", cold:"盤管冰水入口溫度", warm:"盤管冰水出口溫度",
    air:"風機質量流率", water:"冰水質量流率", returnAir:"回風溫度", power:"風機耗電功率",
    cooling:"空氣側移除的熱量率，冷卻為正", recovery:"新風側熱交換率，正值表示新風吸熱"
  };
  // Paths point in the positive reference direction of the named mass flow.
  const pipes = [
    ["intake","outdoor","M88 188H232",160,188,1],
    ["intake","inlet","M292 188H448",370,188,1],
    ["air","supply","M512 188H658",584,188,1],
    ["air","fanTemp","M722 188H857",788,188,1],
    ["exhaust","returnAir","M890 150V58Q890 42 874 42H278Q262 42 262 58V151",568,42,-1],
    ["exhaust",null,"M232 165H129Q113 165 113 149V58Q113 42 97 42H30",113,102,0],
    ["water","cold","M766 359H522Q506 359 506 343V219",640,359,-1],
    ["water","warm","M454 219V343Q454 359 438 359H194",322,359,-1]
  ];
  const icons = {
    outdoor:'<circle cx="-10" cy="-8" r="10" fill="#f8bd51" stroke="none"/><path d="M-12 12a8 8 0 0 1-1-16 12 12 0 0 1 23 2 7 7 0 0 1 1 14Z" fill="#ebf4fd"/>',
    recovery:'<path d="M0-22 22 0 0 22-22 0Z" fill="#e9f4fb"/><path d="M-15-3H6l-5-5M15 4H-6l5 5"/>',
    coil:'<path d="M-16-17H9a6 6 0 0 1 0 12H-9a6 6 0 0 0 0 12H9a6 6 0 0 1 0 12H-16" stroke="#1877c7" stroke-width="4"/>',
    fan:'<g id="flow-rotor">'+[0,120,240].map(r=>'<path transform="rotate('+r+')" d="M0 0Q-17-9-9-20Q7-26 0 0Z" fill="#3288ba" stroke="none"/>').join("")+'<circle r="4" fill="#134b79"/></g>',
    room:'<path d="M-20-2 0-19 20-2M-15-5V16H15V-5M-5 16V2H5V16" fill="#edf5fa"/>',
    water:'<path d="M0-17Q-12-2-12 4a12 12 0 0 0 24 0Q12-2 0-17Z" fill="#daefff" stroke="#1877c7"/><path d="M-6 4q0 5 5 6" stroke="#1877c7"/>'
  };
  function device(kind,x,y,title,id,round=false) {
    return `<g transform="translate(${x} ${y})">
      <g fill="none" stroke="#204866" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.6">
        <rect x="-32" y="-32" width="64" height="64" rx="${round?32:13}" fill="white" stroke="#9eb4c6" stroke-width="1.8"/>
        ${icons[kind]}
      </g><text y="${kind==='coil'?-73:-48}" class="flow-title">${title}</text>
      <text y="${kind==='coil'?-48:60}" class="flow-reading" data-reading="${id}"></text>
    </g>`;
  }
  function diagram(compact) {
    const layout = compact ? [
      ["M92 126H218",155,126,1], ["M250 158V333",250,253,2],
      ["M282 365H408",345,365,1], ["M440 333V158",440,251,0],
      ["M408 126H282",345,126,-1], ["M250 94V56Q250 40 234 40H30",140,40,-1],
      ["M60 534V381Q60 365 76 365H218",60,448,0],
      ["M250 397V550Q250 566 266 566H408",323,566,1]
    ] : pipes.map(p=>p.slice(2));
    return `<svg viewBox="0 0 ${compact ? '500 654' : '960 447'}" role="img" aria-label="新風經熱回收器、冷卻盤管、風機送入房間，回風經熱回收器排出，下方是冰水迴路">
      ${layout.map(([d,x,y,dir])=>`<g class="flow-pipe">
        <path d="${d}" class="flow-line"/><path d="${d}" class="flow-dots"/>
        <g transform="translate(${x} ${y}) rotate(${(dir-1)*90})"><path class="flow-arrow" d="M-6-7 5 0-6 7"/></g>
      </g>`).join("")}
      <text x="64" y="26">排風</text>
      ${compact ? `
      <text x="345" y="107" data-reading="returnAir"></text>
      <text x="123" y="302" class="flow-section" data-reading="air"></text>
      ${device("outdoor",60,126,"室外","outdoor",true)}
      ${device("recovery",250,126,"熱回收器","recovery")}
      ${device("coil",250,365,"盤管冷量","cooling")}
      ${device("fan",440,365,"送風機","power",true)}
      ${device("room",440,126,"房間","room")}
      <text x="194" y="251" data-reading="inlet"></text>
      <text x="345" y="346" data-reading="supply"></text>
      <text x="345" y="394" data-reading="airP"></text>
      <text x="372" y="235" data-reading="outletP"></text>
      ${device("water",440,566,"冰水回水","warm",true)}
      ${device("water",60,566,"冰水供水","cold",true)}
      <text x="134" y="429" data-reading="waterP"></text>
      <text x="250" y="620" class="flow-section" data-reading="water"></text>` : `
      <text x="568" y="26" data-reading="returnAir"></text>
      <text x="737" y="91" class="flow-section" data-reading="air"></text>
      ${device("outdoor",56,188,"室外","outdoor",true)}
      ${device("recovery",262,188,"熱回收器","recovery")}
      ${device("coil",480,188,"盤管冷量","cooling")}
      ${device("fan",690,188,"送風機","power",true)}
      ${device("room",889,188,"房間","room")}
      <text x="368" y="169" data-reading="inlet"></text>
      <text x="586" y="169" data-reading="supply"></text>
      <text x="586" y="218" data-reading="airP"></text>
      <text x="790" y="218" data-reading="outletP"></text>
      ${device("water",162,359,"冰水回水","warm",true)}
      ${device("water",798,359,"冰水供水","cold",true)}
      <text x="630" y="337" data-reading="waterP"></text>
      <text x="480" y="410" class="flow-section" data-reading="water"></text>`}
    </svg>`;
  }
  function mount(model, raw, controller) {
    if (!compatible(model)) return null;
    const t = raw.columns[raw.timeIndex], first = t[0], duration = t.at(-1) - first;
    const data = {};
    for (const [id,name] of Object.entries(fields)) {
      const series = raw.columns[raw.names.indexOf(name)];
      if (!series || series.length !== t.length || !series.every(Number.isFinite)) return null;
      data[id] = series;
    }
    if (!(duration > 0)) return null;
    const get = id => document.getElementById(id);
    const panel = get("flow-replay"), speed = get("replay-speed"), previousSpeed = speed.value;
    const mode = get("flow-mode"), curve = get("curve-mode"), title = get("plot-title");
    const x = time => (time - first) / duration * 1000;
    let peak = 0, min = Infinity, max = -Infinity;
    for (let i = 0; i < t.length; i++) {
      if (data.cooling[i] < data.cooling[peak]) peak = i;
      min = Math.min(min, data.room[i]);
      max = Math.max(max, data.room[i]);
    }
    const y = k => 45 - 38 * (k-min) / (max-min || 1);
    const points = Array.from(t,(time,i)=>x(time).toFixed(2)+","+y(data.room[i]).toFixed(2)).join(" ");
    const active = Array.from(t, (time,i) => !stopped(data.water[i]) && i+1<t.length ?
      "M"+x(time)+" 53H"+x(t[i+1]) : "").join("");
    panel.innerHTML = `
      <div class="flow-meta"><strong>SpaceCooling.System3</strong><span id="flow-state"></span>
        <div class="flow-scale">12 °C <i></i> 28 °C</div></div>
      <div class="flow-scroll"></div>
      <div class="flow-key"><span>灰色虛線為停流</span><span>深灰實線為無溫度資料的排風</span><span>壓力為絕對壓力</span></div>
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
      <div class="flow-ticks"><span>0 h</span><span class="flow-traces">室溫曲線　<span>冰水流動時段</span></span><span>${+(duration/3600).toFixed(2)} h</span></div>`;
    const play = get("flow-play"), seek = get("flow-seek"), clock = get("flow-clock");
    const cursor = get("flow-cursor"), state = get("flow-state"), speedLabel = panel.querySelector(".flow-speed");
    const drawing = panel.querySelector(".flow-scroll");
    let compact, readings, segments, rotor;
    function resize(width) {
      if (compact === (width < 625)) return;
      compact = width < 625;
      drawing.innerHTML = diagram(compact);
      readings = [...drawing.querySelectorAll("[data-reading]")].map(el=>{
        const id = el.dataset.reading;
        const hint = document.createElementNS("http://www.w3.org/2000/svg","title");
        hint.textContent = descriptions[id]+" · "+fields[id];
        const group = document.createElementNS("http://www.w3.org/2000/svg","g");
        el.replaceWith(group);
        group.append(hint,el);
        return {id,el};
      });
      segments = drawing.querySelectorAll(".flow-pipe");
      rotor = get("flow-rotor");
      if (previousIndex >= 0) paint(previousIndex);
    }
    const label = (k,unit,n=1) => k.toFixed(n)+" "+unit;
    const temperature = k => label(k-273.15,"°C");
    const rate = m => stopped(m) ? "停流" : label(Math.abs(m),"kg/s",3);
    const color = k => {
      const f = Math.max(0,Math.min(1,(k-285.15)/16));
      return `rgb(${Math.round(28+200*f)},${Math.round(120-34*f)},${Math.round(213-175*f)})`;
    };
    let previousIndex = -1, playing = false;
    resize(window.innerWidth);
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width) resize(entry.contentRect.width);
    });
    observer.observe(panel);
    function paint(i) {
      const v = id => data[id][i];
      const running = !stopped(v("water"));
      state.textContent = running ? "冰水流動" : "冰水停流";
      state.classList.toggle("active", running);
      const values = {
        air:"送風  "+rate(v("air")), water:"冰水  "+rate(v("water")),
        returnAir:"回風  "+(stopped(v("exhaust")) ? "停流" : temperature(v("returnAir"))),
        outdoor:temperature(v("outdoor")), room:temperature(v("room")),
        inlet:stopped(v("intake")) ? "停流" : temperature(v("inlet")),
        supply:stopped(v("air")) ? "停流" : temperature(v("supply")),
        cold:running ? temperature(v("cold")) : "停流", warm:running ? temperature(v("warm")) : "停流",
        recovery:label(v("recovery")/1000,"kW",2),
        cooling:label(-v("cooling")/1000,"kW",2),
        power:label(v("power"),"W",0)
      };
      for (const id of ["airP","outletP","waterP"]) values[id] = label(v(id)/1000,"kPa",2);
      for (const {id,el} of readings) if (el.textContent !== values[id]) el.textContent = values[id];
      segments.forEach((el,j)=>{
        const [flow,temp] = pipes[j], m = v(flow);
        el.classList.toggle("stopped",stopped(m));
        el.classList.toggle("reverse",m < 0);
        el.style.color = temp ? color(v(temp)) : "#627687";
      });
      panel.classList.toggle("fan-off",stopped(v("air")));
      rotor.classList.toggle("reverse",v("air")<0);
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
      get("plotting").classList.toggle("flow-open",on);
      title.textContent = on ? "空調動態畫布" : "繪圖區";
      mode.setAttribute("aria-pressed",String(on));
      curve.setAttribute("aria-pressed",String(!on));
      controller.refresh();
    }
    play.onclick = () => get(playing ? "replay-pause" : "replay-play").click();
    seek.oninput = () => controller.seek(first+duration*Number(seek.value)/10000);
    get("flow-peak").disabled = data.cooling[peak] >= 0;
    get("flow-peak").onclick = () => { controller.pause(); controller.seek(t[peak]); };
    mode.onclick = () => show(true);
    curve.onclick = () => show(false);
    get("flow-modes").hidden = false;
    if (previousSpeed === "1") speed.value = "1000";
    return {update, show, dispose() {
      observer.disconnect();
      panel.hidden = true;
      panel.classList.remove("running","fan-off");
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
