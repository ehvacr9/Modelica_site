"use strict";

document.getElementById("app").addEventListener("load",event=>{
  const app=event.target.contentWindow, doc=app.document, out=document.getElementById("results");
  const $=id=>doc.getElementById(id), canvas=$("canvas"), engine=app.eval("CircuitEngine");
  const state=()=>app.eval("structuredClone(model)");
  const assert=(ok,msg)=>{if (!ok) throw Error(msg);};
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const node=id=>doc.querySelector('.node[data-component-id="'+id+'"]');
  const medium=p=>["medium","waterMedium"].includes(p.type);
  const tab=i=>$("sheet-tabs").querySelectorAll('[role="tab"]')[i].click();
  function context(el,x=100,y=100) {
    const event=new app.MouseEvent("contextmenu",{bubbles:true,cancelable:true,button:2,clientX:x,clientY:y});
    el.dispatchEvent(event);
    assert(event.defaultPrevented,"瀏覽器右鍵選單未被攔截");
  }
  function copy(parts) {
    const pointer=(el,type,pos,ctrlKey=false)=>el.dispatchEvent(new app.PointerEvent(type,
      {bubbles:true,button:0,shiftKey:!ctrlKey,ctrlKey,pointerId:7,clientX:pos,clientY:pos}));
    canvas.setPointerCapture=()=>{};
    pointer(canvas,"pointerdown",-10000);
    pointer(canvas,"pointermove",10000);
    pointer(canvas,"pointerup",10000);
    const ids=new Set(parts.map(p=>p.id));
    for (const part of state().components) if (!ids.has(part.id)) pointer(node(part.id),"pointerdown",1,true);
    context(node(parts[0].id));
    assert(app.pickedParts().length===parts.length,"框選數量不符");
    $("copy-part").click();
  }
  function paste() {
    const rect=canvas.getBoundingClientRect();
    context(canvas,Math.round(rect.left+80),Math.round(rect.top+72));
    assert(!$("canvas-menu").hidden && !$("canvas-paste").disabled,"空白處沒有貼上");
    $("canvas-paste").click();
    assert($("canvas-menu").hidden,"貼上選單未關閉");
    return state();
  }
  function verify(src,before,after,conflict) {
    const find=id=>after.components.find(p=>p.id===id);
    const bindings=engine.resolveMedia(after);
    assert(after.components.length===before.components.length+src.components.length,"貼上失敗 "+$("message").textContent);
    assert(same(before.components,after.components.slice(0,before.components.length)),"改動既有元件");
    for (const [name,value] of Object.entries(before.parameters||{}))
      assert(after.parameters[name]===value,"覆寫 "+name);
    const anchor=src.components.find(p=>!medium(p));
    const dx=find(anchor.id).x-anchor.x, dy=find(anchor.id).y-anchor.y;
    for (const p of src.components) {
      if (medium(p)) continue;
      const q=find(p.id);
      assert(q.x===p.x+dx && q.y===p.y+dy,p.id+" 相對位置改變");
      for (const [key,value] of Object.entries(p)) {
        if (["x","y","mediumId","medium1Id","medium2Id"].includes(key)) continue;
        if (typeof value==="string" && engine.inputSpec(p,key)) {
          assert(typeof q[key]==="string" && engine.evaluateParameter(src,value)===engine.evaluateParameter(after,q[key]),
            p.id+"."+key+" 參數引用改變");
        } else assert(same(q[key],value),p.id+"."+key+" 屬性改變");
      }
    }
    for (const [id,fields] of engine.resolveMedia(src)) for (const [key,name] of Object.entries(fields)) {
      const target=bindings.get(id)[key], source=src.components.find(p=>p.id===name);
      assert(target===(conflict ? name+"_2" : name),id+"."+key+" 指向 "+target);
      for (const k of ["type","pDefault","tDefault","xWater","mediumClass"]) assert(find(target)[k]===source[k],name+" 介質設定有誤");
    }
    const wires=structuredClone(src.wires);
    for (const w of wires) for (const pt of w.route||[]) { pt.x+=dx; pt.y+=dy; }
    assert(same(after.wires,wires),"線路、分支或端點改變");
    assert($("wires").querySelectorAll(":scope > .wire").length===wires.length,"畫面連線數量不符");
    engine.generate(after,true);
    $("undo").click();
    assert(same(state(),before),"復原未移除新增定義");
    $("redo").click();
    assert(same(state(),after),"重做未保留引用");
  }
  let failures=0;
  function test(name,fn) {
    try { fn(); out.textContent+="PASS "+name+"\n"; }
    catch(e) { failures++; out.textContent+="FAIL "+name+" "+e.message+"\n"; }
  }
  $("add-sheet").click();
  const samples=[["SpaceCooling.System1",app.system1Model()],["SpaceCooling.System2",app.system2Model()],
    ...Array.from(engine.tutorials.keys(),key=>[key,engine.createTutorial(key)])];
  for (const [key,sample] of samples) test(key,()=>{
    tab(0);
    app.installModel(sample);
    const src=state();
    assert(src.components.length===sample.components.length && src.tutorial===sample.tutorial,"來源載入失敗");
    copy(src.components);
    tab(1);
    app.installModel({diagramVersion:2,components:[],wires:[],stopTime:1});
    verify(src,state(),paste(),false);
    tab(0);
    copy(src.components.filter(p=>!medium(p)));
    tab(1);
    const packages=src.components.filter(medium).map((p,i)=>({...p,x:-1200,y:216*i,...(p.type==="medium" ?
      {tDefault:310} : {mediumClass:engine.waterMediumClasses[1]})}));
    app.installModel({diagramVersion:2,components:packages,wires:[],stopTime:1,
      parameters:Object.fromEntries(Object.keys(src.parameters||{}).map(n=>[n,42]))});
    verify(src,state(),paste(),true);
    tab(0);
    assert(same(src,state()),"來源 Case 被變更");
  });
  test("部分迴路、相同公式的不同依賴、元件引用及重複貼上",()=>{
    tab(0);
    const sample=app.system2Model();
    Object.assign(sample.parameters,{scale:600,mA_flow_nominal:"scale*1e-3[kg/s]"});
    sample.parameterDescriptions={scale:"流量設定",mA_flow_nominal:"額定空氣流率"};
    sample.components.find(p=>p.id==="senTemSupAir").value="@fan.value";
    app.installModel(sample);
    const src=state();
    copy(src.components.filter(p=>["fan","senTemSupAir"].includes(p.id)));
    tab(1);
    const air={...src.components.find(p=>p.type==="medium"),tDefault:310,x:0,y:0};
    app.installModel({diagramVersion:2,stopTime:1,components:[air,{type:"airFan",id:"fan",value:"mA_flow_nominal",x:240,y:0,rotation:0}],
      parameters:{scale:800,scale_2:999,mA_flow_nominal:"scale*1e-3[kg/s]"},wires:[]});
    const before=state(), pasted=paste();
    const check=(data,id)=>{
      const fan=data.components.find(p=>p.id===id);
      assert(fan?.value==="mA_flow_nominal_2" && data.parameters[fan.value]==="scale_3*1e-3[kg/s]" &&
        engine.evaluateParameter(data,fan.value)===0.6 && engine.evaluateParameter(data,"mA_flow_nominal")===0.8,
        "未正確傳遞名稱衝突 "+$("message").textContent);
      assert(data.parameterDescriptions.scale_3==="流量設定" && !Object.hasOwn(data.parameters,"V"),"描述或參數範圍錯誤");
      const links=engine.resolveMedia(data);
      assert(links.get(id).mediumId==="MediumA_2" && links.get("fan").mediumId==="MediumA","誤用同名介質");
      const wire=data.wires.find(w=>w.to.id===id || w.from.id===id);
      const sensor=data.components.find(p=>p.id===(wire.to.id===id ? wire.from.id : wire.to.id));
      assert(sensor.value==="@"+id+".value","元件屬性引用錯誤");
      engine.generate(data);
    };
    check(pasted,"fan_2");
    const again=paste();
    check(again,"fan_3");
    assert(again.components.length===pasted.components.length+2 && same(again.parameters,pasted.parameters),"重複加入介質或參數");
    $("undo").click(); $("undo").click();
    assert(same(before,state()),"復原未保留目標 Case");
    tab(0);
    copy(src.components.filter(p=>p.id==="senTemSupAir"));
    tab(1);
    assert(same(before,paste()) && $("message").textContent.includes("fan"),"缺少外部引用時不應套用同名元件");
    $("redo").click();
    assert(same(pasted,state()),"失敗的貼上不應清除重做紀錄");
  });
  test("同名同設定共用、單位與科學記號保留",()=>{
    tab(0);
    const sample=app.system2Model();
    Object.assign(sample.parameters,{kg:600,e:3,mA_flow_nominal:"kg*1e-3[kg/s]"});
    app.installModel(sample);
    const src=state();
    copy(src.components.filter(p=>p.id==="fan"));
    tab(1);
    app.installModel({diagramVersion:2,components:[src.components.find(p=>p.type==="medium")],
      parameters:{kg:600,e:99,mA_flow_nominal:"kg*1e-3[kg/s]"},stopTime:1,wires:[]});
    const before=state(), pasted=paste();
    assert(pasted.components.length===2 && same(pasted.parameters,before.parameters) &&
      engine.resolveMedia(pasted).get("fan").mediumId==="MediumA","未共用相同定義");
  });
  out.dataset.failures=failures;
});
