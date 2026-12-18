/* ---- Sort-O-Matic ---- */
import * as THREE from "three";
import {W,BODY,SORTCOL,SORTKEY} from "../constants.js";
import {rng,clamp} from "../helpers.js";
import {SFX} from "../sound.js";
import {wx,wz,proj,T_hazard,T_belt,L,bx,cyl} from "../gl.js";
import {MODES} from "../modes.js";
MODES.sort=function(gm){
  var r=rng(gm.seed),items=[],tt=1.2,i=0,SX=300,BY=300,BZ=1.5;
  while(tt<gm.dur){items.push({t0:tt,c:Math.floor(r()*3),res:0,id:i});tt+=Math.max(.5,1.05-i*.028);i++}
  function Dd(t){t=Math.max(0,t);return 300*t+3*t*t}
  function itemX(it,t){return 980-(Dd(t)-Dd(it.t0))}
  var floats=[],btn=[{x:250,y:396,w:130,h:56},{x:415,y:396,w:130,h:56},{x:580,y:396,w:130,h:56}],pressed=[0,0,0],chuteX=[315,480,645];
  var beltTex,itemM=[],gearM,glowM=[];
  return{
    build:function(scene){
      beltTex=T_belt().clone();beltTex.needsUpdate=true;
      bx(24,.3,1.9,L(0x1a1814),0,.15,wz(BY),scene);
      var top=new THREE.Mesh(new THREE.PlaneGeometry(24,1.7),new THREE.MeshBasicMaterial({map:beltTex}));top.material.color.setScalar(.8);top.rotation.x=-Math.PI/2;top.position.set(0,.32,wz(BY));scene.add(top);
      var hz=L(0xffffff,T_hazard(12,1));bx(24,.35,.25,hz,0,.3,wz(BY)-1.0,scene);bx(24,.35,.25,hz,0,.3,wz(BY)+1.0,scene);
      var sx=wx(SX);bx(.2,2.4,.2,L(0x8fd0ff),sx,1.2,wz(BY)-1.1,scene);bx(.2,2.4,.2,L(0x8fd0ff),sx,1.2,wz(BY)+1.1,scene);bx(.2,.2,2.4,L(0x8fd0ff),sx,2.4,wz(BY),scene);
      var gl=new THREE.Mesh(new THREE.PlaneGeometry(2.2,2.2),new THREE.MeshBasicMaterial({color:0x8fd0ff,transparent:true,opacity:.16,side:THREE.DoubleSide,depthWrite:false}));gl.rotation.y=Math.PI/2;gl.position.set(sx,1.2,wz(BY));scene.add(gl);
      bx(1.8,.1,2,L(0x000000),wx(SX-110),.31,wz(BY),scene);
      gearM=new THREE.Group();cyl(.8,.8,.5,10,L(0x6d7378),0,0,0,gearM);for(var a=0;a<10;a++){var t=bx(.3,.5,.3,L(0x9aa0a6),Math.cos(a*.628)*.85,0,Math.sin(a*.628)*.85,gearM)}gearM.position.set(wx(60),.5,wz(BY));scene.add(gearM);
      for(var c=0;c<3;c++){
        bx(1.9,.7,1.4,L(0x0c0a08),wx(chuteX[c]),.35,BZ,scene);
        var g=new THREE.Mesh(new THREE.PlaneGeometry(1.6,1.1),new THREE.MeshBasicMaterial({color:[0xe0302a,0x3fb950,0x3a86ff][c],transparent:true,opacity:.55}));g.rotation.x=-Math.PI/2;g.position.set(wx(chuteX[c]),.72,BZ);scene.add(g);glowM.push(g)}
      var cols=[0xe0302a,0x3fb950,0x3a86ff];
      items.forEach(function(it){var m=new THREE.Mesh(it.c===0?new THREE.BoxGeometry(.85,.85,.85):it.c===1?new THREE.SphereGeometry(.5,8,6):new THREE.ConeGeometry(.55,1,4),L(cols[it.c]));m.visible=false;scene.add(m);itemM.push(m)});
    },
    press:function(c){
      var t=gm.t,best=null;
      items.forEach(function(it){if(it.res||it.t0>t)return;var x=itemX(it,t);if(x>940||x<SX-60)return;if(!best||x<itemX(best,t))best=it});
      pressed[c]=.15;if(!best)return;
      if(best.c===c){best.res=1;best.fx=itemX(best,t);best.ft=0;gm.mine.sortScore+=1;floats.push({c:c,txt:"+1",col:"#7dd36a",life:.8,age:0});SFX.ok()}
      else{gm.mine.sortScore-=1;floats.push({c:c,txt:"-1",col:"#e0302a",life:.8,age:0});SFX.bad();gm.shake=4}
    },
    tap:function(x,y){btn.forEach(function(b,i){if(x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h&&gm.phase==="play"&&gm.self.alive)gm.M.press(i)})},
    update:function(dt,t){
      items.forEach(function(it){if(it.res||it.t0>t)return;
        if(itemX(it,t)<SX-70){it.res=2;it.ft=0;gm.mine.sortScore-=1;floats.push({c:-1,txt:"MISS",col:"#e0302a",life:.8,age:0});SFX.bad()}});
    },
    tick:function(dt,t){
      pressed=pressed.map(function(v){return Math.max(0,v-dt)});
      floats.forEach(function(f){f.life-=dt;f.age+=dt});floats=floats.filter(function(f){return f.life>0});
      items.forEach(function(it){if(it.res)it.ft=(it.ft||0)+dt});
    },
    render:function(t){
      beltTex.offset.x=(Dd(t)/60)%1;gearM.rotation.y=gm.anim*3;
      items.forEach(function(it,i){
        var m=itemM[i];if(it.t0>t){m.visible=false;return}
        var x=itemX(it,t),y=.78,z=wz(BY),sc=1;
        if(it.res===1){var p=Math.min(1,it.ft/.35);if(p>=1){m.visible=false;return}x=it.fx+(chuteX[it.c]-it.fx)*p;z=wz(BY)+(BZ-wz(BY))*p;y=.78+Math.sin(p*Math.PI)*1.6-p*.3;sc=1-p*.4}
        else if(it.res===2){var q=Math.min(1,it.ft/.4);if(q>=1){m.visible=false;return}x=SX-70-q*20;y=.78-q*1.2;sc=1-q*.5}
        if(x>1000||x<-40){m.visible=false;return}
        m.visible=true;m.position.set(wx(x),y,z);m.scale.setScalar(sc);m.rotation.y=t*2+i;
      });
      glowM.forEach(function(g,c){g.material.opacity=.45+(pressed[c]>0?.5:0)});
    },
    hud:function(c,t){
      var i;
      for(i=0;i<3;i++){var b=btn[i],dn=pressed[i]>0?6:0;
        c.fillStyle=SORTCOL[i];c.fillRect(b.x,b.y+dn,b.w,b.h-dn);c.fillStyle="rgba(0,0,0,.35)";c.fillRect(b.x,b.y+b.h-8,b.w,8);
        c.strokeStyle="#17120e";c.lineWidth=4;c.strokeRect(b.x,b.y+dn,b.w,b.h-dn);
        c.fillStyle="#fff";c.font="40px 'Black Ops One',Impact";c.textAlign="center";c.fillText(SORTKEY[i],b.x+b.w/2,b.y+b.h/2+14+dn)}
      floats.forEach(function(f){
        var p=f.c>=0?proj(wx(chuteX[f.c]),1.3,BZ):proj(wx(SX-70),1.3,wz(BY));
        c.globalAlpha=Math.min(1,f.life*2);c.fillStyle=f.col;c.strokeStyle="#000";c.lineWidth=5;c.font="34px 'Black Ops One',Impact";c.textAlign="center";
        c.strokeText(f.txt,p.x,p.y-f.age*50);c.fillText(f.txt,p.x,p.y-f.age*50);c.globalAlpha=1});
      c.textAlign="left";c.font="700 20px 'Barlow Condensed',sans-serif";
      var ids=Object.keys(gm.P),mx=1;ids.forEach(function(k){mx=Math.max(mx,gm.P[k].id===gm.self.id?gm.mine.sortScore:gm.P[k].score)});
      ids.forEach(function(k,idx){
        var p=gm.P[k],sc=p.id===gm.self.id?gm.mine.sortScore:p.score,w=clamp(sc/Math.max(12,mx),0,1)*200;
        c.fillStyle="rgba(0,0,0,.55)";c.fillRect(700,86+idx*24,240,20);c.fillStyle=BODY[p.col%BODY.length];c.fillRect(702,88+idx*24,Math.max(2,w),16);
        c.fillStyle="#fff";c.fillText(p.name.slice(0,9)+"  "+sc,706,102+idx*24)});
      c.textAlign="center";c.fillStyle="#cfc9ae";c.font="700 22px 'Barlow Condensed',sans-serif";c.strokeStyle="#000";c.lineWidth=4;
      c.strokeText("Lowest score gets recycled.",W/2,118);c.fillText("Lowest score gets recycled.",W/2,118);
    }
  };
};
