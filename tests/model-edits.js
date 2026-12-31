"use strict";

// Exercise the same buttons, ports and pointer handlers used on the modeling canvas.
document.getElementById("app").addEventListener("load",event=>{
  const app=event.target.contentWindow, doc=app.document;
  const out=document.getElementById("results"), $=id=>doc.getElementById(id);
  const engine=app.eval("CircuitEngine"), state=()=>app.eval("structuredClone(model)");
  const node=id=>doc.querySelector('.node[data-component-id="'+id+'"]');
  const assert=(ok,reason)=>{if (!ok) throw Error(reason);};
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const media=data=>[...engine.resolveMedia(data)].sort(([a],[b])=>a.localeCompare(b));
  function verify(expected,step) {
    const data=state();
    assert(equal(data,expected),step+" 模型資料不同");
    assert(equal(media(data),media(expected)),step+" 介質不同");
    assert(doc.querySelectorAll("#canvas-world .node").length===data.components.length &&
      $("wires").querySelectorAll(":scope > .wire").length===data.wires.length,step+" 畫面數量錯誤");
    const selectedIds=new Set(app.pickedParts().map(p=>p.id));
    for (const p of data.components) {
      const el=node(p.id);
      assert(el?.classList.contains("selected")===selectedIds.has(p.id),step+" 選取顯示不同 "+p.id);
      assert(el && parseFloat(el.style.left)===p.x && parseFloat(el.style.top)===p.y,step+" 座標錯誤 "+p.id);
    }
    engine.generate(data);
  }
  function history(action,expected) {
    assert(!$(action).disabled,action+" 無法執行");
    $(action).click();
    verify(expected,action);
  }
  function port(end) {
    const button=node(end.id).querySelector(".port."+end.port+":not(.port-add)");
    assert(button,"找不到接點 "+end.id+"."+end.port);
    button.click();
    if ($("weather-tap-dialog").open) $("weather-tap-confirm").click();
  }
  function pointer(el,type,x,y,ctrlKey=false) {
    el.dispatchEvent(new app.PointerEvent(type,{bubbles:true,button:0,pointerId:9,clientX:x,clientY:y,ctrlKey}));
  }
  function select(ids) {
    for (const [i,id] of ids.entries()) {
      const el=node(id);
      el.setPointerCapture=()=>{};
      pointer(el,"pointerdown",1,1,i>0);
      pointer(el,"pointerup",1,1,i>0);
    }
  }
  function drag(id,dx,dy) {
    const el=node(id), scale=app.eval("view.scale");
    el.setPointerCapture=()=>{};
    pointer(el,"pointerdown",0,0);
    pointer(el,"pointermove",dx*scale/2,dy*scale/2);
    pointer(el,"pointermove",dx*scale,dy*scale);
    pointer(el,"pointerup",dx*scale,dy*scale);
  }
  function menu(id,action) {
    node(id).dispatchEvent(new app.MouseEvent("contextmenu",{bubbles:true,cancelable:true,button:2,clientX:120,clientY:180}));
    assert(!$("component-menu").hidden && !$(action).disabled,"選單不可用 "+action);
    $(action).click();
  }
  const describe=(d,end)=>d.components.find(p=>p.id===end.id);
  function run(sample,branch=false) {
    app.installModel(sample);
    const before=state(), original=engine.generate(before,true);
    assert(before.components.length===sample.components.length && before.tutorial===sample.tutorial,"載入失敗");
    const domain=w=>engine.connectorDomain(describe(before,w.from).type,w.from.port);
    const fluid=w=>["air","water"].includes(domain(w));
    const index=before.wires.findIndex(w=>fluid(w) && !w.branch);
    const main=branch ? before.wires.find(w=>w.branch).branch.parent : index>=0 ? index : before.wires.findIndex(w=>!w.branch);
    const wire=before.wires[main], removed=new Set([main]);
    before.wires.forEach((w,i)=>{if (w.branch && removed.has(w.branch.parent)) removed.add(i);});
    $("wires").querySelectorAll(":scope > .wire")[main].dispatchEvent(new app.MouseEvent("click",{bubbles:true}));
    assert(equal(before,state()) && doc.querySelectorAll(".related-wire").length===removed.size-1,"選取主線或分支錯誤");
    $("delete").click();
    const cut=state();
    const kept=before.wires.filter((_,i)=>!removed.has(i));
    assert(equal(cut.components,before.components) && equal(cut.wires,kept.map(w=>w.branch ?
      {...w,branch:{...w.branch,parent:kept.indexOf(before.wires[w.branch.parent])}} : w)),"拆線變更屬性或其他線路");
    history("undo",before);
    history("redo",cut);
    for (const i of [...removed].reverse()) {
      const w=before.wires[i];
      port(w.to); port(w.from);
    }
    verify(before,"反向重接");
    assert(engine.generate(state(),true)===original,"重接後的求解程式碼不同");
    for (let i=0;i<removed.size;i++) $("undo").click();
    verify(cut,"復原重接");
    for (let i=0;i<removed.size;i++) $("redo").click();
    verify(before,"重做重接");

    const group=new Set([wire.from.id,wire.to.id]);
    for (const i of removed) group.add(before.wires[i].from.id);
    const linked=before.wires.find(w=>group.has(w.from.id)!==group.has(w.to.id) &&
      ![w.from,w.to].some(e=>["stateGraphRoot","towerData"].includes(describe(before,e).type)));
    if (linked) { group.add(linked.from.id); group.add(linked.to.id); }
    const effective=engine.resolveMedia(before);
    for (const id of [...group]) for (const medium of Object.values(effective.get(id)||{})) group.add(medium);
    const originals=before.components.filter(p=>group.has(p.id));
    select([...group]);
    menu(wire.from.id,"copy-part");
    menu(wire.from.id,"paste-part");
    assert($("wire-warning").hidden,"貼上後繞線異常 "+$("wire-warning").textContent);
    const pasted=state(), copies=pasted.components.slice(before.components.length), newWires=pasted.wires.slice(before.wires.length);
    assert(copies.length===group.size,"貼上數量錯誤 "+$("message").textContent);
    assert(equal(before.components,pasted.components.slice(0,before.components.length)) &&
      equal(before.wires,pasted.wires.slice(0,before.wires.length)),"貼上改動原件");
    const ids=new Map(originals.map((p,i)=>[p.id,copies[i].id]));
    const dx=copies[0].x-originals[0].x, dy=copies[0].y-originals[0].y;
    const errors=[];
    const resolved=engine.resolveMedia(pasted);
    for (const [i,p] of originals.entries()) {
      const copy=copies[i], expected={...p,id:copy.id,x:p.x+dx,y:p.y+dy};
      for (const [field,oldId] of Object.entries(effective.get(p.id)||{})) {
        const wanted=ids.get(oldId) || oldId;
        if (resolved.get(copy.id)?.[field]!==wanted) errors.push(copy.id+"."+field+" 未使用 "+wanted);
        if (p[field] || copy[field]) expected[field]=wanted;
      }
      assert(Object.keys(copy).length===Object.keys(expected).length && Object.keys(expected).every(k=>equal(copy[k],expected[k])),p.id+" 副本屬性錯誤");
    }
    const internal=before.wires.filter(w=>group.has(w.from.id) && group.has(w.to.id));
    assert(newWires.length===internal.length,"內部連線數量不同");
    internal.forEach((w,i)=>{
      const c=newWires[i];
      for (const side of ["from","to"]) assert(c[side].id===ids.get(w[side].id) && c[side].port===w[side].port,"副本端點錯誤");
      const parent=w.branch ? internal.indexOf(before.wires[w.branch.parent]) : -1;
      assert(parent<0 ? !c.branch : c.branch?.parent===before.wires.length+parent && c.branch.fraction===w.branch.fraction,"分支錯誤");
    });
    const copiedIds=copies.map(p=>p.id);
    const moveX=dx<0 ? -144 : 144, moveY=dy<0 ? -120 : 120;
    const moved=structuredClone(pasted);
    for (const p of moved.components.slice(before.components.length)) { p.x+=moveX; p.y+=moveY; }
    for (const w of moved.wires.slice(before.wires.length)) for (const pt of w.route||[]) { pt.x+=moveX; pt.y+=moveY; }
    drag(copies.at(-1).id,moveX,moveY);
    assert($("wire-warning").hidden,"移動後繞線異常 "+$("wire-warning").textContent);
    verify(moved,"群組移動");
    history("undo",pasted);
    if (!equal(app.pickedParts().map(p=>p.id),copiedIds)) errors.push("復原移動後遺失群組選取");
    history("undo",before);
    assert(equal(app.pickedParts().map(p=>p.id),originals.map(p=>p.id)),"復原貼上後遺失原選取");
    history("redo",pasted);
    history("redo",moved);
    if (!equal(app.pickedParts().map(p=>p.id),copiedIds)) errors.push("重做移動後遺失群組選取");
    history("undo",pasted);
    history("undo",before);
    assert(engine.generate(state(),true)===original,"復原後求解輸入變更");
    assert(!errors.length,errors.join(" / "));
    return [removed.size,group.size,internal.length,media(before).length];
  }
  function partialCircuit() {
    app.installModel(app.system2Model());
    app.addComponent("medium",1680,-384);
    select(["cooCoi"]);
    const input=$("properties").querySelector('[data-field="medium2Id"]');
    input.value="MediumA2";
    input.dispatchEvent(new app.Event("change",{bubbles:true}));
    const before=state();
    assert(!describe(before,{id:"fan"}).mediumId && engine.resolveMedia(before).get("fan").mediumId==="MediumA2","風機未繼承第二個介質");
    select(["senTemSupAir","fan"]);
    menu("fan","duplicate-part");
    const pasted=state(), copies=pasted.components.slice(before.components.length);
    assert(copies.length===2 && copies.every(p=>engine.resolveMedia(pasted).get(p.id).mediumId==="MediumA2"),"部分迴路遺失介質");
    $("add-sheet").click();
    assert(state().components.length===0 && app.pickedParts().length===0,"選取跨 Case");
    $("sheet-tabs").querySelector("button").click();
    verify(pasted,"切換 Case");
    assert(equal(app.pickedParts().map(p=>p.id),copies.map(p=>p.id)),"切換 Case 後遺失群組");
    history("undo",before);
    history("redo",pasted);
    history("undo",before);
  }
  let failures=0;
  const confirm=app.confirm;
  app.confirm=()=>true;
  const samples=[["SpaceCooling.System1",app.system1Model()],["SpaceCooling.System2",app.system2Model()],
    ...Array.from(engine.tutorials.keys(),key=>[key,engine.createTutorial(key)])];
  try {
    assert(samples.length===28,"範例數量不符");
    for (const [key,sample] of samples) {
      try { const stats=run(sample); out.textContent+="PASS "+key+" "+stats.join("/")+"\n"; }
      catch (e) { failures++; out.textContent+="FAIL "+key+" "+e.message+"\n"; }
    }
    for (const [name,test] of [["主線與分支",()=>run(app.system1Model(),true)],["部分迴路及 Case",partialCircuit]]) {
      try { test(); out.textContent+="PASS "+name+"\n"; }
      catch (e) { failures++; out.textContent+="FAIL "+name+" "+e.message+"\n"; }
    }
  } finally { app.confirm=confirm; }
  out.dataset.failures=failures;
});
