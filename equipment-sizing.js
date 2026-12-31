"use strict";

// Ratings are per installed unit. User-facing loads use kW and pressure uses kPa.
const EquipmentSizing = (() => {
  const applications = {
    waterPump:"泵浦 · 流量控制",presetPump:"泵浦 · 穩態流量控制",pressurePump:"泵浦 · 壓差控制",condenserPump:"冷卻水泵浦 · 流量控制",
    airFan:"送風 · 流量控制",pressureFan:"送風 · 壓差控制",plantFan:"機房送風 · 流量控制",
    boiler:"燃油供熱",heater:"比例加熱",radiator:"房間散熱",coolingCoil:"冷卻除濕",dryCoil:"乾式冷卻",
    heatRecovery:"雙風路熱回收",economizer:"水側自然冷卻",electricEIR:"冰水主機",yorkTower:"冷卻水塔排熱",
    linearValve:"水量調節 · 線性",equalValve:"水量調節 · 等百分比",coilValve:"盤管水量調節",threeWay:"三通調節",
    damper:"風量調節",thermalConductor:"熱傳導",heatCapacitor:"蓄熱",expansionVessel:"膨脹槽容積",battery:"直流儲能",solarArray:"太陽光電"
  };
  const pressureFields={
    pressurePump:"dp_nominal",condenserPump:"dp_nominal",plantFan:"dp_nominal",pressureFan:"dp_nominal",
    linearValve:"dpValve_nominal",equalValve:"dpValve_nominal",coilValve:"dpValve_nominal",threeWay:"dpValve_nominal",damper:"dpDamper_nominal"
  };
  const fmt=n=>Number(n.toPrecision(7));
  const rating=(key,label,unit,scale=1,extra={})=>({key,label,unit,scale,...extra});
  const flow=(key,air=false,label=air?"額定空氣質量流率":"額定水質量流率")=>rating(key,label,"kg/s",1,{flow:true,air});
  const heat=(key,label,extra)=>rating(key,label,"kW",1000,extra);
  const ua=key=>rating(key,"額定熱導度","kW/K",1000,{ua:true});
  function quantity(spec) {
    if (spec.flow) return "質量流率";
    if (spec.ua) return "熱導度";
    if (spec.solar) return "面積";
    if (spec.storage) return "熱容量";
    return spec.unit==="L" ? "容積" : "容量";
  }
  function pressureName(target) {
    if (target.pressureKey==="dpValve_nominal") return "閥門額定壓降";
    if (target.pressureKey==="dpDamper_nominal") return "風門額定壓降";
    return target.spec.air ? "額定風壓" : "額定壓差";
  }
  function ratings(p) {
    switch(p.type) {
      case "mixingVolume": return (p.nPorts??0)>0 ? [flow("mFlow",true)] : [];
      case "serverRoom": return [flow("m_flow_nominal",true)];
      case "thermalConductor": return [ua("value")];
      case "heatCapacitor": return [rating("C","熱容量","kJ/K",1000,{storage:true})];
      case "airFan": return [flow("value",true)];
      case "pressureFan": case "plantFan": case "damper": return [flow("m_flow_nominal",true)];
      case "waterPump": case "presetPump": case "pressurePump": case "condenserPump":
      case "linearValve": case "equalValve": case "threeWay": case "coilValve": return [flow("m_flow_nominal")];
      case "boiler": case "heater": return [heat("Q_flow_nominal","額定供熱能力",{secondary:"m_flow_nominal"}),flow("m_flow_nominal")];
      case "radiator": return [heat("Q_flow_nominal","額定散熱能力")];
      case "towerData": case "yorkTower": return [heat("Q_flow_nominal","額定散熱能力",{negative:true})];
      case "electricEIR": return [heat("fixed","額定冷凍能力",{fixed:true}),flow("m1_flow_nominal",false,"額定冷卻水質量流率"),flow("m2_flow_nominal",false,"額定冰水質量流率")];
      case "g36Plant": return [heat("fixed","額定冷凍能力",{fixed:true})];
      case "coolingCoil": return [p.useQFlowNominal===false ? ua("uaNominal") :
        heat("coolingCapacity","額定冷卻能力",{negative:true,secondary:"waterFlow"}),flow("waterFlow"),flow("value",true)];
      case "dryCoil": return [ua("UA_nominal"),flow("m1_flow_nominal"),flow("m2_flow_nominal",true)];
      case "heatRecovery": return [flow("value",true,"第一側空氣質量流率"),flow("secondAirFlow",true,"第二側空氣質量流率")];
      case "economizer": return [flow("m1_flow_nominal",false,"第一側水質量流率"),flow("m2_flow_nominal",false,"第二側水質量流率")];
      case "battery": return [rating("EMax","儲能容量","kWh",3600000,{battery:true})];
      case "solarArray": return [rating("A","光電板面積","m²",1,{solar:true})];
      case "expansionVessel": return [rating("V_start","初始水體積","L",0.001)];
      default: return [];
    }
  }

  function describe(data,context,part,index=0) {
    const spec=ratings(part)[index], fresh=!part.id;
    const tower=part.type==="yorkTower";
    const records=data.components.filter(p=>p.type==="towerData");
    const linked=tower ? records[0] : part;
    const bank=!fresh && context.banks.find(b=>b.unit===spec.unit && b.items.some(i=>i.p===part) &&
      b.kind!=="冷凝側排熱" && b.kind!=="控制器冷房需求");
    const peers=bank ? bank.items.map(i=>i.p) : [part];
    const count=peers.length;
    const read=(p,key)=>context.values.get(p)?.[key];
    const current=spec.fixed ? context.chiller.power/1000 :
      Math.abs(read(linked,spec.key) ?? (part.type==="mixingVolume" ? read(part,"value")*1.2*6/3600 : NaN))/spec.scale;
    const sign=spec.negative || (!spec.fixed && !fresh && ["heater","radiator"].includes(part.type) &&
      read(part,spec.key)<0) ? -1 : 1;
    const sources=[];
    const flowKey=spec.secondary || (spec.flow ? spec.key : null);
    const inherited=!fresh && flowKey ? CircuitEngine.designChoices(data,part.id,flowKey).balance?.inherited : null;
    function source(label,value) {
      if (Number.isFinite(value) && value>0) sources.push({label,value});
    }
    if (bank?.demand?.length)
      source("同迴路同時滿載 · "+bank.demand.map(i=>i.label).join("、"),bank.demand.reduce((s,i)=>s+i.capacity,0));
    if (!fresh && spec.flow && count===1) {
      for (const link of CircuitEngine.designChoices(data,part.id,spec.key).links)
        source(link.label,link.value);
    }
    if (!fresh) {
      const installed=bank?.total ?? current*count;
      source("目前額定值合計",installed);
    }
    if (part.type==="electricEIR" && spec.flow) {
      const watts=context.chiller.power*(spec.key==="m1_flow_nominal" ? 1+1/context.chiller.cop : 1);
      // One machine's heat rate is shown in the basis, not a mass-flow source.
      spec.designHeat=watts/1000;
    }
    if (part.type==="serverRoom") spec.designHeat=read(part,"QRoo_flow")/1000;
    const unit={"kJ/K":"J/K",kW:"W","kg/s":"kg/s","kW/K":"W/K",kWh:"J","m²":"m²",L:"m³"}[spec.unit];
    for (const [name,result] of CircuitEngine.parameterResults(data)) {
      if (result.unit===unit) source("參數 · "+name,Math.abs(result.number)/spec.scale);
    }
    const warnings=[];
    if (tower && !fresh && records.length!==1) warnings.push("需有唯一的冷卻水塔性能資料。");
    if ((tower || part.type==="towerData") && data.components.filter(p=>p.type==="yorkTower").length>1)
      warnings.push("多台冷卻水塔共用同一筆性能資料，無法獨立改寫。");
    if (tower && fresh && records.length) warnings.push("已有冷卻水塔性能資料，請使用既有資料設定額定值。");
    if (part.type==="coolingCoil" && spec.key==="coolingCapacity" && peers.some(p=>p.useQFlowNominal===false))
      warnings.push("並聯盤管中有採用 UA 模式的設備，請分別核對。");
    if (peers.some(p=>p.type!==part.type || ratings(p)[index]?.key!==spec.key))
      warnings.push("並聯設備的型式或設定模式不同，請分別核對。");
    return {part,spec,fresh,linked,count,current,sign,sources,warnings,peers,inherited,
      pressure:context.pressure.get(part),pressureKey:pressureFields[part.type],chiller:context.chiller};
  }

  // A reference rating must be from the same model class and operating
  // mode. Never infer a manufacturer's range from an editable default.
  function selectRating(data,context,target,plan,limit,pressure) {
    const {part,spec,sign}=target;
    if (spec.fixed || part.type==="yorkTower" || part.type==="towerData") return;
    const options=[];
    for (const candidate of data.components) {
      if (candidate.type!==part.type || !ratings(candidate).some(r=>r.key===spec.key)) continue;
      const values=context.values.get(candidate);
      const capacity=values?.[spec.key]*sign/spec.scale;
      if (!(capacity>0) || (limit!=null && capacity>limit)) continue;
      const dp=values[target.pressureKey]/1000;
      if (pressure!=null && !(dp>=pressure)) continue;
      const count=needed(plan.required,capacity);
      options.push({id:candidate.id,capacity,count,dp});
    }
    return options.sort((a,b)=>a.count-b.count || a.capacity-b.capacity)[0];
  }

  function needed(amount,capacity) {
    const ratio=amount/capacity;
    return Math.max(1,Math.ceil(ratio-Number.EPSILON*ratio*4));
  }

  function calculate(target,{demand,margin,standby,limit,delta,cp,pressure},pick) {
    const {spec,sign,count,chiller}=target;
    const positive=x=>Number.isFinite(x) && x>0;
    if (!positive(demand)) throw Error("請輸入正的總需求。");
    if (!Number.isFinite(margin) || margin<0) throw Error("安全裕度不得為負。");
    if (!Number.isInteger(standby) || standby<0) throw Error("備援台數須為非負整數。");
    if (spec.fixed) limit=chiller.power/1000;
    if (pick) limit=pick.capacity;
    if (limit!=null && !positive(limit)) throw Error("單台額定"+quantity(spec)+"上限須大於零。");
    if (delta!=null && !positive(delta)) throw Error("推導條件必須大於零。");
    if (delta!=null && (spec.flow || spec.secondary) && !positive(cp)) throw Error("比熱必須大於零。");
    if (pressure!=null && !positive(pressure)) throw Error(pressureName(target)+"須大於零。");
    if (delta!=null && (spec.solar || spec.battery) && !(positive(cp) && cp<=100))
      throw Error("有效比例必須大於 0 且不超過 100%。");
    // UA uses a supplied effective mean temperature difference, never the
    // fluid's supply/return difference. Parallel drives share the full head.
    let base=demand;
    if (delta!=null) {
      if (spec.flow) base=demand*1000/(cp*delta);
      if (spec.ua) base=demand/delta;
      if (spec.storage) base=demand*3600/delta;
      if (spec.solar) base=demand*1000/(delta*cp/100);
      if (spec.battery) base=demand*delta/(cp/100);
    }
    const required=base*(1+margin/100);
    const running=limit!=null ? needed(required,limit) : Math.max(1,count-standby);
    const total=running+standby;
    const each=spec.fixed || pick ? limit : required/running;
    if (!positive(required) || !positive(each) || !Number.isSafeInteger(total))
      throw Error("需求或台數超出可計算範圍。");
    const patch={};
    if (!spec.fixed) patch[spec.key]=each*spec.scale*sign;
    if (spec.secondary && delta!=null) patch[spec.secondary]=each*1000/(cp*delta);
    if (target.pressureKey && (pressure!=null || pick?.dp>0))
      patch[target.pressureKey]=(pick?.dp ?? pressure)*1000;
    if (Object.values(patch).some(v=>!Number.isFinite(v) || Math.abs(v)>1e12 || v===0))
      throw Error("計算結果超出可設定範圍。");
    const warnings=[...target.warnings];
    if (!target.fresh && total!==count) warnings.push("現有 "+count+" 台，建議 "+total+" 台。請先調整設備與配線。");
    if (target.fresh && target.part.type==="yorkTower" && total>1)
      warnings.push("冷卻水塔需共用性能資料，請先加入一組後再配置其他塔。");
    if (!target.fresh && spec.fixed) warnings.push("機型採固定性能資料，僅提供選型比較。");
    return {required,running,total,each,installed:total*each,reserve:(total-1)*each,patch,warnings};
  }

  // Stage the entire change. A failed validation must not insert partial
  // equipment banks, rewrite a shared parameter or disconnect an existing wire.
  function stage(data,target,plan,displayFields={}) {
    if (plan.warnings.length) throw Error(plan.warnings.join(" "));
    const candidate=structuredClone(data), {part,fresh,peers}=target;
    const changes=[], ids=[];
    let replaces=false;
    if (fresh && plan.total+candidate.components.length>100) throw Error("加入後將超過 100 個元件。");
    const x=Math.min(0,...data.components.map(p=>p.x));
    const y=Math.max(0,...data.components.map(p=>p.y))+384;
    for (let i=0;i<plan.total;i++) {
      const left=x+i%4*288, top=y+Math.floor(i/4)*240;
      let p=fresh ? appendComponent(candidate,part.type,left,top) :
        candidate.components.find(c=>c.id===peers[i].id);
      if (!p) throw Error("無法配置設備。");
      ids.push(p.id);
      if (p.type==="yorkTower") p=fresh ? appendComponent(candidate,"towerData",left+288,top) :
        candidate.components.find(c=>c.id===target.linked.id);
      for (const [key,value] of Object.entries(plan.patch)) {
        const spec=CircuitEngine.inputSpec(p,key);
        const old=CircuitEngine.parameterSetting(p,spec);
        if (!fresh && old!==undefined && CircuitEngine.evaluateParameter(data,old)===value) continue;
        replaces ||= !fresh && typeof old==="string";
        const field=displayFields[key];
        const show=v=>field ? format(v/field.scale,field.unit) : fmt(v)+" "+(spec.unit||"");
        const before=typeof old==="number" ? show(old) : old ?? "預設";
        const name=field?.label ?? (key===target.pressureKey ? pressureName(target) :
          key===target.spec.secondary ? "額定水質量流率" : target.spec.label);
        const native=field && field.unit.name!==spec.unit ? "（"+fmt(value)+" "+spec.unit+"）" : "";
        changes.push(p.id+" · "+name+(fresh || before!==key ? " ("+key+")" : "")+"　"+(fresh ? "" : before+" → ")+show(value)+native);
        p[key]=value;
      }
    }
    CircuitEngine.generate(candidate);
    return {candidate,changes,replaces,ids};
  }

  const dialog=$("sizing-dialog"), select=$("size-target"), ratingList=$("size-rating"), source=$("size-source");
  const apply=$("size-apply"), replace=$("size-replace"), demand=$("size-demand");
  const reuse=$("size-reuse");
  let context,target,staged;
  function selectedPart() {
    return select.value.startsWith("+") ? {type:select.value.slice(1)} : model.components.find(p=>p.id===select.value);
  }
  // Each scale converts a displayed value to the units accepted by calculate().
  const units={}, selectedUnits={}, exact=new Map();
  const choices=table=>Object.entries(table).map(([name,scale])=>({name,scale}));
  function scaled(unit,base,key="",medium) {
    return engineeringUnits(target.part,key,unit,medium).map(u=>({...u,scale:u.scale/base}))
      .sort((a,b)=>Number(b.scale===1)-Number(a.scale===1));
  }
  function setupUnits() {
    exact.clear();
    const {spec,pressureKey}=target;
    const power=scaled("W",1000);
    const energy=scaled("J",3600000);
    const ratingsByUnit={
      "kg/s":scaled("kg/s",1,spec.key,spec.air ? "medium" : "waterMedium"),
      kW:power, "kW/K":scaled("W/K",1000), "kJ/K":scaled("J/K",1000),
      kWh:energy, L:scaled("m³",0.001), "m²":choices({"m²":1,"ft²":0.3048**2})
    };
    units.limit=ratingsByUnit[spec.unit];
    units.pressure=scaled("Pa",1000,pressureKey || "dp").filter(u=>!spec.air || u.name!=="mH₂O");
    units.delta=spec.battery ? choices({h:1,min:1/60,s:1/3600}) :
      spec.solar ? choices({"W/m²":1,"kW/m²":1000}) : choices({K:1,"Δ°C":1,"Δ°F":5/9});
    units.cp=spec.solar || spec.battery ? choices({"%":1,"比例":100}) :
      choices({"J/(kg·K)":1,"kJ/(kg·K)":1000});
    units.heat=spec.storage ? energy : spec.solar || spec.battery ? power.filter(u=>u.name!=="RT") : power;
    for (const id of ["limit","pressure","delta","cp"]) populate(id);
  }
  const picker=id=>$("size-"+id+"-unit");
  function setUnit(id,index) {
    picker(id).selectedIndex=index;
    selectedUnits[id]=units[id][index];
  }
  const format=(n,u)=>fmt(n/u.scale)+" "+u.name;
  function populate(id) {
    const list=picker(id);
    list.replaceChildren(...units[id].map(u=>new Option(u.name,u.name)));
    list.onchange=()=>{
      const ids=units.demand===units.limit && (id==="limit" || id==="demand") ? ["demand","limit"] : [id];
      const next=list.selectedIndex;
      try {
        const values=ids.map(number);
        ids.forEach((key,i)=>{
          setUnit(key,next);
          write(key,values[i]);
        });
        update();
      } catch(e) {
        list.value=selectedUnits[id].name;
        $("size-warning").textContent=e.message;
      }
    };
    setUnit(id,0);
  }
  // Round only the text. Repeated switches must not change a reference rating
  // or push an exact multiple of the single-unit limit over the next integer.
  function write(id,value) {
    const input=$("size-"+id);
    input.value=value==null ? "" : String(+(value/selectedUnits[id].scale).toPrecision(13));
    exact.set(id,{text:input.value,value});
  }
  function number(id) {
    const input=$("size-"+id);
    if (input.validity.badInput) throw Error("請確認輸入的數字。");
    if (input.value==="") return null;
    const saved=exact.get(id);
    if (saved?.text===input.value) return saved.value;
    return input.valueAsNumber*(selectedUnits[id]?.scale ?? 1);
  }
  function label(id,text) {
    $("size-"+(id==="delta"?"temp":id)+"-label").textContent=text;
    picker(id).setAttribute("aria-label",text+"單位");
  }
  function update() {
    apply.disabled=true;
    staged=null;
    $("size-result").textContent=$("size-summary").textContent=$("size-changes").textContent=$("size-warning").textContent="";
    $("size-replace-row").hidden=true;
    $("size-reuse-row").hidden=true;
    const {part,spec,fresh,pressure}=target;
    const fromHeat=source.value==="heat";
    $("size-temp-row").hidden=!(fromHeat || spec.secondary);
    $("size-cp-row").hidden=spec.ua || spec.storage || $("size-temp-row").hidden;
    const unit=selectedUnits.limit, dpUnit=selectedUnits.pressure;
    const volume=spec.flow && ["CFM","L/min","m³/h"].includes(unit.name);
    const qty=volume ? (spec.air ? "風量" : "流量") : quantity(spec);
    const ratingName=volume ? spec.label.replace(/空氣質量流率|質量流率/,qty).replace("額定水流量","額定流量") : spec.label;
    const title=ratingName+" ("+unit.name+")";
    if (ratingList.selectedOptions[0].text!==title) ratingList.selectedOptions[0].text=title;
    target.sources.forEach((s,i)=>{
      const text=s.label+" · "+format(s.value,unit);
      if (source.options[i].text!==text) source.options[i].text=text;
    });
    label("limit","單台額定"+qty+"上限");
    label("cp",spec.solar ? "有效效率" : spec.battery ? "可用容量比例" : "定壓比熱");
    label("demand",fromHeat ? (spec.storage ? "蓄熱量" : spec.solar || spec.battery ? "設計功率" : "總熱負載") : "總需求");
    label("delta",spec.solar ? "設計輻照度" : spec.battery ? "供電時間" : spec.ua ? "有效平均溫差" : "設計溫差");
    const head=dpUnit.name==="mH₂O" && target.pressureKey==="dp_nominal";
    label("pressure",head ? "額定揚程" : pressureName(target));
    const notes=[];
    if (volume) notes.push(unit.note);
    if (head) notes.push("1 mH₂O = 9.80665 kPa。");
    if (spec.designHeat) notes.push("此側每台設計熱負載約 "+format(spec.designHeat,fromHeat ? selectedUnits.demand : units.heat[0])+"。");
    if (spec.fixed) notes.push("固定 EIR 主機，額定 COP "+target.chiller.cop+"。僅按額定冷凍能力比較。");
    if (fromHeat && spec.solar) notes.push("面積依指定輻照度與效率估算，不改寫發電模型效率。");
    else if (fromHeat && spec.battery) notes.push("儲能容量按功率、時數與可用比例估算，另需核對充放電功率。");
    else if (fromHeat && spec.storage) notes.push("熱容量按蓄熱量除以允許溫差估算。");
    else if (fromHeat) notes.push(spec.ua ? "熱導度按熱傳率除以有效平均溫差估算，需自行核對熱交換條件。" :
      (spec.air ? "空氣僅估算顯熱。" : "")+"質量流率按熱傳率除以比熱與溫差估算。");
    if (spec.secondary) notes.push("填入水側溫差可同步調整水流量，留空則維持原值。");
    if (target.inherited && !$("size-cp-row").hidden) notes.push("比熱初值取自 "+target.inherited.name+"。");
    if (target.pressureKey && pressure) notes.push("所在路段已知額定壓降 "+format(pressure/1000,dpUnit)+"，請另行核對全迴路壓降。");
    if (fresh) notes.push("新增後請連接管線與控制訊號。");
    notes.push("上限留空時，需求由運轉機組均分。此處僅計入備援台數，切換控制須另行設定。");
    $("size-basis").textContent=notes.join(" ");
    try {
      const delta=$("size-temp-row").hidden ? null : number("delta");
      if (fromHeat && delta===null) throw Error("請填入"+$("size-temp-label").textContent+"。");
      const inputs={demand:number("demand"),margin:number("margin"),standby:number("spare"),
        limit:number("limit"),delta,cp:number("cp"),pressure:target.pressureKey ? number("pressure") : null};
      let plan=calculate(target,inputs);
      const pick=selectRating(model,context,target,plan,inputs.limit,inputs.pressure);
      $("size-reuse-row").hidden=!pick;
      if (pick && reuse.checked) plan=calculate(target,inputs,pick);
      const display=n=>format(n,unit).replace(" ","\u00a0");
      $("size-result").textContent=definitions[part.type].name+"　"+plan.running+" 台運轉 ＋ "+(plan.total-plan.running)+" 台備援";
      $("size-summary").textContent="含安全裕度的需求 "+display(plan.required)+"　·　每台 "+display(plan.each)+
        "　·　"+(qty==="容量" ? "總裝置容量" : "總"+qty)+" "+display(plan.installed)+"　·　N−1 可用"+qty+" "+display(plan.reserve);
      if (spec.flow && !volume) {
        const density=spec.air ? 1.2 : 1000;
        const volume=spec.air ? fmt(plan.each*3600/density)+" m³/h" : fmt(plan.each*60000/density)+" L/min";
        $("size-summary").textContent+="\n每台額定"+(spec.air ? "風量" : "流量")+"約 "+volume+"（參考密度 "+density+" kg/m³）";
      }
      if (target.pressureKey==="dp_nominal" && !spec.air && !head && plan.patch.dp_nominal)
        $("size-summary").textContent+="　·　額定揚程約 "+fmt(plan.patch.dp_nominal/9806.65)+" mH₂O";

      if (pick) $("size-summary").textContent+="\n"+(reuse.checked?"已選規格":"同型設備參考")+" · "+pick.id+" 每台 "+display(pick.capacity)+
        "，至少需 "+pick.count+" 台運轉（先比台數，再比剩餘"+qty+"）。";
      if (spec.fixed) $("size-summary").textContent+="\n每台冷凝器散熱率約 "+display(plan.each*(1+1/target.chiller.cop))+"。";
      if (!fresh && target.count>1) $("size-summary").textContent+="\n現有 "+target.count+" 台 · "+
        [...new Set(target.peers.map(p=>p.id))].join("、");
      const fields={[spec.key]:{label:ratingName,scale:spec.scale,unit}};
      if (target.pressureKey) fields[target.pressureKey]={label:$("size-pressure-label").textContent,scale:1000,unit:dpUnit};
      staged=stage(model,target,plan,fields);
      $("size-changes").textContent=staged.changes.join("\n") || staged.ids.join("、");
      $("size-replace-row").hidden=!staged.replaces;
      if (!fresh && !staged.changes.length) throw Error("目前規格已符合此設定。");
      apply.disabled=staged.replaces && !replace.checked;
    } catch(e) { $("size-warning").textContent=e.message; }
  }
  function resetDemand() {
    const option=target.sources[Number(source.value)];
    units.demand=source.value==="heat" ? units.heat : units.limit;
    populate("demand");
    if (units.demand===units.limit) setUnit("demand",picker("limit").selectedIndex);
    write("demand",option?.value ?? (source.value==="heat" ? target.spec.designHeat : null));
    demand.readOnly=!!option;
    write("delta",null);
    replace.checked=reuse.checked=false;
    update();
  }
  function setRating() {
    const index=Number(ratingList.value);
    ratings(selectedPart()).forEach((s,i)=>ratingList.options[i].text=s.label+" ("+s.unit+")");
    target=describe(model,context,selectedPart(),index);
    const {spec,fresh}=target;
    source.replaceChildren(...target.sources.map((s,i)=>new Option(s.label,String(i))),
      new Option("手動輸入","manual"));
    if (fresh) source.value="manual";
    if (spec.flow || spec.ua || spec.storage) source.add(new Option(spec.storage ? "由蓄熱量與溫差推導" : "由熱傳率與溫差推導","heat"));
    if (spec.solar || spec.battery) source.add(new Option("由設計功率推導","heat"));
    setupUnits();
    $("size-limit").readOnly=!!spec.fixed;
    write("limit",spec.fixed ? context.chiller.power/1000 : null);
    $("size-limit").placeholder=fresh ? "留空採單台" : "留空依現有台數";
    $("size-margin").value=$("size-spare").value="0";
    write("cp",target.inherited?.value ?? (spec.solar ? 12 : spec.battery ? 100 : spec.air ? 1006 : 4184));
    $("size-pressure-row").hidden=!target.pressureKey;
    write("pressure",null);
    apply.textContent=fresh ? "新增至畫布" : "套用設計值";
    resetDemand();
  }
  function setEquipment() {
    ratingList.replaceChildren(...ratings(selectedPart()).map((s,i)=>new Option(s.label,String(i))));
    setRating();
  }
  function open() {
    context=CircuitEngine.sizingContext(model);
    const existing=document.createElement("optgroup"), library=document.createElement("optgroup");
    existing.label="目前 Case"; library.label="按用途選型並新增";
    for (const p of model.components) if (ratings(p).length)
      existing.append(new Option(p.id+" · "+definitions[p.type].name,p.id));
    for (const [type,use] of Object.entries(applications)) library.append(new Option("新增 · "+use,"+"+type));
    select.replaceChildren(existing,library);
    if ([...existing.children].some(o=>o.value===selected)) select.value=selected;
    setEquipment();
    dialog.showModal();
    dialog.scrollTop=0;
  }
  $("size-cancel").onclick=()=>dialog.close();
  $("size-equipment").onclick=open;
  select.onchange=setEquipment;
  ratingList.onchange=setRating;
  source.onchange=resetDemand;
  dialog.oninput=event=>{
    if (event.target.tagName==="SELECT") return;
    exact.delete(event.target.id.slice(5));
    if (event.target!==replace) replace.checked=false;
    if (event.target!==replace && event.target!==reuse) reuse.checked=false;
    update();
  };
  dialog.addEventListener("keydown",event=>event.stopPropagation());
  apply.onclick=()=>{
    update();
    if (!staged || apply.disabled) return;
    const {candidate,ids}=staged;
    dialog.close();
    model.components=candidate.components;
    selected=ids[0];
    pending=null;
    activateTab("tab-model-view",viewTabs);
    render();
    if (target.fresh) fitView();
    invalidate();
    notify(target.fresh ? "已新增設備，請完成接線及控制設定。" : "已更新額定值，請核對迴路與控制設定。");
  };
  dialog.onclose=()=>{if (!dialog.open) staged=target=context=null;};
  return {ratings,describe,calculate,stage,selectRating,applications};
})();
