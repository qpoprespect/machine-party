/* ---- Chug Off ---- */
import * as THREE from "three";
import {W,H} from "../constants.js";
import {clamp} from "../helpers.js";
import {SFX} from "../sound.js";
import {award} from "../state.js";
import {tx} from "../net.js";
import {wx,wz,proj,T_wood,L,B,bx,cyl} from "../gl.js";
import {MODES} from "../modes.js";
MODES.chug=function(gm){
  var GOAL=45,bottles={},local=0,won=-1;
  function cnt(id){var b=gm.sb;return b&&b.c?(b.c[id]|0):0}
  function mkBottle(scene){
    var g=new THREE.Group(),glass=L(0x6a3d10);
    cyl(.15,.15,.55,8,glass,0,-.5,0,g);cyl(.06,.15,.14,8,glass,0,-.16,0,g);cyl(.05,.06,.14,8,glass,0,-.05,0,g);cyl(.065,.065,.04,8,L(0xd9d2bd),0,.03,0,g);
    bx(.31,.2,.02,B(0xe8d9a0),0,-.5,.152,g);
    var liq=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,1,8),new THREE.MeshBasicMaterial({color:0xe8a020}));liq.position.y=-.55;g.add(liq);
    g.userData.liq=liq;scene.add(g);return g}
  return{
    action:function(){if(won>=0)return;tx({t:"chug"});local++;SFX.gulp()},
    build:function(scene){
      var wood=L(0xffffff,T_wood());
      Object.keys(gm.P).forEach(function(k){var q=gm.P[k];bx(1.05,.42,.9,wood,wx(q.x),.21,wz(q.y)-.05,scene)});
      Object.keys(gm.P).forEach(function(k){bottles[k]=mkBottle(scene)});
    },
    camera:function(cam,t){
      var n=Object.keys(gm.P).length,d=clamp(7.5+n*1.0,10.5,13.5),sk=gm.shake*.03;
      if(cam.fov!==34){cam.fov=34;cam.updateProjectionMatrix()}
      cam.position.set((Math.random()-.5)*sk,2.5+(Math.random()-.5)*sk,d);cam.lookAt(0,1.7,0);return true;
    },
    onWin:function(e){won=e.id;if(e.id===gm.self.id)award("chug");var q=gm.P[e.id];SFX.win();setTimeout(SFX.burp,300);gm.flash=.25;gm.ticker.push({txt:q.name+" FINISHED! Now everybody grab a bottle...",life:4.5,max:4.5})},
    onSmash:function(e){
      var q=gm.P[e.id],x=q.x,y=q.y,i;
      Object.keys(gm.P).forEach(function(k){if(+k===e.id)return;
        for(i=0;i<14;i++){var a=Math.random()*6.3,sp=60+Math.random()*260;gm.parts.push({k:"spark",c:i%3?0x6a3d10:0xcfe0a0,s:2.4,x:x,y:y,z:70,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp*.6,vz:140+Math.random()*300,life:1+Math.random()*.6,max:1.4,r:0,vr:0})}});
      for(i=0;i<20;i++){var b=Math.random()*6.3;gm.parts.push({k:"bolt",x:x,y:y,z:70,vx:Math.cos(b)*220,vy:Math.sin(b)*120,vz:200+Math.random()*300,life:1.8,max:1.8,r:0,vr:(Math.random()-.5)*20})}
      gm.shake=Math.max(gm.shake,18);gm.flash=Math.max(gm.flash,.5);Object.keys(bottles).forEach(function(k){bottles[k].visible=false});
    },
    update:function(dt,t){
      var me=gm.self;if(won<0&&gm.sb&&gm.sb.w>=0)won=gm.sb.w;
      if(won>=0&&me.id!==won&&gm.P[won]&&gm.P[won].alive){
        var q=gm.P[won],a=me.id*2.4,tx_=q.x+Math.cos(a)*44,ty=q.y+Math.sin(a)*30,dx=tx_-me.x,dy=ty-me.y,d=Math.hypot(dx,dy);
        if(d>6){me.x+=dx/d*Math.min(d,170*dt);me.y+=dy/d*Math.min(d,170*dt);me.walk+=dt*13;me.mv=true;me.ang=Math.atan2(dx,dy)}
      }
    },
    render:function(t){
      var ids=Object.keys(gm.P);
      ids.forEach(function(k){
        var p=gm.P[k],b=bottles[k],w=p.mesh;if(!b)return;
        if(!p.alive){b.visible=false;return}
        var fill=clamp(Math.max(cnt(p.id),p.id===gm.self.id?local:0)/GOAL,0,1);
        if(won>=0&&p.id!==won){ /* raised, ready to swing */
          b.position.set(wx(p.x)+.45,2.45,wz(p.y));b.rotation.set(Math.PI+Math.sin(gm.anim*14)*.5,0,0);w.armR.rotation.x=-3.0;w.armR.rotation.z=-.15;
          b.userData.liq.scale.y=.001;
        }else{
          var fin=p.id===won,tilt=fin?2.4:.5+fill*1.9;
          w.legL.rotation.x=w.legR.rotation.x=-1.45;w.shinL.rotation.x=w.shinR.rotation.x=1.5;w.bob.position.y=-.24;w.bob.rotation.x=0;w.bob.position.z=0;w.armL.rotation.x=fin?-3:-.9;
          b.position.set(wx(p.x)+.02,1.28+(fin?.1:0),wz(p.y)+.32);b.rotation.set(-tilt,0,0);
          w.armR.rotation.x=-1.9;w.armR.rotation.z=-.2;if(fin)w.armL.rotation.z=.2
          var h_=.45*(1-fill);b.userData.liq.scale.y=Math.max(.001,h_);b.userData.liq.position.y=-.775+h_/2;
        }
      });
      if(gm.clock){var rem=clamp(Math.ceil(22-Math.max(0,gm.t)),0,22);if(won<0)gm.clock('00:'+(rem<10?'0':'')+rem)}
    },
    hud:function(c,t){
      var me=gm.self;
      Object.keys(gm.P).forEach(function(k){var p=gm.P[k];if(!p.alive)return;
        var pr=proj(wx(p.x),3.05,wz(p.y)),f=clamp(Math.max(cnt(p.id),p.id===me.id?local:0)/GOAL,0,1);
        c.fillStyle="rgba(0,0,0,.65)";c.fillRect(pr.x-26,pr.y-5,52,9);c.fillStyle=f>.8?"#ffd75a":"#e8a020";c.fillRect(pr.x-25,pr.y-4,50*f,7);
      });
      if(gm.phase==="play"&&me.alive){
        c.textAlign="center";
        if(won<0){var f2=clamp(Math.max(cnt(me.id),local)/GOAL,0,1);
          c.fillStyle="rgba(0,0,0,.6)";c.fillRect(W/2-210,H-92,420,30);c.fillStyle="#e8a020";c.fillRect(W/2-206,H-88,412*f2,22);
          c.font="34px 'Black Ops One',Impact,sans-serif";c.fillStyle="#f2c230";c.strokeStyle="#000";c.lineWidth=6;var tt=Math.floor(t*3)%2?"MASH SPACE!":"MASH SPACE!!";c.strokeText(tt,W/2,H-102);c.fillText(tt,W/2,H-102)}
        else if(gm.P[won]){c.font="30px 'Black Ops One',Impact,sans-serif";c.fillStyle="#ff5a4a";c.strokeStyle="#000";c.lineWidth=6;var tx2=gm.P[won].name.toUpperCase()+" WINS. ENJOY IT.";c.strokeText(tx2,W/2,H-70);c.fillText(tx2,W/2,H-70)}
      }
    }
  };
};
