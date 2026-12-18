/* ---- Shower Time ---- */
import * as THREE from "three";
import {W,H} from "../constants.js";
import {rng,clamp} from "../helpers.js";
import {spatial,SFX} from "../sound.js";
import {tx} from "../net.js";
import {cv,keys,touch} from "../runtime.js";
import {angDiff,R3,wx,wz,tex,T_hazard,T_wood,T_metal,L,bx,cyl} from "../gl.js";
import {MODES} from "../modes.js";
import {buildWorker,animWorker} from "../workers3d.js";
MODES.shower=function(gm){
  var CX=function(i){return 200+140*i},NDR=48;
  function T(c){var start=0,lock=10,strike=13.8,i;for(i=1;i<=c;i++){start=strike+2.6;lock=start+6.5;strike=lock+3.8}return{start:start,lock:lock,strike:strike,next:strike+2.6}}
  function state(t){var c=0;while(c<3&&t>=T(c).next)c++;var q=T(c);return{c:c,T:q,on:t>=q.lock&&t<q.strike+.9,locked:t>=q.lock}}
  var drops=[],giant=null,gp=null,pick=-1,pickC=-1,pickAt=0,strikeAt=-99,glow=[],struck=-1,steam=[],lastOn=false;
  function inStall(p){for(var i=0;i<5;i++)if(Math.abs(p.x-CX(i))<62&&p.y>110&&p.y<292)return i;return-1}
  return{
    build:function(scene){
      for(var i=0;i<5;i++){
        var cx=wx(CX(i)),pos=new Float32Array(NDR*3),sp=[];
        for(var k=0;k<NDR;k++){pos[k*3]=cx+(Math.random()-.5)*1.5;pos[k*3+1]=Math.random()*3.6;pos[k*3+2]=-4.9+(Math.random()*1.9);sp.push(5+Math.random()*3)}
        var g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(pos,3));
        var pts=new THREE.Points(g,new THREE.PointsMaterial({color:0xbfe6ff,size:.09,transparent:true,opacity:.85,depthWrite:false}));pts.visible=false;pts.frustumCulled=false;scene.add(pts);
        var mist=new THREE.Mesh(new THREE.PlaneGeometry(2.9,4.2),new THREE.MeshBasicMaterial({color:0xdfeeea,transparent:true,opacity:0,depthWrite:false}));mist.rotation.x=-Math.PI/2;mist.position.set(cx,1.6,wz(201));scene.add(mist);
        var gl=new THREE.PointLight(0xff2a2a,0,9,2);gl.position.set(cx,2.4,wz(215));scene.add(gl);
        drops.push({pts:pts,pos:pos,sp:sp,g:g,mist:mist});glow.push(gl)}
      /* the giant */
      gp={id:90,walk:0,amp:0,mv:false,stage:0,x:1180,y:352,ang:-Math.PI/2,alive:true,lastStep:0,name:"",air:0};
      giant=buildWorker(9,9,0,1);giant.root.scale.set(2.5,2.5,2.5);giant.root.visible=false;scene.add(giant.root);
    },
    update:function(dt,t){
      gm.move(dt,172,{x0:24,x1:936,y0:124,y1:520});
      for(var i=0;i<6;i++)gm.collideRect(130+i*140-5,110,10,182,13);
    },
    onEv:function(){},
    render:function(t,dt){
      var st=state(Math.max(0,t)),on=st.on&&gm.phase==="play";
      if(on&&!lastOn){try{SFX.shower()}catch(e){}}lastOn=on;
      drops.forEach(function(d,i){d.pts.visible=on;if(on){for(var k=0;k<NDR;k++){var y=d.pos[k*3+1]-d.sp[k]*dt;if(y<0)y+=3.6;d.pos[k*3+1]=y}d.g.attributes.position.needsUpdate=true}
        d.mist.material.opacity+=((on?.22:0)-d.mist.material.opacity)*Math.min(1,dt*3);
        glow[i].intensity+=(((st.locked&&pick===i&&gm.anim-strikeAt<2.6)||(on&&pick===i)?1:0)*(40+20*Math.sin(gm.anim*12))-glow[i].intensity)*Math.min(1,dt*6)});
      /* the giant: walks in once the water is on, slams the chosen shower, then leaves */
      var gt=gm.anim-pickAt,sx=1180;
      if(pick>=0&&giant){
        var fx=CX(pick),fy=352,walkEnd=3.0,out=gm.anim-strikeAt;
        if(strikeAt<0||out<0){var u=clamp(gt/walkEnd,0,1);gp.x=sx+(fx-sx)*u;gp.y=fy;gp.mv=u<1;gp.ang=u<1?-Math.PI/2:0;if(u<1)gp.walk+=dt*7}
        else{gp.x=fx+Math.max(0,out-2.2)*320;gp.y=fy;gp.mv=out>2.2;gp.ang=out>2.2?Math.PI/2:0;if(out>2.2)gp.walk+=dt*7}
        giant.root.visible=gp.x<1150&&gp.x>-50;giant.root.position.set(wx(gp.x),0,wz(gp.y));giant.root.rotation.y+=angDiff(gp.ang,giant.root.rotation.y)*Math.min(1,dt*6);
        animWorker(gm,gp,giant,0,dt);
        if(strikeAt>0&&out>=0&&out<.6){giant.armL.rotation.x=giant.armR.rotation.x=-2.6+out*5}
      }else if(giant)giant.root.visible=false;
    },
    onShLock:function(e){pick=e.stall;pickC=e.c;pickAt=gm.anim;strikeAt=-99;gp.x=1180;try{SFX.sting()}catch(x){}},
    onShStrike:function(e){
      strikeAt=gm.anim;struck=e.stall;var cx=CX(e.stall);gm.shake=Math.max(gm.shake,16);gm.flash=Math.max(gm.flash,.35);
      spatial(SFX.slam,cx,330);
      for(var k=0;k<5;k++)gm.gore(cx+(Math.random()-.5)*80,210+(Math.random()-.5)*60,.7);
      var ws=Object.keys(gm.P);ws.forEach(function(id){var q=gm.P[id];if(q.alive&&inStall(q)===e.stall){/* the server sends the deaths */}});
    },
    camera:null,hud:function(c,t){
      if(gm.phase!=="play")return;
      var st=state(Math.max(0,t)),span=st.locked?(st.T.strike-st.T.lock):(st.T.lock-st.T.start),el=st.locked?t-st.T.lock:t-st.T.start,f=clamp(el/span,0,1);
      c.fillStyle="rgba(0,0,0,.5)";c.fillRect(W/2-140,14,280,8);c.fillStyle=st.locked?"#e0302a":"#7dd36a";c.fillRect(W/2-138,16,276*(st.locked?f:1-f),4);
    }
  };
};

