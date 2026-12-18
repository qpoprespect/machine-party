/* ---- Sniper Alley ---- */
import * as THREE from "three";
import {W,H} from "../constants.js";
import {rng,clamp} from "../helpers.js";
import {spatial,SFX} from "../sound.js";
import {tx} from "../net.js";
import {cv,keys,touch} from "../runtime.js";
import {R3,wx,wz,tex,T_hazard,T_wood,T_metal,L,bx,cyl} from "../gl.js";
import {MODES} from "../modes.js";
import {SNX0} from "../envs.js";
MODES.sniper=function(gm){
  var camP=null,camL=null;
  var SN0=SNX0; /* runners start far to the west: a very long trench (keep in step with the server) */
  var BAND={x0:SN0+24,x1:936,y0:216,y1:470},SNX=990,SNY=340,DOOR={x:906,y0:292,y1:388};
  var r=rng(gm.seed),obs=[],tries=0,isSn=gm.self.id===gm.sniper;
  var kinds=[{w:54,h:54,k:"crate"},{w:44,h:44,k:"barrel"},{w:96,h:34,k:"shelf"},{w:64,h:44,k:"junk"},{w:50,h:70,k:"stack"},{w:80,h:36,k:"pallet"}];
  while(obs.length<140&&tries<6000){
    tries++;var kd=kinds[Math.floor(r()*kinds.length)],x=SN0+190+r()*(850-(SN0+190)-kd.w),y=BAND.y0+30+r()*(BAND.y1-BAND.y0-60-kd.h),ok=true;
    for(var i=0;i<obs.length&&ok;i++){var o=obs[i];if(x<o.x+o.w+40&&x+kd.w>o.x-40&&y<o.y+o.h+40&&y+kd.h>o.y-40)ok=false}
    if(ok)obs.push({x:x,y:y,w:kd.w,h:kd.h,k:kd.k,hh:kd.k==="stack"?3.0:kd.k==="shelf"?2.5:kd.k==="pallet"?2.2:kd.k==="barrel"?2.2:2.4});
  }
  obs.forEach(function(o){o.box=new THREE.Box3(new THREE.Vector3(wx(o.x),0,wz(o.y)),new THREE.Vector3(wx(o.x+o.w),o.hh,wz(o.y+o.h)))});
  var EYE=new THREE.Vector3(12.2,4.75,wz(SNY)),MUZ=new THREE.Vector3(11.4,3.95,wz(SNY));
  var yaw=0,pitch=-.2,fov=62,scoped=false,lock=false,lockTried=false;
  var aim={x:480,y:340},reload=0,tracer=0,tr=null,dot,line,lineGeo,trM,rifle=null;
  var ray=new THREE.Ray(),tmp=new THREE.Vector3(),tmp2=new THREE.Vector3(),sph=new THREE.Sphere();
  function view(t){var f=fov/62;return{y:yaw+Math.sin(t*1.3)*.0016*f+Math.sin(t*.7)*.0012*f,p:pitch+Math.sin(t*1.9)*.0014*f}}
  function dirOf(vy,vp,out){var cp=Math.cos(vp);return out.set(-cp*Math.cos(vy),Math.sin(vp),-cp*Math.sin(vy))}
  function recomputeAim(t){
    var v=view(t),d=dirOf(v.y,v.p,tmp);
    if(d.y<-.01){var k=-EYE.y/d.y;aim.x=clamp(480+(EYE.x+d.x*k)*40,BAND.x0-20,1100);aim.y=clamp(322+(EYE.z+d.z*k)*40,BAND.y0-10,BAND.y1+10)}
  }
  document.addEventListener("pointerlockchange",function(){lock=document.pointerLockElement===cv});
  var M={
    rotView:!isSn,
    role:isSn?"YOU ARE THE SNIPER":"YOU ARE A RUNNER. REACH THE GATE.",
    get aim(){return aim},
    obs:obs,
    place:function(p,w){
      if(p.id!==gm.sniper)return false;
      w.root.position.set(12.45,3.55,wz(SNY));
      var tx_=isSn?aim.x:(gm.sb?gm.sb.ax:480),ty_=isSn?aim.y:(gm.sb?gm.sb.ay:340);
      w.root.rotation.y=Math.atan2(wx(tx_)-12.45,wz(ty_)-wz(SNY));
      w.root.visible=!isSn;return true;
    },
    noLabels:isSn,
    camera:function(cam,t){
      if(!isSn){ /* runners: a high three-quarter chase camera behind you, running up the screen toward the tower */
        var sk=gm.shake*.035,px=wx(gm.self.x),pz=wz(gm.self.y),zc=wz(343);
        var want=new THREE.Vector3(px-5,9.6,pz*.35+zc*.65),look=new THREE.Vector3(px+3.4,0,pz*.5+zc*.5);
        if(!camP){camP=want.clone();camL=look.clone()}
        var k=Math.min(1,gm.dtLast*6);camP.lerp(want,k);camL.lerp(look,k);
        if(cam.fov!==50){cam.fov=50;cam.updateProjectionMatrix()}
        if(gm.scene.userData.follow)gm.scene.userData.follow(px);
        cam.position.set(camP.x+(Math.random()-.5)*sk,camP.y+(Math.random()-.5)*sk,camP.z);cam.lookAt(camL);return true}
      if(cam.far<170){cam.far=170;cam.updateProjectionMatrix()}
      var tf=scoped?13:62;fov+=(tf-fov)*Math.min(1,gm.dtLast*10);
      if(Math.abs(cam.fov-fov)>.05){cam.fov=fov;cam.updateProjectionMatrix()}
      var v=view(t),d=dirOf(v.y,v.p,tmp);
      cam.position.copy(EYE);cam.lookAt(EYE.x+d.x,EYE.y+d.y,EYE.z+d.z);
      if(rifle)rifle.visible=fov>40;
      return true;
    },
    pmove:function(e){
      if(!isSn)return;var f=fov/62,sx=(e.movementX||0)*.0023*f,sy=(e.movementY||0)*.0023*f;
      if(!lock&&!(e.buttons&1)&&!lockTried)return;
      yaw=clamp(yaw+sx,-.62,.62);pitch=clamp(pitch-sy,-.95,-.03);
    },
    pdown:function(e){
      if(!isSn)return;
      if(e.button===2){scoped=true;return}
      if(!lock&&!lockTried&&cv.requestPointerLock){lockTried=true;try{cv.requestPointerLock()}catch(x){}return}
      M.shoot();
    },
    pup:function(e){if(e.button===2)scoped=false},
    scope:function(on){scoped=on},
    action:function(){if(isSn)M.shoot()},
    shoot:function(){
      if(!isSn||gm.phase!=="play"||reload>0)return;
      reload=1.4;
      var v=view(gm.anim),d=dirOf(v.y,v.p,tmp2).clone();ray.set(EYE,d);
      var best=null,bt=1e9,tgt=new THREE.Vector3();
      Object.keys(gm.P).forEach(function(k){var p=gm.P[k];if(p.id===gm.sniper||!p.alive||p.out)return;
        [[1.68,.4],[1.05,.55],[.4,.45]].forEach(function(s){sph.set(new THREE.Vector3(wx(p.x),s[0],wz(p.y)),s[1]);
          if(ray.intersectSphere(sph,tgt)){var t=EYE.distanceTo(tgt);if(t<bt){bt=t;best=p}}})});
      var px=aim.x,py=aim.y;
      if(best){
        var blocked=false;obs.forEach(function(o){var h=ray.intersectBox(o.box,tgt);if(h&&EYE.distanceTo(tgt)<bt-.05)blocked=true});
        if(blocked)best=null;else{px=best.x;py=best.y}
      }
      tx({t:"shoot",x:px,y:py,ids:best?[best.id]:[]});
    },
    onShot:function(x,y){tr={x:x,y:y};tracer=.16;reload=isSn?Math.max(reload,1.3):reload;gm.ring(x,y);spatial(SFX.shot,x,y);setTimeout(SFX.bolt,650);gm.shake=Math.max(gm.shake,isSn?1:3);if(isSn)pitch=clamp(pitch+.012,-.95,-.03)},
    build:function(scene){
      var wood=L(0xffffff,T_wood()),metal=L(0xffffff,T_metal()),hz=L(0xffffff,T_hazard(24,1));
      /* exit door at the foot of the tower */
      var dx=wx(936)+.05,dz=wz((DOOR.y0+DOOR.y1)/2),dh=(DOOR.y1-DOOR.y0)/40;
      bx(.5,3.2,.5,L(0x2a2823),dx,1.6,wz(DOOR.y0-8),scene);bx(.5,3.2,.5,L(0x2a2823),dx,1.6,wz(DOOR.y1+8),scene);bx(.5,.5,dh+.9,L(0x2a2823),dx,3.3,dz,scene);
      var gl=new THREE.Mesh(new THREE.PlaneGeometry(dh+.3,3),new THREE.MeshBasicMaterial({color:0x3fb950,transparent:true,opacity:.5,side:THREE.DoubleSide}));gl.rotation.y=Math.PI/2;gl.position.set(dx+.1,1.5,dz);scene.add(gl);
      var pad=new THREE.Mesh(new THREE.PlaneGeometry(2.4,dh+.3),new THREE.MeshBasicMaterial({color:0x3fb950,transparent:true,opacity:.35,depthWrite:false}));pad.rotation.x=-Math.PI/2;pad.position.set(dx-1.2,.05,dz);scene.add(pad);
      var ex=tex("exit",64,24,function(c,w,h){c.fillStyle="#12331a";c.fillRect(0,0,w,h);c.fillStyle="#6dff8a";c.font="bold 20px Impact,sans-serif";c.textAlign="center";c.fillText("EXIT",w/2,h-5)});
      var sign=new THREE.Mesh(new THREE.PlaneGeometry(2.2,.8),new THREE.MeshBasicMaterial({map:ex,side:THREE.DoubleSide}));sign.position.set(dx-.05,3.95,dz);sign.rotation.y=Math.PI/2;scene.add(sign);
      var dl=new THREE.PointLight(0x58ff7a,50,12,2);dl.position.set(dx-1.5,2.5,dz);scene.add(dl);
      /* the tower and sniper's nest */
      bx(1.2,3.4,5.8,metal,12.4,1.7,dz,scene);
      bx(2.4,.18,5.8,metal,12.0,3.45,dz,scene);
      bx(.2,1.6,5.8,metal,13,4.3,dz,scene);bx(2.4,1.2,.2,metal,12.0,4.1,dz-2.8,scene);bx(2.4,1.2,.2,metal,12.0,4.1,dz+2.8,scene);
      bx(.2,.6,5.8,hz,10.95,3.8,dz,scene);
      var sb=tex("sniperS",96,24,function(c,w,h){c.fillStyle="#17120e";c.fillRect(0,0,w,h);c.fillStyle="#e0302a";c.font="bold 20px Impact,sans-serif";c.textAlign="center";c.fillText("SNIPER",w/2,h-5)});
      var sg=new THREE.Mesh(new THREE.PlaneGeometry(3,.75),new THREE.MeshBasicMaterial({map:sb,side:THREE.DoubleSide}));sg.position.set(11.78,2.4,dz);sg.rotation.y=Math.PI/2;scene.add(sg);
      var sn=gm.P[gm.sniper];
      if(sn&&sn.mesh){var rf=new THREE.Group();bx(.12,.14,1.5,L(0x2a2823),0,0,.5,rf);bx(.1,.1,.4,L(0x44413a),0,0,1.35,rf);rf.position.set(.3,1.1,.45);sn.mesh.bob.add(rf)}
      /* first-person rifle */
      if(isSn){
        rifle=new THREE.Group();var steel=L(0x2c2f33),wd=L(0x5a4630);
        var bar=cyl(.045,.045,1.5,8,steel,0,0,0,rifle);bar.rotation.x=Math.PI/2;bar.position.set(.34,-.3,-.95);
        var sc=cyl(.085,.085,.6,10,L(0x1b1d20),0,0,0,rifle);sc.rotation.x=Math.PI/2;sc.position.set(.34,-.17,-.78);
        bx(.16,.2,.7,wd,.34,-.38,-.25,rifle);bx(.2,.32,.4,L(0x1f1c18),.24,-.62,-.08,rifle);
        cyl(.06,.06,.12,8,steel,.34,-.3,-1.72,rifle).rotation.x=Math.PI/2;
        R3.camera.add(rifle);scene.add(R3.camera);
      }
      /* cover */
      obs.forEach(function(o){
        var cx=wx(o.x+o.w/2),cz=wz(o.y+o.h/2),w=o.w/40,d=o.h/40;
        if(o.k==="crate"){bx(w,2.4,d,wood,cx,1.2,cz,scene);bx(w+.06,.12,d+.06,metal,cx,1.6,cz,scene)}
        else if(o.k==="barrel"){cyl(w/2,w/2,2.2,8,L(o.x%2>1?0xb23a1c:0x3a5a8a),cx,1.1,cz,scene);cyl(w/2+.02,w/2+.02,.12,8,L(0x17120e),cx,1.5,cz,scene);cyl(w/2+.02,w/2+.02,.12,8,L(0x17120e),cx,.6,cz,scene)}
        else if(o.k==="shelf"){bx(w,.1,d,metal,cx,2.45,cz,scene);bx(w,.1,d,metal,cx,1.3,cz,scene);bx(.1,2.5,d,metal,cx-w/2+.05,1.25,cz,scene);bx(.1,2.5,d,metal,cx+w/2-.05,1.25,cz,scene);bx(w*.9,2.1,d*.9,wood,cx,1.1,cz,scene)}
        else if(o.k==="junk"){bx(w,1.4,d,metal,cx,.7,cz,scene);bx(w*.8,1.1,d*.8,wood,cx+.1,1.95,cz,scene);bx(.35,.35,.35,L(0xb23a1c),cx-.5,2.6,cz+.2,scene)}
        else if(o.k==="stack"){bx(w,1.5,d,wood,cx,.75,cz,scene);bx(w*.9,1.5,d*.9,metal,cx,2.25,cz,scene)}
        else{bx(w,2.2,d,L(0x8a7a58),cx,1.1,cz,scene);bx(w+.08,.14,d+.08,L(0x3a3226),cx,2.25,cz,scene)}
      });
      dot=new THREE.Mesh(new THREE.CircleGeometry(.35,10),new THREE.MeshBasicMaterial({color:0xff2a2a,transparent:true,opacity:.85,depthWrite:false}));dot.rotation.x=-Math.PI/2;dot.position.y=.07;scene.add(dot);
      lineGeo=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]);
      line=new THREE.Line(lineGeo,new THREE.LineBasicMaterial({color:0xff3030,transparent:true,opacity:.55}));line.frustumCulled=false;scene.add(line);
      trM=new THREE.Mesh(new THREE.BoxGeometry(1,.08,.08),new THREE.MeshBasicMaterial({color:0xfff2b0}));trM.visible=false;scene.add(trM);
    },
    update:function(dt,t){
      var me=gm.self;
      if(isSn){
        if(reload>0)reload-=dt;
        var kx=(keys.d||keys.ArrowRight?1:0)-(keys.a||keys.ArrowLeft?1:0)+touch.x,ky=(keys.s||keys.ArrowDown?1:0)-(keys.w||keys.ArrowUp?1:0)+touch.y,f=fov/62;
        yaw=clamp(yaw+kx*1.1*dt*f,-.62,.62);pitch=clamp(pitch-ky*.9*dt*f,-.95,-.03);
        var kz=!!(keys.z||keys.Shift);if(kz)scoped=true;else if(M._kz)scoped=false;M._kz=kz;if(scoped!==M._sc){M._sc=scoped;if(gm.phase==="play")SFX.scope(scoped)}
        me.x=SNX;me.y=SNY;recomputeAim(t);return;
      }
      gm.move(dt,172,BAND);
      obs.forEach(function(o){gm.collideRect(o.x,o.y,o.w,o.h,13)});
      if(!me.out&&me.x>=DOOR.x&&me.y>=DOOR.y0&&me.y<=DOOR.y1){me.out=true;tx({t:"escape"});SFX.ok()}
    },
    tick:function(dt,t){if(tracer>0)tracer-=dt;if(reload>0&&!isSn)reload-=dt;if(isSn&&gm.phase!=="play")recomputeAim(t)},
    render:function(t){
      var ax=isSn?aim.x:(gm.sb?gm.sb.ax:480),ay=isSn?aim.y:(gm.sb?gm.sb.ay:340);
      if(!isSn){aim.x+=(ax-aim.x)*.35;aim.y+=(ay-aim.y)*.35;ax=aim.x;ay=aim.y}
      var live=gm.phase==="play";
      dot.visible=live;line.visible=live&&!isSn;
      dot.position.x=wx(ax);dot.position.z=wz(ay);dot.material.opacity=.6+.3*Math.sin(gm.anim*14);
      var p0=lineGeo.attributes.position;p0.setXYZ(0,MUZ.x,MUZ.y,MUZ.z);p0.setXYZ(1,wx(ax),.1,wz(ay));p0.needsUpdate=true;
      if(tracer>0&&tr){trM.visible=true;var sx=isSn?EYE.x-.2:MUZ.x,sy=isSn?EYE.y-.25:MUZ.y,sz=isSn?EYE.z+.15:MUZ.z,ex=wx(tr.x),ey=.9,ez=wz(tr.y),len=Math.hypot(ex-sx,ey-sy,ez-sz);
        trM.position.set((sx+ex)/2,(sy+ey)/2,(sz+ez)/2);trM.scale.set(len,1,1);trM.lookAt(ex,ey,ez);trM.rotateY(-Math.PI/2)}
      else trM.visible=false;
    },
    hud:function(c,t){
      if(!isSn||gm.phase==="results")return;
      var rd=reload>0;
      if(fov<30){
        var R=235,cx=W/2,cy=H/2;
        c.save();c.fillStyle="#000";c.beginPath();c.rect(0,0,W,H);c.arc(cx,cy,R,0,6.2832,true);c.fill("evenodd");
        var g=c.createRadialGradient(cx,cy,R*.72,cx,cy,R);g.addColorStop(0,"rgba(0,0,0,0)");g.addColorStop(1,"rgba(0,0,0,.65)");c.fillStyle=g;c.beginPath();c.arc(cx,cy,R,0,6.2832);c.fill();
        c.strokeStyle="rgba(0,0,0,.9)";c.lineWidth=2;c.beginPath();c.moveTo(cx-R,cy);c.lineTo(cx-14,cy);c.moveTo(cx+14,cy);c.lineTo(cx+R,cy);c.moveTo(cx,cy-R);c.lineTo(cx,cy-14);c.moveTo(cx,cy+14);c.lineTo(cx,cy+R);c.stroke();
        c.lineWidth=4;c.beginPath();c.moveTo(cx-R,cy);c.lineTo(cx-70,cy);c.moveTo(cx+70,cy);c.lineTo(cx+R,cy);c.moveTo(cx,cy+70);c.lineTo(cx,cy+R);c.stroke();
        c.fillStyle="#000";for(var i=1;i<5;i++){c.fillRect(cx-1.5,cy+14+i*10,3,3);c.fillRect(cx+14+i*10,cy-1.5,3,3);c.fillRect(cx-14-i*10,cy-1.5,3,3)}
        c.restore();
      }else{
        c.strokeStyle=rd?"rgba(255,180,60,.9)":"rgba(255,255,255,.85)";c.lineWidth=2;
        c.beginPath();c.arc(W/2,H/2,14,0,6.3);c.moveTo(W/2-26,H/2);c.lineTo(W/2-6,H/2);c.moveTo(W/2+6,H/2);c.lineTo(W/2+26,H/2);c.moveTo(W/2,H/2-26);c.lineTo(W/2,H/2-6);c.moveTo(W/2,H/2+6);c.lineTo(W/2,H/2+26);c.stroke();
      }
      c.textAlign="center";c.font="700 22px 'Barlow Condensed',sans-serif";c.fillStyle="#f2c230";c.strokeStyle="#000";c.lineWidth=4;
      var tt=rd?"RELOADING":(lock||lockTried?"CLICK to shoot   RIGHT-CLICK or Z to scope":"CLICK to take control of the mouse");
      c.strokeText(tt,W/2,H-22);c.fillText(tt,W/2,H-22);
    }
  };
  return M;
};

