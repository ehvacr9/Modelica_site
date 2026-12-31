// Orthographic mechanical preview. World axes are X, depth, elevation.
// Dimensions are illustrative. Only the matching tutorial topology is supported.
const PumpPreview=(()=>{
  const el=id=>document.getElementById(id);
  const canvas=el("plant-canvas"), ctx=canvas.getContext("2d");
  const key="Movers.PumpsParallel";
  const tau=2*Math.PI, sin=Math.sin, cos=Math.cos;
  const steel=0xb6c7d4, iron=0x354f68, pipe=0x2086be, blue=0x1457a0;
  const gold=0xe79735, dark=0x20374e, aqua=0x128f91;
  const faces=[], tags=[], shadows=[];
  // Revolve each profile around its local shaft axis.
  function turn(x,y,z,axis,profile,color,n=32) {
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
  function support(x,y,z) {
    box(x,y,.065,.7,.7,.13,iron);
    shaft(x,y,z/2,2,z,.112,steel);
    shaft(x,y,z,Math.abs(x)===8?1:0,.16,.26,iron);
  }
  function loss(x,y,id) {
    for(const side of [-1,1]) flange(x+side*.59,y,1);
    shaft(x,y,1,0,.98,.29,iron);
    shaft(x,y,1,0,.76,.346,gold);
    for(const s of [-1,1]) shaft(x+s*.29,y,1,0,.05,.36,steel);
    shaft(x,y,1.37,2,.23,.09,iron,8);
    tags.push([id,x,y,1.45]);
  }
  function pump(y,id) {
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
    for(let i=0;i<24;i++) shaft(.6*sin(i*tau/24),y+.6*cos(i*tau/24),2.87,2,1.15,.063,0x2471bc,8);
    box(0,y-.67,2.89,.77,.32,.69,iron);
    box(0,y-.85,2.89,.68,.06,.6,0x2365a6);
    box(0,y-.89,2.89,.43,.02,.21,steel);
    shaft(0,y,3.51,2,.13,.69,steel);
    shaft(0,y,3.72,2,.33,.69,blue);
    shaft(0,y,3.9,2,.04,.55,dark);
    for(let i=-5;i<=5;i++) box(0,y+i*.088,3.94,2*Math.sqrt(.27-(i*.088)**2),.037,.04,steel);
    shaft(0,y,3.97,2,.06,.16,blue);
    tags.push([id,0,y,4.02]);
    shadows.push([0,y,2.6,2.1]);
  }
  function build() {
    for(const s of [-1,1]) {
      const y=2.4*s, branch=s===1?1:2;
      shaft(0,y,1,0,10,.19,pipe);
      shaft(s*5,0,1,1,4.8,.22,pipe);
      shaft(s*6.5,0,1,0,3,.22,pipe);
      shaft(s*8,-3,1,1,6,.22,pipe);
      for(const [x,b] of [[5*s,0],[5*s,2.4],[5*s,-2.4],[8*s,0],[8*s,-6]]) {
        turn(x,b,1,2,Array.from({length:15},(_,i)=>[-.24*cos(i*Math.PI/14),.24*sin(i*Math.PI/14)]),pipe,20);
      }
      for(const x of [-4.35,4.35]) support(x,y,1);
      support(s*8,-3,1);
      support(s*5,-6,1);
      loss(-2.97,y,"dpIn"+branch);
      loss(2.97,y,"dpOut"+branch);
      loss(s*6.46,0,s<0?"dpIn":"dpOut3");
      pump(y,"floMac"+branch);
      shadows.push([0,y,10,.45],[s*8,-3,.5,6],[s*5,0,.5,5],[s*6.5,0,3,.5]);
    }
    shaft(0,-6,1,0,16,.22,pipe);
    shadows.push([0,-6,16,.52],[0,-6,1.9,1.9]);
    for(const x of [-1.17,1.17]) flange(x,-6,1);
    shaft(0,-6,.15,2,.28,.83,iron);
    turn(0,-6,0,2,[[.22,.61],[.42,.83],[1.9,.83],[2.1,.76],[2.27,.49],[2.33,0]],aqua,48);
    for(const h of [.5,1.86]) shaft(0,-6,h,2,.11,.86,steel);
    shaft(0,-6,2.34,2,.15,.24,iron);
    shaft(0,-6,2.43,2,.06,.28,steel);
    tags.push(["sou",0,-6,2.46]);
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
    if(!faces.length) build();
    const W=canvas.clientWidth,H=canvas.clientHeight;
    const density=Math.min(drag?1:2,Math.sqrt(3500000/(W*H)));
    const w=canvas.width=layer.width=Math.round(W*density);
    const h=canvas.height=layer.height=Math.round(H*density);
    const scale=zoom*Math.min(w/20,h/13);
    const ca=cos(yaw),sa=sin(yaw),cp=cos(pitch),sp=sin(pitch);
    const project=([x,y,z])=>{
      const d=x*sa+(y+1.8)*ca;
      return [w/2+(x*ca-(y+1.8)*sa)*scale,h*.5-(d*sp+(z-1.72)*cp)*scale,z*sp-d*cp];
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
      const light=.48+.64*Math.max(0,(-.42*nx-.81*ny+.4*nz)/norm);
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
      const [px,py]=project(point),x=px/density,y=py/density;
      const half=ctx.measureText(name).width/2+7;
      let ty=y-21;
      while(taken.some(([a,b,r])=>Math.abs(a-x)<half+r+3 && Math.abs(b-ty)<25)) ty-=26;
      taken.push([x,ty,half]);
      ctx.strokeStyle="#7990a7";ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,ty);ctx.stroke();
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
  function signature(data) {
    const parts=data.components.map(p=>[p.id,p.type]).sort();
    const wires=data.wires.map(w=>[w.from.id+"."+w.from.port,w.to.id+"."+w.to.port].sort()).sort();
    return JSON.stringify([parts,wires]);
  }
  let reference;
  return data=>{
    reference??=signature(CircuitEngine.createTutorial(key));
    ready=signature(data)===reference;
    canvas.hidden=el("plant-controls").hidden=!ready;
    el("plant-empty").hidden=ready;
    el("plant-caption").hidden=!ready;
    if(ready) redraw();
  };
})();
