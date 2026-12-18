/* ================= 3D layer ================= */
import * as THREE from "three";
import {W,H} from "./constants.js";
import {$,rng} from "./helpers.js";
export var R3=null;
export function initGL(){
  if(R3)return R3;
  var renderer=new THREE.WebGLRenderer({canvas:$("gl"),antialias:false,powerPreference:"high-performance"});
  renderer.setPixelRatio(1);renderer.setSize(800,450,false);renderer.setClearColor(0x120e0a);renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
  var camera=new THREE.PerspectiveCamera(38,16/9,.1,100);
  R3={renderer:renderer,camera:camera};return R3;
}
export function wx(x){return(x-480)/40}
export function wz(y){return(y-322)/40}
var _pv=null;
export function proj(x,y,z){if(!_pv)_pv=new THREE.Vector3();_pv.set(x,y,z).project(R3.camera);return{x:(_pv.x*.5+.5)*W,y:(-_pv.y*.5+.5)*H,ok:_pv.z<1}}
export function angDiff(a,b){var d=a-b;while(d>Math.PI)d-=6.2832;while(d<-Math.PI)d+=6.2832;return d}

/* procedural textures, crunchy on purpose */
var TEXC={};
export function tex(key,w,h,fn,rx,ry){
  if(TEXC[key])return TEXC[key];
  var c=document.createElement("canvas");c.width=w;c.height=h;fn(c.getContext("2d"),w,h,rng(key.length*97+w));
  var t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestFilter;t.generateMipmaps=false;
  t.colorSpace=THREE.SRGBColorSpace;if(rx)t.repeat.set(rx,ry);TEXC[key]=t;return t;
}
export function speckle(c,w,h,r,n,a){for(var i=0;i<n;i++){c.fillStyle="rgba("+(r()<.5?"0,0,0":"255,255,255")+","+(r()*a)+")";c.fillRect(Math.floor(r()*w),Math.floor(r()*h),1+Math.floor(r()*2),1+Math.floor(r()*2))}}
export function T_concrete(){return tex("concrete",128,128,function(c,w,h,r){
  c.fillStyle="#6d6a5f";c.fillRect(0,0,w,h);speckle(c,w,h,r,1100,.16);
  for(var i=0;i<4;i++){var x=r()*w,y=r()*h,g=c.createRadialGradient(x,y,2,x,y,28);g.addColorStop(0,"rgba(20,14,8,.35)");g.addColorStop(1,"rgba(20,14,8,0)");c.fillStyle=g;c.fillRect(0,0,w,h)}
  c.strokeStyle="rgba(0,0,0,.6)";c.lineWidth=3;c.strokeRect(0,0,w,h);c.strokeStyle="rgba(255,255,255,.06)";c.strokeRect(3,3,w-6,h-6)},26/2.875,15/2.5125)}
export function T_brick(){return tex("brick",128,128,function(c,w,h,r){
  c.fillStyle="#241a15";c.fillRect(0,0,w,h);
  for(var j=0;j<8;j++)for(var i=-1;i<5;i++){var v=Math.floor(r()*34),x=i*32+(j%2)*16,y=j*16;c.fillStyle="rgb("+(104+v)+","+(58+v/2)+","+(44+v/3)+")";c.fillRect(x+1,y+1,30,14)}
  speckle(c,w,h,r,300,.18)},8,2.2)}
export function T_hazard(rx,ry){return tex("hazard"+rx,64,16,function(c,w,h){c.fillStyle="#f2c230";c.fillRect(0,0,w,h);c.fillStyle="#17130e";for(var i=-h;i<w+h;i+=16){c.beginPath();c.moveTo(i,h);c.lineTo(i+8,h);c.lineTo(i+8+h,0);c.lineTo(i+h,0);c.closePath();c.fill()}},rx,ry)}
export function T_wood(){return tex("wood",64,64,function(c,w,h,r){
  c.fillStyle="#8a6a3c";c.fillRect(0,0,w,h);for(var i=0;i<4;i++){c.fillStyle="rgba(0,0,0,"+(.1+r()*.12)+")";c.fillRect(0,i*16,w,2)}speckle(c,w,h,r,200,.2);
  c.strokeStyle="#4a3820";c.lineWidth=4;c.strokeRect(2,2,w-4,h-4);c.beginPath();c.moveTo(2,2);c.lineTo(w-2,h-2);c.moveTo(w-2,2);c.lineTo(2,h-2);c.stroke()})}
export function T_metal(){return tex("metal",64,64,function(c,w,h,r){
  c.fillStyle="#58554d";c.fillRect(0,0,w,h);speckle(c,w,h,r,260,.2);c.strokeStyle="rgba(0,0,0,.6)";c.lineWidth=3;c.strokeRect(1,1,w-2,h-2);
  c.fillStyle="#2a2823";[[7,7],[w-9,7],[7,h-9],[w-9,h-9]].forEach(function(b){c.fillRect(b[0],b[1],3,3)})})}
export function T_warn(){return tex("warn",64,52,function(c,w,h){
  c.fillStyle="#d02a24";c.fillRect(0,0,w,h);c.fillStyle="#f2c230";c.fillRect(0,0,w,6);c.fillRect(0,h-6,w,6);c.fillStyle="#17130e";
  for(var i=-6;i<w+6;i+=12){c.fillRect(i,0,6,6);c.fillRect(i+6,h-6,6,6)}
  c.fillStyle="#fff";c.fillRect(29,14,6,16);c.fillRect(29,34,6,6)})}
export function T_grid(){return tex("grid",64,64,function(c,w,h){c.strokeStyle="rgba(242,194,48,.55)";c.lineWidth=2;c.strokeRect(3,3,w-6,h-6)},8,4)}
export function T_belt(){return tex("belt",64,64,function(c,w,h,r){
  c.fillStyle="#2b2925";c.fillRect(0,0,w,h);c.fillStyle="#3a3732";c.fillRect(0,0,w,6);c.fillStyle="#17140f";c.fillRect(0,h-3,w,3);
  c.strokeStyle="rgba(242,194,48,.3)";c.lineWidth=5;c.beginPath();c.moveTo(w*.3,h*.2);c.lineTo(w*.1,h*.5);c.lineTo(w*.3,h*.8);c.stroke();speckle(c,w,h,r,120,.15)},16,1)}

var MATC={};
export function L(color,map){var k=color+(map?map.uuid:"");return MATC[k]||(MATC[k]=new THREE.MeshLambertMaterial({color:color,map:map||null,flatShading:true}))}
export function LS(color){var k="ls"+color;return MATC[k]||(MATC[k]=new THREE.MeshLambertMaterial({color:color}))}
export function B(color){var k="b"+color;return MATC[k]||(MATC[k]=new THREE.MeshBasicMaterial({color:color}))}
export function bx(w,h,d,mat,x,y,z,parent){var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;if(parent)parent.add(m);return m}
export function cyl(rt,rb,h,seg,mat,x,y,z,parent){var m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg),mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;if(parent)parent.add(m);return m}
var _glow=null;
export function glowSprite(col,size,x,y,z,scene){
  if(!_glow){var c=document.createElement("canvas");c.width=c.height=64;var g=c.getContext("2d"),gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(.25,"rgba(255,255,255,.45)");gr.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=gr;g.fillRect(0,0,64,64);_glow=new THREE.CanvasTexture(c)}
  var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:_glow,color:col,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));sp.scale.set(size,size,1);sp.position.set(x,y,z);scene.add(sp);return sp}
export function motes(scene,n,wx_,hy,dz,col){
  var r=rng(5),pos=new Float32Array(n*3),base=new Float32Array(n),sp=new Float32Array(n),i;
  for(i=0;i<n;i++){pos[i*3]=(r()-.5)*wx_;base[i]=r()*hy;pos[i*3+1]=base[i];pos[i*3+2]=(r()-.5)*dz+1;sp[i]=.05+r()*.12}
  var g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(pos,3));
  scene.add(new THREE.Points(g,new THREE.PointsMaterial({color:col,size:.085,transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending})));
  return function(t){for(var i=0;i<n;i++){pos[i*3+1]=(base[i]+t*sp[i])%hy;pos[i*3]+=Math.sin(t*.5+i)*.0016}g.attributes.position.needsUpdate=true}}
export function outline(root){
  var list=[];root.traverse(function(o){if(o.isMesh&&o.geometry&&!/Plane|Circle/.test(o.geometry.type)&&o.material&&o.material.type!=="MeshBasicMaterial")list.push(o)});
  var om=new THREE.MeshBasicMaterial({color:0x050403,side:THREE.BackSide});
  list.forEach(function(o){var m=new THREE.Mesh(o.geometry,om);m.scale.setScalar(1.09);m.castShadow=false;m.receiveShadow=false;o.add(m)})}
export function sun(dl){dl.castShadow=true;dl.shadow.mapSize.set(1024,1024);var c=dl.shadow.camera;c.left=-16;c.right=16;c.top=11;c.bottom=-11;c.near=1;c.far=45;dl.shadow.bias=-.0006;dl.shadow.normalBias=.03}
