// The diagram is a view of the inherited model, never a second source of equations.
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
  function diagram(key) {
    const layers = [];
    if (key.startsWith("CDL.")) layers.push(tutorialDiagrams["CDL.BaseClasses.PartialOpenLoop"]);
    if (key.startsWith("SimpleHouse.")) {
      for (let i = 0; i < Number(key.at(-1)); i++) layers.push(tutorialDiagrams["SimpleHouse.SimpleHouse" + i]);
    }
    layers.push(tutorialDiagrams[key]);
    const hidden = /SimpleHouse[56]$/.test(key) ? ["conHea","conPum"] : [];
    const nodes = layers.flatMap(layer => layer.nodes).filter(([id]) => !hidden.includes(id));
    const edges = layers.flatMap(layer => layer.edges).filter(([a,b]) =>
      !hidden.some(id => a.startsWith(id + ".") || b.startsWith(id + ".")));
    return {nodes, edges};
  }
  const marks = {
    ThermalResistor:"R", HeatCapacitor:"C", PrescribedHeatFlow:"Q", RadiatorEN442_2:"散熱器",
    BoilerPolynomial:"鍋爐", Junction:"●", ThreeWayEqualPercentageLinear:"閥", TimeTable:"時間表",
    Hysteresis:"遲滯", BooleanToReal:"0 / 1", HeaterCooler_u:"加熱器", Gain:"× k",
    GreaterThreshold:">", LessThreshold:"<", Not:"NOT", And:"AND", Or:"OR", Subtract:"−",
    TransitionWithSignal:"→", StepWithSignal:"步驟", InitialStepWithSignal:"初始", Exponential:"風門"
  };
  const icons = {MixingVolume:"mixingVolume", ThermalConductor:"thermalConductor",
    PrescribedTemperature:"prescribedTemperature", FixedTemperature:"fixedTemperature",
    FixedHeatFlow:"fixedHeatFlow", FlowControlled_m_flow:"airFan", FlowControlled_dp:"airFan",
    ConstantEffectiveness:"heatRecovery", WetCoilEffectivenessNTU:"coolingCoil",
    Outside:"outside", MassFlowSource_T:"waterSource", Boundary_pT:"waterSink",
    ReaderTMY3:"weatherReader", Bus:"weatherBus", Constant:"realConstant",
    TemperatureTwoPort:"temperatureSensor", TemperatureSensor:"temperatureSensor"};
  function svg(tag, attrs, text) {
    const el = document.createElementNS("http://www.w3.org/2000/svg",tag);
    for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
    if (text) el.textContent = text;
    return el;
  }
  function draw(key, interactive) {
    const {nodes, edges} = diagram(key);
    const xs = nodes.map(n=>n[2]), ys = nodes.map(n=>n[3]);
    const root = svg("svg", {"class":"tutorial-diagram", "aria-label":key + " 連線圖"});
    // Official icons vary in size. Extend each line under its fixed-size tile
    // to keep connectors attached even for wide state graphs or heat exchangers.
    const centers = new Map(nodes.map(([id,,x,y]) => [id,[x,y]]));
    const lines = [];
    for (const [a,b,coords] of edges) {
      coords.forEach((v,i) => (i%2 ? ys : xs).push(v));
      const stroke = /heatPort|\.port\b/.test(a+b) ? "#c56741" : /\.port/.test(a+b) ? "#167a97" : "#637fa1";
      const points = [...centers.get(a.split(".")[0]), ...coords, ...centers.get(b.split(".")[0])];
      const line = svg("polyline",{points:points.join(" "), stroke, fill:"none", "stroke-width":0.8});
      line.append(svg("title",{},a + " ↔ " + b));
      lines.push(line);
      root.append(line);
    }
    const box = [Math.min(...xs)-20, Math.min(...ys)-20, Math.max(...xs)-Math.min(...xs)+40, Math.max(...ys)-Math.min(...ys)+40];
    root.setAttribute("viewBox",box.join(" "));
    if (interactive) {
      root.id = "tutorial-canvas";
      root.style.width = box[2]*4 + "px";
      root.style.height = box[3]*4 + "px";
      root.setAttribute("width",box[2]*4);
      root.setAttribute("height",box[3]*4);
    }
    for (const [id,type,x,y] of nodes) {
      const short = type.split(".").pop();
      const g = svg("g",{transform:`translate(${x} ${y})`});
      g.append(svg("title",{},id + " · " + type), svg("rect",{x:-10,y:-9,width:20,height:18,rx:2}));
      if (icons[short]) {
        const icon = symbol(icons[short]);
        for (const [k,v] of Object.entries({x:-10,y:-8,width:20,height:12})) icon.setAttribute(k,v);
        g.append(icon);
      } else {
        g.append(svg("text",{y:-1,"font-size":4},marks[short] || short.slice(0,4)));
      }
      const label = svg("text",{y:6.5,"font-size":3.6,"class":"tutorial-label"},id);
      if (id.length > 8) { label.setAttribute("textLength",18); label.setAttribute("lengthAdjust","spacingAndGlyphs"); }
      g.append(label);
      if (interactive) {
        g.setAttribute("role","button");
        g.setAttribute("tabindex",0);
        g.setAttribute("aria-label",id);
        function select() {
          root.querySelector(".active")?.classList.remove("active");
          g.classList.add("active");
          edges.forEach(([a,b],i) => lines[i].classList.toggle("active",
            a.startsWith(id+".") || b.startsWith(id+".")));
          inspect(id);
        }
        g.onclick = select;
        g.onkeydown = e => { if (["Enter"," "].includes(e.key)) { e.preventDefault(); select(); } };
      }
      root.append(g);
    }
    return root;
  }
  function inspect(id) {
    const spec = CircuitEngine.tutorials.get(model.tutorial);
    const {nodes,edges} = diagram(spec.key);
    const container = $("properties");
    container.replaceChildren();
    container.className = "tutorial-properties";
    function add(tag,text) {
      const el = document.createElement(tag);
      el.textContent = text;
      container.append(el);
      return el;
    }
    add("strong",spec.key);
    add("p",spec.title);
    add("p",spec.startTime + " – " + model.stopTime + " 秒");
    add("p","官方連線圖為唯讀。可在參數分頁修改數值及公式，或清空畫布後自行建模。");
    const item = nodes.find(n => n[0] === id);
    if (item) {
      add("strong",id);
      add("p",item[1]);
      for (const [a,b] of edges) if ([a,b].some(s => s.startsWith(id+"."))) add("div",a + " ↔ " + b);
    } else add("p","點選圖中元件查看類型與連線。");
    const link = add("a","查看官方文件 ↗");
    link.href = "https://build.openmodelica.org/Documentation/" + path(spec.key) + ".html";
    link.target = "_blank"; link.rel = "noreferrer";
  }
  function load(spec) {
    const parameterDescriptions = {};
    for (const k of Object.keys(spec.parameters)) parameterDescriptions[k] = labels[k] || exampleDescriptions[k] || k;
    installModel({diagramVersion:2, tutorial:spec.key, components:[], wires:[],
      parameters:{...spec.parameters}, parameterDescriptions, stopTime:spec.stopTime});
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
        $("tutorial-preview").replaceChildren(draw(spec.key,false));
        $("load-tutorial").onclick = () => loadExample(dialog.id, () => load(spec));
        dialog.showModal();
      };
      groups.get(group).append(button);
    }
    $("close-tutorial").onclick = () => dialog.close();
    dialog.onkeydown = event => event.stopPropagation();
  }
  return {init, inspect, draw, diagram};
})();
