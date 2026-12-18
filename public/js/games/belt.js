/* ---- Shredder Belt ---- */
import * as THREE from "three";
import {FL} from "../constants.js";
import {rng} from "../helpers.js";
import {engineSet,SFX} from "../sound.js";
import {tx} from "../net.js";
import {wx,wz,T_hazard,T_wood,T_belt,L,bx,cyl} from "../gl.js";
import {MODES} from "../modes.js";
MODES.belt=function(gm){
  function V(t){return Math.min(210,70+Math.max(0,t)*4)}
  function D(t){t=Math.max(0,t);return t<=35?70*t+2*t*t:4900+210*(t-35)}
  var r=rng(gm.seed),crates=[],ct=1.5,i=0;
  while(ct<gm.dur+1){crates.push({t0:ct,y:FL.y0+24+r()*(FL.y1-FL.y0-60),w:44,h:44});ct+=Math.max(.8,1.9-i*.03);i++}
  function cx(c,t){return 990-(D(t)-D(c.t0))}
  var sparkT=0,beltTex,drums=[],crateM=[];
  return{
    env:function(t){return t<0?0:-V(t)},
    action:function(){var m=gm.mine,me=gm.self;if(m.shoveCd>0)return;m.shoveCd=.9;tx({t:"ev",k:"shove"});gm.ring(me.x,me.y);SFX.shove()},
    build:function(scene){
      beltTex=T_belt().clone();beltTex.needsUpdate=true;
      var belt=new THREE.Mesh(new THREE.PlaneGeometry(24,10.1),new THREE.MeshBasicMaterial({map:beltTex}));belt.material.color.setScalar(.8);
      belt.rotation.x=-Math.PI/2;belt.position.set(0,.04,0);scene.add(belt);
      var hz=L(0xffffff,T_hazard(12,1));bx(24,.5,.4,hz,0,.25,-5.25,scene);bx(24,.5,.4,hz,0,.25,5.25,scene);
      bx(2.6,.5,10.8,L(0x0e0b09),-11.7,.2,0,scene);
      var glow=new THREE.Mesh(new THREE.PlaneGeometry(3.4,10),new THREE.MeshBasicMaterial({color:0xe0302a,transparent:true,opacity:.22,depthWrite:false}));glow.rotation.x=-Math.PI/2;glow.position.set(-9.6,.06,0);scene.add(glow);
      for(var z=-4.4;z<=4.6;z+=1.1){
        var d=new THREE.Group();cyl(.55,.55,1.7,10,L(0x6d7378),0,.9,0,d);
        for(var a=0;a<8;a++){var th=bx(.32,1.5,.22,L(0x9aa0a6),Math.cos(a*.785)*.62,.9,Math.sin(a*.785)*.62,d);th.rotation.y=-a*.785}
        d.position.set(-11.7,0,z);scene.add(d);drums.push(d)}
      var cm=L(0xffffff,T_wood());
      crates.forEach(function(){var m=new THREE.Mesh(new THREE.BoxGeometry(1.1,1.1,1.1),cm);m.visible=false;scene.add(m);crateM.push(m)});
    },
    update:function(dt,t){
      var m=gm.mine,me=gm.self;if(m.shoveCd>0)m.shoveCd-=dt;
      engineSet(gm.phase==="play",.07,1.8);
      gm.move(dt,190,{x0:-30,y0:FL.y0,x1:FL.x1,y1:FL.y1});
      crates.forEach(function(c){var x=cx(c,t);if(x<-60||x>1000)return;gm.collideRect(x,c.y,c.w,c.h,13)});
      if(me.x<58)gm.die("shred");
    },
    tick:function(dt,t){
      sparkT+=dt;
      if(sparkT>.07){sparkT=0;gm.parts.push({k:"spark",x:70,y:FL.y0+Math.random()*(FL.y1-FL.y0),z:20,vx:60+Math.random()*120,vy:(Math.random()-.5)*60,vz:100+Math.random()*140,life:.5,r:0,vr:0,c:0xffcf5a})}
    },
    render:function(t){
      beltTex.offset.x=(D(t)/60)%1;
      drums.forEach(function(d,i){d.rotation.y=gm.anim*(i%2?5:-5)});
      crates.forEach(function(c,i){var x=cx(c,t),m=crateM[i];if(x<-60||x>1000){m.visible=false;return}m.visible=true;m.position.set(wx(x+c.w/2),.56,wz(c.y+c.h/2))});
    }
  };
};
