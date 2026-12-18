/* ---- Dead Ground ---- */
import * as THREE from "three";
import {W,H,BODY} from "../constants.js";
import {clamp} from "../helpers.js";
import {engineSet,spatial,SFX} from "../sound.js";
import {wx,wz,L,B,bx,cyl} from "../gl.js";
import {genMinesC} from "../envs.js";
import {MODES} from "../modes.js";
MODES.mines=function(gm){
  var BAND={x0:24,x1:936,y0:124,y1:520},mines=genMinesC(gm.seed),meshes=[],rings=[],fill,tractor,drum,mow,beacon,hl,bl,boomLife=0;
  var pingId=0,pingAt=-99,pingX=-9999,pingY=-9999,lastK=-1,acc=0;
  /* same pace as the server: the tractor is slowed to fit the round length */
  function trX(t){t=Math.max(0,t)*55/gm.dur;return -90+11*t+.17*t*t}
  return{
    mines:mines,rotView:true,
    camera:function(cam,t){var me=gm.self,sk=gm.shake*.035,px=wx(me.x);
      if(cam.fov!==40){cam.fov=40;cam.updateProjectionMatrix()}
      cam.position.set(px-5.2+(Math.random()-.5)*sk,16.5+(Math.random()-.5)*sk,.15);cam.lookAt(px+3.4,0,.15);return true},
    build:function(scene){
      mines.forEach(function(m,i){
        var g=new THREE.Group(),dm=new THREE.MeshBasicMaterial({color:0xc0261c,transparent:true,opacity:0,depthWrite:false});
        var disc=new THREE.Mesh(new THREE.CircleGeometry(.62,12),dm);disc.rotation.x=-Math.PI/2;disc.position.y=.05;g.add(disc);
        var cm=new THREE.MeshBasicMaterial({color:0xffd0a0,transparent:true,opacity:0});
        var core=cyl(.22,.26,.14,8,cm,0,.1,0,g);core.castShadow=false;
        g.position.set(wx(m.x),0,wz(m.y));g.visible=false;scene.add(g);meshes.push({g:g,dm:dm,cm:cm,rev:-99,revPing:-1,dead:false});
      });
      function mk(w,op){var mt=new THREE.MeshBasicMaterial({color:0xff3a3a,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});var r=new THREE.Mesh(new THREE.RingGeometry(1-w,1,56),mt);r.rotation.x=-Math.PI/2;r.position.y=.09;r.visible=false;scene.add(r);return r}
      rings=[mk(.035),mk(.1),mk(.035)];
      fill=new THREE.Mesh(new THREE.CircleGeometry(1,40),new THREE.MeshBasicMaterial({color:0xff2a2a,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));fill.rotation.x=-Math.PI/2;fill.position.y=.07;fill.visible=false;scene.add(fill);
      /* the tractor */
      tractor=new THREE.Group();
      var rust=L(0x9c431a),dk=L(0x24211e),steel=L(0x80858a),yel=L(0xf2c230),tire=L(0x141210);
      bx(3.6,.9,2.2,rust,-3.2,1.0,0,tractor);bx(3.7,.12,2.3,yel,-3.2,1.52,0,tractor);
      bx(1.7,1.2,1.7,rust,-4.2,2.1,0,tractor);bx(1.74,.55,1.4,B(0x0c1114),-4.2,2.25,0,tractor);bx(2.0,.1,2.0,dk,-4.2,2.76,0,tractor);
      cyl(.1,.12,1.1,6,dk,-2.4,2.2,.6,tractor);
      [[-4.6,1.0,1.5,1.0,.7],[-4.6,1.0,-1.5,1.0,.7],[-2.3,.6,1.35,.6,.5],[-2.3,.6,-1.35,.6,.5]].forEach(function(w){var wh=cyl(w[3],w[3],w[4],10,tire,w[0],w[1],w[2],tractor);wh.rotation.x=Math.PI/2;var hub=cyl(w[3]*.45,w[3]*.45,w[4]+.05,8,yel,w[0],w[1],w[2],tractor);hub.rotation.x=Math.PI/2});
      bx(1.9,.3,.3,steel,-1.4,1.0,1.1,tractor);bx(1.9,.3,.3,steel,-1.4,1.0,-1.1,tractor);
      drum=new THREE.Group();drum.position.set(-1.15,1.0,-.05);
      var dc=cyl(.95,.95,10.4,12,L(0x4a4d50),0,0,0,drum);dc.rotation.x=Math.PI/2;
      var tg=new THREE.BoxGeometry(.38,.24,.5);
      for(var zi=0;zi<8;zi++)for(var ai=0;ai<8;ai++){var a=ai/8*6.2832+(zi%2)*.39,tm=new THREE.Mesh(tg,steel);tm.position.set(Math.cos(a)*1.08,Math.sin(a)*1.08,(zi-3.5)*1.3);tm.rotation.z=a;tm.castShadow=true;drum.add(tm)}
      tractor.add(drum);
      beacon=new THREE.Mesh(new THREE.SphereGeometry(.2,6,5),B(0xff8a2a));beacon.position.set(-4.2,3.0,0);tractor.add(beacon);
      hl=new THREE.PointLight(0xffc98a,90,14,2);hl.position.set(.8,2.0,0);tractor.add(hl);
      bl=new THREE.PointLight(0xff8a3a,0,18,2);bl.position.set(0,2,0);scene.add(bl);
      scene.add(tractor);
      mow=new THREE.Mesh(new THREE.PlaneGeometry(1,10.8),new THREE.MeshBasicMaterial({color:0x17110c,transparent:true,opacity:.85,depthWrite:false}));mow.rotation.x=-Math.PI/2;mow.position.y=.03;scene.add(mow);
    },
    update:function(dt,t){
      var me=gm.self,k=Math.floor(t/2);
      if(k!==lastK){lastK=k;pingId++;pingAt=gm.anim;pingX=me.x;pingY=me.y;SFX.ping()}
      gm.move(dt,(me.stage|0)>=1?66:172,BAND);
      var prox=clamp(1-(me.x-trX(t))/320,0,1);gm.shake=Math.max(gm.shake,prox*3);
      engineSet(gm.phase==="play"&&t>=0,.05+.32*clamp(1-Math.max(0,me.x-trX(t))/650,0,1),1);
    },
    tick:function(dt,t){
      acc+=dt;
      if(acc>.07&&gm.phase==="play"){acc=0;var fx=trX(t);
        for(var i=0;i<2;i++)gm.parts.push({k:"spark",c:0x5a4a38,s:3,x:fx+Math.random()*14,y:112+Math.random()*410,z:10,vx:60+Math.random()*140,vy:(Math.random()-.5)*30,vz:90+Math.random()*160,life:.7,max:.7,r:0,vr:0})}
    },
    onBoom:function(e){
      var q=meshes[e.i];if(q)q.dead=true;
      var i,x=e.x,y=e.y;
      for(i=0;i<26;i++){var a=Math.random()*6.3,sp=60+Math.random()*320;gm.parts.push({k:"spark",c:i%3?0xff7a1a:0xffe08a,s:2.2,x:x,y:y,z:10,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp*.6,vz:160+Math.random()*320,life:.8+Math.random()*.4,max:1.1,r:0,vr:0})}
      for(i=0;i<8;i++)gm.parts.push({k:"spark",c:0x2a2622,s:5,x:x+(Math.random()-.5)*30,y:y,z:20,vx:(Math.random()-.5)*60,vy:(Math.random()-.5)*30,vz:120+Math.random()*100,life:1.1,max:1.1,r:0,vr:0});
      gm.ring(x,y);gm.decals.push({k:"scorch",r:.9,x:x,y:y});
      gm.shake=Math.max(gm.shake,14);gm.flash=Math.max(gm.flash,.28);
      bl.position.set(wx(x),2.2,wz(y));boomLife=.45;
      var me=gm.self,dx=me.x-x,dy=me.y-y,d=Math.hypot(dx,dy)||1;if(me.alive&&d<100){gm.mine.kx+=dx/d*420;gm.mine.ky+=dy/d*420}
      spatial(SFX.boom,x,y);
    },
    render:function(t,dt){
      var me=gm.self,dead=!me.alive,i;
      meshes.forEach(function(q,i){var m=mines[i];
        if(q.dead){q.g.visible=false;return}
        if(q.revPing!==pingId&&gm.anim>=pingAt){var d=Math.hypot(m.x-pingX,m.y-pingY);if(d<=205&&(gm.anim-pingAt)*260>=d){q.rev=gm.anim;q.revPing=pingId}}
        var o=clamp(1-(gm.anim-q.rev)/1.7,0,1);if(dead)o=Math.max(o,.45);
        q.g.visible=o>.02;q.dm.opacity=o*.85;q.cm.opacity=o*(.6+.4*Math.sin(gm.anim*12+i));
      });
      var age=gm.anim-pingAt;
      rings.forEach(function(r,j){var a=age-j*.16;
        if(a<0||a>1.2||!me.alive){r.visible=false;return}
        var rad=5.1*clamp(a/.78,0,1.04);r.visible=true;r.position.x=wx(pingX);r.position.z=wz(pingY);r.scale.set(rad,rad,rad);r.material.opacity=(1-a/1.2)*(j===1?.35:.9)});
      if(age<.9&&me.alive){var fr=5.1*clamp(age/.78,0,1);fill.visible=true;fill.position.x=wx(pingX);fill.position.z=wz(pingY);fill.scale.set(fr,fr,fr);fill.material.opacity=.09*(1-age/.9)}else fill.visible=false;
      var fx=trX(t);
      tractor.position.set(wx(fx),0,0);drum.rotation.z=-gm.anim*8;
      hl.intensity=90+Math.sin(gm.anim*31)*6;beacon.material.color.setHex(Math.sin(gm.anim*9)>0?0xff8a2a:0x6a2a0a);
      var le=-30,ri=wx(fx-40);mow.position.x=(le+ri)/2;mow.scale.x=Math.max(.01,ri-le);
      if(boomLife>0){boomLife-=dt;bl.intensity=420*Math.max(0,boomLife/.45)}else bl.intensity=0;
    },
    hud:function(c,t){
      var me=gm.self,X0=210,X1=750,Y=H-72;
      function f(px){return X0+clamp(px/960,0,1)*(X1-X0)}
      var fx=trX(t);
      c.fillStyle="rgba(0,0,0,.55)";c.fillRect(X0-6,Y-13,X1-X0+12,26);
      c.fillStyle="#2a2620";c.fillRect(X0,Y-4,X1-X0,8);c.fillStyle="#8a3a16";c.fillRect(X0,Y-4,Math.max(0,f(fx)-X0),8);
      c.fillStyle="#ff6a30";c.fillRect(f(fx)-3,Y-10,6,20);
      Object.keys(gm.P).forEach(function(k){var p=gm.P[k];if(!p.alive)return;c.fillStyle=BODY[p.col%BODY.length];c.beginPath();c.arc(f(p.x),Y,p.id===me.id?6:4,0,6.3);c.fill();if(p.id===me.id){c.strokeStyle="#fff";c.lineWidth=2;c.stroke()}});
      c.font="700 15px 'Barlow Condensed',sans-serif";c.fillStyle="#c9a58a";c.textAlign="right";c.fillText("TRACTOR",X0-12,Y+5);
      if(gm.phase==="play"&&me.alive){var ph=(t%2)/2;c.strokeStyle="rgba(255,70,60,.25)";c.lineWidth=4;c.beginPath();c.arc(W-52,H-96,16,0,6.3);c.stroke();c.strokeStyle="#ff463c";c.beginPath();c.arc(W-52,H-96,16,-1.5708,-1.5708+6.2832*ph);c.stroke();c.textAlign="center";c.font="700 14px 'Barlow Condensed',sans-serif";c.fillStyle="#ff8a80";c.fillText("SONAR",W-52,H-68)}
      if(me.alive&&(me.stage|0)>=1&&gm.phase==="play"){c.textAlign="center";c.font="26px 'Black Ops One',Impact,sans-serif";c.fillStyle="#ff5a4a";c.strokeStyle="#000";c.lineWidth=5;var tx_="NO LEGS. ONE MORE HIT AND YOU'RE DONE.";c.strokeText(tx_,W/2,H-100);c.fillText(tx_,W/2,H-100)}
    }
  };
};
