/* ---- Press Panic ---- */
import * as THREE from "three";
import {FL} from "../constants.js";
import {rng} from "../helpers.js";
import {SFX} from "../sound.js";
import {wx,wz,T_hazard,T_metal,T_warn,T_grid,L,bx} from "../gl.js";
import {MODES} from "../modes.js";
MODES.press=function(gm){
  var r=rng(gm.seed),waves=[],t=2.2,i=0,COLS=8,ROWS=4,TW=115,TH=100.5;
  while(t<gm.dur+2){
    var gap=Math.max(1.0,1.9-i*.05),warn=Math.max(.7,1.25-i*.025),k=Math.min(5+Math.floor(i*.8),20),tiles=[];
    while(tiles.length<k){var v=Math.floor(r()*COLS*ROWS);if(tiles.indexOf(v)<0)tiles.push(v)}
    waves.push({t:t,warn:warn,tiles:tiles,sounded:false,slammed:false});t+=gap;i++;
  }
  function tr(v){return{x:FL.x0+(v%COLS)*TW,y:FL.y0+Math.floor(v/COLS)*TH}}
  var warnM=[],slabM=[];
  return{
    build:function(scene){
      var grid=new THREE.Mesh(new THREE.PlaneGeometry(COLS*TW/40,ROWS*TH/40),new THREE.MeshBasicMaterial({map:T_grid(),transparent:true,depthWrite:false}));
      grid.rotation.x=-Math.PI/2;grid.position.set(wx(FL.x0+COLS*TW/2),.025,wz(FL.y0+ROWS*TH/2));scene.add(grid);
      var steel=L(0xffffff,T_metal()),hz=L(0xffffff,T_hazard(2,1));
      for(var v=0;v<COLS*ROWS;v++){
        var p=tr(v),cx=wx(p.x+TW/2),cz=wz(p.y+TH/2);
        var wm=new THREE.Mesh(new THREE.PlaneGeometry(TW/40-.15,TH/40-.15),new THREE.MeshBasicMaterial({map:T_warn(),transparent:true,opacity:.9,depthWrite:false}));
        wm.rotation.x=-Math.PI/2;wm.position.set(cx,.04,cz);wm.visible=false;scene.add(wm);warnM.push(wm);
        var g=new THREE.Group();bx(TW/40-.2,1.1,TH/40-.2,steel,0,0,0,g);bx(TW/40-.5,.12,TH/40-.5,hz,0,.6,0,g);bx(.35,2.6,.35,L(0x8b8f94),0,1.8,0,g);
        g.position.set(cx,.55,cz);g.visible=false;scene.add(g);slabM.push(g);
      }
    },
    update:function(dt,t){
      gm.move(dt,172);var me=gm.self;
      waves.forEach(function(w){var s=w.t+w.warn;
        if(t>=s&&t<=s+.28)for(var j=0;j<w.tiles.length;j++){var p=tr(w.tiles[j]);
          if(me.x>p.x+3&&me.x<p.x+TW-3&&me.y>p.y+3&&me.y<p.y+TH-3){gm.die("squish");break}}});
    },
    tick:function(dt,t){
      waves.forEach(function(w){
        if(!w.sounded&&t>=w.t){w.sounded=true;SFX.warn()}
        if(!w.slammed&&t>=w.t+w.warn){w.slammed=true;SFX.slam();gm.shake=Math.max(gm.shake,5)}});
    },
    render:function(t){
      warnM.forEach(function(w){w.visible=false});slabM.forEach(function(s){s.visible=false});
      waves.forEach(function(w){var s=w.t+w.warn;if(t<w.t||t>s+.8)return;
        w.tiles.forEach(function(v){
          if(t<s){warnM[v].visible=true;warnM[v].material.opacity=.5+.45*Math.abs(Math.sin(t*(10+(t-w.t)/w.warn*14)));
            if(t>s-.22){slabM[v].visible=true;slabM[v].position.y=.55+(s-t)/.22*3.4}}
          else{var d=t-s;if(d<=.28){slabM[v].visible=true;slabM[v].position.y=.55}
            else{var up=(d-.28)/.5;if(up<1){slabM[v].visible=true;slabM[v].position.y=.55+up*4}}}
        })});
    }
  };
};
