/* ---- Spin Cycle ---- */
import * as THREE from "three";
import {clamp} from "../helpers.js";
import {SFX} from "../sound.js";
import {L,B,bx,cyl} from "../gl.js";
import {MODES} from "../modes.js";
MODES.laser=function(gm){
  var HX=480,HY=322,HR=38,LEN=440;
  function th(t){t=Math.max(0,t);return .9*t+.05*t*t} /* keeps speeding up: angular speed .9 + .1t rad/s */
  /* everyone runs free at the start; beam 1 grows out of the hub at 4s and beam 2 at 14s, then both spin faster and faster */
  function beams(t){var a=th(Math.max(0,t-4)),o=[];
    if(t>=4)o.push({a:a,f:clamp((t-4)/3,0,1)});
    if(t>=14)o.push({a:a+Math.PI,f:clamp((t-14)/3,0,1)});
    return o}
  function segDist(px,py,ax,ay,bx_,by){var dx=bx_-ax,dy=by-ay,l=dx*dx+dy*dy,u=clamp(((px-ax)*dx+(py-ay)*dy)/l,0,1);return Math.hypot(px-(ax+u*dx),py-(ay+u*dy))}
  var arms=[],lamp;
  return{
    action:function(){var m=gm.mine;if(m.jumpT>0||m.jumpCd>0)return;m.jumpT=.5;SFX.jump()},
    build:function(scene){
      [2.6,4.6,6.6,8.6].forEach(function(rad){var ring=new THREE.Mesh(new THREE.RingGeometry(rad-.05,rad+.05,40),new THREE.MeshBasicMaterial({color:0xf2c230,transparent:true,opacity:.35,depthWrite:false,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.set(0,.03,0);scene.add(ring)});
      var hub=new THREE.Group();cyl(HR/40+.25,HR/40+.35,.3,12,L(0x2a2723),0,.15,0,hub);cyl(HR/40,HR/40,2.2,10,L(0x44413a),0,1.4,0,hub);cyl(HR/40+.15,HR/40+.15,.2,10,L(0x2a2723),0,2.5,0,hub);
      lamp=new THREE.Mesh(new THREE.SphereGeometry(.28,8,6),B(0xe0302a));lamp.position.y=2.8;hub.add(lamp);
      bx(HR/40*2.4,.18,.18,L(0xf2c230),0,1.1,HR/40+.02,hub);scene.add(hub);
      for(var i=0;i<3;i++){
        var g=new THREE.Group(),L0=HR/40,len=(LEN-HR)/40;
        var glowM=new THREE.MeshBasicMaterial({color:0xe0302a,transparent:true,opacity:.35,depthWrite:false});
        var glow=new THREE.Mesh(new THREE.BoxGeometry(len,.12,1.0),glowM);glow.position.set(L0+len/2,.07,0);g.add(glow);
        var coreM=new THREE.MeshBasicMaterial({color:0xe0302a,transparent:true});
        var core=new THREE.Mesh(new THREE.BoxGeometry(len,.34,.34),coreM);core.position.set(L0+len/2,.6,0);g.add(core);
        var whiteM=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true});
        var wc=new THREE.Mesh(new THREE.BoxGeometry(len,.12,.12),whiteM);wc.position.set(L0+len/2,.6,0);g.add(wc);
        g.position.set(0,0,0);scene.add(g);arms.push({g:g,mats:[glowM,coreM,whiteM]});
      }
    },
    update:function(dt,t){
      var m=gm.mine,me=gm.self;
      if(m.jumpT>0){m.jumpT-=dt;if(m.jumpT<=0){m.jumpT=0;m.jumpCd=.28}}else if(m.jumpCd>0)m.jumpCd-=dt;
      gm.move(dt,172);
      var dx=me.x-HX,dy=me.y-8-HY,d=Math.hypot(dx,dy);if(d<HR+12){me.x=HX+dx/d*(HR+12);me.y=HY+8+dy/d*(HR+12)}
      var airborne=!(m.jumpT<=0.04||m.jumpT>.46);
      beams(t).forEach(function(b){if(b.f<.08||(airborne&&!b.tall))return;
        var rl=HR+(LEN-HR)*b.f,ax=HX+Math.cos(b.a)*HR,ay=HY+Math.sin(b.a)*HR,bx_=HX+Math.cos(b.a)*rl,by=HY+Math.sin(b.a)*rl;
        if(segDist(me.x,me.y-8,ax,ay,bx_,by)<17)gm.die("laser")});
    },
    render:function(t){
      var bs=beams(Math.max(0,t));
      arms.forEach(function(a,i){var b=bs[i];if(!b){a.g.visible=false;return}a.g.visible=true;a.g.rotation.y=-b.a;
        a.g.scale.set(Math.max(.02,b.f),b.tall?3.4:1,b.tall?2.2:1);
        a.mats[0].opacity=.35;a.mats[1].opacity=1;a.mats[2].opacity=1});
      lamp.material.color.setHex(Math.sin(gm.anim*9)>0?0xff4a40:0x7a1a16);
    }
  };
};
