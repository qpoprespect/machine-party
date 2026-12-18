/* ================= game factory ================= */
import * as THREE from "three";
import {W,H,FL} from "./constants.js";
import {clamp,pick,rng} from "./helpers.js";
import {spatial,SFX} from "./sound.js";
import {S,award,bump,serverNow} from "./state.js";
import {tx} from "./net.js";
import {label} from "./draw2d.js";
import {ctx,keys,touch,CAPTION} from "./runtime.js";
import {R3,wx,wz,proj,angDiff,L,bx} from "./gl.js";
import {buildHat,buildWorker,animWorker} from "./workers3d.js";
import {buildMineEnv,buildChugEnv,buildEnv,buildTrenchEnv,buildShowerEnv} from "./envs.js";
import {hud,VIG} from "./hud.js";
import {MODES} from "./modes.js";
export function makeGame(m){
  var me=S.me,room=S.room;
  var gm={g:m.g,sniper:m.sniper,title:m.title,rule:m.rule,hint:m.hint,seed:m.seed,startAt:m.startAt,introLen:m.introLen,dur:m.dur,idx:m.idx,total:m.total,gi:m.gi|0,ri:m.ri|0,games:m.games||1,rounds:m.rounds||1,phase:"intro",dead:false,
    P:{},parts:[],decals:[],ticker:[],shake:0,flash:0,results:null,barrel:null,lastSend:0,lastCount:99,t:-9,anim:0,dtLast:.016,scene:new THREE.Scene()};
  /* briefing: the terminal waits until everyone has pressed READY, then the server sends "go" with the start time */
  gm.briefing=!!m.brief;gm.readyIds=(m.ready||[]).slice();
  gm.isReady=function(id){return gm.readyIds.indexOf(id)>=0};
  gm.onReady=function(ids){ids.forEach(function(id){if(!gm.isReady(id)){gm.readyIds.push(id);if(id!==me)SFX.beep()}})};
  gm.onGo=function(e){gm.startAt=e.startAt;gm.briefing=false;gm.readyIds=Object.keys(gm.P).map(Number)};
  gm.readyUp=function(){if(!gm.briefing||gm.isReady(me))return;gm.readyIds.push(me);tx({t:"ready"});SFX.ok()};
  gm.syncPlayers=function(){room=S.room;room.players.forEach(function(p){if(gm.P[p.id]){gm.P[p.id].name=p.name;gm.P[p.id].total=p.total}})};
  room.players.forEach(function(p){
    var sp=m.spawns[p.id]||{x:480,y:320};
    gm.P[p.id]={id:p.id,name:p.name,hat:p.hat,col:p.col,bio:p.bio,total:p.total,x:sp.x,y:sp.y,tx:sp.x,ty:sp.y,alive:true,score:0,air:0,face:1,walk:0,ang:0,amp:0,mv:false};
  });
  var self=gm.P[me],mine={vx:0,vy:0,kx:0,ky:0,jumpT:0,jumpCd:0,shoveCd:0,sortScore:0};
  gm.self=self;gm.mine=mine;
  var env=m.g==="mines"?buildMineEnv(gm.scene):m.g==="sniper"?buildTrenchEnv(gm.scene,m.sniper===me):m.g==="shower"?buildShowerEnv(gm.scene):m.g==="chug"?buildChugEnv(gm.scene,gm):buildEnv(gm.scene);gm.env=env;gm.dustCol=m.g==="mines"?0x6a5a48:0x8a8070;
  Object.keys(gm.P).forEach(function(k){var p=gm.P[k];p.mesh=buildWorker(p.col,p.hat,p.id+1,p.bio);p.mesh.root.position.set(wx(p.x),0,wz(p.y));gm.scene.add(p.mesh.root)});
  var M=MODES[m.g](gm);gm.M=M;M.build(gm.scene);

  gm.onSnap=function(s){
    s.p.forEach(function(r){
      var p=gm.P[r[0]];if(!p)return;if(r[7]>(p.stage|0))p.stage=r[7];if(r[0]===me)return;
      p.tx=r[1];p.ty=r[2];p.air=r[3];p.face=r[4];p.score=r[5];
      if(r[6]===2)p.out=true;
      else if(!r[6]&&p.alive&&!p.pendingDeath)p.alive=false;
    });
    if(s.b){gm.barrel=s.b;gm.sb=s.b}
  };
  gm.onDied=function(e){
    var p=gm.P[e.id];if(!p)return;
    p.alive=false;p.dying=true;
    if(e.replay){p.x=e.x;p.y=e.y;return}
    bump("deaths");
    if(p.deadFx)return;p.deadFx=true;
    gm.killFx(p,e.cause,e.id===me?self.x:e.x,e.id===me?self.y:e.y);
    gm.ticker.push({txt:pick(CAPTION[e.cause]||CAPTION.quit).replace("{n}",p.name),life:4.5,max:4.5});
    if(gm.ticker.length>4)gm.ticker.shift();
  };
  /* gore: a big pool under the body, thick splatter flung out around it, and a red spray that stains where it lands */
  gm.gore=function(x,y,k){
    k=k||1;var i,a,d,r=Math.random,tints=[0xffffff,0xf0d0d0,0xd8a8a8,0xc89090];
    /* one big pool under the body that spreads out, a few big splats and lots of small flecks */
    gm.decals.push({k:"blood",r:(1.5+r()*.6)*k,x:x,y:y,v:Math.floor(r()*4),c:0xffffff,op:.95,sx:1.2,sy:.9,rot:r()*6.3,h:0,grow:1.1});
    for(i=0;i<4;i++){a=r()*6.283;d=(20+r()*70)*k;gm.decals.push({k:"blood",r:(.7+r()*.8)*k,x:x+Math.cos(a)*d,y:y+Math.sin(a)*d*.8,v:Math.floor(r()*4),c:pick(tints),op:.9,rot:a,h:.0012+i*.0004,grow:.5})}
    for(i=0;i<14;i++){a=r()*6.283;d=(40+r()*200)*k;gm.decals.push({k:"blood",r:(.15+r()*.4)*(1.25-d/330),x:x+Math.cos(a)*d,y:y+Math.sin(a)*d*.8,v:Math.floor(r()*4),c:pick(tints),op:.88,rot:a,h:.004+i*.0002})}
    for(i=0;i<44;i++){a=r()*6.283;var sp=70+r()*400;gm.parts.push({k:"drop",blood:true,s:1,x:x,y:y,z:22+r()*30,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp*.6,vz:120+r()*330,life:1.4,max:1.4,r:0,vr:0})}
  };
  gm.killFx=function(p,cause,x,y){
    gm.gore(x,y,cause==="boom"||cause==="mine"?1.5:1.1);
    gm.shake=cause==="boom"?16:9;gm.flash=cause==="boom"?.5:.15;
    var N=cause==="boom"?30:16,i;
    for(i=0;i<N;i++){var a=Math.random()*6.3,sp=60+Math.random()*(cause==="boom"?340:200);
      gm.parts.push({k:i%3===0?"bolt":"spark",x:x,y:y,z:30,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp*.6,vz:140+Math.random()*280,life:1.1+Math.random()*.8,r:Math.random()*6,vr:(Math.random()-.5)*20,c:pick([0xf2c230,0xff7a1a,0xffe08a,0xe8e2cc])})}
    gm.parts.push({k:"hat",x:x,y:y,z:60,vx:(Math.random()-.5)*160,vy:(Math.random()-.5)*60,vz:380,life:2.4,r:0,vr:(Math.random()-.5)*14,hat:p.hat});
    gm.decals.push({k:cause==="squish"?"pancake":cause==="boom"?"scorch":"oil",x:x,y:y,col:p.col,hat:p.hat,bio:p.bio});
    if(cause==="boom"){var fl=new THREE.PointLight(0xff8a3a,300,18,2);fl.position.set(wx(x),2,wz(y));gm.scene.add(fl);gm.flashLight={l:fl,life:.45}}
    spatial(({squish:SFX.slam,shred:SFX.shred,laser:SFX.zap,boom:SFX.boom,recycled:SFX.shred,shot:SFX.shot,late:SFX.shred,quit:SFX.pop,mine:SFX.boom,mow:SFX.shred,bottle:SFX.glass,dark:SFX.maim,shower:SFX.maim})[cause]||SFX.pop,x,y);
    if(cause!=="quit")setTimeout(function(){spatial(SFX.thud,x,y)},cause==="boom"||cause==="mine"?550:280);
  };
  gm.onEv=function(e){
    if(e.k==="chugwin"&&gm.M.onWin){gm.M.onWin(e);return}
    if(e.k==="smash"&&gm.M.onSmash){gm.M.onSmash(e);return}
    if(e.k==="maim"){var mq=gm.P[e.id];if(mq){mq.stage=Math.max(mq.stage|0,1);gm.maimFx(mq,e)}return}
    if(e.k==="boom"&&gm.M.onBoom){gm.M.onBoom(e);return}
    if(e.k==="shlock"&&gm.M.onShLock){gm.M.onShLock(e);return}
    if(e.k==="shstrike"&&gm.M.onShStrike){gm.M.onShStrike(e);return}
    if(e.k==="shot"&&gm.M.onShot){gm.M.onShot(e.x,e.y);return}
    if(e.k==="escaped"){var q=gm.P[e.id];if(q&&!q.escFx){q.escFx=true;q.out=true;if(e.id===me)award("escape");gm.ticker.push({txt:q.name+" made it out!",life:4,max:4});if(gm.ticker.length>4)gm.ticker.shift();gm.ring(q.x,q.y);SFX.door();setTimeout(SFX.ok,350)}return}
    if(e.k==="shove"&&self.alive&&gm.phase==="play"){
      var dx=self.x-e.x,dy=self.y-e.y,d=Math.hypot(dx,dy)||1;
      if(d<95){var f=500*(1-d/130);mine.kx+=dx/d*f;mine.ky+=dy/d*f}
      gm.ring(e.x,e.y);SFX.shove();
    }
  };
  gm.maimFx=function(q,e){
    var x=q===self?self.x:e.x,y=q===self?self.y:e.y,i;
    for(i=0;i<2;i++)gm.parts.push({k:"leg",x:x,y:y,z:30,vx:(i?1:-1)*(80+Math.random()*120),vy:(Math.random()-.5)*120,vz:300+Math.random()*200,life:2.6,max:2.6,r:0,vr:(Math.random()-.5)*16});
    for(i=0;i<22;i++){var a=Math.random()*6.3,sp=50+Math.random()*220;gm.parts.push({k:"spark",c:i%2?0xaa1410:0x5a0a08,s:2.6,x:x,y:y,z:20,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp*.6,vz:120+Math.random()*260,life:.9,max:.9,r:0,vr:0})}
    gm.gore(x,y,.8);
    gm.shake=Math.max(gm.shake,12);gm.flash=Math.max(gm.flash,.2);
    if(q===self){award("legless")}
    if(q===self&&e.src==="mow")mine.kx+=700;
    gm.ticker.push({txt:pick(CAPTION.maim).replace("{n}",q.name),life:4.5,max:4.5});if(gm.ticker.length>4)gm.ticker.shift();
    spatial(SFX.maim,x,y);if(e.src==="mow")spatial(SFX.shred,x,y);
  };
  gm.ring=function(x,y){gm.parts.push({k:"ring",x:x,y:y,z:0,vx:0,vy:0,vz:0,life:.35,max:.35,r:10})};
  gm.onResults=function(r){
    try{var mr=r.rows.filter(function(x){return x.id===me})[0];if(mr&&mr.alive){bump("survived");award("survivor");if(r.g==="barrel")award("barrel")}}catch(e){}
    gm.results=r;gm.phase="results";gm.resultsAt=Date.now();r.rows.forEach(function(row){var p=gm.P[row.id];if(p)p.total=row.total});mine.vx=mine.vy=0;SFX.win()};
  gm.action=function(){if(gm.phase!=="play"||!self.alive)return;if(gm.M.action)gm.M.action()};
  gm.sortPress=function(c){if(gm.phase==="play"&&self.alive&&gm.M.press)gm.M.press(c)};
  gm.sortTap=function(x,y){if(gm.M.tap)gm.M.tap(x,y)};

  gm.move=function(dt,speed,bounds){
    var ix=0,iy=0;
    if(keys.a||keys.ArrowLeft)ix-=1;if(keys.d||keys.ArrowRight)ix+=1;
    if(keys.w||keys.ArrowUp)iy-=1;if(keys.s||keys.ArrowDown)iy+=1;
    ix+=touch.x;iy+=touch.y;
    var l=Math.hypot(ix,iy);if(l>1){ix/=l;iy/=l}
    if(gm.M&&gm.M.rotView){var t0=ix;ix=-iy;iy=t0}
    mine.vx+=(ix*speed-mine.vx)*Math.min(1,dt*13);mine.vy+=(iy*speed-mine.vy)*Math.min(1,dt*13);
    var env=gm.M.env?gm.M.env(gm.t):0;
    self.x+=(mine.vx+mine.kx+env)*dt;self.y+=(mine.vy+mine.ky)*dt;
    var d=Math.pow(0.02,dt);mine.kx*=d;mine.ky*=d;
    if(Math.abs(ix)+Math.abs(iy)>.05){self.walk+=dt*13;self.mv=true;self.ang=Math.atan2(ix,iy)}
    Object.keys(gm.P).forEach(function(k){var o=gm.P[k];if(o===self||!o.alive)return;
      var dx=self.x-o.x,dy=self.y-o.y,dd=Math.hypot(dx,dy);
      if(dd<26&&dd>0.01){var push=(26-dd)*.55;self.x+=dx/dd*push;self.y+=dy/dd*push}});
    if(bounds!==false){var b=bounds||FL;self.x=clamp(self.x,b.x0,b.x1);self.y=clamp(self.y,b.y0,b.y1)}
  };
  gm.collideRect=function(rx,ry,rw,rh,rad){
    var cx=clamp(self.x,rx,rx+rw),cy=clamp(self.y-8,ry,ry+rh),dx=self.x-cx,dy=(self.y-8)-cy,d=Math.hypot(dx,dy);
    if(d<rad){if(d>0.001){self.x+=dx/d*(rad-d);self.y+=dy/d*(rad-d)}else{self.y-=rad}return true}
    return false;
  };
  gm.die=function(cause){if(!self.alive)return;self.alive=false;self.pendingDeath=true;tx({t:"die",cause:cause})};

  gm.update=function(dt){
    gm.anim+=dt;gm.dtLast=dt;
    var t=gm.briefing?-(gm.introLen||12.5):(serverNow()-gm.startAt)/1000;gm.t=t;
    if(gm.phase==="intro"&&t>=0){gm.phase="play";SFX.go()}
    if(gm.phase==="intro"){var c=Math.ceil(-t);if(c<=3&&c>=1&&c!==gm.lastCount){gm.lastCount=c;SFX.count()}}
    if(gm.phase==="play"&&self.alive&&!self.out)gm.M.update(dt,t);
    Object.keys(gm.P).forEach(function(k){var p=gm.P[k];if(p===self)return;
      var ox=p.x,oy=p.y,f=Math.min(1,dt*12);p.x+=(p.tx-p.x)*f;p.y+=(p.ty-p.y)*f;
      var mvd=Math.abs(p.x-ox)+Math.abs(p.y-oy);
      if(mvd>.5){p.walk+=dt*13;p.mv=true;p.ang=Math.atan2(p.x-ox,p.y-oy)}});
    if(gm.phase==="play"&&self.alive&&!self.out){
      gm.lastSend+=dt;
      if(gm.lastSend>=0.066){gm.lastSend=0;tx({t:"pos",x:self.x,y:self.y,a:mine.jumpT>0?1:0,f:self.face,s:mine.sortScore,ax:gm.M.aim?gm.M.aim.x:0,ay:gm.M.aim?gm.M.aim.y:0})}
    }
    if(gm.M.tick)gm.M.tick(dt,t);
    gm.parts.forEach(function(q){
      q.life-=dt;
      if(q.k==="ring"){q.r+=260*dt;return}
      q.x+=q.vx*dt;q.y+=q.vy*dt;q.vz-=800*dt;q.z+=q.vz*dt;q.r+=q.vr*dt;
      if(q.z<0){q.z=0;q.vz*=-.35;q.vx*=.6;q.vy*=.6;
        if(q.blood&&!q.landed){q.landed=true;q.life=Math.min(q.life,.06);if(gm.decals.length<420)gm.decals.push({k:"blood",r:.1+Math.random()*.28,x:q.x,y:q.y,v:Math.floor(Math.random()*4),c:[0xffffff,0xe0b0b0,0xc89090][Math.floor(Math.random()*3)],op:.9,rot:Math.random()*6.3,h:.005+Math.random()*.003})}}
    });
    gm.parts=gm.parts.filter(function(q){if(q.life>0)return true;if(q.mesh)gm.scene.remove(q.mesh);return false});
    gm.ticker.forEach(function(k){k.life-=dt});gm.ticker=gm.ticker.filter(function(k){return k.life>0});
    gm.shake=Math.max(0,gm.shake-dt*40);gm.flash=Math.max(0,gm.flash-dt*1.4);
    if(gm.flashLight){gm.flashLight.life-=dt;gm.flashLight.l.intensity=300*Math.max(0,gm.flashLight.life/.45);if(gm.flashLight.life<=0){gm.scene.remove(gm.flashLight.l);gm.flashLight=null}}
  };

  var pmGeo={drop:new THREE.SphereGeometry(.05,5,4),bolt:new THREE.BoxGeometry(.2,.1,.1),spark:new THREE.BoxGeometry(.09,.09,.09),ring:new THREE.RingGeometry(.88,1,24)};
  function partMesh(q){
    if(q.k==="hat")return buildHat(q.hat);
    if(q.k==="leg"){var lg=new THREE.Group();bx(.24,.6,.26,L(0x1c1814),0,0,0,lg);bx(.28,.2,.36,L(0x0b0907),0,-.36,.05,lg);return lg}
    if(q.k==="drop"){var dm=new THREE.Mesh(pmGeo.drop,new THREE.MeshBasicMaterial({color:[0x8a0c0c,0x6a0808,0xa01212][Math.floor(Math.random()*3)]}));dm.scale.setScalar(.7+Math.random()*1.1);return dm}
    if(q.k==="bolt")return new THREE.Mesh(pmGeo.bolt,L(0x9aa0a6));
    if(q.k==="ring"){var r=new THREE.Mesh(pmGeo.ring,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.7,depthWrite:false,side:THREE.DoubleSide}));r.rotation.x=-Math.PI/2;return r}
    return new THREE.Mesh(pmGeo.spark,new THREE.MeshBasicMaterial({color:q.c||0xffcf5a}));
  }
  gm.draw=function(){
    var t=gm.t,dt=gm.dtLast,cam=R3.camera;
    /* characters */
    Object.keys(gm.P).forEach(function(k){
      var p=gm.P[k],w=p.mesh;w.root.visible=p.alive&&!p.out;if(!p.alive||p.out)return;
      if(gm.M.place&&gm.M.place(p,w)){w.shadow.visible=false;return}
      var z=p===self?(mine.jumpT>0?Math.sin((1-mine.jumpT/.5)*Math.PI)*.95:0):(p.air?.6:0);
      w.root.position.set(wx(p.x),z,wz(p.y));
      w.shadow.position.y=.03-z;w.shadow.scale.setScalar(1-z*.25);
      w.root.rotation.y+=angDiff(p.ang||0,w.root.rotation.y)*Math.min(1,dt*14);
      animWorker(gm,p,w,z,dt);
      if(w.prop)w.prop.rotation.y+=dt*22;
    });
    /* decals */
    gm.decals.forEach(function(d){
      if(d.mesh)return;var o;
      if(d.k==="pancake"){var wk=buildWorker(d.col,d.hat,0,d.bio);o=wk.root;o.scale.set(1.15,.05,1.15);o.rotation.y=Math.random()*6;o.position.set(wx(d.x),.02,wz(d.y))}
      else if(d.k==="blood"){var sz=(d.r||.9)*2.7;o=new THREE.Mesh(new THREE.PlaneGeometry(sz,sz),new THREE.MeshBasicMaterial({map:splatTex(d.v|0),color:d.c!=null?d.c:0xffffff,transparent:true,opacity:d.op!=null?d.op:.92,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2-(d.h||0)*100}));
        o.rotation.x=-Math.PI/2;o.rotation.z=d.rot||0;o.scale.set(d.grow?.2:(d.sx||1),d.grow?.2:(d.sy||1),1);o.position.set(wx(d.x),.035+(d.h||0),wz(d.y));d.born=gm.anim}
      else{o=new THREE.Mesh(new THREE.CircleGeometry(d.r||(d.k==="scorch"?1.3:.9),10),new THREE.MeshBasicMaterial({color:d.c!=null?d.c:d.k==="scorch"?0x0a0806:d.k==="blood"?0x4a0808:0x120e0a,transparent:true,opacity:d.op!=null?d.op:d.k==="blood"?.8:.65,depthWrite:false}));o.rotation.x=-Math.PI/2;o.rotation.z=d.rot||0;o.scale.set(d.sx||1,d.sy||1,d.k==="blood"&&d.sy?1:.6);o.position.set(wx(d.x),.035+(d.h||0),wz(d.y))}
      gm.scene.add(o);d.mesh=o;
    });
    /* pools spread out over about a second */
    gm.decals.forEach(function(d){if(d.grow&&d.mesh&&d.k==="blood"){var u=clamp((gm.anim-d.born)/(d.grow),0,1),e=1-Math.pow(1-u,3);d.mesh.scale.set((d.sx||1)*(.2+.8*e),(d.sy||1)*(.2+.8*e),1);if(u>=1)d.grow=0}});
    /* particles */
    gm.parts.forEach(function(q){
      if(!q.mesh){q.mesh=partMesh(q);gm.scene.add(q.mesh)}
      var o=q.mesh;o.position.set(wx(q.x),q.z/40,wz(q.y));
      if(q.k==="leg"){o.rotation.set(q.r,0,q.r*.6)}
      else if(q.k==="spark"&&q.s){o.scale.setScalar(q.s*Math.max(.05,q.life/q.max))}
      else if(q.k==="hat"){o.rotation.z=q.r;o.rotation.x=q.r*.5}
      else if(q.k==="bolt")o.rotation.set(q.r,q.r*.7,0);
      else if(q.k==="ring"){var sc=q.r/40;o.scale.set(sc,sc,sc);o.material.opacity=q.life/q.max*.7;o.position.y=.06}
    });
    if(gm.M.render)gm.M.render(t,dt);
    env.update(gm.anim);
    var sk=gm.shake*.035;
    if(!(gm.M.camera&&gm.M.camera(cam,gm.anim))){if(cam.fov!==38){cam.fov=38;cam.updateProjectionMatrix()}cam.position.set((Math.random()-.5)*sk,19+(Math.random()-.5)*sk,11.2);cam.lookAt(0,0,1.1)}cam.updateMatrixWorld();
    R3.renderer.render(gm.scene,cam);
    /* overlay */
    var c=ctx;c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,W,H);
    Object.keys(gm.P).forEach(function(k){var p=gm.P[k];if(!p.alive||p.out||gm.M.noLabels||(gm.g==="sniper"&&p.id===gm.sniper))return;
      var pr=proj(wx(p.x),2.5+(gm.barrel&&gm.barrel.h===p.id&&gm.g==="barrel"?1.1:0),wz(p.y));
      label(c,pr.x,pr.y,p.name,p===self?"#f2c230":"#d9d2bd")});
    if(gm.M.hud)gm.M.hud(c,t);
    c.drawImage(VIG(),0,0,W,H);
    if(gm.flash>0){c.fillStyle="rgba(255,240,200,"+gm.flash+")";c.fillRect(0,0,W,H)}
    hud(c,gm);
    /* achievement banner: drawn last so the results table can't cover it */
    if(gm.achv&&gm.achv.length){var av=gm.achv[0];av.life-=gm.dtLast;if(av.life<=0)gm.achv.shift();else{
      /* terminal-style card that slides up, in the same phosphor green as the briefing screen */
      var ap=Math.min(1,av.life*2,(5-av.life)*4),yy=H-150+(1-Math.min(1,(5-av.life)*4))*30,F="'VT323','Share Tech Mono',monospace";
      c.save();c.globalAlpha=ap;c.fillStyle="rgba(4,10,5,.92)";c.fillRect(W/2-250,yy,500,66);
      c.strokeStyle="#4fae55";c.lineWidth=2;c.strokeRect(W/2-250+.5,yy+.5,499,65);c.fillStyle="#4fae55";c.fillRect(W/2-250,yy,500,3);
      c.textAlign="left";c.font="30px "+F;c.fillStyle="#a6ffa6";c.shadowColor="#3fff60";c.shadowBlur=8;
      c.fillText("> UNLOCKED: "+av.name.toUpperCase()+(Math.sin(gm.anim*9)>0?" _":""),W/2-234,yy+30);
      c.shadowBlur=0;c.font="22px "+F;c.fillStyle="#7fd486";c.fillText("  "+av.reward.toUpperCase()+" ADDED TO YOUR LOCKER",W/2-234,yy+55);
      c.restore()}}
  };
  return gm;
}

/* ================= blood ================= */
var SPLAT=[];
function splatTex(i){
  if(SPLAT[i])return SPLAT[i];
  var cv=document.createElement("canvas");cv.width=cv.height=128;var c=cv.getContext("2d"),r=rng(101+i*37),k,j;c.translate(64,64);
  function blob(x,y,rad,col){var g=c.createRadialGradient(x-rad*.2,y-rad*.2,rad*.1,x,y,rad);g.addColorStop(0,col[0]);g.addColorStop(1,col[1]);c.fillStyle=g;c.beginPath();c.arc(x,y,rad,0,6.283);c.fill()}
  var dk=["rgba(104,10,10,.97)","rgba(66,5,6,.97)"];
  for(k=0;k<13;k++){var a=r()*6.283,d=r()*17;blob(Math.cos(a)*d,Math.sin(a)*d,12+r()*15,dk)}
  /* streaks flung outwards, tapering, each ending in a drop */
  var rays=5+Math.floor(r()*5);
  for(k=0;k<rays;k++){var ang=r()*6.283,len=30+r()*32,w=5+r()*6;
    c.fillStyle="rgba(78,6,7,.96)";c.beginPath();c.moveTo(Math.cos(ang+1.57)*w,Math.sin(ang+1.57)*w);c.quadraticCurveTo(Math.cos(ang)*len*.6+Math.cos(ang+1.57)*w*.4,Math.sin(ang)*len*.6+Math.sin(ang+1.57)*w*.4,Math.cos(ang)*len,Math.sin(ang)*len);c.quadraticCurveTo(Math.cos(ang)*len*.6-Math.cos(ang+1.57)*w*.4,Math.sin(ang)*len*.6-Math.sin(ang+1.57)*w*.4,-Math.cos(ang+1.57)*w,-Math.sin(ang+1.57)*w);c.fill();
    blob(Math.cos(ang)*(len+3),Math.sin(ang)*(len+3),2+r()*3.4,dk)}
  for(k=0;k<16;k++){var a2=r()*6.283,d2=34+r()*26;blob(Math.cos(a2)*d2,Math.sin(a2)*d2,1+r()*3,dk)}
  /* wet shine and darker clotted centre */
  c.fillStyle="rgba(30,0,0,.5)";for(k=0;k<4;k++){c.beginPath();c.arc((r()-.5)*14,(r()-.5)*14,4+r()*7,0,6.283);c.fill()}
  c.fillStyle="rgba(255,150,140,.28)";for(k=0;k<5;k++){c.beginPath();c.ellipse((r()-.5)*28-6,(r()-.5)*28-8,1.5+r()*3,1+r()*1.6,-.6,0,6.283);c.fill()}
  var t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;SPLAT[i]=t;return t}
