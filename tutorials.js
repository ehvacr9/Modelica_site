const TutorialView = (() => {
  const labels = {
    Q_flow_nominal:"散熱器額定熱流率（W）", TRadSup_nominal:"散熱器供水溫度（K）",
    TRadRet_nominal:"散熱器回水溫度（K）", mRad_flow_nominal:"散熱器額定流率（kg/s）",
    TBoiSup_nominal:"鍋爐供水溫度（K）", TBoiRet_min:"鍋爐最低回水溫度（K）",
    mBoi_flow_nominal:"鍋爐額定流率（kg/s）", mRadVal_flow_nominal:"散熱器閥額定流率（kg/s）",
    AWall:"牆面積（m²）", dWall:"牆厚（m）", kWall:"牆體熱傳導係數（W/(m·K)）",
    rhoWall:"牆體密度（kg/m³）", cpWall:"牆體比熱（J/(kg·K)）", AWin:"窗戶面積（m²）",
    VZone:"室內體積（m³）", mAir_flow_nominal:"額定空氣流率（kg/s）", hWall:"牆面對流熱傳係數（W/(m²·K)）",
    QHea_flow_nominal:"額定供暖功率（W）", mWat_flow_nominal:"額定水流率（kg/s）", dpAir_nominal:"額定空氣壓差（Pa）"
  };
  const path = key => "Buildings.Examples.Tutorial." + key;
  function svg(tag, attrs, text) {
    const el = document.createElementNS("http://www.w3.org/2000/svg",tag);
    for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
    if (text) el.textContent = text;
    return el;
  }
  function draw(key) {
    const sample = key === "SpaceCooling.System1" ? system1Model() :
      key === "SpaceCooling.System2" ? system2Model() : CircuitEngine.createTutorial(key);
    const {components, wires} = exampleLayout(sample);
    const parts = new Map(components.map(p => [p.id,p]));
    const router = WireRouter.create(components, wires);
    const routes = wires.map((_,i) => router.route(i));
    const geometry = WireRouter.crossings(wires, routes);
    const labels = labelPlacement(components, routes, geometry);
    const root = svg("svg", {class:"tutorial-diagram", role:"img", "aria-label":key + " 連線圖"});
    const xs = [], ys = [];
    const domains = wires.map(({from}) => "wire-domain-" +
      CircuitEngine.connectorDomain(parts.get(from.id).type, from.port));
    routes.forEach((route,i) => {
      for (const p of route) { xs.push(p.x); ys.push(p.y); }
      const line = svg("path",{class:domains[i], d:wirePathData(geometry,route,i),
        fill:"none", stroke:"var(--wire-color, #637fa1)", "stroke-width":4});
      const {from,to} = wires[i];
      line.append(svg("title",{},from.id+"."+from.port+" ↔ "+to.id+"."+to.port));
      root.append(line);
    });
    for (const {x,y,wire} of geometry.junctions)
      root.append(svg("circle",{cx:x,cy:y,r:6,class:domains[wire],fill:"var(--wire-color)"}));
    for (const part of components) {
      const {id,type,x,y,rotation} = part;
      const g = svg("g",{});
      const icon = symbol(type,rotation);
      for (const [k,v] of Object.entries({x,y,width:120,height:72})) icon.setAttribute(k,v);
      const width = Math.min(168,id.length*11);
      const {box:[l,t,r,b]} = labels.component(part,width+14,28);
      const label = svg("text",{x:(l+r)/2,y:(t+b)/2,class:"tutorial-label",
        textLength:width,lengthAdjust:"spacingAndGlyphs"},id);
      g.append(svg("title",{},id + " · " + type),icon,label);
      root.append(g);
      xs.push(x+24,x+96,l,r);
      ys.push(y,y+72,t,b);
    }
    const left = Math.min(...xs)-16, top = Math.min(...ys)-16;
    root.setAttribute("viewBox",[left,top,Math.max(...xs)-left+16,Math.max(...ys)-top+16].join(" "));
    const preview = document.createElement("div");
    preview.className = "diagram-scroll";
    preview.append(root);
    const toggle = document.createElement("button");
    toggle.className = "button diagram-zoom";
    toggle.type = "button";
    toggle.textContent = "放大檢視";
    function zoom(event) {
      const enlarged = preview.classList.toggle("enlarged");
      const box = root.viewBox.baseVal;
      const center = event.currentTarget === root ?
        new DOMPoint(event.clientX,event.clientY).matrixTransform(root.getScreenCTM().inverse()) :
        {x:box.x+box.width/2, y:box.y+box.height/2};
      const scale = Math.max(0.85,2*Math.min(preview.clientWidth/box.width,preview.clientHeight/box.height));
      root.style.width = enlarged ? box.width*scale+"px" : "";
      root.style.height = enlarged ? box.height*scale+"px" : "";
      preview.scrollLeft = enlarged ? (center.x-box.x)*scale-preview.clientWidth/2 : 0;
      preview.scrollTop = enlarged ? (center.y-box.y)*scale-preview.clientHeight/2 : 0;
      toggle.textContent = enlarged ? "顯示全圖" : "放大檢視";
    }
    toggle.onclick = root.onclick = zoom;
    const fragment = document.createDocumentFragment();
    fragment.append(preview,toggle);
    return fragment;
  }
  function load(spec) {
    const parameterDescriptions = {};
    for (const k of Object.keys(spec.parameters)) parameterDescriptions[k] = labels[k] || exampleDescriptions[k] || k;
    installModel({...CircuitEngine.createTutorial(spec.key),parameterDescriptions});
  }
  function init() {
    const groups = new Map([["SpaceCooling",$("sample").closest("details")]]);
    const dialog = $("tutorial-dialog");
    for (const spec of CircuitEngine.tutorials.values()) {
      const [group,name] = spec.key.split(".");
      if (!groups.has(group)) {
        const details = document.createElement("details"), summary = document.createElement("summary");
        summary.textContent = group; details.append(summary);
        $("example-library").append(details); groups.set(group,details);
      }
      const button = document.createElement("button");
      button.className = "button example-item";
      button.textContent = name;
      button.dataset.tutorial = spec.key;
      button.title = spec.title;
      button.setAttribute("aria-haspopup","dialog");
      button.setAttribute("aria-controls",dialog.id);
      button.onclick = () => {
        $("tutorial-heading").textContent = spec.key;
        $("tutorial-summary").textContent = spec.title + " · " + spec.startTime + " – " + spec.stopTime + " 秒";
        $("tutorial-link").textContent = path(spec.key) + " ↗";
        $("tutorial-link").href = "https://build.openmodelica.org/Documentation/" + path(spec.key) + ".html";
        $("tutorial-preview").replaceChildren(draw(spec.key));
        $("load-tutorial").onclick = () => loadExample(dialog.id, () => load(spec));
        dialog.showModal();
      };
      groups.get(group).append(button);
    }
    $("close-tutorial").onclick = () => dialog.close();
    dialog.onkeydown = event => event.stopPropagation();
  }
  return {init,draw};
})();
