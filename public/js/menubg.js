/* ================= menu backdrop: a live 3D shop floor ================= */
import * as THREE from "three";
import {$,rng,clamp} from "./helpers.js";
import {S} from "./state.js";
import {angDiff,tex,speckle,T_concrete,L,B,bx,cyl,glowSprite,motes,sun} from "./gl.js";
import {buildWorker,animWorker} from "./workers3d.js";
var BG=null;
function T_form(){return tex("formboard",128,256,function(c,w,h,r){
  c.fillStyle="#8c7658";c.fillRect(0,0,w,h);
  for(var i=0;i<90;i++){var x=r()*w,v=r()*60-30;c.fillStyle="rgba("+(v>0?"255,235,200":"20,12,4")+","+(Math.abs(v)/160)+")";c.fillRect(x,0,1+r()*3,h)}
  for(i=0;i<6;i++){c.fillStyle="rgba(0,0,0,.18)";c.fillRect(i*22+r()*6,0,2,h)}
  var g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,"rgba(30,18,6,.35)");g.addColorStop(.3,"rgba(0,0,0,0)");g.addColorStop(.8,"rgba(0,0,0,.05)");g.addColorStop(1,"rgba(20,10,0,.45)");c.fillStyle=g;c.fillRect(0,0,w,h);
  for(i=0;i<5;i++){var gx=r()*w,gg=c.createLinearGradient(gx,0,gx,h);gg.addColorStop(0,"rgba(60,36,14,.4)");gg.addColorStop(1,"rgba(60,36,14,0)");c.fillStyle=gg;c.fillRect(gx,0,4+r()*10,h*(.3+r()*.5))}
  speckle(c,w,h,r,700,.22)},4,2)}
function stencilTex(){
  var c=document.createElement("canvas");c.width=1024;c.height=320;var g=c.getContext("2d");
  function draw(){g.globalCompositeOperation="source-over";g.clearRect(0,0,1024,320);g.fillStyle="rgba(46,30,16,.8)";g.font="bold 84px 'Share Tech Mono','Courier New',monospace";g.textAlign="left";
    g.fillText("HESITATING WILL LEAD",16,120);g.fillText("TO INTERMINABLE INJURY.",16,230);
    g.globalCompositeOperation="destination-out";var r=rng(9);for(var i=0;i<2200;i++){g.fillStyle="rgba(0,0,0,"+(r()*.8)+")";g.fillRect(r()*1024,r()*320,1+r()*6,1+r()*3)}}
  draw();var t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  try{document.fonts.load("84px 'Share Tech Mono'").then(function(){draw();t.needsUpdate=true})}catch(e){}
  return t}
var CHAIR_S=1.12,SEAT_Y=.475*CHAIR_S; /* chairs scaled like the janitor model */
function mkChair(){
  var g=new THREE.Group(),steel=L(0x5a5348),seat=L(0x5b4636);g.scale.setScalar(CHAIR_S);
  bx(.62,.07,.58,seat,0,.44,0,g);var bk=bx(.6,.34,.06,seat,0,.84,-.27,g);bk.rotation.x=-.1;
  [-.27,.27].forEach(function(x){
    cyl(.022,.022,.72,5,steel,x,.4,-.27,g);                       /* rear upright */
    var fl=cyl(.022,.022,.44,5,steel,x,.22,.26,g);                 /* front leg */
    var ru=bx(.04,.03,.6,steel,x,.03,0,g);                         /* floor runner */
    bx(.04,.03,.55,steel,x,.4,0,g)});                              /* seat rail */
  bx(.56,.03,.03,steel,0,.03,.26,g);
  return g}
function buildWaitingRoom(scene){
  scene.background=new THREE.Color(0x0d0a08);scene.fog=new THREE.Fog(0x14100c,16,36);
  scene.add(new THREE.AmbientLight(0xd8c0a0,1.15));scene.add(new THREE.HemisphereLight(0xe0d0b8,0x3a2e22,.6));
  var dl=new THREE.DirectionalLight(0xffe2b8,1.0);dl.position.set(-3,9,9);sun(dl);scene.add(dl);
  var floor=new THREE.Mesh(new THREE.PlaneGeometry(60,34),L(0xb6a898,T_concrete()));floor.rotation.x=-Math.PI/2;floor.position.set(0,0,2);floor.receiveShadow=true;scene.add(floor);
  var wm=L(0xffffff,T_form());
  var wall=new THREE.Mesh(new THREE.PlaneGeometry(60,9),wm);wall.position.set(0,4.5,-3.2);wall.receiveShadow=true;scene.add(wall);
  var lw=new THREE.Mesh(new THREE.PlaneGeometry(30,9),wm);lw.rotation.y=Math.PI/2;lw.position.set(-6.6,4.5,11.8);lw.receiveShadow=true;scene.add(lw);
  var ceil=new THREE.Mesh(new THREE.PlaneGeometry(60,30),B(0x1a1510));ceil.rotation.x=Math.PI/2;ceil.position.set(0,9,4);scene.add(ceil);
  var sign=new THREE.Mesh(new THREE.PlaneGeometry(9.2,2.9),new THREE.MeshBasicMaterial({map:stencilTex(),transparent:true,color:0xc8b8a0}));sign.position.set(1.2,3.5,-3.15);scene.add(sign);
  bx(60,.3,.2,L(0x3a2e22),0,.15,-3.1,scene);var sk=bx(.2,.3,30,L(0x3a2e22),-6.5,.15,11.8,scene);
  var bulb=new THREE.Mesh(new THREE.SphereGeometry(.14,6,5),B(0xffd9a0));bulb.position.set(.5,7.4,-.4);scene.add(bulb);
  glowSprite(0xffc080,5,.5,7.4,-.4,scene);
  var bl=new THREE.PointLight(0xffc888,60,26,2);bl.position.set(.5,7,.4);scene.add(bl);
  var mt=motes(scene,110,24,6,10,0xe8d8b8);
  return{update:function(t){mt(t);bl.intensity=60+Math.sin(t*17)*2+Math.sin(t*4.1)*4+(Math.sin(t*.7)>.985?-22:0)}};
}
var MENU_CHAIRS=[{x:2.9,z:1.4,yaw:.35},{x:.9,z:.3,yaw:-.7},{x:4.6,z:-.7,yaw:.9},{x:1.9,z:-1.7,yaw:-.2},{x:5.4,z:2.2,yaw:-2.2,tip:1},{x:-1.1,z:1.9,yaw:1.3},{x:3.6,z:-2.1,yaw:2.6},{x:-.2,z:-1.5,yaw:.15}];
/* on wide screens the menu panel covers the left third, so the row of seats starts right of it */
function slotPos(i){var row=i%2,k=Math.floor(i/2),dx=window.innerWidth/window.innerHeight>1.2?2.6:0;return{x:-1.5+dx+k*2.1+(row?1.05:0),z:row?-1.0:1.3}}
function chairYaw(x){return clamp(-(x-2)*.06,-.35,.35)}
function chairTarget(i){return BG&&BG.layout==="menu"?{x:MENU_CHAIRS[i].x,z:MENU_CHAIRS[i].z,yaw:MENU_CHAIRS[i].yaw,tip:MENU_CHAIRS[i].tip}:{x:slotPos(i).x,z:slotPos(i).z,yaw:chairYaw(slotPos(i).x),tip:0}}
function bgSize(){
  if(!BG)return;var w=window.innerWidth,hh=window.innerHeight;
  BG.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1)*.75);BG.renderer.setSize(w,hh,false);
  BG.cam.aspect=w/hh;BG.cam.fov=w/hh<1?58:34;BG.cam.updateProjectionMatrix();
}
function hashStr(s){var h_=7;for(var i=0;i<s.length;i++)h_=(h_*31+s.charCodeAt(i))>>>0;return h_}
function syncBG(){
  if(!BG)return;
  var inRoom=S.room&&(S.view==="lobby"||S.view==="final"||S.view==="wait"),mode=inRoom?"room":"solo",list;
  BG.layout=(S.view==="home"||S.view==="custom")?"menu":"row";
  if(inRoom)list=S.room.players.map(function(p){return{name:p.name,hat:p.hat,col:p.col,bio:p.bio,me:p.id===S.me,key:p.name+"|"+p.hat+"|"+p.col+"|"+p.bio}});
  else list=[{name:"",hat:S.hat,col:S.col,bio:S.bio,me:true,key:"solo"+S.hat+"_"+S.col+"_"+S.bio}];
  if(BG.mode!==mode){BG.mode=mode;BG.workers.forEach(function(o){BG.scene.remove(o.w.root);if(o.lab&&o.lab.parentNode)o.lab.parentNode.removeChild(o.lab)});BG.workers=[]}
  BG.workers=BG.workers.filter(function(o){var keep=list.some(function(q){return q.key===o.key});
    if(!keep){BG.scene.remove(o.w.root);if(o.lab&&o.lab.parentNode)o.lab.parentNode.removeChild(o.lab)}return keep});
  list.forEach(function(q,i){
    var o=BG.workers.filter(function(w){return w.key===q.key})[0];
    if(!o){
      var w=buildWorker(q.col,q.hat,i+1,q.bio);BG.scene.add(w.root);
      var tg=chairTarget(i),start=mode==="solo"?{x:tg.x,z:tg.z}:{x:-10,z:slotPos(i).z+1.2};
      var lab=null;if(mode==="room"){lab=document.createElement("div");lab.className="tag3d"+(q.me?" me":"");lab.textContent=q.name;BG.labels.appendChild(lab)}
      o={key:q.key,w:w,p:{id:i,walk:Math.random()*6,amp:0,mv:false,stage:0,lastStep:0},x:start.x,z:start.z,s:mode==="solo"?1:0,ang:0,lab:lab,smoker:mode==="solo",
         pose:{lean:.12+(hashStr(q.key)%30)/100,cross:hashStr(q.key)%3===0}};
      if(o.smoker){
        var cg=new THREE.Group();bx(.024,.024,.15,B(0xf0ebe0),0,0,0,cg);bx(.026,.026,.04,B(0xc98a3a),0,0,-.055,cg);
        var tip=new THREE.Mesh(new THREE.SphereGeometry(.017,5,4),new THREE.MeshBasicMaterial({color:0xff6a20}));tip.position.z=.077;cg.add(tip);o.tip=tip;
        if(w.attachCig)w.attachCig(cg);else{cg.position.set(0,-.68,.14);w.armR.add(cg)}}
      BG.workers.push(o);
    }
    o.slot=i;
  });
}
function bgPuff(x,y,z,size,op){
  var q=BG.puffs.filter(function(p){return p.life<=0})[0];if(!q)return;
  q.life=q.max=2.4+Math.random()*1.2;q.x=x;q.y=y;q.z=z;q.vx=.05+Math.random()*.08;q.vy=.28+Math.random()*.15;q.vz=(Math.random()-.3)*.08;q.size=size;q.op=op;q.sp.visible=true}
export function startBG(){
  var cvb=$("bg");if(!cvb)return;
  if(!BG){
    var renderer;try{renderer=new THREE.WebGLRenderer({canvas:cvb,antialias:false,powerPreference:"high-performance"})}catch(e){cvb.style.display="none";return}
    renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.setClearColor(0x0d0a08);
    var scene=new THREE.Scene(),env=buildWaitingRoom(scene);
    var chairs=[];for(var i=0;i<5;i++){var ch=mkChair(),mc=MENU_CHAIRS[i];ch.position.set(mc.x,0,mc.z);ch.rotation.y=mc.yaw;scene.add(ch);chairs.push(ch)}
    var puffs=[];for(var j=0;j<26;j++){var spr=glowSprite(0xc4beb2,1,0,0,0,scene);spr.material.blending=THREE.NormalBlending;spr.material.opacity=0;spr.visible=false;puffs.push({sp:spr,life:0,max:1,x:0,y:0,z:0,vx:0,vy:0,vz:0,size:1,op:.3})}
    BG={renderer:renderer,scene:scene,env:env,cam:new THREE.PerspectiveCamera(34,1,.1,100),workers:[],mode:"",layout:"menu",t:0,raf:0,last:0,labels:$("bglabels"),fake:{anim:0,parts:[],decals:[],dustCol:0x8a8070},v:new THREE.Vector3(),chairs:chairs,puffs:puffs,camP:new THREE.Vector3(.2,3.1,9.5),camL:new THREE.Vector3(2.2,1.2,-.5),puffAcc:0};
    window.addEventListener("resize",bgSize);
  }
  bgSize();syncBG();BG.labels.classList.remove("hide");cvb.classList.remove("hide");
  if(!BG.raf){BG.last=performance.now();BG.raf=requestAnimationFrame(bgLoop)}
}
window.__bg=function(){return BG};
export function stopBG(){if(!BG)return;cancelAnimationFrame(BG.raf);BG.raf=0;$("bg").classList.add("hide");BG.labels.classList.add("hide")}
function bgLoop(now){
  BG.raf=requestAnimationFrame(bgLoop);
  var dt=Math.min(.05,(now-BG.last)/1000);BG.last=now;BG.t+=dt;var t=BG.t,fk=BG.fake,kk=Math.min(1,dt*3);
  BG.chairs.forEach(function(ch,i){var tg=chairTarget(i);
    ch.position.x+=(tg.x-ch.position.x)*kk;ch.position.z+=(tg.z-ch.position.z)*kk;
    ch.rotation.y+=angDiff(tg.yaw,ch.rotation.y)*kk;ch.rotation.z+=((tg.tip?1.45:0)-ch.rotation.z)*kk;ch.position.y+=((tg.tip?.3:0)-ch.position.y)*kk});
  fk.anim=t;fk.parts.length=0;fk.decals.length=0;
  BG.workers.forEach(function(o,i){
    var w=o.w,tgt=BG.mode==="solo"?chairTarget(0):chairTarget(o.slot),dx=tgt.x-o.x,dz=tgt.z-o.z,d=Math.hypot(dx,dz),yaw=tgt.yaw;
    if(d>.06){
      o.s=Math.max(0,o.s-dt*4);
      if(o.s<.3){var st=Math.min(d,2.3*dt);o.x+=dx/d*st;o.z+=dz/d*st;o.p.walk+=dt*13;o.p.mv=true;o.ang=Math.atan2(dx,dz)}
    }else{o.x=tgt.x;o.z=tgt.z;o.s=Math.min(1,o.s+dt*3);o.ang=yaw}
    w.root.position.set(o.x,0,o.z);w.root.rotation.y+=angDiff(o.ang,w.root.rotation.y)*Math.min(1,dt*8);
    animWorker(fk,o.p,w,0,dt);
    var s=o.s;if(s>0){
      var mix=function(a,b){return a*(1-s)+b*s},sw=Math.sin(t*.9+i*1.7),lean=(o.smoker?.1:o.pose.lean)+sw*.02,hh=w.hipH||.62,cr=o.pose.cross&&!o.smoker;
      /* thighs flat on the seat, shins straight down, whatever the lean */
      w.legL.rotation.x=mix(w.legL.rotation.x,-1.57-lean);w.shinL.rotation.x=mix(w.shinL.rotation.x,1.57);
      w.legR.rotation.x=mix(w.legR.rotation.x,cr?-1.8-lean:-1.57-lean);w.shinR.rotation.x=mix(w.shinR.rotation.x,cr?1.25:1.57);w.legR.rotation.z=cr?-.22*s:0;
      /* hips sit on the seat (SEAT_Y) a little behind its middle; the lean pivots about them */
      w.bob.position.y=mix(w.bob.position.y,SEAT_Y+.1-hh*Math.cos(lean));w.bob.position.z=mix(w.bob.position.z,-.06-hh*Math.sin(lean));w.bob.rotation.x=mix(w.bob.rotation.x,lean);w.bob.rotation.y*=1-s;w.bob.rotation.z*=1-s;w.bob.scale.y=1+sw*.012;
      w.armL.rotation.x=mix(w.armL.rotation.x,-.85+sw*.05);w.armR.rotation.x=mix(w.armR.rotation.x,-.85-sw*.05);
    }
    if(w.jan)w.pose={kind:o.smoker?"smoke":(o.pose.cross?"cross":"lap"),m:s,e:0,cross:o.pose.cross&&!o.smoker};
    if(o.smoker&&s>.9){
      var ph=t%7,q=ph<1.2?ph/1.2:ph<2.6?1:ph<3.6?1-(ph-2.6):0,e=q*q*(3-2*q);
      if(w.jan)w.pose.e=e;else{w.armR.rotation.x=-.85+(-1.1)*e;w.armR.rotation.z=-.2*e}
      o.tip.material.color.setHex(ph>1.2&&ph<2.6?0xffb050:0xff5a1a);
      BG.puffAcc+=dt;
      if(ph>3.3&&ph<5.2&&BG.puffAcc>.11){BG.puffAcc=0;bgPuff(o.x+Math.sin(w.root.rotation.y)*.3,w.jan?1.5:1.38,o.z+Math.cos(w.root.rotation.y)*.3,.5,.34)}
      else if(BG.puffAcc>.35&&e<.2){BG.puffAcc=0;bgPuff(o.x+.5,.95,o.z+.45,.25,.18)}
    }
    if(o.lab){BG.v.set(o.x,2.3,o.z).project(BG.cam);o.lab.style.left=((BG.v.x*.5+.5)*window.innerWidth)+"px";o.lab.style.top=((-BG.v.y*.5+.5)*window.innerHeight)+"px"}
  });
  BG.puffs.forEach(function(q){if(q.life<=0)return;q.life-=dt;if(q.life<=0){q.sp.visible=false;return}
    var a=1-q.life/q.max;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.sp.position.set(q.x,q.y,q.z);q.sp.scale.setScalar(q.size*(1+a*3));q.sp.material.opacity=q.op*Math.min(1,a*6)*(1-a)});
  BG.env.update(t);
  var cam=BG.cam,menu=BG.layout==="menu",wide=window.innerWidth/window.innerHeight>1.2;
  var tp=menu?(wide?[.2,3.1,9.5]:[1,3,11]):(wide?[1.6,3.0,11.8]:[1,3.2,13]),tl=menu?(wide?[2.2,1.2,-.5]:[2.4,1.2,0]):(wide?[1.6,1.3,-.8]:[1.5,1.3,-.5]);
  BG.camP.lerp(new THREE.Vector3(tp[0]+Math.sin(t*.15)*.2,tp[1],tp[2]),Math.min(1,dt*1.6));BG.camL.lerp(new THREE.Vector3(tl[0]+Math.sin(t*.15)*.2,tl[1],tl[2]),Math.min(1,dt*1.6));
  cam.position.copy(BG.camP);cam.lookAt(BG.camL);
  BG.renderer.render(BG.scene,cam);
}
