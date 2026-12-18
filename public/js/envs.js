/* ================= 3D layer: arenas ================= */
import * as THREE from "three";
import {rng} from "./helpers.js";
import {tex,speckle,T_brick,T_wood,T_metal,L,B,bx,cyl,glowSprite,motes,sun} from "./gl.js";
/* the minefield: dirt, rock, chain-link and barbed wire */
export function genMinesC(seed){var r=rng(seed),out=[],tries=0;
  while(out.length<22&&tries++<3000){var x=330+r()*580,y=140+r()*360;
    if(out.every(function(m){return(m.x-x)*(m.x-x)+(m.y-y)*(m.y-y)>72*72}))out.push({x:x,y:y})}
  return out}
function T_dirt(){return tex("dirt",128,128,function(c,w,h,r){
  c.fillStyle="#53514a";c.fillRect(0,0,w,h);speckle(c,w,h,r,1400,.22);
  for(var i=0;i<9;i++){var x=r()*w,y=r()*h,g=c.createRadialGradient(x,y,2,x,y,26);g.addColorStop(0,"rgba(18,14,10,.4)");g.addColorStop(1,"rgba(18,14,10,0)");c.fillStyle=g;c.fillRect(0,0,w,h)}
  for(i=0;i<16;i++){var rx=r()*w,ry=r()*h,rw=2+r()*5;c.fillStyle="rgba(0,0,0,.45)";c.fillRect(rx+1,ry+2,rw,rw*.7);c.fillStyle="rgb("+(86+r()*40|0)+","+(84+r()*36|0)+","+(78+r()*30|0)+")";c.fillRect(rx,ry,rw,rw*.7)}
  c.strokeStyle="rgba(0,0,0,.3)";c.lineWidth=1;for(i=0;i<3;i++){c.beginPath();c.moveTo(r()*w,r()*h);c.lineTo(r()*w,r()*h);c.stroke()}},12,6)}
function T_chain(){return tex("chain",32,32,function(c,w,h){c.clearRect(0,0,w,h);c.strokeStyle="#8d9296";c.lineWidth=2;
  c.beginPath();for(var i=-h;i<w+h;i+=8){c.moveTo(i,0);c.lineTo(i+h,h);c.moveTo(i+h,0);c.lineTo(i,h)}c.stroke()},26,2)}
function T_barb(){return tex("barb",64,32,function(c,w,h,r){c.fillStyle="#2c261c";c.fillRect(0,0,w,h);c.strokeStyle="#cdbd8e";c.lineWidth=2;
  for(var i=-h;i<w+h;i+=6){c.beginPath();c.moveTo(i,0);c.lineTo(i+h,h);c.stroke()}
  c.strokeStyle="#9a8a60";for(i=-h;i<w+h;i+=10){c.beginPath();c.moveTo(i+h,0);c.lineTo(i,h);c.stroke()}speckle(c,w,h,r,80,.3)},14,1)}
export function buildMineEnv(scene){
  scene.background=new THREE.Color(0x090a0c);scene.fog=new THREE.Fog(0x090a0c,24,50);
  scene.add(new THREE.AmbientLight(0x56606e,1.15));
  scene.add(new THREE.HemisphereLight(0x7b8da0,0x2a2218,.8));
  var dl=new THREE.DirectionalLight(0xbcc9e0,1.15);dl.position.set(-8,14,6);sun(dl);scene.add(dl);
  var floor=new THREE.Mesh(new THREE.PlaneGeometry(60,34),L(0xffffff,T_dirt()));floor.rotation.x=-Math.PI/2;floor.position.set(0,0,2);floor.receiveShadow=true;scene.add(floor);
  var r=rng(77),i,rock=new THREE.IcosahedronGeometry(1,0),rm=[L(0x5c5a54),L(0x44423d),L(0x6b6860)];
  /* gravel */
  for(i=0;i<90;i++){var m=new THREE.Mesh(rock,rm[i%3]);var sc=.07+r()*.2;m.scale.set(sc*(1+r()*.6),sc*.7,sc*(1+r()*.6));m.position.set((r()-.5)*25,sc*.4,(r()-.5)*10.4);m.rotation.y=r()*6;m.castShadow=m.receiveShadow=true;scene.add(m)}
  /* fences */
  var chain=new THREE.MeshLambertMaterial({map:T_chain(),transparent:true,alphaTest:.4,side:THREE.DoubleSide,color:0xaab0b4});
  var post=L(0x2b2a27),wire=L(0xffffff,T_barb());
  [-5.7,5.7].forEach(function(z,side){
    var f=new THREE.Mesh(new THREE.PlaneGeometry(26,2.2),chain);f.position.set(0,1.3,z);scene.add(f);
    for(var x=-12.5;x<=12.5;x+=2.5){var pt=bx(.16,2.9,.16,post,x,1.4,z,scene);pt.rotation.z=(r()-.5)*.08}
    bx(26,.12,.12,post,0,2.35,z,scene);bx(26,.1,.1,post,0,.25,z,scene);
    var bw=cyl(.26,.26,26,8,wire,0,2.75,z+(side?.15:-.15),scene);bw.rotation.z=Math.PI/2;
    var bw2=cyl(.2,.2,26,8,wire,0,2.45,z+(side?-.2:.2),scene);bw2.rotation.z=Math.PI/2});
  var ef=new THREE.Mesh(new THREE.PlaneGeometry(11.4,2.2),chain);ef.rotation.y=Math.PI/2;ef.position.set(12.5,1.3,0);scene.add(ef);
  for(var z=-5.7;z<=5.7;z+=2.85)bx(.16,2.9,.16,post,12.5,1.4,z,scene);
  var ew=cyl(.26,.26,11.6,8,wire,12.5,2.75,0,scene);ew.rotation.x=Math.PI/2;
  /* outside: dead grass, boulders */
  var grass=new THREE.ConeGeometry(.06,1,3),gm_=[L(0x8c7f5c),L(0x6e6446),L(0xa89a6c)];
  for(i=0;i<260;i++){var side=r()<.5?-1:1,gz=side*(6.3+r()*4),g=new THREE.Mesh(grass,gm_[i%3]);var gh=.5+r()*1.1;g.scale.set(1,gh,1);g.position.set((r()-.5)*30,gh*.5,gz);g.rotation.set((r()-.5)*.5,0,(r()-.5)*.5);scene.add(g)}
  for(i=0;i<16;i++){var bm=new THREE.Mesh(rock,rm[i%3]);var bs=.7+r()*1.6;bm.scale.set(bs*1.3,bs*.8,bs);var bside=i%2?-1:1;bm.position.set((r()-.5)*30,bs*.35,bside*(7+r()*3));bm.rotation.y=r()*6;bm.castShadow=bm.receiveShadow=true;scene.add(bm)}
  for(i=0;i<5;i++){var cm=new THREE.Mesh(rock,rm[1]);var cs=1.4+r()*1.6;cm.scale.set(cs,cs*1.2,cs);cm.position.set(13.5+r()*2,cs*.5,-4+i*2.5);cm.castShadow=true;scene.add(cm)}
  var mt=motes(scene,160,28,5,14,0xaab4c4);
  return{update:function(t){mt(t)}};
}

/* the chug room: grimy, dim, everyone sat in a row under a digital clock */
export function buildChugEnv(scene,gm){
  scene.background=new THREE.Color(0x0e0b09);scene.fog=new THREE.Fog(0x0e0b09,18,42);
  scene.add(new THREE.AmbientLight(0x7a6652,1.0));scene.add(new THREE.HemisphereLight(0x9a8a70,0x2a2018,.7));
  var dl=new THREE.DirectionalLight(0xffd9a8,.9);dl.position.set(-5,10,9);sun(dl);scene.add(dl);
  var tile=tex("tile",64,64,function(c,w,h,r){for(var j=0;j<2;j++)for(var i=0;i<2;i++){c.fillStyle=(i+j)%2?"#7b625a":"#6b5a52";c.fillRect(i*32,j*32,32,32)}speckle(c,w,h,r,500,.2);c.strokeStyle="rgba(0,0,0,.55)";c.lineWidth=2;c.strokeRect(0,0,w,h);c.strokeRect(0,0,32,32);c.strokeRect(32,32,32,32)},22,13);
  var floor=new THREE.Mesh(new THREE.PlaneGeometry(44,26),L(0xffffff,tile));floor.rotation.x=-Math.PI/2;floor.position.set(0,0,3);floor.receiveShadow=true;scene.add(floor);
  var rust=tex("rustwall",128,128,function(c,w,h,r){c.fillStyle="#5c5648";c.fillRect(0,0,w,h);
    for(var x=0;x<w;x+=32){c.fillStyle="rgba(0,0,0,.35)";c.fillRect(x,0,2,h);c.fillStyle="rgba(255,255,255,.06)";c.fillRect(x+2,0,1,h)}
    for(var i=0;i<14;i++){var gx=r()*w,gg=c.createLinearGradient(gx,0,gx,h);gg.addColorStop(0,"rgba(130,60,20,.5)");gg.addColorStop(1,"rgba(130,60,20,0)");c.fillStyle=gg;c.fillRect(gx,0,3+r()*5,20+r()*h*.8)}
    c.fillStyle="#2a2620";for(var y=8;y<h;y+=40)for(x=4;x<w;x+=32){c.fillRect(x,y,3,3)}speckle(c,w,h,r,700,.25)},9,2);
  var wm=L(0xffffff,rust),back=new THREE.Mesh(new THREE.PlaneGeometry(44,9),wm);back.position.set(0,4.5,-3.6);back.receiveShadow=true;scene.add(back);
  [-16,16].forEach(function(x){var sw=new THREE.Mesh(new THREE.PlaneGeometry(26,9),wm);sw.rotation.y=x<0?Math.PI/2:-Math.PI/2;sw.position.set(x,4.5,6);scene.add(sw)});
  var dark=L(0x1c1814),metal=L(0xffffff,T_metal()),wood=L(0xffffff,T_wood());
  /* doorway under the clock */
  var hole=new THREE.Mesh(new THREE.PlaneGeometry(3.2,3.4),B(0x050403));hole.position.set(0,1.7,-3.55);scene.add(hole);
  bx(.3,3.6,.5,dark,-1.7,1.8,-3.45,scene);bx(.3,3.6,.5,dark,1.7,1.8,-3.45,scene);bx(3.7,.3,.5,dark,0,3.6,-3.45,scene);
  /* pipes */
  [6.9,7.6].forEach(function(y,i){var p=cyl(.2,.2,44,8,L(i?0x6a5a44:0x4d5a4a),0,y,-3.3,scene);p.rotation.z=Math.PI/2});
  /* fan */
  var fan=new THREE.Group();fan.position.set(7.6,3.3,-3.4);
  var bk=new THREE.Mesh(new THREE.CircleGeometry(2.3,20),B(0x080706));bk.position.z=-.05;fan.add(bk);
  var ring=new THREE.Mesh(new THREE.TorusGeometry(2.25,.16,6,20),dark);ring.castShadow=true;fan.add(ring);
  var blades=new THREE.Group();for(var i=0;i<7;i++){var b=bx(1.9,.5,.06,L(0x3c392f),0,0,0,blades);var a=i/7*6.2832;b.position.set(Math.cos(a)*1.1,Math.sin(a)*1.1,0);b.rotation.z=a;b.rotation.x=.4}
  cyl(.3,.3,.3,8,dark,0,0,0,blades).rotation.x=Math.PI/2;fan.add(blades);scene.add(fan);
  /* notice board */
  bx(2.6,3,.12,wood,-8,2.6,-3.5,scene);
  for(i=0;i<5;i++){var pp=new THREE.Mesh(new THREE.PlaneGeometry(.6,.8),B(0xcfc6a8));pp.position.set(-8.8+i*.45,2.6+(i%2)*.5-.2,-3.42);pp.rotation.z=(i-2)*.06;scene.add(pp)}
  /* digital clock */
  var cc=document.createElement("canvas");cc.width=192;cc.height=80;var cx=cc.getContext("2d"),ct=new THREE.CanvasTexture(cc);ct.colorSpace=THREE.SRGBColorSpace;
  var last="";gm.clock=function(txt){if(txt===last)return;last=txt;cx.fillStyle="#120504";cx.fillRect(0,0,192,80);cx.strokeStyle="#3a0e0a";cx.lineWidth=4;cx.strokeRect(2,2,188,76);
    cx.shadowColor="#ff2a1a";cx.shadowBlur=14;cx.fillStyle="#ff4030";cx.font="bold 54px 'Courier New',monospace";cx.textAlign="center";cx.fillText(txt,96,58);cx.shadowBlur=0;ct.needsUpdate=true};
  gm.clock("00:22");
  bx(3.2,1.4,.3,dark,0,4.5,-3.4,scene);var cm=new THREE.Mesh(new THREE.PlaneGeometry(2.8,1.17),new THREE.MeshBasicMaterial({map:ct}));cm.position.set(0,4.5,-3.24);scene.add(cm);
  glowSprite(0xff3a2a,5,0,4.5,-3.0,scene);
  /* lights */
  var l1=new THREE.PointLight(0xffb070,70,22,2);l1.position.set(0,5.6,0);scene.add(l1);
  var l2=new THREE.PointLight(0xff5a3a,10,12,2);l2.position.set(0,4.2,-2.4);scene.add(l2);
  var l3=new THREE.PointLight(0xffa060,35,18,2);l3.position.set(-8,3,2);scene.add(l3);
  /* crates at the ends */
  [[-11,.5],[-11,1.5],[-12,.5],[11,.5],[12,.5],[11,1.5]].forEach(function(c){bx(1.1,1,1.1,wood,c[0],c[1],-2.6,scene)});
  var mt=motes(scene,130,26,6,12,0xc8b898);
  return{update:function(t){mt(t);fan.rotation.z=0;blades.rotation.z=-t*2.4;l1.intensity=70+Math.sin(t*19)*2+Math.sin(t*5.3)*3}};
}

/* the back alley: wet asphalt, graffiti, a fire barrel and a neon sign */
function T_asphalt(){return tex("asphalt",128,128,function(c,w,h,r){
  c.fillStyle="#2b2b30";c.fillRect(0,0,w,h);speckle(c,w,h,r,1500,.2);
  for(var i=0;i<3;i++){c.strokeStyle="rgba(0,0,0,.6)";c.lineWidth=1.5;c.beginPath();var x=r()*w,y=r()*h;c.moveTo(x,y);for(var k=0;k<5;k++){x+=r()*30-10;y+=r()*24-12;c.lineTo(x,y)}c.stroke()}
  for(i=0;i<3;i++){var px=r()*w,py=r()*h,g=c.createRadialGradient(px,py,2,px,py,24);g.addColorStop(0,"rgba(70,90,130,.55)");g.addColorStop(1,"rgba(70,90,130,0)");c.fillStyle=g;c.fillRect(0,0,w,h)}},26/3.4,15/3.4)}
function grafTex(txt,col,size){var cc=document.createElement("canvas");cc.width=256;cc.height=96;var c=cc.getContext("2d");c.font=(size||46)+"px 'Black Ops One',Impact,sans-serif";c.textAlign="center";c.fillStyle=col;c.shadowColor=col;c.shadowBlur=5;c.fillText(txt,128,60);c.shadowBlur=0;
  for(var i=0;i<7;i++){c.fillRect(28+Math.random()*200,62,2,6+Math.random()*20)}var t=new THREE.CanvasTexture(cc);t.colorSpace=THREE.SRGBColorSpace;return t}
function neonTex(txt,col,glow,w,h,size){var cc=document.createElement("canvas");cc.width=w;cc.height=h;var c=cc.getContext("2d");c.fillStyle="#0b0a10";c.fillRect(0,0,w,h);c.strokeStyle=col;c.lineWidth=5;c.shadowColor=glow;c.shadowBlur=18;c.strokeRect(8,8,w-16,h-16);
  c.font=size+"px 'Black Ops One',Impact,sans-serif";c.textAlign="center";c.fillStyle=col;c.fillText(txt,w/2,h/2+size*.35);var t=new THREE.CanvasTexture(cc);t.colorSpace=THREE.SRGBColorSpace;return t}
export function buildEnv(scene){
  scene.background=new THREE.Color(0x07080f);scene.fog=new THREE.Fog(0x07080f,24,50);
  scene.add(new THREE.AmbientLight(0x56607a,1.0));
  scene.add(new THREE.HemisphereLight(0x6f86b8,0x2a1e16,.7));
  var dl=new THREE.DirectionalLight(0x9fb4ff,.8);dl.position.set(-6,12,7);sun(dl);scene.add(dl);
  var floor=new THREE.Mesh(new THREE.PlaneGeometry(26,15),L(0xffffff,T_asphalt()));floor.rotation.x=-Math.PI/2;floor.position.set(0,0,2.5);floor.receiveShadow=true;scene.add(floor);
  var brickM=L(0x8a8aa0,T_brick());
  var back=new THREE.Mesh(new THREE.PlaneGeometry(26,7),brickM);back.position.set(0,3.5,-5.05);scene.add(back);
  var lw=new THREE.Mesh(new THREE.PlaneGeometry(15,7),L(0x8a8aa0,tex("brickS",128,128,function(c,w,h,r){c.drawImage(T_brick().image,0,0)},3,2.2)));lw.rotation.y=Math.PI/2;lw.position.set(-13,3.5,2.5);scene.add(lw);
  var rw=lw.clone();rw.rotation.y=-Math.PI/2;rw.position.x=13;scene.add(rw);
  bx(26,.3,.4,L(0x1a1a20),0,.15,-4.9,scene);
  /* drainpipes and a rusty fire escape */
  [-9.6,4.6,10.2].forEach(function(x){cyl(.12,.12,7,6,L(0x4a4440),x,3.5,-4.9,scene)});
  var rust=L(0x6a3a22);bx(5,.12,1.1,rust,-4.8,4.2,-4.55,scene);bx(5,.5,.06,rust,-4.8,4.5,-4.0,scene);[-7,-2.6].forEach(function(x){bx(.08,4.2,.08,rust,x,2.1,-4.0,scene)});
  for(var si=0;si<7;si++)bx(.9,.06,.5,rust,-7.2+si*.35,3.6-si*.5+1.8>.3?3.5-si*.5:.3,-4.1,scene).rotation.z=.0;
  /* graffiti */
  var gp=[["NO REFUNDS","#e0402a",-1.5,2.4,.55,-.05],["PAY UP","#f2c230",3.2,1.7,.6,.07],["R.I.P.","#9fd0ff",-8.6,2.0,.6,-.08],["BET ON ME","#7dd36a",8.6,2.6,.55,.05],["III III II","#ffffff",-11.2,1.4,.5,0]];
  gp.forEach(function(g){var m=new THREE.Mesh(new THREE.PlaneGeometry(2.8,1.05),new THREE.MeshBasicMaterial({map:grafTex(g[0],g[1],g[0].length>8?38:g[0].length>6?50:62),transparent:true,depthWrite:false}));m.position.set(g[2],g[3],-4.99);m.rotation.z=g[5];m.scale.setScalar(g[4]/.5*.8);scene.add(m)});
  /* neon */
  var nm=new THREE.MeshBasicMaterial({map:neonTex("DEATH PARTY","#ff5a8a","#ff2a6a",384,128,60)});var neon=new THREE.Mesh(new THREE.PlaneGeometry(4.6,1.5),nm);neon.position.set(0,5.4,-4.9);scene.add(neon);
  var nm2=new THREE.MeshBasicMaterial({map:neonTex("BETS OPEN","#7dffb0","#30ff90",256,96,44)});var neon2=new THREE.Mesh(new THREE.PlaneGeometry(2.2,.85),nm2);neon2.position.set(-9.8,4.4,-4.9);scene.add(neon2);
  glowSprite(0xff2a6a,9,0,5.4,-4.5,scene);glowSprite(0x30ff90,5,-9.8,4.4,-4.5,scene);
  var nl=new THREE.PointLight(0xff3a7a,28,16,2);nl.position.set(0,4.6,-3.4);scene.add(nl);
  var gl=new THREE.PointLight(0x30ff90,10,10,2);gl.position.set(-9.8,3.8,-3.4);scene.add(gl);
  /* bare bulb over the ring */
  var flick=[];
  [-5,5].forEach(function(x,i){
    cyl(.03,.03,2.4,4,L(0x111114),x,5.8,-1.2,scene);
    var sh=new THREE.Mesh(new THREE.ConeGeometry(.5,.35,10,1,true),new THREE.MeshLambertMaterial({color:0x3a3a40,flatShading:true,side:THREE.DoubleSide}));sh.position.set(x,4.7,-1.2);scene.add(sh);
    var bulb=new THREE.Mesh(new THREE.SphereGeometry(.15,6,4),B(0xffd9a0));bulb.position.set(x,4.55,-1.2);scene.add(bulb);
    var pl=new THREE.PointLight(0xffb060,60,20,2);pl.position.set(x,4.3,-1.2);scene.add(pl);flick.push(pl);glowSprite(0xffb870,3,x,4.55,-1.2,scene)});
  /* string lights */
  for(var sl=0;sl<11;sl++){var lx=-12+sl*2.4,ly=5.7-Math.sin(sl/10*Math.PI)*.5,lc=[0xff5a5a,0xffd34a,0x5ac8ff,0xff8a3a][sl%4];var bb=new THREE.Mesh(new THREE.SphereGeometry(.09,5,4),B(lc));bb.position.set(lx,ly,-3.6);scene.add(bb);glowSprite(lc,1.1,lx,ly,-3.6,scene)}
  /* dumpsters, tyres, pallets, crates: all out at the edges */
  var green=L(0x2f5a3a),dark=L(0x17171b),wood=L(0xffffff,T_wood());
  [[-11.4,-3.3],[11.4,-3.4]].forEach(function(d,i){bx(2.8,1.5,1.4,green,d[0],.75,d[1],scene);var lid=bx(2.9,.1,1.5,dark,d[0]+(i?-.2:.2),1.55,d[1],scene);lid.rotation.z=i?.12:-.12;bx(2.8,.12,.1,L(0x8a8a90),d[0],1.0,d[1]+.72,scene)});
  [[-12.2,.2,-1.0],[-12.2,.55,-1.0],[12.2,.2,-.3],[12.2,.55,-.3],[12.2,.9,-.3]].forEach(function(t){var m=new THREE.Mesh(new THREE.TorusGeometry(.42,.2,6,12),L(0x0e0e10));m.rotation.x=Math.PI/2;m.position.set(t[0],t[1],t[2]);m.castShadow=true;scene.add(m)});
  [[11.2,.6,2.0],[12.1,.6,3.3],[11.6,1.7,2.6],[-12.0,.6,3.2],[-11.0,.6,4.4]].forEach(function(c){bx(1.2,1.2,1.2,wood,c[0],c[1],c[2],scene)});
  bx(1.6,.12,1.2,wood,-12,.06,1.4,scene);bx(1.6,.12,1.2,wood,-12,.2,1.4,scene);
  [[-10.4,-4.2],[10.4,-4.4]].forEach(function(c){cyl(.35,.3,.9,8,L(0x7a7f84),c[0],.45,c[1],scene)});
  /* fire barrel */
  cyl(.55,.5,1.2,10,L(0x7a3a22),-11.6,.6,-1.8,scene);cyl(.5,.5,.06,10,B(0xff7a20),-11.6,1.2,-1.8,scene);
  var fire=[];for(var fi=0;fi<4;fi++){var fm=new THREE.Mesh(new THREE.BoxGeometry(.18,.3,.18),B(fi%2?0xffc040:0xff6a20));fm.position.set(-11.6,1.4,-1.8);scene.add(fm);fire.push(fm)}
  var fl=new THREE.PointLight(0xff7a30,45,14,2);fl.position.set(-11.4,1.8,-1.3);scene.add(fl);glowSprite(0xff8a30,3.2,-11.6,1.6,-1.8,scene);
  /* the crowd: just silhouettes at the edges */
  var sil=B(0x08080b);
  [[-12.4,3.0],[-12.6,4.2],[12.4,4.6],[12.5,5.8],[-11.2,6.2],[11.4,6.6]].forEach(function(c,i){var g=new THREE.Group();cyl(.3,.38,1.25,6,sil,0,.62,0,g);var hd=new THREE.Mesh(new THREE.SphereGeometry(.26,6,5),sil);hd.position.y=1.5;g.add(hd);g.position.set(c[0],0,c[1]);g.rotation.y=c[0]<0?1.2:-1.2;scene.add(g);
    if(i%2===0){var cg=new THREE.Mesh(new THREE.SphereGeometry(.035,4,3),B(0xff6a2a));cg.position.set(c[0]+(c[0]<0?.35:-.35),1.2,c[1]);scene.add(cg)}});
  var mt=motes(scene,140,24,6,12,0x9fb0d8);
  return{update:function(t){flick[0].intensity=56+Math.sin(t*23)*3+Math.sin(t*7.1)*5;flick[1].intensity=56+Math.sin(t*19+1)*3+(Math.sin(t*3.1)>.97?-30:0);
    var on=Math.sin(t*2.3)>-.95&&!(Math.sin(t*13)>.96);nm.color.setScalar(on?1:.25);nl.intensity=on?28:6;mt(t);
    fl.intensity=42+Math.sin(t*31)*7+Math.sin(t*12)*5;fire.forEach(function(f,i){f.position.y=1.4+((t*1.6+i*.31)%1)*.7;f.position.x=-11.6+Math.sin(t*5+i*2)*.15;f.scale.setScalar(1-((t*1.6+i*.31)%1)*.8)})}};
}

/* Sniper Alley: a sunken trench. Sloped earth-and-concrete banks with scrub on top, a chain-link fence
   along each rim, floodlights, concrete culvert arches across it, and the sniper's tower over the exit. */
function T_crete(){return tex("crete",128,128,function(c,w,h,r){
  c.fillStyle="#5d5c58";c.fillRect(0,0,w,h);speckle(c,w,h,r,2000,.22);
  for(var i=0;i<8;i++){var x=r()*w,y=r()*h,g=c.createRadialGradient(x,y,2,x,y,30);g.addColorStop(0,"rgba(30,26,20,.45)");g.addColorStop(1,"rgba(30,26,20,0)");c.fillStyle=g;c.fillRect(0,0,w,h)}
  c.strokeStyle="rgba(0,0,0,.4)";c.lineWidth=1;for(i=0;i<5;i++){c.beginPath();var px=r()*w,py=r()*h;c.moveTo(px,py);for(var k=0;k<4;k++){px+=r()*26-13;py+=r()*26-13;c.lineTo(px,py)}c.stroke()}},18,4)}
function T_bank(){return tex("bank",128,128,function(c,w,h,r){
  var g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,"#6e6c64");g.addColorStop(1,"#4b4943");c.fillStyle=g;c.fillRect(0,0,w,h);speckle(c,w,h,r,2600,.24);
  for(var i=0;i<14;i++){var x=r()*w,y=r()*h,gg=c.createRadialGradient(x,y,2,x,y,22);gg.addColorStop(0,"rgba(60,66,48,.55)");gg.addColorStop(1,"rgba(60,66,48,0)");c.fillStyle=gg;c.fillRect(0,0,w,h)}
  for(i=0;i<22;i++){c.fillStyle="rgba(20,18,14,"+(.1+r()*.2)+")";c.fillRect(r()*w,0,1+r()*2,h*(.3+r()*.7))}},12,1)}
function T_turf(){return tex("turf",128,128,function(c,w,h,r){
  c.fillStyle="#3f423a";c.fillRect(0,0,w,h);speckle(c,w,h,r,2400,.25);
  for(var i=0;i<10;i++){var x=r()*w,y=r()*h,g=c.createRadialGradient(x,y,2,x,y,26);g.addColorStop(0,"rgba(70,66,56,.5)");g.addColorStop(1,"rgba(70,66,56,0)");c.fillStyle=g;c.fillRect(0,0,w,h)}},20,4)}
function T_grass(){return tex("grassT",64,64,function(c,w,h,r){c.clearRect(0,0,w,h);
  for(var i=0;i<34;i++){var x=4+r()*(w-8),top=6+r()*30,bend=(r()-.5)*16,v=58+r()*40|0;
    c.strokeStyle="rgb("+(v+4)+","+(v+10)+","+(v-4)+")";c.lineWidth=1+r()*1.4;c.beginPath();c.moveTo(x,h);c.quadraticCurveTo(x+bend*.4,h-(h-top)*.5,x+bend,top);c.stroke()}})}
function T_link(){return tex("link",32,32,function(c,w,h){c.clearRect(0,0,w,h);c.strokeStyle="rgba(150,154,160,.85)";c.lineWidth=1.5;
  c.beginPath();for(var i=-h;i<w+h;i+=8){c.moveTo(i,0);c.lineTo(i+h,h);c.moveTo(i+h,0);c.lineTo(i,h)}c.stroke()},40,3)}
export function buildSniperEnv(scene,SN,ARCH_X){
  var wx=function(px){return(px-480)/40},wz=function(py){return(py-322)/40};
  var x0=wx(SN.X0)-3,x1=wx(SN.TX)+8,len=x1-x0,cx=(x0+x1)/2,zA=wz(SN.Y0)-.2,zB=wz(SN.Y1)+.2,mid=(zA+zB)/2,wd=zB-zA,BK=SN.BANK,run=3.2,top=16;
  scene.background=new THREE.Color(0x4a5058);scene.fog=new THREE.Fog(0x4a5058,30,80);
  scene.add(new THREE.AmbientLight(0x8c929c,2.1));
  scene.add(new THREE.HemisphereLight(0xb4bccb,0x2c2822,1.3));
  var moon=new THREE.DirectionalLight(0xd0d8e6,1.2);moon.position.set(cx+30,40,mid-12);moon.target.position.set(cx,0,mid);scene.add(moon);scene.add(moon.target);
  var r=rng(911),i,k;
  /* floor */
  var fl=T_crete().clone();fl.needsUpdate=true;fl.repeat.set(len/4,wd/4);
  var floor=new THREE.Mesh(new THREE.PlaneGeometry(len,wd),L(0xffffff,fl));floor.rotation.x=-Math.PI/2;floor.position.set(cx,0,mid);scene.add(floor);
  /* sloped banks and the ground on top */
  var bt=T_bank().clone();bt.needsUpdate=true;bt.repeat.set(len/5,1);var bm=L(0xffffff,bt),slope=Math.hypot(run,BK),ang=Math.atan2(BK,run);
  var tt=T_turf().clone();tt.needsUpdate=true;tt.repeat.set(len/5,top/5);var tm=L(0xffffff,tt);
  [-1,1].forEach(function(sd){var edge=sd<0?zA:zB;
    var zo=edge+sd*run,geo=new THREE.BufferGeometry();
    geo.setAttribute("position",new THREE.Float32BufferAttribute([x0,0,edge, x1,0,edge, x1,BK,zo, x0,BK,zo],3));
    geo.setAttribute("uv",new THREE.Float32BufferAttribute([0,0, 1,0, 1,1, 0,1],2));
    geo.setIndex(sd<0?[0,1,2,0,2,3]:[0,2,1,0,3,2]);geo.computeVertexNormals();
    var b=new THREE.Mesh(geo,bm);scene.add(b);
    var g=new THREE.Mesh(new THREE.PlaneGeometry(len,top),tm);g.rotation.x=-Math.PI/2;g.position.set(cx,BK,edge+sd*(run+top/2));scene.add(g);
    /* a concrete lip along the top of the bank */
    bx(len,.25,.5,L(0x5e5d57),cx,BK+.05,edge+sd*(run+.1),scene)});
  /* scrub: low-poly bushes on top and down the banks, dead grass everywhere */
  var blob=new THREE.IcosahedronGeometry(1,0),bushM=[L(0x5f6658),L(0x6e7466),L(0x4c5248),L(0x7c8174)];
  for(i=0;i<220;i++){var sd=r()<.5?-1:1,edge=sd<0?zA:zB,onTop=r()<.62,d=onTop?run+.8+r()*7:.6+r()*(run-.6),hy=onTop?BK:d/run*BK,sz=onTop?.35+r()*.75:.18+r()*.32;
    var bu=new THREE.Mesh(blob,bushM[i%4]);bu.scale.set(sz*(1+r()*.6),sz*(.6+r()*.4),sz*(1+r()*.6));bu.position.set(x0+1+r()*(len-2),hy+sz*.35,edge+sd*d);bu.rotation.y=r()*3;scene.add(bu)}
  var gm_=new THREE.MeshLambertMaterial({map:T_grass(),transparent:true,alphaTest:.35,side:THREE.DoubleSide}),gg=new THREE.PlaneGeometry(1,1);
  for(i=0;i<520;i++){var where=r(),gz,gy;
    if(where<.45){var s2=r()<.5?-1:1,e2=s2<0?zA:zB,dd=r()*run;gz=e2+s2*dd;gy=dd/run*BK}
    else if(where<.75){var s3=r()<.5?-1:1;gz=(s3<0?zA:zB)+s3*(run+.3+r()*6);gy=BK}
    else{gz=zA+.2+r()*(wd-.4);gy=0}
    var gh=.4+r()*.8,gw=.6+r()*.8,gxx=x0+1+r()*(len-2);
    for(k=0;k<2;k++){var q=new THREE.Mesh(gg,gm_);q.scale.set(gw,gh,1);q.position.set(gxx,gy+gh/2,gz);q.rotation.y=k*1.57+r();scene.add(q)}}
  /* rubble and puddles on the floor */
  var cm=L(0x55544f),cm2=L(0x45443f);
  for(i=0;i<70;i++){var m=new THREE.Mesh(blob,r()<.5?cm:cm2),s=.07+r()*.25;m.scale.set(s*(1+r()),s,s*(1+r()));m.position.set(x0+2+r()*(len-4),s*.4,zA+.3+r()*(wd-.6));m.rotation.set(r()*3,r()*3,r()*3);scene.add(m)}
  var pud=new THREE.MeshBasicMaterial({color:0x2c3238,transparent:true,opacity:.6,depthWrite:false});
  for(i=0;i<10;i++){var pd=new THREE.Mesh(new THREE.CircleGeometry(.6+r()*1.1,10),pud);pd.rotation.x=-Math.PI/2;pd.scale.y=.5+r()*.5;pd.position.set(x0+4+r()*(len-10),.02,zA+1+r()*(wd-2));scene.add(pd)}
  /* chain-link fence set back from each rim */
  var lt=T_link().clone();lt.needsUpdate=true;lt.repeat.set(len/1.2,2.2/1.2);
  var linkM=new THREE.MeshBasicMaterial({map:lt,transparent:true,side:THREE.DoubleSide,depthWrite:false,color:0x9aa0a8}),postM=L(0x3a3c40);
  [-1,1].forEach(function(sd){var z=(sd<0?zA:zB)+sd*(run+7.5);var f=new THREE.Mesh(new THREE.PlaneGeometry(len,2.2),linkM);f.position.set(cx,BK+1.1,z);scene.add(f);
    for(var px=x0;px<=x1;px+=3)cyl(.05,.05,2.4,5,postM,px,BK+1.2,z,scene);cyl(.03,.03,len,4,postM,cx,BK+2.25,z,scene).rotation.z=Math.PI/2});
  /* floodlight rigs on the banks, aimed into the trench */
  var rigs=[];
  for(i=0;i<4;i++){var fx=x0+8+i*(len-20)/3,sd4=i%2?-1:1,fz=(sd4<0?zA:zB)+sd4*(run+1.6),rig=new THREE.Group();
    bx(1.6,.9,1.1,L(0x4a4d52),0,0,0,rig);bx(.9,.5,.9,L(0x3a3c40),-.2,-.65,0,rig);bx(.3,.6,.3,L(0x2e3034),0,-1.1,0,rig);
    var face=new THREE.Mesh(new THREE.PlaneGeometry(.8,1.2),new THREE.MeshBasicMaterial({color:0xf4f8ff}));face.position.set(.81,0,0);face.rotation.y=Math.PI/2;rig.add(face);
    for(k=0;k<3;k++)bx(.04,.04,1.2,L(0x1a1c1e),.83,-.3+k*.3,0,rig);
    rig.position.set(fx,BK+1.5,fz);rig.rotation.y=sd4<0?-Math.PI/2:Math.PI/2;rig.rotation.z=-.35;scene.add(rig);
    var sl=new THREE.SpotLight(0xeef3ff,140,40,.6,.6,1.2);sl.position.set(fx,BK+1.6,fz-sd4*.3);sl.target.position.set(fx+2,0,mid);scene.add(sl);scene.add(sl.target);rigs.push(sl);
    glowSprite(0xe8f0ff,2.4,fx,BK+1.5,fz-sd4*.5,scene)}
  /* concrete culvert arches across the trench (their boxes are in sniperlay.js ARCHES); runners' camera fades them */
  var arches=[];
  (ARCH_X||[]).forEach(function(px){var ax=wx(px),za=zA-3.2+.2,zb=zB+3.2-.2,g=new THREE.Group(),am=L(0x6a6862);am.transparent=true;
    bx(1.2,6.3,zA-.25-za,am,ax,3.15,(za+zA-.25)/2,g);bx(1.2,6.3,zb-(zB+.25),am,ax,3.15,(zb+zB+.25)/2,g);
    bx(1.2,.5,zb-za,am,ax,6.05,(za+zb)/2,g);bx(1.4,.12,zb-za+.3,am,ax,6.36,(za+zb)/2,g);
    scene.add(g);arches.push({x:ax,m:am})});
  /* the start: a culvert mouth behind the spawn */
  bx(.8,BK+2,wd+run*2,cm2,x0+.4,(BK+2)/2,mid,scene);
  var mouth=new THREE.Mesh(new THREE.CircleGeometry(2,16,0,Math.PI),new THREE.MeshBasicMaterial({color:0x050506}));mouth.position.set(x0+.81,0,mid);mouth.rotation.y=Math.PI/2;scene.add(mouth);
  /* the sniper's tower over the exit */
  var tw=wx(SN.TX)+2.6,th=SN.EYE+1.8;
  bx(5,th,wd+run*2+1,cm2,tw+.2,th/2,mid,scene);bx(5.4,.4,wd+run*2+1.4,cm,tw+.2,th+.2,mid,scene);
  var mt=motes(scene,200,(Math.abs(x0)+Math.abs(x1))*2,8,wd+8,0xc0c6d0);
  return{rigs:rigs,arches:arches,update:function(t){mt(t);rigs.forEach(function(l,j){l.intensity=140+(Math.sin(t*2.1+j*3)>.992?-90:0)})}};
}
