/* ---- Sniper Alley ---- */
import * as THREE from "three";
import {W,H} from "../constants.js";
import {rng,clamp} from "../helpers.js";
import {spatial,SFX} from "../sound.js";
import {tx} from "../net.js";
import {cv,keys,touch} from "../runtime.js";
import {R3,wx,wz,tex,T_hazard,T_wood,T_metal,L,bx,cyl} from "../gl.js";
import {MODES} from "../modes.js";
import {SN,genObs,body,ARCHES,EYE as SEYE} from "../shared/sniperlay.js";
MODES.sniper=function(gm){
  /* layout shared with the server: public/js/shared/sniperlay.js */
  var BAND={x0:SN.X0,x1:SN.X1,y0:SN.Y0,y1:SN.Y1},SNX=SN.TX,SNY=SN.TY,DOOR=SN.DOOR;
  var r=rng(gm.seed),obs=genObs(r),isSn=gm.self.id===gm.sniper;
  obs.forEach(function(o){o.box=new THREE.Box3(new THREE.Vector3(wx(o.x),0,wz(o.y)),new THREE.Vector3(wx(o.x+o.w),o.hh,wz(o.y+o.h)))});
  var archB=ARCHES.map(function(a){return new THREE.Box3(new THREE.Vector3(a.min[0],a.min[1],a.min[2]),new THREE.Vector3(a.max[0],a.max[1],a.max[2]))});
  var EYE=new THREE.Vector3(SEYE[0],SEYE[1],SEYE[2]),MUZ=new THREE.Vector3(SEYE[0]-.9,SEYE[1]-.75,SEYE[2]);
  var crouchT=false,camP=null,camL=null,spot=null,spotT=null;
  var yaw=0,pitch=-.3,fov=62,scoped=false,lock=false,lockTried=false;
  var aim={x:480,y:340},reload=0,tracer=0,tr=null,dot,line,lineGeo,trM,rifle=null;
  var ray=new THREE.Ray(),tmp=new THREE.Vector3(),tmp2=new THREE.Vector3(),sph=new THREE.Sphere();
  function view(t){var f=fov/62;return{y:yaw+Math.sin(t*1.3)*.0016*f+Math.sin(t*.7)*.0012*f,p:pitch+Math.sin(t*1.9)*.0014*f}}
  function dirOf(vy,vp,out){var cp=Math.cos(vp);return out.set(-cp*Math.cos(vy),Math.sin(vp),cp*Math.sin(vy))}
  function recomputeAim(t){
    var v=view(t),d=dirOf(v.y,v.p,tmp);
    if(d.y<-.01){var k=-EYE.y/d.y;aim.x=clamp(480+(EYE.x+d.x*k)*40,BAND.x0-20,SNX);aim.y=clamp(322+(EYE.z+d.z*k)*40,BAND.y0-10,BAND.y1+10)}
  }
  document.addEventListener("pointerlockchange",function(){lock=document.pointerLockElement===cv});
  var M={
    role:isSn?"YOU ARE THE SNIPER":"YOU ARE A RUNNER. REACH THE DOOR.",
    rotView:!isSn,
    get aim(){return aim},
    obs:obs,
    place:function(p,w){
      if(p.id!==gm.sniper)return false;
      var nx=EYE.x+.3;w.root.position.set(nx,EYE.y-1.62,EYE.z);
      var tx_=isSn?aim.x:(gm.sb?gm.sb.ax:480),ty_=isSn?aim.y:(gm.sb?gm.sb.ay:340);
      w.root.rotation.y=Math.atan2(wx(tx_)-nx,wz(ty_)-EYE.z);
      w.root.visible=!isSn;return true;
    },
    noLabels:isSn,
    camera:function(cam,t){
      if(!isSn){
        /* high three-quarter camera behind the runner, like Dead Ground: you run up the screen toward the nest */
        var me=gm.self,px=wx(me.x),pz=wz(me.y),mid=wz((BAND.y0+BAND.y1)/2),cr=me.crouch?1:0,sk=gm.shake*.03;
        var want=new THREE.Vector3(px-5,9.6-cr*.5,pz*.35+mid*.65),look=new THREE.Vector3(px+3.4,0,pz*.5+mid*.5);
        if(!camP){camP=want.clone();camL=look.clone()}
        var k=Math.min(1,gm.dtLast*6);camP.lerp(want,k);camL.lerp(look,k);
        if(cam.fov!==50){cam.fov=50;cam.updateProjectionMatrix()}
        /* arches between the camera and you go see-through */
        var ar=gm.env&&gm.env.arches;if(ar)ar.forEach(function(a){var o=(a.x>camP.x-1&&a.x<px+2.5)?.18:1;a.m.opacity+=(o-a.m.opacity)*Math.min(1,gm.dtLast*8);a.m.depthWrite=a.m.opacity>.9});
        cam.position.set(camP.x+(Math.random()-.5)*sk,camP.y+(Math.random()-.5)*sk,camP.z);cam.lookAt(camL);return true}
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
    action:function(){if(isSn)M.shoot();else crouchT=!crouchT},
    shoot:function(){
      if(!isSn||gm.phase!=="play"||reload>0||gm.t<SN.GRACE)return;
      reload=1.4;
      var v=view(gm.anim),d=dirOf(v.y,v.p,tmp2).clone();ray.set(EYE,d);
      var best=null,bt=1e9,tgt=new THREE.Vector3();
      Object.keys(gm.P).forEach(function(k){var p=gm.P[k];if(p.id===gm.sniper||!p.alive||p.out)return;
        body(p.id===gm.self.id?gm.self.crouch:p.crouch).forEach(function(s){sph.set(new THREE.Vector3(wx(p.x),s[0],wz(p.y)),s[1]);
          if(ray.intersectSphere(sph,tgt)){var t=EYE.distanceTo(tgt);if(t<bt){bt=t;best=p}}})});
      var px=aim.x,py=aim.y;
      if(best){
        var blocked=false;obs.forEach(function(o){var h=ray.intersectBox(o.box,tgt);if(h&&EYE.distanceTo(tgt)<bt-.05)blocked=true});
        archB.forEach(function(b){var h=ray.intersectBox(b,tgt);if(h&&EYE.distanceTo(tgt)<bt-.05)blocked=true});
        if(blocked)best=null;else{px=best.x;py=best.y}
      }
      tx({t:"shoot",x:px,y:py,ids:best?[best.id]:[]});
    },
    onShot:function(x,y){tr={x:x,y:y};tracer=.16;reload=isSn?Math.max(reload,1.3):reload;gm.ring(x,y);spatial(SFX.shot,x,y);setTimeout(SFX.bolt,650);gm.shake=Math.max(gm.shake,isSn?1:3);if(isSn)pitch=clamp(pitch+.012,-.95,-.03)},
    build:function(scene){
      var wood=L(0xffffff,T_wood()),metal=L(0xffffff,T_metal()),hz=L(0xffffff,T_hazard(24,1));
      /* the sniper sees further; runners get a closer, murkier fog */
      scene.fog.far=isSn?110:58;scene.fog.near=isSn?30:12;
      var face=wx(SNX)+.2,dz=wz((DOOR.y0+DOOR.y1)/2),dh=(DOOR.y1-DOOR.y0)/40,dk=L(0x2a2823);
      /* exit door in the bunker wall, under the nest */
      bx(.5,3.2,.5,dk,face-.1,1.6,wz(DOOR.y0-8),scene);bx(.5,3.2,.5,dk,face-.1,1.6,wz(DOOR.y1+8),scene);bx(.5,.5,dh+.9,dk,face-.1,3.3,dz,scene);
      var gl=new THREE.Mesh(new THREE.PlaneGeometry(dh+.3,3),new THREE.MeshBasicMaterial({color:0x3fb950,transparent:true,opacity:.5,side:THREE.DoubleSide}));gl.rotation.y=Math.PI/2;gl.position.set(face-.15,1.5,dz);scene.add(gl);
      var padL=face-wx(DOOR.x);
      var pad=new THREE.Mesh(new THREE.PlaneGeometry(padL,dh+.3),new THREE.MeshBasicMaterial({color:0x3fb950,transparent:true,opacity:.3,depthWrite:false}));pad.rotation.x=-Math.PI/2;pad.position.set(face-padL/2,.05,dz);scene.add(pad);
      var ex=tex("exit",64,24,function(c,w,h){c.fillStyle="#12331a";c.fillRect(0,0,w,h);c.fillStyle="#6dff8a";c.font="bold 20px Impact,sans-serif";c.textAlign="center";c.fillText("EXIT",w/2,h-5)});
      var sign=new THREE.Mesh(new THREE.PlaneGeometry(1.6,.6),new THREE.MeshBasicMaterial({map:ex,side:THREE.DoubleSide}));sign.position.set(face-.2,3.85,dz);sign.rotation.y=Math.PI/2;scene.add(sign);
      var dl=new THREE.PointLight(0x58ff7a,40,10,2);dl.position.set(face-1.5,2.4,dz);scene.add(dl);
      /* the nest: a concrete ledge with a sandbag lip, a slit roof and a searchlight */
      var nf=EYE.y-2.05,sand=L(0x6b604a);
      bx(2.6,.3,4.6,metal,face-1.1,nf-.15,EYE.z,scene);
      for(var si=0;si<7;si++){var sb_=bx(.55,.32,.68,sand,face-2.15,nf+.18+(si%2)*.3,EYE.z-1.95+si*.65,scene);sb_.rotation.y=(si%3-1)*.12}
      bx(.3,1.2,4.6,metal,face-.05,nf+.6,EYE.z,scene);
      bx(2.9,.25,5,metal,face-1.15,EYE.y+1.05,EYE.z,scene);
      bx(.2,1.1,.2,dk,face-2.3,EYE.y+.45,EYE.z-2.3,scene);bx(.2,1.1,.2,dk,face-2.3,EYE.y+.45,EYE.z+2.3,scene);
      bx(.25,.5,4.6,hz,face-2.55,nf-.1,EYE.z,scene);
      var sb=tex("sniperS",96,24,function(c,w,h){c.fillStyle="#17120e";c.fillRect(0,0,w,h);c.fillStyle="#e0302a";c.font="bold 20px Impact,sans-serif";c.textAlign="center";c.fillText("SNIPER",w/2,h-5)});
      var sg=new THREE.Mesh(new THREE.PlaneGeometry(2.4,.6),new THREE.MeshBasicMaterial({map:sb,side:THREE.DoubleSide}));sg.position.set(face-2.42,nf-.1,EYE.z);sg.rotation.y=Math.PI/2;scene.add(sg);
      var nl=new THREE.PointLight(0xffd0a0,5,5,2);nl.position.set(face-1,EYE.y+.6,EYE.z);scene.add(nl);
      spot=new THREE.SpotLight(0xdfe8ff,isSn?0:260,95,.09,.55,1.4);spot.position.set(MUZ.x,MUZ.y+.3,MUZ.z);spotT=new THREE.Object3D();scene.add(spotT);spot.target=spotT;scene.add(spot);
      var lens=new THREE.Mesh(new THREE.CircleGeometry(.22,10),new THREE.MeshBasicMaterial({color:0xeef4ff}));lens.position.set(MUZ.x-.05,MUZ.y+.3,MUZ.z);lens.rotation.y=-Math.PI/2;scene.add(lens);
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
        /* every model is exactly as tall as its sight box (o.hh), so what looks like cover is cover */
        var H=o.hh;
        if(o.k==="crate"){bx(w,H,d,wood,cx,H/2,cz,scene);bx(w+.04,.08,d+.04,L(0x3a2c1c),cx,H*.5,cz,scene)}
        else if(o.k==="barrel"){cyl(w/2,w/2,H,8,L(o.x%2>1?0xb23a1c:0x3a5a8a),cx,H/2,cz,scene);cyl(w/2+.02,w/2+.02,.1,8,L(0x17120e),cx,H*.72,cz,scene)}
        else if(o.k==="shelf"){bx(w,H,.08,metal,cx,H/2,cz,scene);bx(w,.1,d,metal,cx,H-.05,cz,scene);bx(w,.1,d,metal,cx,H*.5,cz,scene);bx(.1,H,d,metal,cx-w/2+.05,H/2,cz,scene);bx(.1,H,d,metal,cx+w/2-.05,H/2,cz,scene);bx(w*.7,.45,d*.7,wood,cx,H*.5+.28,cz,scene)}
        else if(o.k==="junk"){bx(w,H*.6,d,metal,cx,H*.3,cz,scene);bx(w*.6,H*.4,d*.7,wood,cx+.2,H*.8,cz,scene);bx(.3,.3,.3,L(0xb23a1c),cx-.5,H*.6+.15,cz+.2,scene)}
        else if(o.k==="stack"){bx(w,H/2,d,wood,cx,H/4,cz,scene);bx(w*.9,H/2,d*.9,metal,cx,H*.75,cz,scene)}
        else if(o.k==="wall"){var cw=L(0x55544e);bx(w,o.hh,d,cw,cx,o.hh/2,cz,scene);bx(w*.3,.35,d+.04,L(0x3c3b36),cx-w*.25,o.hh-.15,cz,scene);bx(.18,o.hh+.25,.18,L(0x5a3a26),cx+w*.42,(o.hh+.25)/2,cz,scene)}
        else if(o.k==="low"){var cw2=L(0x4a4943);bx(w,o.hh,d,cw2,cx,o.hh/2,cz,scene);bx(w*.25,.2,d+.04,L(0x2e2d29),cx+w*.3,o.hh-.1,cz,scene)}
        else if(o.k==="tires"){var tm=L(0x1c1c1e),n=Math.max(1,Math.round(H/.24));for(var ti=0;ti<n;ti++){var tr_=new THREE.Mesh(new THREE.TorusGeometry(w/2-.12,.12,6,12),tm);tr_.rotation.x=Math.PI/2;tr_.position.set(cx+(ti%2?.04:-.04),.12+ti*(H-.24)/Math.max(1,n-1),cz);scene.add(tr_)}}
        else if(o.k==="post"){var pc=L(0x6a6862);bx(w,H,d,pc,cx,H/2,cz,scene);bx(w+.12,.2,d+.12,pc,cx,.1,cz,scene);bx(w+.06,.12,d+.06,L(0x4a4944),cx,H-.06,cz,scene)}
        else if(o.k==="block"){var bc=L(0x625f58);bx(w,H,d,bc,cx,H/2,cz,scene);bx(w+.04,.06,d+.04,L(0x3e3c37),cx,H*.55,cz,scene);for(var ri=0;ri<3;ri++)cyl(.03,.03,.5,4,L(0x5a3a26),cx+(ri-1)*.2,H+.2,cz+d*.3,scene)}
        else if(o.k==="sandbags"){var sm=[L(0x7a6e54),L(0x6b604a)],rows=Math.round(H/.25),per=Math.max(2,Math.round(d/.62));
          for(var ry=0;ry<rows;ry++)for(var bi=0;bi<per-(ry%2);bi++){var sb2=bx(w,.25,d/per*1.02,sm[(ry+bi)%2],cx,.125+ry*.25,cz-d/2+(bi+.5+(ry%2)*.5)*d/per,scene);sb2.rotation.y=(bi%3-1)*.04}}
        else if(o.k==="pallets"){var pw=L(0x8a7350);for(var pi=0;pi<Math.round(H/.16);pi++){bx(w,.12,d,pw,cx+(pi%3-1)*.03,.06+pi*.16,cz,scene);bx(w*.9,.04,d*.9,L(0x4a3a28),cx,.14+pi*.16,cz,scene)}}
        else{bx(w,.18,d,wood,cx,.09,cz,scene);bx(w*.8,o.hh-.2,d*.8,metal,cx,.18+(o.hh-.2)/2,cz,scene)}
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
      var held=!!(keys.c||keys.Control);if(held&&!M._ch)crouchT=false;M._ch=held;
      var cr=me.alive&&!me.out&&(held||crouchT);if(cr!==me.crouch){me.crouch=cr;if(gm.phase==="play")SFX.step&&SFX.step()}
      gm.move(dt,cr?SN.CROUCH:SN.RUN,BAND);
      obs.forEach(function(o){gm.collideRect(o.x,o.y,o.w,o.h,13)});
      if(!me.out&&me.x>=DOOR.x&&me.y>=DOOR.y0&&me.y<=DOOR.y1){me.out=true;tx({t:"escape"});SFX.ok()}
    },
    tick:function(dt,t){if(tracer>0)tracer-=dt;if(reload>0&&!isSn)reload-=dt;if(isSn&&gm.phase!=="play")recomputeAim(t)},
    render:function(t){
      var ax=isSn?aim.x:(gm.sb?gm.sb.ax:480),ay=isSn?aim.y:(gm.sb?gm.sb.ay:340);
      if(!isSn){aim.x+=(ax-aim.x)*.35;aim.y+=(ay-aim.y)*.35;ax=aim.x;ay=aim.y}
      var live=gm.phase==="play";
      dot.visible=live;line.visible=live&&!isSn;
      if(spotT)spotT.position.set(wx(ax),0,wz(ay));
      dot.position.x=wx(ax);dot.position.z=wz(ay);dot.material.opacity=.6+.3*Math.sin(gm.anim*14);
      var p0=lineGeo.attributes.position;p0.setXYZ(0,MUZ.x,MUZ.y,MUZ.z);p0.setXYZ(1,wx(ax),.1,wz(ay));p0.needsUpdate=true;
      if(tracer>0&&tr){trM.visible=true;var sx=isSn?EYE.x-.2:MUZ.x,sy=isSn?EYE.y-.25:MUZ.y,sz=isSn?EYE.z+.15:MUZ.z,ex=wx(tr.x),ey=.9,ez=wz(tr.y),len=Math.hypot(ex-sx,ey-sy,ez-sz);
        trM.position.set((sx+ex)/2,(sy+ey)/2,(sz+ez)/2);trM.scale.set(len,1,1);trM.lookAt(ex,ey,ez);trM.rotateY(-Math.PI/2)}
      else trM.visible=false;
    },
    hud:function(c,t){
      if(!isSn&&gm.phase==="play"&&gm.self.alive&&!gm.self.out){
        /* runner: distance to the door, crouch state */
        var me=gm.self,left=Math.max(0,Math.round((DOOR.x-me.x)/40)),fr=clamp((me.x-BAND.x0)/(DOOR.x-BAND.x0),0,1);
        c.save();c.fillStyle="rgba(0,0,0,.55)";c.fillRect(W/2-160,H-58,320,12);c.fillStyle="#3fb950";c.fillRect(W/2-158,H-56,316*fr,8);
        c.textAlign="center";c.font="700 20px 'Barlow Condensed',sans-serif";c.lineWidth=4;c.strokeStyle="#000";
        var tt="DOOR "+left+" m";c.strokeText(tt,W/2,H-66);c.fillStyle="#d9d2bd";c.fillText(tt,W/2,H-66);
        var ct=me.crouch?"CROUCHING - low cover hides you":"C / CTRL: CROUCH";c.strokeText(ct,W/2,H-20);c.fillStyle=me.crouch?"#7dd36a":"#f2c230";c.fillText(ct,W/2,H-20);
        c.restore();
      }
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
      var tt=gm.phase==="play"&&gm.t<SN.GRACE?"SAFETY ON - "+Math.ceil(SN.GRACE-gm.t):rd?"RELOADING":(lock||lockTried?"CLICK to shoot   RIGHT-CLICK or Z to scope":"CLICK to take control of the mouse");
      c.strokeText(tt,W/2,H-22);c.fillText(tt,W/2,H-22);
    }
  };
  return M;
};
