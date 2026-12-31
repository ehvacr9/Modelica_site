// Orthographic mechanical preview. World axes are X, depth, elevation.
// Dimensions are illustrative. Connectivity and positions come from the canvas.
const PumpPreview=(()=>{
  const el=id=>document.getElementById(id);
  const canvas=el("plant-canvas"), ctx=canvas.getContext("2d");
  const tau=2*Math.PI, sin=Math.sin, cos=Math.cos;
  const steel=0xb6c7d4, iron=0x354f68, pipe=0x2086be, blue=0x1457a0;
  const gold=0xe79735, dark=0x20374e, aqua=0x128f91;
  const faces=[], tags=[], shadows=[];
  // Revolve each profile around its local shaft axis.
  function turn(x,y,z,axis,profile,color,n=32) {
    if(compact) n=Math.min(n,10);
    let prev;
    for (const [t,r] of profile) {
      const ring=[];
      for (let i=0;i<n;i++) {
        const a=i*tau/n,u=r*cos(a),v=r*sin(a);
        ring.push(axis===0?[x+t,y+u,z+v]:axis===1?[x+u,y+t,z+v]:[x+u,y+v,z+t]);
      }
      if (prev) for(let i=0;i<n;i++) {
        const j=(i+1)%n;
        faces.push([prev[i],prev[j],ring[j],ring[i],color]);
      }
      prev=ring;
    }
  }
  function shaft(x,y,z,axis,length,r,color,n) {
    const h=length/2,b=Math.min(r*.09,h*.35);
    turn(x,y,z,axis,[[-h,0],[-h,r-b],[b-h,r],[h-b,r],[h,r-b],[h,0]],color,n);
  }
  function box(x,y,z,w,d,h,c) {
    const p=Array.from({length:8},(_,i)=>[x+(i&1?w:-w)/2,y+(i&2?d:-d)/2,z+(i&4?h:-h)/2]);
    for(const ids of [[0,1,3,2],[4,5,7,6],[0,1,5,4],[2,3,7,6],[0,2,6,4],[1,3,7,5]])
      faces.push([...ids.map(i=>p[i]),c]);
  }
  function flange(x,y,z,r=.42) {
    shaft(x,y,z,0,.21,r,steel);
    shaft(x,y,z,0,.035,r+.005,dark);
    for(let i=0;i<8;i++) shaft(x,y+r*.8*cos(i*tau/8),z+r*.8*sin(i*tau/8),0,.28,.043,iron,6);
  }
  function support(x,y,z,axis) {
    box(x,y,.065,.7,.7,.13,iron);
    shaft(x,y,z/2,2,z,.112,steel);
    shaft(x,y,z,axis,.16,.26,iron);
  }
  function loss(x,y) {
    for(const side of [-1,1]) flange(x+side*.59,y,1);
    shaft(x,y,1,0,.98,.29,iron);
    shaft(x,y,1,0,.76,.346,gold);
    for(const s of [-1,1]) shaft(x+s*.29,y,1,0,.05,.36,steel);
    shaft(x,y,1.37,2,.23,.09,iron,8);
  }
  function pump(y) {
    box(0,y,.1,2.44,1.95,.2,iron);
    box(0,y,.23,2.16,1.74,.09,steel);
    box(0,y,.4,1.22,1.21,.38,blue);
    for(const s of [-1,1]) {
      flange(s*1.12,y,1,.47);
      shaft(s*.76,y,1,0,.53,.32,blue);
      for(const q of [-1,1]) shaft(.93*s,y+.72*q,.31,2,.1,.09,dark,6);
    }
    turn(0,y,1,2,[[-.58,.4],[-.48,.71],[-.22,.86],[.18,.86],[.41,.76],[.54,.61]],blue,48);
    shaft(0,y,1.52,2,.14,.83,iron);
    shaft(0,y,1.64,2,.1,.8,steel);
    for(let i=0;i<12;i++) shaft(.71*sin(i*tau/12),y+.71*cos(i*tau/12),1.72,2,.08,.055,dark,6);
    shaft(0,y,1.9,2,.48,.48,dark);
    shaft(0,y,1.91,2,.13,.51,steel);
    shaft(0,y,2.19,2,.22,.75,blue);
    shaft(0,y,2.88,2,1.26,.59,blue);
    if(!compact) for(let i=0;i<24;i++) shaft(.6*sin(i*tau/24),y+.6*cos(i*tau/24),2.87,2,1.15,.063,0x2471bc,8);
    box(0,y-.67,2.89,.77,.32,.69,iron);
    box(0,y-.85,2.89,.68,.06,.6,0x2365a6);
    box(0,y-.89,2.89,.43,.02,.21,steel);
    shaft(0,y,3.51,2,.13,.69,steel);
    shaft(0,y,3.72,2,.33,.69,blue);
    shaft(0,y,3.9,2,.04,.55,dark);
    for(let i=-5;i<=5;i++) box(0,y+i*.088,3.94,2*Math.sqrt(.27-(i*.088)**2),.037,.04,steel);
    shaft(0,y,3.97,2,.06,.16,blue);
  }
  const palette={water:pipe,air:0x60b6bb,heat:0xda6742,signal:0x7758c2,boolean:0xab4299,weather:gold};
  let bounds=[], compact=false;
  const unit=32;
  const height=domain=>domain==="water" || domain==="air" ? 1 : domain==="heat" ? 1.21 : 1.56;
  const radius=domain=>domain==="water" ? .18 : domain==="air" ? .21 : .067;
  function segment(x,y,X,Y,h,r,c) {
    const length=Math.hypot(X-x,Y-y);
    if(length<.001) return;
    const axis=Math.abs(Y-y)>Math.abs(X-x)?1:0;
    shaft((x+X)/2,(y+Y)/2,h,axis,length,r,c,compact?8:20);
    if(r>.1 && length>2.2) {
      shadows.push([(x+X)/2,(y+Y)/2,axis ? .45 : length,axis ? length : .45]);
      if(length>5) support((x+X)/2,(y+Y)/2,h,axis);
    }
  }
  function elbow(x,y,h,r,c) {
    turn(x,y,h,2,Array.from({length:9},(_,i)=>[-r*cos(i*Math.PI/8),r*sin(i*Math.PI/8)]),c,compact?8:16);
  }
  function vessel() {
    shaft(0,0,.15,2,.28,.83,iron);
    turn(0,0,0,2,[[.22,.61],[.42,.83],[1.9,.83],[2.1,.76],[2.27,.49],[2.33,0]],aqua,36);
    for(const h of [.5,1.86]) shaft(0,0,h,2,.11,.86,steel);
    shaft(0,0,2.34,2,.15,.24,iron);
    shaft(0,0,2.43,2,.06,.28,steel);
    return 2.46;
  }
  // Generic equipment is represented by a cabinet with connection stubs.
  function cabinet(type,fluid) {
    const medium=type==="medium" || type==="waterMedium";
    const color=medium?aqua:fluid?0x477693:0x6659ae;
    if(medium) {
      shaft(0,0,.16,2,.22,.79,iron);
      shaft(0,0,.79,2,1.1,.69,color);
      shaft(0,0,1.36,2,.09,.69,steel);
      return 1.4;
    }
    box(0,0,.12,1.62,1.52,.24,iron);
    box(0,0,.98,1.62,1.48,1.5,color);
    box(0,0,1.78,1.7,1.56,.12,steel);
    box(0,-.755,1.23,1.17,.05,.47,dark);
    box(-.12,-.79,1.23,.72,.03,.22,0x82ded8);
    for(let i=0;i<3;i++) box(0,-.76,.55+i*.12,1.14,.05,.045,steel);
    return 1.86;
  }
  function equipment(part,X,Y) {
    const ports=CircuitEngine.ports(part).map(name=>({
      ...WireRouter.port(part,name),domain:CircuitEngine.connectorDomain(part.type,name)
    }));
    const fluids=ports.filter(p=>["water","air"].includes(p.domain));
    const start=faces.length;
    const inline=fluids.length===2 && fluids[0].dx===-fluids[1].dx && fluids[0].dy===-fluids[1].dy;
    const pumpBody=inline && /Pump$/.test(part.type);
    const resistance=inline && /Loss$/.test(part.type);
    let top;
    if (pumpBody) { pump(0); top=4.02; }
    else if(resistance) { loss(0,0); top=1.48; }
    else if(/returnWater|mixingVolume|[Tt]ank|[Vv]olume/.test(part.type)) top=vessel();
    else top=cabinet(part.type,fluids.length);
    // Orient detailed inline bodies along the actual fluid connector axis.
    const angle=inline && (pumpBody || resistance) ? Math.atan2(-fluids[1].dy,fluids[1].dx) : (part.rotation||0)*-Math.PI/180;
    const a=cos(angle),b=sin(angle), seen=new Set();
    for(let i=start;i<faces.length;i++) for(let j=0;j<4;j++) {
      const p=faces[i][j];
      if(seen.has(p)) continue;
      seen.add(p);
      const [x,y]=p;
      p[0]=X+x*a-y*b;
      p[1]=Y+x*b+y*a;
    }
    shadows.push([X,Y,2,2]);
    tags.push([part.id,X,Y,top]);
    for(const port of ports) {
      const x=(port.x-part.x-60)/unit, y=(part.y+36-port.y)/unit;
      const h=height(port.domain), r=radius(port.domain), c=palette[port.domain]||iron;
      segment(X+(port.dx?0:x),Y+(port.dy?0:y),X+x,Y+y,h,r,c);
      shaft(X+x,Y+y,h,port.dx?0:1,.095,r*1.27,steel,12);
    }
  }

  // A one-zone thermal network describes a lumped envelope, not individual walls.
  function roomNetwork(data) {
    const byType=type=>data.components.find(p=>p.type===type);
    const room=byType("mixingVolume"), wall=byType("thermalConductor");
    const outside=byType("fixedTemperature"), gain=byType("fixedHeatFlow");
    const read=(p,key="value")=>{
      try {return CircuitEngine.evaluateParameter(data,p[key]);}
      catch {return NaN;}
    };
    if(byType("coolingCoil")) return coolingNetwork(data,room,wall,gain,byType,read);
    if(!room || !wall || !outside || !gain || data.components.length!==4+Number(!!byType("medium")) || data.wires.length!==3) return;
    const connected=(a,b)=>data.wires.some(({from,to})=>
      (from.id===a.id && to.id===b.id)||(from.id===b.id && to.id===a.id));
    if(!connected(wall,outside) || !connected(wall,room) || !connected(gain,room)) return;
    return {room,wall,outside,gain,volume:read(room),temperature:read(outside)-273.15,conductance:read(wall),power:read(gain)};
  }

  // Walk the physical ports, independent of instance names and drawing order.
  function coolingNetwork(data,room,wall,gain,byType,read) {
    const partsById=new Map(data.components.map(p=>[p.id,p]));
    const links=new Map();
    for(const {from,to} of data.wires) {
      for(const [a,b] of [[from,to],[to,from]]) {
        const key=a.id+":"+a.port;
        if(!links.has(key)) links.set(key,[]);
        links.get(key).push(b);
      }
    }
    const peer=(part,port,type,end)=> {
      const matches=links.get(part?.id+":"+port)?.filter(b=>b.port===end &&
        partsById.get(b.id)?.type===type);
      if(matches?.length===1) return partsById.get(matches[0].id);
    };
    const hex=byType("heatRecovery"),coil=byType("coolingCoil"),fan=byType("airFan");
    const air=byType("outside"),source=byType("waterSource"),sink=byType("waterSink");
    const weather=byType("weatherReader"),bus=byType("weatherBus"),temp=byType("prescribedTemperature");
    const before=peer(hex,"n","temperatureSensor","p"),after=peer(fan,"p","temperatureSensor","n");
    const flow=peer(fan,"signal","realConstant","p");
    const converter=peer(source,"n","cdlBooleanToReal","pin1");
    const water=converter || peer(source,"n","realConstant","p");
    const feedback=[], controlEdges=[];
    let control;
    if(converter) {
      const controller=peer(converter,"pin0","cdlHysteresis","pin1");
      const diff=peer(controller,"pin0","subtract","pin1");
      const set=peer(diff,"pin0","realConstant","p");
      const probe=peer(diff,"pin2","heatProbe","pin1");
      if(!controller || !diff || !set || !probe || set===flow || peer(probe,"pin0","mixingVolume","p")!==room) return;
      feedback.push(controller,diff,set,probe);
      controlEdges.push([room,"p",probe,"pin0"],[probe,"pin1",diff,"pin2"],
        [set,"p",diff,"pin0"],[diff,"pin1",controller,"pin0"],[controller,"pin1",converter,"pin0"]);
      // Hysteresis input is setpoint minus room temperature.
      const target=read(set)-273.15, low=read(controller,"uLow"), high=read(controller,"uHigh");
      control={controller,probe,target,cold:target-high,hot:target-low,
        coldFlow:read(converter,"realTrue"),hotFlow:read(converter,"realFalse")};
    }
    const parts=[room,wall,gain,hex,coil,fan,air,source,sink,weather,bus,temp,flow,water,...feedback];
    if(parts.some(p=>!p) || flow===water || (before && before===after)) return;
    const edges=[...controlEdges,
      [weather,"p",bus,"p"],[weather,"p",air,"signal"],[bus,"n",temp,"n"],
      [temp,"p",wall,"p"],[wall,"n",room,"p"],[gain,"p",room,"p"],
      [fan,"n",room,"fluid1"],[room,"fluid2",hex,"fluid1"],
      [air,"p",hex,"p"],[air,"n",hex,"fluid2"],
      [source,"p",coil,"p"],[coil,"n",sink,"p"],
      [flow,"p",fan,"signal"],[water,converter?"pin1":"p",source,"n"],
      [before||hex,"n",coil,"fluid1"],[coil,"fluid2",after||fan,"p"]
    ];
    if(before) edges.push([hex,"n",before,"p"]);
    if(after) edges.push([after,"n",fan,"p"]);
    if(edges.length!==data.wires.length || edges.some(([a,p,b,q])=>peer(a,p,b.type,q)!==b)) return;
    if(data.components.some(p=>!parts.includes(p) && p!==before && p!==after && !["medium","waterMedium"].includes(p.type))) return;
    return {room,wall,gain,outside:weather,temperature:read(weather)-273.15,volume:read(room),
      conductance:read(wall),power:read(gain),cooling:{hex,coil,fan,before,after,flow:read(flow),control,water:converter?undefined:read(water)}};
  }

  function roomControl({probe,controller,target},fmt) {
    // Wall-mounted room sensor between the windows.
    box(0,2.89,1.64,.82,.18,.8,iron);
    box(0,2.77,1.64,.74,.09,.72,0xf6f8fc);
    box(0,2.71,1.75,.56,.05,.28,aqua);
    for(const x of [-.19,0,.19]) shaft(x,2.7,1.43,1,.04,.054,iron);
    // Control enclosure and signal conduit to the chilled-water inlet.
    const violet=0x8055b8;
    box(4.2,-5.91,.23,1.27,.83,.29,iron);
    box(4.2,-5.91,1.21,1.16,.73,1.76,steel);
    box(4.2,-6.29,1.21,1.01,.07,1.6,0xf1f4fa);
    box(4.2,-6.34,1.61,.8,.06,.5,dark);
    box(4.2,-6.38,1.61,.66,.04,.36,violet);
    for(let i=0;i<5;i++) box(4.2,-6.34,.65+i*.085,.68,.05,.035,iron);
    shaft(1.68,-6.09,.17,0,5.04,.046,violet);
    shaft(-.84,-6.09,.32,2,.33,.046,violet);
    box(-.84,-6.09,.54,.32,.33,.34,violet);
    tags.push(["室溫感測 "+probe.id+" · 設定 "+fmt(target)+" °C",0,2.73,1.99],
      ["冰水控制 "+controller.id,4.2,-6.27,2.1]);
  }

  function controlCaption(c) {
    if(![c.cold,c.hot,c.coldFlow,c.hotFlow].every(Number.isFinite) || c.cold>=c.hot)
      return "請檢查室溫設定、遲滯上下限及冰水流量";
    const round=n=>Number(n.toFixed(3));
    return "冰水流量設定 · 室溫 < "+round(c.cold)+" °C → "+round(c.coldFlow)+
      " kg/s · > "+round(c.hot)+" °C → "+round(c.hotFlow)+" kg/s · 區間內維持前一狀態";
  }

  function airHandler({hex,coil,fan,before,after,flow,water,control},fmt) {
    if(control) roomControl(control,fmt);
    const supply=0x409fd1, exhaust=0xd6a261, y=-4.9;
    box(0,-4.92,-.18,10.46,3.34,.42,iron);
    box(0,-4.92,.035,10.42,3.32,.08,0xcbd6dd);
    // Parallel outdoor intake and discharge, with a shared recovery core.
    for(const [x,color] of [[-3.95,exhaust],[3.95,supply]]) {
      box(x,-3.42,2.51,.64,3.55,.53,color);
      box(x,y,1.65,.64,.6,1.74,color);
      box(x,-1.74,2.45,1,.83,.3,steel);
      for(let i=-3;i<=3;i++) box(x+i*.12,-1.74,2.61,.075,.65,.04,iron);
      for(const t of [-4.4,-3.08,-2.43]) box(x,t,2.51,.7,.08,.59,steel);
      turn(x,-3.79,2.82,1,[[-.33,.05],[.07,.05],[.07,.17],[.36,0]].map(([t,r])=>[x>0?t:-t,r]),0xffffff);
    }
    box(-4.89,y,.87,1.26,.72,.57,supply);
    box(-4.89,y,1.67,1.26,.72,.57,exhaust);
    for(const z of [.87,1.67]) {
      box(-5.53,y,z,.12,.92,.78,iron);
      for(let i=-2;i<=2;i++) box(-5.61,y,z+.124*i,.13,.84,.064,steel);
    }
    box(-3.61,y,1.13,1.6,1.35,2.05,iron);
    for(let i=0;i<12;i++) box(-4.27+i*.12,y-.69,1.14,.088,.08,1.81,i%2?supply:exhaust);
    box(.71,y,.87,6.53,.85,.69,steel);
    for(const x of [-2.5,-1.17,.5,1.55,3.18]) box(x,y,.87,.09,.97,.81,iron);
    for(const [sensor,x] of [[before,-1.86],[after,1]]) if(sensor) {
      shaft(x,y,1.38,2,.36,.05,iron);
      box(x,y,1.64,.37,.28,.31,gold);
      box(x,y-.15,1.65,.24,.04,.16,dark);
    }
    box(-.34,y,.93,1.45,1.36,1.71,dark);
    for(let i=0;i<13;i++) box(-.94+i*.1,y-.7,.94,.056,.1,1.49,0x60ccd2);
    for(const [x,z,c] of [[-.84,.46,blue],[.15,1.42,aqua]]) {
      shaft(x,-6.14,z,1,1.21,.096,c);
      shaft(x,-6.61,z,1,.09,.15,iron);
      shaft(-.34,-5.7,z,0,1.27,.08,c);
    }
    box(2.37,y,.94,1.51,1.34,1.72,iron);
    shaft(2.37,-5.6,.94,1,.16,.69,steel);
    shaft(2.37,-5.7,.94,1,.09,.6,blue);
    for(let i=0;i<8;i++) {
      const blade=(a,r)=>[2.37+r*cos(a),-5.76,.94+r*sin(a)];
      const a=i*tau/8;
      faces.push([blade(a,.12),blade(a+.16,.58),blade(a+.6,.55),blade(a+.36,.12),0xe3f4ff]);
    }
    shaft(2.37,-5.78,.94,1,.13,.16,iron);
    tags.push(["熱回收 "+hex.id,-3.57,-5.66,.12,true],
      ["冷卻盤管 "+coil.id+(control?"":" · "+fmt(water)+" kg/s"),-.32,-6.48,.16,true],
      ["送風機 "+fan.id+" · "+fmt(flow)+" kg/s",2.47,-5.8,.12,true]);
  }

  function furnish(x,y) {
    // Work surface, steel frame, drawers and computer.
    const wood=0xd49c63;
    for(const s of [-1,1]) {
      box(x+s*.93,y,.42,.09,.76,.76,iron);
      box(x+s*.93,y,.12,.13,.86,.09,dark);
    }
    box(x,y,.79,2.2,.94,.095,wood);
    box(x+.66,y,.43,.44,.71,.65,0xe6e8e6);
    for(let i=0;i<3;i++) box(x+.66,y-.37,.25+i*.19,.22,.032,.025,iron);
    box(x,y+.18,.86,.4,.24,.04,iron);
    box(x,y+.22,1.1,.08,.06,.44,dark);
    box(x,y+.2,1.33,1.01,.09,.58,dark);
    box(x,y+.15,1.33,.94,.015,.5,0x3984aa);
    box(x-.24,y+.14,1.35,.37,.012,.37,0x99d7dd);
    for(let i=0;i<4;i++) box(x+.18,y+.14,1.45-i*.08,.33-i*.045,.012,.027,0xe5f1fb);
    box(x,y-.2,.86,.7,.25,.04,0x506478);
    shaft(x-.73,y-.11,.95,2,.22,.092,0xf5f4ed,16);
    // Task chair.
    y-=1.02;
    shaft(x,y,.29,2,.39,.05,iron);
    for(let i=0;i<5;i++) shaft(x+.26*cos(i*tau/5),y+.26*sin(i*tau/5),.125,2,.14,.066,dark,10);
    shaft(x,y,.175,2,.045,.31,dark,16);
    box(x,y,.51,.7,.62,.14,0x167c86);
    box(x,y-.29,.85,.68,.12,.67,0x258e97);
    box(x,y-.37,.77,.07,.055,.58,iron);
    for(const s of [-1,1]) box(x+s*.36,y,.7,.065,.48,.062,iron);
  }

  function planter(x,y) {
    turn(x,y,0,2,[[.06,.26],[.68,.37],[.72,.37],[.72,0]],0xfbf9ef);
    shaft(x,y,.735,2,.04,.326,0x684736);
    for(let i=0;i<17;i++) {
      const angle=i*2.4, dx=cos(angle),dy=sin(angle), L=.24+.09*(i%5),h=1.94-.18*(i%5);
      const a=[x,y,.7],b=[x+L*dx,y+L*dy,h],m=[x+.47*L*dx,y+.47*L*dy,h-.27];
      faces.push([a,[m[0]-.115*dy,m[1]+.115*dx,m[2]],b,[m[0]+.115*dy,m[1]-.115*dx,m[2]], [0x256657,0x509963,0x67aa79][i%3]]);
    }
  }

  // Identify control functions from their connected inputs and outputs.
  // A wired OpenLoop block is still a placeholder, not an active feedback loop.
  function controlPanel(data) {
    const parts=new Map(data.components.map(p=>[p.id,p]));
    function target(part,port,type,end) {
      for(const {from,to} of data.wires) {
        const [a,b]=from.id===part.id?[from,to]:[to,from];
        if(a.id===part.id && a.port===port && b.port===end && parts.get(b.id)?.type===type) return parts.get(b.id);
      }
    }
    const roles=[
      ["BoilerReturn","鍋爐回水",[[0,"waterProbe",2],[1,"threeWay",3]]],
      ["EquipmentOnOff","設備啟停",[[0,"boiler",3],[1,"cdlBooleanToReal",0],[3,"cdlBooleanToReal",0]]],
      ["SystemOnOff","系統啟停",[[0,"heatProbe",1],[2,"heatProbe",1]]],
      ["RadiatorSupply","散熱器供水",[[0,"heatProbe",1],[2,"waterProbe",2],[1,"threeWay",3]]]
    ];
    const modules=roles.map(([type,label,pins])=>{
      const part=data.components.find(p=>p.type===type || p.type==="OpenLoop"+type);
      if(!part || !pins.every(([a,t,b])=>target(part,"pin"+a,t,"pin"+b))) return;
      return {label,part,active:part.type===type};
    });
    if(modules.every(Boolean) && target(modules[2].part,"pin1",modules[1].part.type,"pin2")) {
      const active=modules.filter(m=>m.active);
      return {modules,title:active.length===4?"完整閉迴路控制":active.length?active.at(-1).label+"控制":"開迴路控制架構",
        caption:"青綠色為回授控制 · 灰色為開迴路 · 已啟用 "+active.length+" / 4 組回授"};
    }
    const fixed=data.components.filter(p=>p.type==="realConstant");
    const commands=fixed.map(part=>{
      const pump=target(part,"p","waterPump","pin2");
      const valve=target(part,"p","threeWay","pin3");
      let label;
      if(pump) label=target(pump,"pin0","boiler","pin1")?"鍋爐泵":"散熱器泵";
      if(valve) label=target(valve,"pin1","waterProbe","pin0")?"回水閥":"供水閥";
      if(target(part,"p","boiler","pin2")) label="鍋爐";
      return {part,label};
    });
    if(commands.length===5 && commands.every(m=>m.label) && new Set(commands.map(m=>m.label)).size===5)
      return {modules:commands,title:"固定指令供暖",caption:"橙色為固定指令 · 鍋爐、兩部泵浦及兩只三通閥各一路"};
  }

  function panelScene({modules}) {
    const y=-8.32, width=9/modules.length;
    box(0,-7.93,-.18,10.46,2.68,.42,iron);
    box(0,-7.93,.035,10.42,2.66,.08,0xcbd6dd);
    box(0,y,.2,9.36,1.12,.25,dark);
    box(0,y,1,9.28,1,1.42,iron);
    box(0,y,1.74,9.4,1.1,.1,steel);
    modules.forEach(({label,active},i)=>{
      const x=(i-(modules.length-1)/2)*width;
      const color=active===undefined?gold:active?aqua:0x8795a3;
      box(x,y-.53,1,width-.06,.08,1.32,0xf1f4f6);
      box(x,y-.59,1.26,width-.35,.08,.58,dark);
      box(x,y-.64,1.26,width-.5,.04,.42,color);
      box(x,y,1.81,width-.13,.76,.05,color);
      for(const dx of [-.39,0,.39]) {
        shaft(x+dx,y-.63,.65,1,.16,.135,iron);
        shaft(x+dx,y-.73,.65,1,.07,.09,dx===0?color:steel);
      }
      tags.push([label,x,y-.65,.36,true]);
    });
  }

  // The example gate already checks every port pair. Select equipment by
  // role in the water train, keeping open boundary supplies distinct from boilers.
  function heatingNetwork(data) {
    const byType=t=>data.components.find(p=>p.type===t);
    const gain=byType("schedule");
    if(!gain || !byType("heatCapacitor")) return;
    const neighbor=(part,type)=>data.components.find(p=>p.type===type && data.wires.some(({from,to})=>
      (from.id===part?.id && to.id===p.id)||(to.id===part?.id && from.id===p.id)));
    const room=byType("mixingVolume"),wall=byType("thermalConductor");
    const weather=byType("weatherReader"),outside=weather||byType("fixedTemperature");
    const rad=neighbor(room,"radiator"),supply=neighbor(rad,"waterProbe");
    const boiler=byType("boiler"),primary=neighbor(boiler,"waterPump"),secondary=neighbor(supply,"waterPump");
    const sequence=byType("stateGraphRoot"), pid=byType("pid"), interlock=byType("andGate");
    const panel=boiler && controlPanel(data);
    const title=panel?panel.title:sequence?"狀態機循序控制":weather?"氣象驅動供暖":pid?"供回水溫度控制":
      interlock?"鍋爐與泵浦連鎖":boiler?"鍋爐與雙泵迴路":rad?"外部熱水供暖":"房間熱平衡";
    const read=expr=>{
      try {return CircuitEngine.evaluateParameter(data,expr);}
      catch {return NaN;}
    };
    return {room,wall,outside,gain,volume:read(room.value),temperature:weather?NaN:read(outside.value)-273.15,
      conductance:read(wall.value),power:read(gain.load2),
      heating:{title,panel,rad,boiler,primary,secondary,weather,sequence,pid,interlock,
        output:read(boiler?.Q_flow_nominal),capacity:read(byType("heatCapacitor").C)}};
  }

  function heatingPlant({panel,rad,boiler,primary,secondary,weather,sequence,pid,interlock,output,capacity},fmt) {
    const hot=0xd64e31,cold=0x347fae,white=0xf6f6ee;
    // Thermal mass is represented by the room fabric, not a separate tank.
    tags.push(["室內熱容量 · "+fmt(capacity/1000)+" kJ/K",0,2.8,1.55]);
    if(weather) {
      shaft(-6.6,-1.5,1.13,2,2.1,.06,iron);
      for(let i=0;i<5;i++) shaft(-6.6,-1.5,1.35+i*.1,2,.07,.29,white);
      shaft(-6.6,-1.5,2.2,0,1.06,.04,iron);
      for(const x of [-7.1,-6.1]) shaft(x,-1.5,2.26,2,.16,.14,steel);
    }
    if(!rad) return;
    // Wall thermostat and finned radiator with two floor connections.
    box(0,2.85,1.36,.67,.18,.75,white);
    box(0,2.74,1.46,.5,.055,.3,aqua);
    for(const z of [.36,1.05]) shaft(2,-1.84,z,0,2.48,.083,iron);
    for(let i=0;i<15;i++) box(.95+i*.15,-1.84,.71,.118,.37,.95,white);
    for(const [x,y,z,color] of [[.8,-4.27,1.05,hot],[3.2,-5.74,.36,cold]]) {
      shaft(x,-1.84,(z+.67)/2,2,Math.abs(z-.67)+.18,.09,color);
      shaft(x,(y-1.84)/2,.67,1,-1.84-y+.18,.09,color);
      for(const t of [-2.6,-3.67]) shaft(x,t,.67,1,.09,.13,iron);
    }
    tags.push(["散熱器 "+rad.id,2,-1.84,1.22]);
    box(0,-4.92,-.18,10.46,3.34,.42,iron);
    box(0,-4.92,.035,10.42,3.32,.08,0xcbd6dd);
    const start=boiler?-3.32:-4.56;
    for(const [x,y,color] of [[.8,-4.27,hot],[3.2,-5.74,cold]]) {
      shaft((x+start)/2,y,.67,0,x-start+.14,.096,color);
      if(!boiler) {
        shaft(start,y,.67,0,.5,.28,color);
        shaft(start-.26,y,.67,0,.1,.34,iron);
      }
    }
    function circulator(x,part) {
      const y=-4.27;
      box(x,y,.2,.88,.8,.23,iron);
      shaft(x,y,.67,1,.67,.44,blue);
      shaft(x,y-.4,.67,1,.17,.34,steel);
      shaft(x,y-.54,.67,1,.15,.27,dark);
      shaft(x,y-.63,.67,1,.06,.14,aqua);
      for(const s of [-1,1]) shaft(x+s*.5,y,.67,0,.09,.2,iron);
      tags.push([part===primary?"鍋爐泵":"散熱器泵",x,y,1.08]);
    }
    circulator(-.02,secondary);
    if(!boiler) {
      tags.push(["外部熱水供回水",-4.5,-5,.75,true]);
      return;
    }
    circulator(-2.18,primary);
    // Boiler jacket, burner door, service plinth and flue.
    box(-4.19,-5,.21,1.84,2.24,.26,dark);
    box(-4.19,-5,1.32,1.73,2.08,2.04,0xb74232);
    box(-4.19,-5,2.38,1.8,2.15,.13,steel);
    shaft(-4.19,-6.1,1.08,1,.23,.63,iron);
    shaft(-4.19,-6.26,1.08,1,.16,.5,steel);
    shaft(-4.19,-6.39,1.08,1,.19,.33,dark);
    shaft(-4.19,-6.51,1.08,1,.1,.19,gold);
    box(-4.19,-6.07,1.99,1.42,.1,.32,dark);
    box(-4.46,-6.14,2,.65,.04,.2,aqua);
    shaft(-4.48,-4.46,2.97,2,1.13,.21,steel);
    shaft(-4.48,-4.46,3.51,2,.11,.29,iron);
    tags.push(["鍋爐 "+boiler.id+" · "+fmt(output/1000)+" kW",panel?-4.98:-4,-6.4,panel?1.83:.48,!panel]);
    // Cross connections between the primary and radiator headers.
    for(const [x,y,role] of [[-1.58,-5.74,"BoilerReturn"],[-.82,-4.27,"RadiatorSupply"]]) {
      shaft(x,-5,.67,1,1.51,.08,0xc58548);
      shaft(x,y,.8,2,.47,.18,gold);
      const regulated=pid || panel?.modules.some(m=>m.active && m.part.type===role);
      box(x,y,1.18,.44,.37,.36,regulated?0x167b80:iron);
    }
    if(panel) return panelScene(panel);
    if(!interlock && !pid && !sequence) return;
    box(4.31,-5.19,1.08,1.29,.81,1.98,steel);
    box(4.31,-5.62,1.1,1.16,.1,1.82,white);
    const rows=sequence?3:pid?2:1;
    for(let i=0;i<rows;i++) {
      box(4.31,-5.69,1.61-i*.4,.92,.07,.31,dark);
      box(4.2,-5.74,1.61-i*.4,.54,.04,.18,sequence?0x9c8cd7:pid?aqua:gold);
      shaft(4.61,-5.75,1.61-i*.4,1,.05,.056,white);
    }
    tags.push([sequence?"循序控制":pid?"雙迴路 PID":"啟停連鎖",4.31,-5.19,2.1]);
  }

  function roomScene({room,wall,outside,gain,volume,temperature,conductance,power,cooling,heating}) {
    const snow=temperature<=0;
    const white=0xf8f9f6,trim=0x49627a,oak=0xe7bd8b;
    const fmt=n=>Number.isFinite(n)?String(Number(n.toFixed(2))):"—";
    const metric=(p,n,unit)=>p.id+" · "+fmt(n)+" "+unit;
    // The reference zone uses 10 × 6 × 3 m. Keep the height and footprint ratio
    // when only a new volume is given, scaling all furnishings as schematic props.
    const size=Number.isFinite(volume)&&volume>0 ? Math.sqrt(volume/180) : 1;
    const scale=Math.max(.6,Math.min(2,size));
    box(0,0,-.18,10.46,6.48,.42,trim);
    box(0,0,.01,10.36,6.38,.11,0xb38b60);
    for(let i=0;i<24;i++) {
      const y=-2.875+.25*i;
      const start=-5+(i%3)*.98;
      for(let j=-1;j<4;j++) {
        const left=Math.max(-5,start+j*3),right=Math.min(5,start+j*3+3);
        if(right>left) box((left+right)/2,y,.065,right-left-.012,.24,.026,[oak,0xeac297,0xe5ba88,0xf2cea6][(i+j+4)%4]);
      }
    }
    // Back wall with two recessed window openings and exterior glazing.
    box(0,3.08,.47,10.36,.22,.94,white);
    box(0,3.08,2.855,10.36,.22,.45,white);
    for(const x of [-4.34,0,4.34]) box(x,3.08,1.78,x===0?1.4:1.68,.22,1.7,white);
    for(const x of [-2.1,2.1]) {
      box(x,3.09,1.78,2.84,.06,1.76,0xaad7ee);
      box(x,3.05,1.24,2.84,.04,.62,snow?0xe1f5ff:0xb0d7bd);
      for(const s of [-1,0,1]) box(x+s*1.4,2.98,1.78,.08,.16,1.82,trim);
      for(const z of [.94,2.2,2.63]) box(x,2.98,z,2.9,.16,.069,trim);
      box(x,2.89,.91,3.04,.4,.09,oak);
    }
    box(5.09,0,1.56,.24,6.36,3.04,0xe6eef0);
    box(4.96,0,.18,.07,6,.18,trim);
    box(0,2.95,.18,10,.07,.18,trim);
    // Low cut edges expose the layers of the envelope.
    for(const [offset,c] of [[-.08,white],[0,0xe4ad58],[.08,trim]]) {
      box(0,-3.09+offset,.21,10.4,.08,.39,c);
      box(-5.09+offset,0,.39,.08,6.22,.76,c);
      box(5.09+offset,0,3.1,.08,6.39,.055,c);
      box(0,3.08+offset,3.1,10.4,.08,.055,c);
    }
    // Door and framed prints.
    box(4.94,-1.96,1.19,.085,1.39,2.31,trim);
    box(4.87,-1.96,1.16,.07,1.23,2.16,0xc79566);
    box(4.81,-2.37,1.13,.11,.2,.05,iron);
    for(const y of [.18,1.52]) {
      box(4.93,y,1.95,.09,1.02,1.25,trim);
      box(4.87,y,1.95,.04,.94,1.17,white);
      box(4.84,y,1.98,.025,.73,.9,y>1?0x6bb1ac:0xe4a768);
      shaft(4.81,y,2.07,0,.035,.22,white);
    }
    box(.35,.87,.091,6.88,2.93,.03,0x819eae);
    box(.35,.87,.112,6.72,2.77,.018,0xa6bcc5);
    furnish(-1.45,1.63);
    furnish(1.76,1.63);
    planter(-4.19,2.09);
    planter(4.02,2.14);

    box(-6.78,0,-.18,3.1,6.48,.42,trim);
    box(-6.78,0,.04,3.06,6.42,.12,snow?0xe2f3ff:0x93b574);
    for(const [x,y,h] of [[-7.18,1.58,2.85],[-6.11,2.44,1.95],[-7.55,.2,1.52]]) {
      shaft(x,y,.37,2,.58,.11,0x855337);
      for(let i=0;i<3;i++) {
        const r=h*(.28-i*.046);
        turn(x,y,.22+h*(.1+i*.21),2,[[0,0],[0,r],[h*.45,0]],0x327965,10);
        if(snow) turn(x,y,.22+h*(.17+i*.21),2,[[0,r*.92],[h*.4,0]],white,10);
      }
    }
    // Heat input symbol, with downward arrows for heat removal.
    box(-2,-1.85,.16,1.94,.88,.16,trim);
    const heat=power<0?pipe:power>0?0xf67732:steel;
    for(let i=-5;i<=5;i++) box(-2+i*.153,-1.85,.52,.108,.64,.63,heat);
    if(Number.isFinite(power)&&power!==0) for(const x of [-2.56,-2,-1.44])
      turn(x,-1.85,1.32,2,[[-.34,.046],[.1,.046],[.1,.145],[.36,0]].map(([z,r])=>[Math.sign(power)*z,r]),heat);
    if(heating) heatingPlant(heating,fmt);
    if(cooling) airHandler(cooling,fmt);
    tags.push([heating?.weather?"室外氣象站":(cooling?"外氣參考 ":"室外 ")+metric(outside,temperature,"°C"),-6.65,-1.32,heating?.weather?2.32:.12],
      [(heating?"排程熱源 ":"室內熱源 ")+metric(gain,power,"W"),-2,-1.85,1.47],
      ["外殼熱導 "+metric(wall,conductance,"W/K"),0,3,3.13],
      ["室內空氣 "+metric(room,volume,"m³"),2.35,heating?.rad ? .4:-2.48,heating?.rad?1.5:.12]);
    bounds=[];
    for(const x of [-8.35,5.24]) for(const y of [heating?.panel?-9.4:cooling||heating?.rad?-6.8:-3.25,3.25])
      for(const z of [-.39,3.15]) bounds.push([x*scale,y*scale,z]);
    shadows.push([-1.55*scale,0,13.6*scale,6.6*scale]);
    if(cooling||heating?.rad) shadows.push([0,-4.92*scale,10.46*scale,3.34*scale]);
    if(heating?.panel) shadows.push([0,-7.93*scale,10.46*scale,2.68*scale]);
    const vertices=new Set();
    for(const f of faces) for(let i=0;i<4;i++) vertices.add(f[i]);
    for(const p of vertices){p[0]*=scale;p[1]*=scale;}
    for(const tag of tags){tag[1]*=scale;tag[2]*=scale;}
  }

  let roomMode=false;
  function build(data,paths,network) {
    faces.length=tags.length=shadows.length=0;
    compact=data.components.length>60;
    if(roomMode) return roomScene(network);
    const xs=[],ys=[];
    for (const part of data.components) { xs.push(part.x+60);ys.push(part.y+36); }
    for (const {route} of paths) for(const p of route) { xs.push(p.x);ys.push(p.y); }
    const cx=(Math.min(...xs)+Math.max(...xs))/2, cy=(Math.min(...ys)+Math.max(...ys))/2;
    const X=x=>(x-cx)/unit, Y=y=>(cy-y)/unit;
    bounds=xs.map((x,i)=>[X(x),Y(ys[i]),1]);
    for (const {route,domain,bridges} of paths) {
      const h=height(domain), r=radius(domain), c=palette[domain]||iron;
      for(let i=1;i<route.length;i++) {
        const p=route[i-1], q=route[i];
        let x=X(p.x);
        const y=Y(p.y),end=X(q.x),dir=Math.sign(end-x);
        // Raise an unconnected crossing above the other pipe, as on the canvas.
        for(const cross of bridges[i-1]||[]) {
          const middle=X(cross);
          const span=Math.min(.32,Math.abs(end-middle)/2,Math.abs(middle-x)/2);
          const left=middle-dir*span,right=middle+dir*span;
          segment(x,y,left,y,h,r,c);
          for(const at of [left,right]) {
            shaft(at,y,h+.31,2,.62,r,c,12);
            elbow(at,y,h,r,c);elbow(at,y,h+.62,r,c);
          }
          segment(left,y,right,y,h+.62,r,c);
          x=right;
        }
        segment(x,y,end,Y(q.y),h,r,c);
        if(i<route.length-1) elbow(end,Y(q.y),h,r,c);
      }
    }
    for (const p of data.components) equipment(p,X(p.x+60),Y(p.y+36));
    bounds.push(...tags.map(([,x,y,h])=>[x,y,h]));
  }
  function triangle(a,b,c,rgb,buffer,depth,w,h) {
    const x0=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0]))), x1=Math.min(w-1,Math.floor(Math.max(a[0],b[0],c[0])));
    const y0=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1]))), y1=Math.min(h-1,Math.floor(Math.max(a[1],b[1],c[1])));
    const u=b[0]-a[0],v=b[1]-a[1],s=c[0]-a[0],t=c[1]-a[1],det=u*t-v*s;
    if(Math.abs(det)<1e-7) return;
    for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++) {
      const i=((x-a[0])*t-(y-a[1])*s)/det,j=((y-a[1])*u-(x-a[0])*v)/det;
      if(i<-.00001 || j<-.00001 || i+j>1.00001) continue;
      const z=a[2]+i*(b[2]-a[2])+j*(c[2]-a[2]), k=y*w+x;
      if(z>depth[k]) {
        depth[k]=z;
        buffer[4*k]=rgb[0];buffer[4*k+1]=rgb[1];buffer[4*k+2]=rgb[2];buffer[4*k+3]=255;
      }
    }
  }
  const layer=document.createElement("canvas");
  let yaw=.49,pitch=.77,zoom=1,drag,frame,ready=false;
  function paint() {
    frame=0;
    if(!ready || !canvas.clientWidth || !canvas.clientHeight) return;
    const W=canvas.clientWidth,H=canvas.clientHeight;
    const density=Math.min(drag?1:2,Math.sqrt(3500000/(W*H)));
    const w=canvas.width=layer.width=Math.round(W*density);
    const h=canvas.height=layer.height=Math.round(H*density);
    const ca=cos(yaw),sa=sin(yaw),cp=cos(pitch),sp=sin(pitch);
    const u=bounds.map(([x,y])=>x*ca-y*sa);
    const v=bounds.map(([x,y,z])=>(x*sa+y*ca)*sp+z*cp);
    const pad=roomMode?1:1.9;
    const left=Math.min(...u)-pad,right=Math.max(...u)+pad;
    const bottom=Math.min(...v)-2.5,top=Math.max(...v)+1.8;
    const scale=zoom*Math.min(w/Math.max(9,right-left),(h*.93)/Math.max(7,top-bottom));
    const ox=w/2-(left+right)*scale/2,oy=h/2+(top+bottom)*scale/2;
    const project=([x,y,z])=>{
      const d=x*sa+y*ca;
      return [ox+(x*ca-y*sa)*scale,oy-(d*sp+z*cp)*scale,z*sp-d*cp];
    };
    function path(points) {
      ctx.beginPath();
      for(const p of points) {
        const [x,y]=project(p);
        ctx.lineTo(x,y);
      }
    }
    ctx.strokeStyle="#d8e3ed";ctx.lineWidth=density*.65;
    for(let i=-50;i<=50;i++) {
      path([[i,-50,0],[i,50,0]]);ctx.stroke();
      path([[-50,i,0],[50,i,0]]);ctx.stroke();
    }
    ctx.save();
    ctx.filter="blur("+scale*.19+"px)";
    ctx.fillStyle="#15355c33";
    for(const [x,y,a,b] of shadows) {
      path([[x-a/2,y-b/2,0],[x+a/2,y-b/2,0],[x+a/2,y+b/2,0],[x-a/2,y+b/2,0]]);
      ctx.fill();
    }
    ctx.restore();
    const pixels=ctx.createImageData(w,h), depth=new Float32Array(w*h).fill(-Infinity);
    const projected=new Map();
    function vertex(p) {
      if(!projected.has(p)) projected.set(p,project(p));
      return projected.get(p);
    }
    for(const [p,q,r,s,color] of faces) {
      const a=vertex(p),b=vertex(q),c=vertex(r),d=vertex(s);
      const x=(c[0]-a[0])/scale,y=(c[1]-a[1])/scale,z=c[2]-a[2];
      const i=(d[0]-b[0])/scale,j=(d[1]-b[1])/scale,k=d[2]-b[2];
      const nx=y*k-z*j,ny=z*i-x*k,nz=x*j-y*i;
      const norm=Math.hypot(nx,ny,nz)*(nz<0?-1:1);
      if(!norm) continue;
      const light=(roomMode ? .76:.48)+(roomMode ? .31:.64)*Math.max(0,(-.42*nx-.81*ny+.4*nz)/norm);
      const shine=62*Math.pow(Math.max(0,(-.25*nx-.49*ny+.835*nz)/norm),24);
      const rgb=[color>>16,(color>>8)&255,color&255].map(v=>v*light+shine);
      triangle(a,b,c,rgb,pixels.data,depth,w,h);
      triangle(a,c,d,rgb,pixels.data,depth,w,h);
    }
    layer.getContext("2d").putImageData(pixels,0,0);
    ctx.drawImage(layer,0,0);
    if (!el("plant-labels").checked) return;
    ctx.scale(density,density);
    ctx.font="600 12px system-ui";
    ctx.textAlign="center";
    const taken=[];
    for (const [name,...point] of tags) {
      const [px,py]=project(point),anchor=px/density,y=py/density;
      const half=ctx.measureText(name).width/2+7;
      const x=Math.max(half+2,Math.min(W-half-2,anchor));
      const direction=point[3] && y<H-34?1:-1;
      let ty=y+direction*21;
      if(anchor<0 || anchor>W || y<0 || y>H) continue;
      for(const side of [direction,-direction]) {
        ty=y+side*21;
        while(ty>12 && ty<H-12 && taken.some(([a,b,r])=>Math.abs(a-x)<half+r+3 && Math.abs(b-ty)<25)) ty+=side*26;
        if(ty>=12 && ty<=H-12) break;
      }
      if(ty<12 || ty>H-12) continue;
      taken.push([x,ty,half]);
      ctx.strokeStyle="#7990a7";ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(anchor,y);ctx.lineTo(x,ty);ctx.stroke();
      ctx.beginPath();ctx.roundRect(x-half,ty-10,half*2,21,5);
      ctx.fillStyle="#ffffffed";ctx.fill();ctx.strokeStyle="#bfcede";ctx.stroke();
      ctx.fillStyle="#163e65";ctx.fillText(name,x,ty+4);
    }
  }
  function redraw() { if(ready && !frame) frame=requestAnimationFrame(paint); }
  canvas.onpointerdown=e=>{
    if(e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,yaw,pitch};
  };
  canvas.onpointermove=e=>{
    if(!drag) return;
    yaw=drag.yaw+(e.clientX-drag.x)*.009;
    pitch=Math.max(.19,Math.min(1.55,drag.pitch+(e.clientY-drag.y)*.008));
    redraw();
  };
  canvas.onlostpointercapture=()=>{drag=null;redraw();};
  function magnify(factor) {zoom=Math.max(.5,Math.min(3,zoom*factor));redraw();}
  canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.001));};
  el("plant-in").onclick=()=>magnify(1.2);
  el("plant-out").onclick=()=>magnify(1/1.2);
  el("plant-reset").onclick=()=>{yaw=.49;pitch=.77;zoom=1;redraw();};
  el("plant-labels").onchange=redraw;
  new ResizeObserver(redraw).observe(canvas);
  function show(data,paths) {
    const network=heatingNetwork(data)||roomNetwork(data);
    roomMode=!!network;
    const control=roomMode && network.cooling?.control;
    let caption="依畫布配置 · 非施工尺寸";
    let title=[data.tutorial, data.components.length+" 個元件",paths.length+" 條連線"].filter(Boolean).join(" · ");
    if(network?.heating) {
      title=data.tutorial+" · "+network.heating.title;
      caption=network.heating.panel?network.heating.panel.caption:network.heating.rad?"紅色供水 · 藍色回水 · 設備與管路為示意":"室內熱源依排程變化 · 示意圖顯示設定值";
    } else if(network?.cooling) {
      title=control?"單區空調 · 室溫回授控制":"單區空調 · 熱回收與冷卻";
      caption=control?controlCaption(control):"藍色送風 · 橙色回風 · 流量為設定值 · 配置示意";
    } else if(roomMode) {
      title="單區房間 · 熱傳示意";
      caption="牆窗、家具及熱源外型為示意";
    }
    el("plant-caption").querySelector("span").textContent=caption;
    ready=!!data.components.length;
    canvas.hidden=el("plant-controls").hidden=!ready;
    el("plant-empty").hidden=ready;
    el("plant-caption").hidden=!ready;
    el("plant-title").textContent=title;
    if(ready) {
      build(data,paths,network);
      redraw();
    }
  }
  return show;
})();
