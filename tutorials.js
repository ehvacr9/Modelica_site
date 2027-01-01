const TutorialView = (() => {
  const labels = {
    TSteam:"飽和蒸氣溫度（°F 換算為 K）",TWet:"入口濕球溫度（°F 換算為 K）",TLeave:"出口乾球溫度（°F 換算為 K）",phiLeave:"出口相對濕度（0 至 1）",TDrain:"凝結水排出溫度（°F 換算為 K）",
    VIn:"入口風量（1 cfm = 0.0004719474432 m³/s）",TIn:"入口乾球溫度（°F 換算為 K）",TSetAir:"出口乾球設定溫度（°F 換算為 K）",
    tankVolume:"水槽容積（m³）",tankHeight:"水槽高度（m）",insulation:"保溫厚度（m）",
    openingArea:"開口面積（m²）",columnHeight:"空氣柱高度（m）",roomVolume:"室內容積（m³）",indoorStart:"室內初溫（K）",outdoorStart:"室外初溫（K）",
    VRooCor:"核心區容積（m³）",VRooNor:"北區容積（m³）",VRooSou:"南區容積（m³）",VRooEas:"東區容積（m³）",VRooWes:"西區容積（m³）",
    yFan_start:"風機初始轉速比",conv:"換氣量轉質量流率係數",TSupCol_nominal:"冷風額定送風溫度（K）",
    TMixHea_nominal:"暖房額定混風溫度（K）",TMixCoo_nominal:"冷房額定混風溫度（K）",
    m0_flow_cor:"核心區送風質量流率",m0_flow_sou:"南區送風質量流率",m0_flow_nor:"北區送風質量流率",m0_flow_eas:"東區送風質量流率",m0_flow_wes:"西區送風質量流率",
    mAirOut_flow_nominal:"額定外氣質量流率",mAirHot_flow_nominal:"熱風額定質量流率",mAirCol_flow_nominal:"冷風額定質量流率",
    mWatPre_flow_nominal:"預熱盤管額定水流率",mWatCol_flow_nominal:"冷卻盤管額定水流率",mWatHot_flow_nominal:"加熱盤管額定水流率",
    scaM_flow:"設計流量倍率",leakRatio:"風門洩漏比",ductFlow:"風管阻力基準流率",fanFlow:"六室合計額定質量流率",
    pAtm:"室外大氣壓力",damperRatio:"混合箱風門開度",staticSet:"風管靜壓設定值",fanStart:"風機啟用時間",fanPeriod:"風機排程週期",
    mTer:"各末端額定冰水流率",TAir:"末端進風乾球溫度",TSup:"一次側冰水供水溫度",TEnt:"二次側供水溫度設定值",TRet:"末端設計回水溫度",
    dpPrimary:"一次側壓差設定值",dpPipe:"管路額定壓降",dpTerminal:"末端額定壓降",dpValve:"末端控制閥額定壓降",dpSecondary:"二次側遠端壓差設定值",
    dpPump1:"一次泵浦額定壓差",dpPump2:"二次泵浦額定壓差",mSecondary:"二次側額定流率",mPrimary:"一次側注入額定流率",
    mPump:"一次泵浦額定流率",bypass1:"一次側旁通流率",bypass2:"二次側旁通流率",mBranch:"遠端支路設計流率",
    VDesign:"額定體積流率",dpDesign:"風路額定壓差",dpSection:"各段風路額定壓降",pressureGain:"風管靜壓回授增益",rampTime:"風門全開所需時間",
    T_a1_nominal:"冰水入口設計溫度",T_b1_nominal:"冰水出口設計溫度",T_a2_nominal:"進風設計溫度",T_b2_nominal:"出風設計溫度",
    m1_flow_nominal:"額定冰水質量流率",m2_flow_nominal:"額定空氣質量流率",phiIn:"進風相對濕度（0 至 1）",
    mCon_flow_nominal:"冷凝器水側質量流率",mEva_flow_nominal:"蒸發器水側質量流率",dpWater:"各段額定壓降",cycleTime:"主機啟停週期",
    mDesign:"設計質量流率",rhoDesign:"設計水密度",branchFlow:"單一支路設計質量流率",VMax:"零揚程體積流率",dpMax:"泵浦截止壓差",tStop:"第一台泵浦停機時間",
    towerLoad:"冷卻水塔額定散熱量（散熱為負）",waterHeat:"水槽熱負載",TLeaving:"冷卻水塔出水設定溫度",TSwitch:"泵浦啟停基準溫度",
    COPDesign:"壓縮機額定性能係數",SHRDesign:"額定顯熱比",
    mAir:"額定空氣質量流率",QCoo:"額定冷卻能力",QHea:"額定加熱能力",TSupChi_nominal:"冰水出水溫度",
    occStart:"每日使用開始時間",occEnd:"每日使用結束時間",TOccHeaSetVal:"使用時段暖房設定",TOccCooSetVal:"使用時段冷房設定",
    TUnoHeaSetVal:"非使用時段暖房設定",TUnoCooSetVal:"非使用時段冷房設定",THot:"熱水供水溫度",TCold:"冰水供水溫度",pSup:"供水壓力",pRet:"回水壓力",
    ACHCor:"核心區換氣次數（次／小時）",ACHSou:"南區換氣次數（次／小時）",ACHEas:"東區換氣次數（次／小時）",ACHNor:"北區換氣次數（次／小時）",ACHWes:"西區換氣次數（次／小時）",
    wSou:"南側寬度",wNor:"北側寬度",wSid:"側牆長度",dRoo:"房間進深",hRoo:"房間高度",AFlo:"樓地板面積",
    VRoo:"房間體積",winWalRat:"窗牆比",hWin:"窗高",kInt:"室內熱得倍率",
    TRet:"機房回風溫度（K）",mWater_flow_nominal:"額定水質量流率（kg/s）",UA_nominal:"盤管額定熱導度（W/K）",
    TSupSet:"送風設定溫度（K）",requestDelay:"溫度偏差持續時間（s）",
    controlPeriod:"離散控制器取樣週期（s）",VGrid:"交流電網額定電壓（V）",VDC:"直流母線額定電壓（V）",
    PVArea:"太陽光電板面積（m²）",batteryEnergy:"電池最大儲能（J）",
    QRoo_flow:"機房熱負載（W）",mCHW_flow_nominal:"冰水額定質量流率（kg/s）",mCW_flow_nominal:"冷卻水額定質量流率（kg/s）",
    Q_flow_nominal:"散熱器額定散熱能力（W）", TRadSup_nominal:"散熱器供水溫度（K）",
    TRadRet_nominal:"散熱器回水溫度（K）", mRad_flow_nominal:"散熱器額定流率（kg/s）",
    TBoiSup_nominal:"鍋爐供水溫度（K）", TBoiRet_min:"鍋爐最低回水溫度（K）",
    mBoi_flow_nominal:"鍋爐額定流率（kg/s）", mRadVal_flow_nominal:"散熱器閥額定流率（kg/s）",
    AWall:"牆面積（m²）", dWall:"牆厚（m）", kWall:"牆體熱傳導係數（W/(m·K)）",
    rhoWall:"牆體密度（kg/m³）", cpWall:"牆體比熱（J/(kg·K)）", AWin:"窗戶面積（m²）",
    VZone:"室內體積（m³）", mAir_flow_nominal:"額定空氣質量流率（kg/s）", hWall:"牆面對流熱傳係數（W/(m²·K)）",
    QHea_flow_nominal:"額定供暖功率（W）", mWat_flow_nominal:"額定水質量流率（kg/s）", dpAir_nominal:"額定空氣壓差（Pa）"
  };
  const fluidPaths = {
    "HeatExchangers.PlateHeatExchangerEffectivenessNTUPControl":"Buildings.Fluid.HeatExchangers.Examples.PlateHeatExchangerEffectivenessNTUPControl",
    "Storage.Stratified":"Buildings.Fluid.Storage.Examples.Stratified",
    "HeatExchangers.WetCoilCounterFlowMassFlow":"Buildings.Fluid.HeatExchangers.Examples.WetCoilCounterFlowMassFlow",
    "DualFanDualDuct.ClosedLoop":"Buildings.Examples.DualFanDualDuct.ClosedLoop",
    "Multizone.NaturalVentilation":"Buildings.Airflow.Multizone.Examples.NaturalVentilation",

    "VAVCO2.VAVSystemCTControl":"Buildings.Examples.VAVCO2.VAVSystemCTControl",
    "HydronicConfigurations.InjectionTwoWayVariable":"Buildings.Fluid.HydronicConfigurations.ActiveNetworks.Examples.InjectionTwoWayVariable",
    "Movers.StaticReset":"Buildings.Fluid.Movers.Examples.StaticReset",

    "HeatExchangers.WetCoilCounterFlowPControl": "Buildings.Fluid.HeatExchangers.Examples.WetCoilCounterFlowPControl",
    "Chillers.ElectricEIR": "Buildings.Fluid.Chillers.Examples.ElectricEIR",
    "Movers.PumpsParallel": "Buildings.Fluid.Movers.Examples.PumpsParallel",
    "CoolingTowers.YorkCalc": "Buildings.Fluid.HeatExchangers.CoolingTowers.Examples.YorkCalc",
    "DXSystems.SpaceCooling": "Buildings.Fluid.DXSystems.Cooling.AirSource.Examples.SpaceCooling"
  };
  const path = key => fluidPaths[key] || (key.startsWith("SingleZone.") ? "Buildings.Air.Systems."+key :
    "Buildings.Examples." + (/^(ChillerPlant|FanCoils|VAVReheat)\./.test(key) ? "" : "Tutorial.") + key);
  function svg(tag, attrs, text) {
    const el = document.createElementNS("http://www.w3.org/2000/svg",tag);
    for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
    if (text) el.textContent = text;
    return el;
  }
  // Each group references the original components. No second simulation model.
  const inletIds="wetBulb dryBulb pressure solveRH psychrometer composition density massFlow inlet";
  const inletNote="由乾球、濕球與氣壓反求相對濕度，再求組成和密度。入口體積流率乘以密度，得到濕空氣質量流率（kg/s）。";
  const readings=["出口量測","outletT outletRH outlet","讀取乾球溫度（K）和相對濕度（0～1）。壓力邊界維持標準大氣壓。"];
  const groups={
    "McQuiston.Example3_4":[
      ["入口空氣","inlet","用入口風量、乾球溫度和相對濕度決定濕空氣質量流率與含濕比。"],
      ["等濕加熱","heater setPoint","將空氣加熱至指定溫度。水蒸氣質量不變，供熱量見 heater.Q_flow（W）。"],readings],
    "McQuiston.Example3_5":[
      ["入口空氣",inletIds,inletNote],
      ["冷卻與除濕","volume targetT targetRH targetX waterBalance airHeat coldSide","指定出口溫度與相對濕度，反求除水量。airHeat.Q_flow（W）為空氣側冷卻量。"],
      ["凝結水熱平衡","condensate drain drainHeat netCooling","凝結水流率乘以液態水比焓即為排水帶走的熱量。自空氣側冷卻量扣除後得到 netCooling.y（W）。"],readings],
    "McQuiston.Example3_6":[
      ["入口與預熱","inlet heater tempBalance targetT airTemp","利用最終出口溫度反求等濕預熱所需的加熱量 heater.Q_flow（W）。"],
      ["蒸氣加濕","volume targetRH targetX waterBalance steam steamHeat injection","由目標含濕量反求蒸氣流率 volume.mWat_flow（kg/s）。以飽和蒸氣比焓計算加濕帶入的熱量。"],readings],
    "McQuiston.Example3_7":[
      ...[1,2].map(i=>["入口氣流 "+i,inletIds.split(" ").map(id=>id+i).join(" "),inletNote]),
      ["絕熱混合","mix","兩股氣流在標準大氣壓下混合，沒有外部熱交換。依乾空氣質量流率加權求混合含濕比。"],
      ["混合空氣量測","outletT outletRH water outlet ratio mixedWet","由乾球和相對濕度求濕球溫度。將水蒸氣質量分率 X 換算為乾基含濕比 X / (1 − X)。"]]
  };
  function subsystemGroups(data) {
    const entries=groups[data.tutorial];
    if (!entries) return;
    const ids=new Set(data.components.map(p=>p.id));
    const sections=entries.map(([title,list,note])=>({title,ids:list.split(" "),note}));
    if (!ids.delete("MediumA") || !sections.every(section=>section.ids.every(id=>ids.delete(id))) || ids.size) return;
    return sections;
  }
  function subsystemView(data,index) {
    const sections=subsystemGroups(data);
    if (!sections) return;
    const panel=$("subsystem-view");
    panel.replaceChildren();
    function add(parent,tag,text,action) {
      const el=document.createElement(tag);
      el.textContent=text;
      if (action) el.onclick=action;
      parent.append(el);
      return el;
    }
    const head=add(panel,"header","");
    const section=sections[index];
    if (section) add(head,"button","← 子系統總覽",()=>subsystemView(data));
    add(head,"strong",section?.title || CircuitEngine.tutorials.get(data.tutorial).title);
    add(head,"button","完整畫布",()=>$("tab-model-view").click());
    const parts=new Map(data.components.map(p=>[p.id,p]));
    const open=id=>{selectNode(parts.get(id)); showComponentPreview(parts.get(id).type,true);};
    if (!section) {
      const grid=add(panel,"div","");
      grid.className="subsystem-grid";
      grid.dataset.example=data.tutorial.slice(-1);
      // Drain heat branches off the cooler. Both inlet streams feed the mixer.
      const adjacent=({"5":[1,3,1],"7":[2,2,3]})[grid.dataset.example] || [1,2];
      for (const [i,s] of sections.entries()) {
        const button=add(grid,"button","",()=>subsystemView(data,i));
        const representative=s.ids.find(id=>id.startsWith("inlet")) || s.ids[0];
        const part=parts.get(representative);
        const icon=symbol(part.type,part.rotation);
        icon.setAttribute("viewBox","20 -4 80 80");
        button.append(icon);
        const next=sections[adjacent[i]];
        if (next && data.wires.some(({from,to})=>
          (s.ids.includes(from.id) && next.ids.includes(to.id)) || (s.ids.includes(to.id) && next.ids.includes(from.id))))
          button.classList.add("linked");
        add(button,"strong",s.title);
        add(button,"small",s.ids.length+" 個元件　查看 ›");
      }
      add(panel,"button","共用介質 · MediumA",()=>open("MediumA"));
      return;
    }
    add(panel,"p",section.note);
    const inside=id=>section.ids.includes(id);
    const components=data.components.filter(p=>inside(p.id));
    const wires=data.wires.filter(w=>inside(w.from.id)&&inside(w.to.id)).map(({from,to})=>({from,to}));
    const figure=add(panel,"div","");
    figure.className="subsystem-diagram";
    figure.append(draw(section.title,{components,wires}));
    const chips=add(panel,"div","");
    chips.className="subsystem-parts";
    for (const p of components) add(chips,"button",p.id+" · "+definitions[p.type].name,()=>open(p.id));
    const boundary=add(panel,"details","");
    const external=data.wires.filter(w=>inside(w.from.id)!==inside(w.to.id));
    add(boundary,"summary","跨子系統連線（"+external.length+"）");
    const pin=e=>e.id+"."+StudioParts.parts[parts.get(e.id).type].connectors[e.port];
    for (const w of external) add(boundary,"div",pin(w.from)+" ↔ "+pin(w.to));
  }
  function draw(key,subset) {
    const sample = subset || (key === "SpaceCooling.System1" ? system1Model() :
      key === "SpaceCooling.System2" ? system2Model() : CircuitEngine.createTutorial(key));
    const {components, wires} = subset || exampleLayout(sample);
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
    if (model.tutorial===spec.key && subsystemGroups(model)) $("tab-subsystem").click();
  }
  function init() {
    const groups = new Map();
    function bilingual(element, title, name) {
      const label = document.createElement("span"), code = document.createElement("small");
      code.lang = "en";
      for (const word of name.split(/(?<=[a-z])(?=[A-Z])/)) {
        if (code.hasChildNodes()) code.append(document.createElement("wbr"));
        code.append(word);
      }
      label.append(title, " ", code);
      element.replaceChildren(label);
    }
    // Keep the tutorial sequence within each family, independently of engine registration order.
    for (const [family, title] of Object.entries({
      SpaceCooling:"房間冷卻", SimpleHouse:"住宅熱傳與空調",
      Boiler:"鍋爐供暖", CDL:"控制描述語言",
      McQuiston:"空調工程分析與設計（第 6 版）",
      Storage:"蓄熱水槽", DualFanDualDuct:"雙風機雙風管", Multizone:"多區氣流與通風",
      HeatExchangers:"熱交換器與盤管", DXSystems:"直膨式空調",
      FanCoils:"風機盤管", "SingleZone.VAV":"單區變風量空調",
      VAVReheat:"多區變風量再熱系統", VAVCO2:"需求控制通風",
      Movers:"風機與泵浦", HydronicConfigurations:"水路系統",
      Chillers:"冰水主機", CoolingTowers:"冷卻水塔", ChillerPlant:"冰水機房"
    })) {
      const details = family === "SpaceCooling" ? $("sample").closest("details") : document.createElement("details");
      const summary = details.querySelector("summary") || document.createElement("summary");
      bilingual(summary, title, family);
      details.prepend(summary);
      $(family==="McQuiston" ? "external-examples" : "official-examples").append(details);
      groups.set(family, details);
    }
    bilingual($("sample"), "房間熱平衡", "System1");
    bilingual($("sample-system2"), "開迴路冷卻控制", "System2");
    const shortTitles = {
      "SpaceCooling.System3":"閉迴路冷卻控制",
      "FanCoils.FourPipe":"四管式風機盤管控制",
      "SingleZone.VAV.Examples.Guideline36":"單區空調箱控制",
      "ChillerPlant.DataCenter.ContinuousTimeControl":"資料中心連續時間控制",
      "ChillerPlant.DataCenter.DiscreteTimeControl":"資料中心離散時間控制",
      "ChillerPlant.DataCenter.Renewables":"資料中心再生能源與儲能",
      "ChillerPlant.Guideline36.ClosedLoop":"冰水機房閉迴路控制（G36）"
    };
    // Buildings 14.0.0, Examples/Tutorial/<group>/<model>.mo, Documentation(info), introductory text.
    const descriptions = {
      "McQuiston.Example3_7":"在海平面標準大氣壓下，將氣流 1（1,000 cfm，乾球 60 °F、濕球 50 °F）與氣流 2（2,000 cfm，乾球 100 °F、濕球 75 °F）絕熱混合。依式 3-46，以乾空氣質量流率加權求含濕比。書中混合後乾球 86 °F（outletT.T）、濕球 68 °F（mixedWet.TWetBul）、含濕比 0.0103 kg/kg 乾空氣（ratio.XiDry）。",
      "McQuiston.Example3_6":"標準大氣壓下，將 1,600 cfm、60 °F、相對濕度 20% 的空氣先加熱，再注入 212 °F 乾飽和蒸氣，達到 115 °F、相對濕度 30%。由絕熱加濕的能量平衡反推加熱器出口溫度 heater.sta_b.T。書中加熱量 90,500 Btu/h 對應 heater.Q_flow，蒸氣用量 125 lb/h 對應 volume.mWat_flow。蒸氣帶入的熱量另計。預設模型算得約 92,120 Btu/h、124.85 lb/h。依式 3-20a 與 3-36 回算中間比焓為 29.39 Btu/lb 乾空氣，略高於書中線圖讀值 29.2，公式所得加熱量約 91,941 Btu/h。",
      "McQuiston.Example3_5":"標準大氣壓下，2,000 cfm 的空氣由乾球 80 °F、濕球 67 °F 冷卻至乾球 58 °F、相對濕度 80%，凝結水以 60 °F 排出。書中 74,356 Btu/h（約 6.2 RT）忽略凝結水焓，請對照 airHeat.Q_flow。condensate.y 為凝結水流率，netCooling.y 為扣除凝結水帶走的能量後的淨冷卻量。冷卻量皆以正值表示。書中比體積有 13.85、13.88 兩種數值，凝結水焓也分列 28.08 和 28.8，本例由乾濕球狀態與液態水焓獨立計算。",
      "McQuiston.Example3_4":"標準大氣壓下，將 1,500 cfm、60 °F、相對濕度 90% 的空氣加熱到 110 °F，不增減水分。由入口狀態計算濕空氣質量流率，觀察 heater.Q_flow、outletT.T 和 outletRH.phi。書中焓差法為 83,050 Btu/h，定比熱法為 82,374 Btu/h。以穩態加熱器模擬 60 秒，取感測器穩定後的讀值。預設工況約 24.24 kW（82,724 Btu/h），與兩種解法的差異均小於 0.5%。",
      "VAVCO2.VAVSystemCTControl":"以 MIT 多房間變風量系統示範 CO₂ 需求控制通風。各室依 CO₂ 濃度調節送風，送風機與回風機依壓差信號調速。範例把混合箱風門指令固定為 50%，每天 6 時至 18 時啟用風機。",
      "HydronicConfigurations.InjectionTwoWayVariable":"一次側透過二通閥向二次側注入冰水，以二次側供水溫度調節注入量。兩個末端採用不同負載排程，二次泵浦依遠端壓差調速。可觀察部分負載時的閥門開度、旁通流量及供回水溫差。",
      "HeatExchangers.PlateHeatExchangerEffectivenessNTUPControl":"一次側二通閥依二次側出口溫度調節，觀察設定值階躍變化時的閥位、溫度與熱交換量。",
      "Storage.Stratified":"比較一般及強化分層水槽。改變入口水溫與出口壓力，觀察充放熱、流向反轉與累積焓流差。",
      "HeatExchangers.WetCoilCounterFlowMassFlow":"水側流量先減小，空氣側隨後反向並停流，觀察盤管熱交換量及空氣相對濕度。",
      "DualFanDualDuct.ClosedLoop":"雙風機分別供應冷風與熱風，五個熱區各自調節混風。比較風機功率、送風溫度和各區室溫。",
      "Multizone.NaturalVentilation":"室內初溫低於室外，熱源使室溫升高，觀察上下開口因浮力產生的氣流反轉。",
      "Movers.StaticReset":"三個相同風路逐漸開啟末端風門，控制器依風管靜壓調整風機轉速。比較實測功率曲線、歐拉數法與固定效率法計算的風機功率，檢視估算節能量時採用不同效率模型的影響。",
      "HeatExchangers.WetCoilCounterFlowPControl":"含凝結除濕的逆流濕式冷卻盤管。控制器依送風溫度與設定值的偏差調整水側二通閥，可觀察冰水入口升溫與設定值變化對送風溫度的影響。",
      "Chillers.ElectricEIR":"以水冷式冰水主機測試冷凝器進水與蒸發器出水溫度對效率的影響。利用性能曲線計算部分負載下的耗電，依序改變冰水回水溫度、冷卻水進水溫度與冰水出水設定值。",
      "Movers.PumpsParallel":"兩台並聯泵浦起初均以全速運轉。第 150 秒下達第一台泵浦的停機指令，觀察降速時支路流向反轉，以及另一台泵浦的流量變化。",
      "CoolingTowers.YorkCalc":"以 York 性能關係式模擬冷卻水塔，使用舊金山氣象資料。依水槽溫度啟停泵浦，並以冷卻水塔出水溫度回授調節風機轉速。",
      "DXSystems.SpaceCooling":"三個相同房間分別使用定頻、雙段式與變頻氣冷式直膨盤管。各自控制室溫，在相同氣象、風量與熱負載下比較壓縮機功率與七天累積耗電量。",
      "SingleZone.VAV.Examples.Guideline36":"單區變風量系統採用 ASHRAE Guideline 36 控制。BESTEST 600 熱區搭配氣冷式冰水主機與外氣冷房，透過室溫及送風溫度調節風機、盤管與外氣風門。可比較風機、加熱、冷卻及泵浦的累積耗能。",
      "VAVReheat.ASHRAE2006":"五區辦公樓層含核心區與四個周邊區，模型計入建築外殼漏風及開門造成的區間氣流。空調箱利用外氣冷房，各區以變風量箱及再熱盤管調節溫度，採 ASHRAE 2006 控制。",
      "VAVReheat.Guideline36":"使用與 ASHRAE2006 相同的五區辦公樓層及再熱型變風量系統，改採 ASHRAE Guideline 36 控制順序。可在相同氣象及分區換氣條件下比較兩套控制方式。",
      "FanCoils.FourPipe":"本例示範 ASHRAE Guideline 36（2021）風機盤管控制。三個相同的熱區會透過外殼與室外交換熱量，室內熱得隨時間改變。各區均設有送風機與冰水冷卻盤管，第一區只供冷，第二區以熱水盤管加熱，第三區採電熱。系統依使用時段切換使用、非使用、預熱及預冷模式，並依室溫與設定值的差距調整送風溫度及冷暖房輸出。",
      "ChillerPlant.Guideline36.ClosedLoop":"本例採用 ASHRAE Guideline 36 控制一次泵浦冰水系統，包含兩台相同的冰水主機、兩台共管變速冰水泵浦及兩台共管定速冷卻水泵浦。盤管入口混合 70% 的室內回風（28 °C）與 30% 外氣。控制器調節冰水閥，使送風維持在 18 °C，並依溫差持續時間與閥門開度，向機房提出供水溫度重設及啟動請求。",
      "ChillerPlant.DataCenter.DiscreteTimeControl":"本模型採用離散時間的微調與響應（Trim and Respond）邏輯控制資料中心冰水系統。控制器預設每 120 秒取樣一次，依送風溫度與設定值的偏差調整控制輸出。另一個 ContinuousTimeControl 範例則以 PI 控制器近似此邏輯，以縮短運算時間。",
      "ChillerPlant.DataCenter.Renewables":"資料中心同時有直流及交流負載，由電網、風力發電機及太陽光電陣列供電。電池在夜間充電、白天放電，充放電邏輯由控制器 con 內的有限狀態機執行。機房與冰水設備整合在連續控制子模型中。",
      "ChillerPlant.DataCenter.ContinuousTimeControl":"本模型模擬資料中心的冰水系統，以比例積分（PI）控制器近似逐步微調與響應（Trim and Respond）邏輯，藉此縮短運算時間。可觀察水側自然冷卻、冰水主機及冷卻水塔的運作，並比較空調與資訊設備耗電量。",
      "SpaceCooling.System3": "本模型以 SpaceCooling.System2 為基礎，改用夏季某一天的實際室外氣溫，並加入閉迴路控制。控制器量測室溫，據此開啟或關閉冰水供應。",
      "Boiler.System1": "本模型模擬有熱增益的房間。房間簡化為一個空氣容積、提供室內對流熱增益的指定熱源，以及模擬室內外穩態熱傳導的熱導體。為了反映家具與建築構造的蓄熱效應，將室內空氣的熱容量提高至原本的三倍。對流熱傳係數併入熱導體模型。",
      "Boiler.System2": "在 Boiler.System1 的房間模型中加入散熱器，並指定流經散熱器的質量流率。",
      "Boiler.System3": "在 Boiler.System2 的模型中加入採用開迴路控制的鍋爐迴路。",
      "Boiler.System4": "在 Boiler.System3 的模型中，為泵浦和鍋爐加入閉迴路控制。控制閥仍採用開迴路控制。",
      "Boiler.System5": "在 Boiler.System4 的模型中，為閥門加入閉迴路控制。",
      "Boiler.System6": "在 Boiler.System5 的模型中加入氣象資料，並改用比例積分（PI）控制。",
      "Boiler.System7": "本模型修改 Boiler.System6 的控制方式，使用狀態機控制泵浦與鍋爐的啟停。狀態機也可用來實作離散事件系統、反應式系統和混合系統。官方文件的狀態機圖以橢圓表示狀態，箭頭表示狀態之間的轉移。當條件成立時，就會觸發相應的轉移。",
      "CDL.System1": "本模型繼承開迴路基礎模型 CDL.BaseClasses.PartialOpenLoop，其中包含暖通空調系統和一個簡化的房間。房間的動態以一階響應表示。",
      "CDL.System2": "這一步加入控制架構。如何劃分子控制器，通常取決於減少網路通訊的需求，以及各現場控制器如何分工。這裡採用官方 CDL 教學圖中以底色標示的四個控制器，分別控制整體系統啟停、鍋爐啟停、送往房間的供水溫度，以及流回鍋爐的回水溫度。",
      "CDL.System3": "這一步加入鍋爐回水溫度控制器。",
      "CDL.System4": "這一步加入鍋爐啟停控制器。",
      "CDL.System5": "這一步加入整體系統的啟停控制器。",
      "CDL.System6": "這一步加入最後一個控制器，透過調整混合閥來控制散熱器的供水溫度。",
      "SimpleHouse.SimpleHouse0": "本模型是 SimpleHouse 教學的起點。它包含氣象資料讀取器，以及可將熱元件接到室外乾球溫度的 PrescribedTemperature 元件。模型取材自魯汶大學（KU Leuven）舉辦的 Modelica 速成課程。",
      "SimpleHouse.SimpleHouse1": "使用熱阻和熱容元件，手動建立簡單的建築外殼模型。房屋以一面牆表示，牆體由一個熱容和一個熱阻組成。SimpleHouse0 已提供邊界溫度。牆面積 A 為 100 m²，厚度 d 為 25 cm，熱傳導係數 k 為 0.04 W/(m·K)，密度 ρ 為 2000 kg/m³，比熱容 cₚ 為 1000 J/(kg·K)。這些參數已在 SimpleHouse0 的方程式區段宣告，後續練習也可沿用這種宣告方式。牆體的傳導熱阻為 R = d/(A·k)，熱容量為 C = A·d·cₚ·ρ。",
      "SimpleHouse.SimpleHouse2": "窗戶面積為 2 m²。在這個簡化模型中，假設室外太陽輻照度乘以 2 m² 所得到的功率，全部以熱量的形式傳入牆體內側。",
      "SimpleHouse.SimpleHouse3": "為了更細緻地描述房間，加入一個尺寸為 8 m × 8 m × 3 m 的室內空氣模型。空氣與牆面之間的熱交換可用對流熱阻 R = 1/(h·A) 表示，其中 A 為熱交換面積，對流熱傳係數 h 為 2 W/(m²·K)。",
      "SimpleHouse.SimpleHouse4": "牆溫偏低，室溫也隨之偏低，因此加入由散熱器、泵浦和加熱器組成的供暖系統。當散熱器進水溫度為 60 °C、出水溫度為 40 °C，室內氣溫與輻射溫度均為 20 °C 時，散熱器的額定功率為 3 kW。泵浦的額定質量流率為 0.1 kg/s。供暖迴路以水傳熱，迴路內各模型的介質應設為 MediumWater。",
      "SimpleHouse.SimpleHouse5": "由於室內過熱，需要控制器在溫度達到設定值時關閉加熱器。這一步採用遲滯控制器，設定為 295.15 ± 1 K（21 至 23 °C），並用溫度感測器量測室內氣溫。",
      "SimpleHouse.SimpleHouse6": "最後將窗戶面積從 2 m² 增加至 6 m²，並加入通風模型，在日照使室內過熱時引入室外空氣自然冷卻。系統包含風機、風門、氣溫設定範圍為 23 至 25 °C 的控制器，以及有效度固定為 85% 的熱回收器。風門額定壓降與風機額定風壓均為 200 Pa，熱回收器兩側的額定壓降各為 10 Pa。通風系統額定質量流率為 0.1 kg/s。"
    };
    const dialog = $("tutorial-dialog");
    for (const spec of CircuitEngine.tutorials.values()) {
      const group = spec.key.startsWith("SingleZone.") ? "SingleZone.VAV" : spec.key.split(".")[0], name = spec.key.split(".").at(-1);
      const button = document.createElement("button");
      button.className = "button example-item";
      bilingual(button, shortTitles[spec.key] || spec.title, name);
      button.dataset.tutorial = spec.key;
      const book = group==="McQuiston";
      const reference = book ? "McQuiston、Parker、Spitler，《空調工程分析與設計》第 6 版（2005），"+spec.title.split("　")[0] : path(spec.key);
      button.title = spec.title + "\n" + reference;
      button.setAttribute("aria-haspopup","dialog");
      button.setAttribute("aria-controls",dialog.id);
      button.onclick = () => {
        $("tutorial-description").textContent = descriptions[spec.key];
        $("tutorial-heading").textContent = spec.key;
        $("tutorial-summary").textContent = spec.title + " · " + spec.startTime + " – " + spec.stopTime + " 秒";
        if (spec.key==="ChillerPlant.Guideline36.ClosedLoop")
          $("tutorial-summary").textContent += " · 執行及匯出時使用事件迴路相容模型。三天模擬較耗時，網頁版僅輸出主要訊號。";
        const link = $("tutorial-link");
        $("tutorial-source").textContent = book ? reference : "譯自 Buildings 14.0.0 官方文件的 Information 模型簡介。";
        link.hidden = book;
        link.textContent = book ? "" : reference + " ↗";
        if (book) link.removeAttribute("href");
        else link.href = "https://build.openmodelica.org/Documentation/" + reference + ".html";
        $("tutorial-preview").replaceChildren(draw(spec.key));
        $("load-tutorial").onclick = () => loadExample(dialog.id, () => load(spec));
        dialog.showModal();
      };
      groups.get(group).append(button);
    }
    $("close-tutorial").onclick = () => dialog.close();
    dialog.onkeydown = event => event.stopPropagation();
  }
  return {init,draw,subsystemView,subsystemGroups};
})();
