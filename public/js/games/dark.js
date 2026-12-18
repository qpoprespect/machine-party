/* ---- Last Bulb ---- */
import * as THREE from "three";
import {W,H} from "../constants.js";
import {rng} from "../helpers.js";
import {SFX,tone,noise} from "../sound.js";
import {tx} from "../net.js";
import {wx,wz,proj,glowSprite,T_hazard,T_metal,L,bx,cyl} from "../gl.js";
import {label} from "../draw2d.js";
import {MODES} from "../modes.js";
MODES.dark=function(gm){
  var BULBS=[],r=rng(gm.seed),cyc=[],t0=2.5,i=0,ri,ci;
  for(ri=0;ri<3;ri++)for(ci=0;ci<4;ci++)BULBS.push({x:180+ci*200,y:190+ri*135});
  /* must match genDark() in server.js */
  while(t0<gm.dur+2){
    var calm=Math.max(.8,2.2-i*.15),warn=Math.max(1.7,2.2-i*.06),len=1.4,n=Math.max(1,5-Math.floor(i*.6)),rad=Math.max(50,84-i*4),safe=[];
    while(safe.length<n){var v=Math.floor(r()*BULBS.length);if(safe.indexOf(v)<0)safe.push(v)}
    cyc.push({s:t0,warnAt:t0+calm,at:t0+calm+warn,len:len,safe:safe,rad:rad});t0+=calm+warn+len;i++;
  }
  function cur(t){for(var k=0;k<cyc.length;k++)if(t<cyc[k].at+cyc[k].len)return cyc[k];return null}
  function phase(c,t){return !c||t<c.warnAt?"calm":t<c.at?"warn":"dark"}
  /* doomed bulbs flicker harder as the blackout gets closer */
  function lit(b,c,t){if(!c||t<c.warnAt||c.safe.indexOf(b)>=0)return 1;if(t>=c.at)return 0;var k=(t-c.warnAt)/(c.at-c.warnAt);return Math.sin(t*(18+k*40)+b*1.7)>(k*1.4-.6)?1:.08}
  var bulbM=[],poolM=[],glowM=[],eyes=[],grabs=[],dk=null,lastPh="",buzzT=0,was={};
  var er=rng(gm.seed^0x5bd1);for(i=0;i<16;i++)eyes.push({x:40+er()*880,y:130+er()*380,p:er()*6});
  function buzz(){tone(118,.09,"sawtooth",.018);noise(.06,.04,2400,"bandpass",4)}
  function clunk(){noise(.3,.3,180,"lowpass");tone(55,.9,"sine",.22,30);tone(38,1.4,"sawtooth",.03,30,.1)}
  function relight(){noise(.12,.06,3000,"highpass");tone(240,.25,"triangle",.03,480)}
  return{
    noLabels:true,
    action:function(){var m=gm.mine,me=gm.self;if(m.shoveCd>0)return;m.shoveCd=.9;tx({t:"ev",k:"shove"});gm.ring(me.x,me.y);SFX.shove()},
    build:function(scene){
      var metal=L(0xffffff,T_metal()),cord=L(0x111114),shadeM=new THREE.MeshLambertMaterial({color:0x2e2e33,flatShading:true,side:THREE.DoubleSide});
      BULBS.forEach(function(b){
        var x=wx(b.x),z=wz(b.y);
        cyl(.025,.025,3.6,4,cord,x,4.6,z,scene);
        var sh=new THREE.Mesh(new THREE.ConeGeometry(.38,.28,8,1,true),shadeM);sh.position.set(x,2.95,z);scene.add(sh);
        var bm=new THREE.Mesh(new THREE.SphereGeometry(.13,6,4),new THREE.MeshBasicMaterial({color:0xffd9a0}));bm.position.set(x,2.8,z);scene.add(bm);bulbM.push(bm);
        glowM.push(glowSprite(0xffb870,2.2,x,2.8,z,scene));
        var pm=new THREE.Mesh(new THREE.CircleGeometry(1,24),new THREE.MeshBasicMaterial({color:0xffc070,transparent:true,opacity:.22,depthWrite:false,blending:THREE.AdditiveBlending}));
        pm.rotation.x=-Math.PI/2;pm.position.set(x,.03,z);scene.add(pm);poolM.push(pm);
      });
      /* breaker box on the back wall: the thing everyone blames */
      bx(1.1,1.5,.3,metal,wx(480),1.6,-4.85,scene);bx(.9,.2,.05,L(0xffffff,T_hazard(2,1)),wx(480),2.2,-4.68,scene);
      dk=document.createElement("canvas");dk.width=W;dk.height=H;
    },
    update:function(dt,t){
      var m=gm.mine,me=gm.self;if(m.shoveCd>0)m.shoveCd-=dt;
      gm.move(dt,172);
      var c=cur(t);
      if(c&&t>=c.at&&!c.safe.some(function(b){var q=BULBS[b];return(q.x-me.x)*(q.x-me.x)+(q.y-me.y)*(q.y-me.y)<c.rad*c.rad}))gm.die("dark");
    },
    tick:function(dt,t){
      var c=cur(t),ph=gm.phase==="play"?phase(c,t):"calm";
      if(ph!==lastPh){if(ph==="dark"){clunk();gm.shake=Math.max(gm.shake,6)}else if(ph==="calm"&&lastPh==="dark")relight();lastPh=ph}
      if(ph==="warn"){buzzT-=dt;if(buzzT<=0){buzzT=.12+Math.random()*.2;buzz()}}
      /* whoever vanished in the dark gets a grab mark */
      Object.keys(gm.P).forEach(function(k){var p=gm.P[k];if(was[k]&&!p.alive&&ph==="dark")grabs.push({x:p.x,y:p.y,life:1.6});was[k]=p.alive});
      grabs.forEach(function(g){g.life-=dt});grabs=grabs.filter(function(g){return g.life>0});
    },
    render:function(t){
      var c=cur(t),ph=phase(c,t);
      BULBS.forEach(function(b,k){
        var l=gm.phase==="play"||gm.phase==="results"?lit(k,c,t):1,rad=(c?c.rad:84)/40;
        bulbM[k].material.color.setHex(l>.5?0xffd9a0:0x2a2218);glowM[k].visible=l>.5;
        poolM[k].material.opacity=l>.5?(ph==="dark"?.38:.22):0;poolM[k].scale.setScalar(rad);
      });
    },
    hud:function(cx,t){
      var c=cur(t),ph=gm.phase==="play"?phase(c,t):"calm",a=.18,k;
      if(ph==="warn")a=.18+.3*(t-c.warnAt)/(c.at-c.warnAt);
      else if(ph==="dark")a=.95;
      else if(c&&gm.phase==="play"){var prev=cyc[cyc.indexOf(c)-1];if(prev&&t-(prev.at+prev.len)<.5)a=.18+.77*(1-(t-(prev.at+prev.len))/.5)}
      var d=dk.getContext("2d");d.globalCompositeOperation="source-over";d.clearRect(0,0,W,H);d.fillStyle="rgba(2,2,6,"+a+")";d.fillRect(0,0,W,H);
      d.globalCompositeOperation="destination-out";
      BULBS.forEach(function(b,k){
        var l=gm.phase==="play"?lit(k,c,t):1;if(l<.5)return;
        var rad=c?c.rad:84,o=proj(wx(b.x),0,wz(b.y)),ex=proj(wx(b.x+rad),0,wz(b.y)),ey=proj(wx(b.x),0,wz(b.y+rad)),rx=Math.abs(ex.x-o.x)*1.15,ry=Math.max(4,Math.abs(ey.y-o.y)*1.15);
        d.save();d.translate(o.x,o.y);d.scale(1,ry/rx);var g=d.createRadialGradient(0,0,rx*.55,0,0,rx);g.addColorStop(0,"rgba(0,0,0,1)");g.addColorStop(1,"rgba(0,0,0,0)");
        d.fillStyle=g;d.beginPath();d.arc(0,0,rx,0,6.3);d.fill();d.restore();
      });
      d.globalCompositeOperation="source-over";
      if(ph==="dark"){
        eyes.forEach(function(e){if(Math.sin(gm.anim*1.3+e.p)<-.2)return;
          if(c.safe.some(function(b){return Math.hypot(BULBS[b].x-e.x,BULBS[b].y-e.y)<c.rad+40}))return;
          var p=proj(wx(e.x),1.2,wz(e.y));d.fillStyle="#ff2a1a";d.shadowColor="#ff2a1a";d.shadowBlur=8;d.fillRect(p.x-7,p.y,4,2);d.fillRect(p.x+3,p.y,4,2);d.shadowBlur=0})}
      grabs.forEach(function(g){var p=proj(wx(g.x),.6,wz(g.y)),al=Math.min(1,g.life);d.strokeStyle="rgba(170,20,16,"+al+")";d.lineWidth=4;
        for(k=-1;k<=1;k++){d.beginPath();d.moveTo(p.x+k*12-10,p.y-26);d.lineTo(p.x+k*12+6,p.y+22);d.stroke()}
        d.fillStyle="rgba(255,40,26,"+al+")";d.fillRect(p.x-12,p.y-40,5,3);d.fillRect(p.x+7,p.y-40,5,3)});
      cx.drawImage(dk,0,0);
      /* labels after the dark: in a blackout you only see yourself */
      Object.keys(gm.P).forEach(function(k2){var p=gm.P[k2];if(!p.alive||(ph==="dark"&&p!==gm.self))return;
        var pr=proj(wx(p.x),2.5,wz(p.y));label(cx,pr.x,pr.y,p.name,p===gm.self?"#f2c230":"#d9d2bd")});
      if(gm.phase!=="play"||!c||!gm.self.alive)return;
      cx.textAlign="center";cx.lineWidth=5;cx.strokeStyle="#000";
      var msg=ph==="warn"?"LIGHTS OUT IN "+(c.at-t).toFixed(1):ph==="dark"?"STAY IN THE LIGHT":c.safe.length+(c.safe.length===1?" BULB WILL SURVIVE":" BULBS WILL SURVIVE");
      cx.font=(ph==="calm"?"700 22px 'Barlow Condensed',sans-serif":"28px 'Black Ops One',Impact,sans-serif");cx.fillStyle=ph==="calm"?"#cfc9ae":ph==="warn"?"#ffcf5a":"#e0302a";
      cx.strokeText(msg,W/2,H-60);cx.fillText(msg,W/2,H-60);
    }
  };
};
