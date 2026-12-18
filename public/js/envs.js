/* ================= 3D layer: arenas ================= */
import * as THREE from "three";
import {rng} from "./helpers.js";
import {wx,wz,tex,speckle,T_brick,T_wood,T_metal,L,B,bx,cyl,glowSprite,motes,sun} from "./gl.js";
/* the minefield: dirt, rock, chain-link and barbed wire */
export var MLEN=2900,MEXIT=2620; /* Dead Ground is a long corridor: the exit truck waits at the far end */
export function genMinesC(seed){var r=rng(seed),out=[],tries=0;
  while(out.length<66&&tries++<9000){var x=330+r()*(MLEN-330-480),y=140+r()*360;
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
  var dl=new THREE.DirectionalLight(0xbcc9e0,1.15);dl.position.set(-8,14,6);sun(dl);dl.shadow.camera.left=-24;dl.shadow.camera.right=24;scene.add(dl);scene.add(dl.target);
  var XE=wx(MLEN),CX=(XE-wx(0))/2+wx(0),LENW=XE-wx(0)+4,k;
  function tc(t,rx,ry){var c=t.clone();c.repeat.set(rx,ry);c.needsUpdate=true;return c}
  var floor=new THREE.Mesh(new THREE.PlaneGeometry(LENW+30,34),L(0xffffff,tc(T_dirt(),(LENW+30)/5,6)));floor.rotation.x=-Math.PI/2;floor.position.set(CX,0,2);floor.receiveShadow=true;scene.add(floor);
  var r=rng(77),i,rock=new THREE.IcosahedronGeometry(1,0),rm=[L(0x5c5a54),L(0x44423d),L(0x6b6860)];
  /* gravel */
  for(i=0;i<300;i++){var m=new THREE.Mesh(rock,rm[i%3]);var sc=.07+r()*.2;m.scale.set(sc*(1+r()*.6),sc*.7,sc*(1+r()*.6));m.position.set(CX+(r()-.5)*LENW,sc*.4,(r()-.5)*10.4);m.rotation.y=r()*6;m.castShadow=m.receiveShadow=true;scene.add(m)}
  /* fences */
  var chain=new THREE.MeshLambertMaterial({map:tc(T_chain(),LENW,2),transparent:true,alphaTest:.4,side:THREE.DoubleSide,color:0xaab0b4});
  var post=L(0x2b2a27),wire=L(0xffffff,tc(T_barb(),LENW*.55,1));
  [-5.7,5.7].forEach(function(z,side){
    var f=new THREE.Mesh(new THREE.PlaneGeometry(LENW,2.2),chain);f.position.set(CX,1.3,z);scene.add(f);
    for(var x=CX-LENW/2;x<=CX+LENW/2;x+=2.5){var pt=bx(.16,2.9,.16,post,x,1.4,z,scene);pt.rotation.z=(r()-.5)*.08}
    bx(LENW,.12,.12,post,CX,2.35,z,scene);bx(LENW,.1,.1,post,CX,.25,z,scene);
    var bw=cyl(.26,.26,LENW,8,wire,CX,2.75,z+(side?.15:-.15),scene);bw.rotation.z=Math.PI/2;
    var bw2=cyl(.2,.2,LENW,8,wire,CX,2.45,z+(side?-.2:.2),scene);bw2.rotation.z=Math.PI/2});
  /* start fence behind the spawn */
  var sf=new THREE.Mesh(new THREE.PlaneGeometry(11.4,2.2),chain);sf.rotation.y=Math.PI/2;sf.position.set(wx(0)-1,1.3,0);scene.add(sf);
  /* outside: dead grass, boulders */
  var grass=new THREE.ConeGeometry(.06,1,3),gm_=[L(0x8c7f5c),L(0x6e6446),L(0xa89a6c)];
  for(i=0;i<700;i++){var side=r()<.5?-1:1,gz=side*(6.3+r()*4),g=new THREE.Mesh(grass,gm_[i%3]);var gh=.5+r()*1.1;g.scale.set(1,gh,1);g.position.set(CX+(r()-.5)*LENW,gh*.5,gz);g.rotation.set((r()-.5)*.5,0,(r()-.5)*.5);scene.add(g)}
  for(i=0;i<48;i++){var bm=new THREE.Mesh(rock,rm[i%3]);var bs=.7+r()*1.6;bm.scale.set(bs*1.3,bs*.8,bs);var bside=i%2?-1:1;bm.position.set(CX+(r()-.5)*LENW,bs*.35,bside*(7+r()*3));bm.rotation.y=r()*6;bm.castShadow=bm.receiveShadow=true;scene.add(bm)}
  /* the exit truck: box van parked across the end of the corridor, open at the back */
  var tk=new THREE.Group(),van=L(0x7d8a8a),vdk=L(0x1b1d1e),rubber=L(0x121110),yel=L(0xf2c230);
  var TX=wx(MEXIT)+3.4; /* cargo box centre */
  bx(.25,3.6,5.2,van,TX+2.8,2.1,0,tk);bx(6.0,.25,5.2,van,TX,3.9,0,tk);bx(6.0,.25,5.2,vdk,TX,.5,0,tk);
  bx(6.0,3.6,.25,van,TX,2.1,-2.6,tk);bx(6.0,3.6,.25,van,TX,2.1,2.6,tk);
  bx(5.6,.08,4.8,L(0x3a3a38),TX,.66,0,tk);
  bx(2.2,2.7,4.4,van,TX+4.3,1.65,0,tk);bx(.1,1.1,3.6,B(0x10181c),TX+5.42,2.5,0,tk);
  [[TX-2,2.7],[TX+3.8,2.7],[TX-2,-2.7],[TX+3.8,-2.7]].forEach(function(w){var wh=cyl(.7,.7,.5,10,rubber,w[0],.7,w[1],tk);wh.rotation.x=Math.PI/2});
  /* hazard stripes on the open end, a green EXIT sign, warm glow from inside */
  [-2.6,2.6].forEach(function(z){for(var q=0;q<6;q++)bx(.32,.5,.3,q%2?yel:vdk,TX-3.1,.75+q*.55,z,tk)});
  var sg=bx(.12,.7,2.4,B(0x2cff6a),TX-3.1,3.6,0,tk);sg.castShadow=false;
  var tl=new THREE.PointLight(0xffe2a8,60,16,2);tl.position.set(TX-1,2.6,0);tk.add(tl);
  var gl=new THREE.PointLight(0x40ff80,40,14,2);gl.position.set(TX-3.6,3.4,0);tk.add(gl);
  scene.add(tk);
  var mg=new THREE.Group();scene.add(mg);var mt=motes(mg,160,28,5,14,0xaab4c4);
  /* the camera hook calls this to keep sun shadows and dust around the player */
  scene.userData.follow=function(px){dl.position.set(px-8,14,6);dl.target.position.set(px,0,0);dl.target.updateMatrixWorld();mg.position.x=px};
  return{update:function(t){mt(t)}};
}

/* Sniper Trench: a prison break through a muddy trench, barbed wire above, pine woods all around, the sniper's tower at the far end */
export var SNX0=-3000;
export function buildTrenchEnv(scene,isSn){
  scene.background=new THREE.Color(0x070a0c);scene.fog=isSn?new THREE.Fog(0x070a0c,70,160):new THREE.Fog(0x070a0c,24,52);
  scene.add(new THREE.AmbientLight(0x4a5868,1.1));scene.add(new THREE.HemisphereLight(0x6a80a0,0x1c1a14,.8));
  var dl=new THREE.DirectionalLight(0xaebfd8,1.0);dl.position.set(-8,14,6);sun(dl);dl.shadow.camera.left=-24;dl.shadow.camera.right=24;scene.add(dl);scene.add(dl.target);
  var XW=wx(SNX0)-3,XE=wx(1100),LENW=XE-XW,CX=(XW+XE)/2,ZC=wz(343),r=rng(41),i;
  function tc(t,rx,ry){var c=t.clone();c.repeat.set(rx,ry);c.needsUpdate=true;return c}
  var mud=new THREE.Mesh(new THREE.PlaneGeometry(LENW,9.6),L(0xffffff,tc(T_dirt(),LENW/5,2)));mud.rotation.x=-Math.PI/2;mud.position.set(CX,0,ZC);mud.receiveShadow=true;scene.add(mud);
  var forest=new THREE.Mesh(new THREE.PlaneGeometry(LENW+60,90),L(0x14180f));forest.rotation.x=-Math.PI/2;forest.position.set(CX,-.02,ZC);scene.add(forest);
  /* trench walls of packed earth, with chain-link and barbed wire along the top */
  var earth=L(0x4a3b2a),chain=new THREE.MeshLambertMaterial({map:tc(T_chain(),LENW,2),transparent:true,alphaTest:.4,side:THREE.DoubleSide,color:0xaab0b4}),post=L(0x2b2a27),wire=L(0xffffff,tc(T_barb(),LENW*.55,1));
  [-1,1].forEach(function(sd){var z=ZC+sd*4.4;
    bx(LENW,1.7,1.6,earth,CX,.85,z+sd*.8,scene);
    var f=new THREE.Mesh(new THREE.PlaneGeometry(LENW,2.3),chain);f.position.set(CX,2.85,z+sd*.6);scene.add(f);
    for(var x=XW;x<=XE;x+=3){var pt=bx(.16,3.2,.16,post,x,2.6,z+sd*.6,scene);pt.rotation.z=(r()-.5)*.1}
    bx(LENW,.1,.1,post,CX,4.0,z+sd*.6,scene);
    var bw=cyl(.22,.22,LENW,8,wire,CX,4.25,z+sd*.6,scene);bw.rotation.z=Math.PI/2;var bw2=cyl(.18,.18,LENW,8,wire,CX,3.9,z+sd*.4,scene);bw2.rotation.z=Math.PI/2;
    for(i=0;i<LENW/2.2;i++){var sb=bx(.9,.5,.6,L(0x8a7a58),XW+i*2.2+r(),1.95,z+sd*.2,scene);sb.visible=r()<.35}});
  var sf=new THREE.Mesh(new THREE.PlaneGeometry(9.6,2.6),chain);sf.rotation.y=Math.PI/2;sf.position.set(XW,1.4,ZC);scene.add(sf);
  /* rubble in the mud */
  var rock=new THREE.IcosahedronGeometry(1,0),rm=[L(0x5c5a54),L(0x44423d)];
  for(i=0;i<260;i++){var m=new THREE.Mesh(rock,rm[i%2]);var sc=.06+r()*.18;m.scale.set(sc*1.3,sc*.7,sc);m.position.set(XW+r()*LENW,sc*.4,ZC+(r()-.5)*7.6);m.rotation.y=r()*6;scene.add(m)}
  /* the woods: instanced pines on both sides */
  var NT=420,trunk=new THREE.InstancedMesh(new THREE.CylinderGeometry(.2,.28,2.4,5),L(0x3a2a1c),NT),c1=new THREE.InstancedMesh(new THREE.ConeGeometry(1.6,3.4,6),L(0x1d3a2a),NT),c2=new THREE.InstancedMesh(new THREE.ConeGeometry(1.1,2.8,6),L(0x24472f),NT),M4=new THREE.Matrix4(),q=new THREE.Quaternion(),pv=new THREE.Vector3(),sv=new THREE.Vector3();
  for(i=0;i<NT;i++){var sd2=i%2?1:-1,tx=XW-8+r()*(LENW+16),tz=ZC+sd2*(8.2+r()*r()*34),k=.8+r()*.9;
    pv.set(tx,1.2*k,tz);sv.set(k,k,k);M4.compose(pv,q,sv);trunk.setMatrixAt(i,M4);
    pv.set(tx,3.6*k,tz);M4.compose(pv,q,sv);c1.setMatrixAt(i,M4);
    pv.set(tx,5.7*k,tz);M4.compose(pv,q,sv);c2.setMatrixAt(i,M4)}
  [trunk,c1,c2].forEach(function(o){o.frustumCulled=false;scene.add(o)});
  /* floodlights on the wire */
  for(var lx=XW+10;lx<XE-6;lx+=16){var side=(Math.round(lx/16)%2)?1:-1;cyl(.06,.06,5,5,L(0x111114),lx,2.5,ZC+side*5.2,scene);
    var bb=new THREE.Mesh(new THREE.SphereGeometry(.2,6,4),B(0xffe6b0));bb.position.set(lx,5,ZC+side*4.9);scene.add(bb);
    var pl=new THREE.PointLight(0xffd8a0,50,22,2);pl.position.set(lx,4.6,ZC+side*3.6);scene.add(pl)}
  var mg=new THREE.Group();scene.add(mg);var mt=motes(mg,140,28,5,10,0xaab4c4);
  scene.userData.follow=function(px){dl.position.set(px-8,14,6);dl.target.position.set(px,0,ZC);dl.target.updateMatrixWorld();mg.position.x=px};
  return{update:function(t){mt(t)}};
}

/* Shower Time: a tiled shower block with five stalls along the back wall */
export function buildShowerEnv(scene){
  scene.background=new THREE.Color(0x0a0f0d);scene.fog=new THREE.Fog(0x0a0f0d,22,48);
  scene.add(new THREE.AmbientLight(0x7a9088,1.0));scene.add(new THREE.HemisphereLight(0x9ab8ac,0x20241e,.7));
  var dl=new THREE.DirectionalLight(0xd8f0e4,.7);dl.position.set(-4,12,8);sun(dl);scene.add(dl);
  var tile=tex("shtile",64,64,function(c,w,h,r){c.fillStyle="#9fb3a8";c.fillRect(0,0,w,h);c.strokeStyle="rgba(20,30,24,.7)";c.lineWidth=2;for(var i=0;i<=w;i+=16){c.beginPath();c.moveTo(i,0);c.lineTo(i,h);c.stroke();c.beginPath();c.moveTo(0,i);c.lineTo(w,i);c.stroke()}speckle(c,w,h,r,300,.22);
    for(i=0;i<4;i++){var gx=r()*w,gy=r()*h,g=c.createRadialGradient(gx,gy,1,gx,gy,16);g.addColorStop(0,"rgba(30,40,20,.35)");g.addColorStop(1,"rgba(30,40,20,0)");c.fillStyle=g;c.fillRect(0,0,w,h)}},13,6);
  var floor=new THREE.Mesh(new THREE.PlaneGeometry(26,15),L(0xffffff,tile));floor.rotation.x=-Math.PI/2;floor.position.set(0,0,2.5);floor.receiveShadow=true;scene.add(floor);
  var wallT=tex("shwall",64,64,function(c,w,h,r){c.fillStyle="#7e9488";c.fillRect(0,0,w,h);c.strokeStyle="rgba(16,24,20,.7)";c.lineWidth=2;for(var i=0;i<=w;i+=16){c.beginPath();c.moveTo(i,0);c.lineTo(i,h);c.stroke();c.beginPath();c.moveTo(0,i);c.lineTo(w,i);c.stroke()}speckle(c,w,h,r,200,.2);
    for(i=0;i<8;i++){var gx=r()*w,g=c.createLinearGradient(gx,0,gx,h);g.addColorStop(0,"rgba(90,50,20,.35)");g.addColorStop(1,"rgba(90,50,20,0)");c.fillStyle=g;c.fillRect(gx,0,3,h*.7)}},13,3.5);
  var back=new THREE.Mesh(new THREE.PlaneGeometry(26,7),L(0xffffff,wallT));back.position.set(0,3.5,-5.4);scene.add(back);
  [-13,13].forEach(function(x){var sw=new THREE.Mesh(new THREE.PlaneGeometry(15,7),L(0xffffff,wallT));sw.rotation.y=x<0?Math.PI/2:-Math.PI/2;sw.position.set(x,3.5,2.5);scene.add(sw)});
  var steel=L(0x8a9094),dark=L(0x1a1c1c),brass=L(0xc9a44a);
  for(var i=0;i<5;i++){var cx=wx(200+i*140);
    /* floor plate, drain, head, valve, a number plate */
    var pl=new THREE.Mesh(new THREE.PlaneGeometry(3.0,4.5),L(0x6f8278));pl.rotation.x=-Math.PI/2;pl.position.set(cx,.02,wz(201));scene.add(pl);
    cyl(.28,.28,.05,10,dark,cx,.05,wz(215),scene);
    cyl(.05,.05,1.2,6,steel,cx,3.1,-5.3,scene);bx(.1,.1,.5,steel,cx,3.7,-5.1,scene);var hd=cyl(.42,.3,.14,10,steel,cx,3.6,-4.9,scene);hd.rotation.x=.45;
    bx(.3,.3,.2,brass,cx+.8,1.6,-5.3,scene);
    var nm=tex("shn"+i,64,32,function(c,w,h){c.fillStyle="#17120e";c.fillRect(0,0,w,h);c.fillStyle="#f2c230";c.font="bold 26px Impact,sans-serif";c.textAlign="center";c.fillText(String(i+1),w/2,h-6)});
    var np=new THREE.Mesh(new THREE.PlaneGeometry(.9,.45),new THREE.MeshBasicMaterial({map:nm}));np.position.set(cx,4.5,-5.35);scene.add(np)}
  for(i=0;i<=5;i++){var dx=wx(130+i*140);bx(.14,3.6,4.55,L(0x8a9a92),dx,1.8,wz(201),scene)}
  bx(26,.4,.2,dark,0,.2,-5.3,scene);
  /* benches, drain grates, buckets: the edges of the room */
  var wood=L(0xffffff,T_wood());bx(5,.2,1.0,wood,-9,.55,6.5,scene);bx(.2,.55,.8,dark,-11,.27,6.5,scene);bx(.2,.55,.8,dark,-7,.27,6.5,scene);
  var bucket=cyl(.4,.3,.7,8,L(0x3a5a8a),9.5,.35,6.4,scene);
  /* flickering strip lights */
  var fl=[];[-6,0,6].forEach(function(x){bx(3.4,.08,.35,B(0xe8f6ee),x,6.3,0,scene);var pl2=new THREE.PointLight(0xdff4e8,70,20,2);pl2.position.set(x,5.6,0);scene.add(pl2);fl.push(pl2)});
  var mt=motes(scene,90,26,5,12,0xdfeae4);
  return{update:function(t){mt(t);fl.forEach(function(l,k){l.intensity=70*(Math.sin(t*(7+k))>.96?.45:1)})}};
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
