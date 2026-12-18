/* ---- Hot Barrel ---- */
import * as THREE from "three";
import {clamp} from "../helpers.js";
import {SFX} from "../sound.js";
import {serverNow} from "../state.js";
import {wx,wz,T_hazard,T_wood,T_metal,L,B,bx,cyl} from "../gl.js";
import {MODES} from "../modes.js";
MODES.barrel=function(gm){
  var rocks=[{x:300,y:226,w:58,h:58},{x:604,y:226,w:58,h:58},{x:452,y:340,w:58,h:58},{x:140,y:410,w:48,h:48},{x:772,y:410,w:48,h:48}];
  var lastBeep=0,bar,fuse,glow;
  return{
    build:function(scene){
      var wood=L(0xffffff,T_wood()),metal=L(0xffffff,T_metal());
      rocks.forEach(function(k,i){var h=k.w>50?1.5:1.1;bx(k.w/40,h,k.h/40,i%2?wood:metal,wx(k.x+k.w/2),h/2,wz(k.y+k.h/2),scene);bx(k.w/40-.2,.08,k.h/40-.2,L(0xffffff,T_hazard(1,1)),wx(k.x+k.w/2),h+.01,wz(k.y+k.h/2),scene)});
      bar=new THREE.Group();cyl(.42,.42,.75,10,L(0xb23a1c),0,0,0,bar);cyl(.44,.44,.08,10,L(0x7e2812),0,.2,0,bar);cyl(.44,.44,.08,10,L(0x7e2812),0,-.2,0,bar);
      bx(.3,.3,.06,B(0xf2c230),0,0,.43,bar);cyl(.02,.02,.4,4,L(0x8b887e),0,.55,0,bar);
      fuse=new THREE.Mesh(new THREE.SphereGeometry(.1,6,4),B(0xffcf5a));fuse.position.y=.78;bar.add(fuse);
      glow=new THREE.PointLight(0xff6a2a,30,10,2);glow.position.y=.6;bar.add(glow);bar.visible=false;scene.add(bar);
    },
    update:function(dt,t){
      var hot=gm.barrel&&gm.barrel.h===gm.self.id;gm.move(dt,hot?206:172);
      rocks.forEach(function(k){gm.collideRect(k.x,k.y,k.w,k.h-8,13)});
    },
    tick:function(dt,t){
      if(!gm.barrel||gm.phase!=="play")return;
      var left=(gm.barrel.fe-serverNow())/1000,iv=clamp(left/6,.12,1);
      lastBeep+=dt;if(lastBeep>iv*.8){lastBeep=0;SFX.tick(1-iv)}
      if(gm.barrel.h!==gm._bh){if(gm._bh!=null&&gm.barrel.h>=0)SFX.pass();gm._bh=gm.barrel.h}
    },
    render:function(t){
      var h=gm.barrel&&gm.barrel.h>=0?gm.P[gm.barrel.h]:null;
      if(!h||!h.alive||gm.phase==="results"){bar.visible=false;return}
      var left=Math.max(0,(gm.barrel.fe-serverNow())/1000),f=1-clamp(left/12,0,1),sh=f*.08;
      bar.visible=true;bar.position.set(wx(h.x)+(Math.random()-.5)*sh,2.6+(Math.random()-.5)*sh,wz(h.y));
      glow.intensity=20+f*90+Math.random()*10;fuse.scale.setScalar(.8+Math.random()*.8);
    }
  };
};
