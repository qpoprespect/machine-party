/* ================= 3D layer: hats, characters, animation ================= */
import * as THREE from "three";
import {GLTFLoader} from "/vendor/GLTFLoader.js";
import * as SkeletonUtils from "/vendor/SkeletonUtils.js";
import {BODY,NHAT} from "./constants.js";
import {stepSfx} from "./sound.js";
import {tex,L,LS,B,bx,cyl,outline} from "./gl.js";
import {clamp} from "./helpers.js";
/* hats, mirrors the 2D set */
export function buildHat(k){
  var g=new THREE.Group(),m;
  switch(k%NHAT){
  case 0:bx(.72,.06,.72,L(0xff7a1a),0,.03,0,g);cyl(.07,.3,.72,8,L(0xff7a1a),0,.4,0,g);cyl(.19,.23,.14,8,L(0xf4f1e6),0,.33,0,g);break;
  case 1:cyl(.42,.42,.05,10,L(0x3a3128),0,.02,0,g);cyl(.22,.27,.26,8,L(0x3a3128),0,.17,0,g);cyl(.28,.28,.07,8,L(0x7a2e1a),0,.1,0,g);break;
  case 2:m=new THREE.Mesh(new THREE.SphereGeometry(.32,8,5,0,6.2832,0,1.5708),L(0xf2c230));g.add(m);cyl(.38,.38,.05,8,L(0xf2c230),0,.02,0,g);bx(.08,.28,.3,L(0xd9a820),0,.22,0,g);break;
  case 3:cyl(.3,.25,.42,8,L(0x9aa0a6),0,.21,0,g);cyl(.31,.31,.05,8,L(0x6d7378),0,.28,0,g);break;
  case 4:m=new THREE.Mesh(new THREE.SphereGeometry(.31,8,5,0,6.2832,0,1.5708),L(0x2a7f7a));g.add(m);cyl(.32,.32,.07,8,L(0xe8e2cc),0,.04,0,g);m=new THREE.Mesh(new THREE.SphereGeometry(.09,6,4),L(0xe8e2cc));m.position.y=.34;g.add(m);break;
  case 5:cyl(.25,.25,.5,8,L(0x17140f),0,.28,0,g);cyl(.42,.42,.05,10,L(0x17140f),0,.02,0,g);cyl(.26,.26,.1,8,L(0xaa2222),0,.12,0,g);break;
  case 6:m=new THREE.Mesh(new THREE.SphereGeometry(.28,8,5,0,6.2832,0,1.5708),L(0xe0302a));g.add(m);cyl(.03,.03,.14,4,L(0x3a86ff),0,.34,0,g);
    var pr=new THREE.Group();pr.position.y=.43;bx(.7,.03,.1,L(0xf2c230),0,0,0,pr);g.add(pr);g.userData.prop=pr;break;
  case 7:cyl(.1,.3,.4,8,L(0xd9d2bd),0,.2,0,g);break;
  case 9:cyl(.3,.24,.42,8,L(0x8a9096),0,.21,0,g);cyl(.33,.33,.05,8,L(0x5a5f64),0,.42,0,g);bx(.5,.03,.03,L(0x3a3a3a),0,.52,0,g);break;
  case 10:cyl(.27,.27,.16,10,L(0xe0b020),0,.08,0,g);for(var ci=0;ci<5;ci++){var ca=ci/5*6.2832,cn=new THREE.Mesh(new THREE.ConeGeometry(.07,.2,4),L(0xf2c230));cn.position.set(Math.cos(ca)*.25,.26,Math.sin(ca)*.25);g.add(cn)}break;
  case 11:cyl(.31,.31,.12,10,L(0xc4261c),0,.08,0,g);bx(.1,.04,.22,L(0xc4261c),.32,.05,-.12,g);bx(.1,.04,.2,L(0xc4261c),.34,.02,-.3,g);break;
  case 12:m=new THREE.Mesh(new THREE.SphereGeometry(.3,8,5,0,6.2832,0,1.5708),L(0x8a8f94));g.add(m);[-1,1].forEach(function(sd){var hn=new THREE.Mesh(new THREE.ConeGeometry(.08,.4,6),L(0xe8e0c8));hn.position.set(sd*.34,.2,0);hn.rotation.z=-sd*.7;g.add(hn)});break;
  case 13:m=new THREE.Mesh(new THREE.TorusGeometry(.27,.045,6,16),B(0xffe27a));m.rotation.x=Math.PI/2;m.position.y=.5;g.add(m);break;
  case 14:cyl(.17,.17,.4,10,L(0xd6a020),0,.2,0,g);cyl(.14,.17,.04,10,L(0xcfd3d6),0,.42,0,g);bx(.2,.16,.02,L(0xc4261c),0,.2,.17,g);break;
  default:cyl(.2,.27,.3,8,L(0xb5262a),0,.15,0,g);bx(.04,.2,.04,L(0xf2c230),.15,.28,0,g);
  }
  return g;
}
function numTex(n){return tex("num"+n,48,32,function(c,w,h){c.clearRect(0,0,w,h);c.fillStyle="#e8e2cc";c.font="bold 26px Impact,sans-serif";c.textAlign="center";c.fillText(("00"+n).slice(-3),w/2,h-6)})}
/* ---- PSX janitor model (skinned, driven by the same proxy rig as the old characters) ---- */
var HATCOVER=[0,1,2,3,4,5,6,7,8,9,10]; /* hats that sit over the whole scalp: the hair is hidden under them */
export var JAN=null,JANTEX={},HAIRC=[0x17120e,0x4a2e1c,0xc9a45a,0x9a3a1a,0xb4b4b0,0xf0f0ea],SKINC=[0xffffff,0xe6bd96,0xa8794f,0x6a4a34];
export var HAIRN=["Black","Brown","Blonde","Ginger","Grey","White"],SKINN=["Pale","Tan","Brown","Dark"];
export var JANP=new GLTFLoader().loadAsync("/models/PSX_Janitor.glb").then(function(g){JAN={scene:g.scene};g.scene.traverse(function(o){if(o.isMesh&&o.material&&o.material.name==="PSX_Janitor_Coverall")JAN.cover=o.material.map.image})}).catch(function(e){console.warn("model failed",e)});
function janTex(i){
  if(JANTEX[i])return JANTEX[i];
  var cv=document.createElement("canvas"),W=JAN.cover.width,H=JAN.cover.height;cv.width=W;cv.height=H;var c=cv.getContext("2d");
  c.filter="grayscale(1) brightness(2.4) contrast(1.15)";c.drawImage(JAN.cover,0,0);c.filter="none";c.globalCompositeOperation="multiply";var bc=parseInt(BODY[i].slice(1),16);c.fillStyle="rgb("+Math.min(255,((bc>>16)&255)*1.25|0)+","+Math.min(255,((bc>>8)&255)*1.25|0)+","+Math.min(255,(bc&255)*1.25|0)+")";c.fillRect(0,0,W,H);
  var t=new THREE.CanvasTexture(cv);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestFilter;t.generateMipmaps=false;return JANTEX[i]=t}
function relQ(b,top){var q=new THREE.Quaternion(),ch=[],o,i;for(o=b;o&&o!==top;o=o.parent)ch.push(o);for(i=ch.length-1;i>=0;i--)q.multiply(ch[i].quaternion);return q}
function buildJan(col,hat,num,bio){
  var root=new THREE.Group(),bob=new THREE.Group();root.add(bob);
  var sh=new THREE.Mesh(new THREE.CircleGeometry(.5,12),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.3,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=.03;root.add(sh);
  var mg=SkeletonUtils.clone(JAN.scene);mg.scale.setScalar(1.12);bob.add(mg);
  var hairI=(bio|0)%8%HAIRC.length,skinI=((bio|0)>>3)%SKINC.length,first=null;
  mg.traverse(function(o){if(!o.isSkinnedMesh)return;var m=o.material,nm=m.name||"",map=m.map;
    if(map){map.magFilter=THREE.NearestFilter;map.minFilter=THREE.NearestFilter;map.generateMipmaps=false;map.needsUpdate=true}
    var n=new THREE.MeshLambertMaterial({map:map,side:m.side});
    if(nm.indexOf("Coverall")>=0)n.map=janTex(col%BODY.length);
    else if(nm.indexOf("Skin")>=0){n.color.setHex(SKINC[skinI]);n.emissive.setHex(0x2a1c14)}
    else if(nm.indexOf("Hair")>=0||nm.indexOf("Brows")>=0){n.color.setHex(HAIRC[hairI]);n.alphaTest=.4;if(nm.indexOf("Hair")>=0&&HATCOVER.indexOf(hat|0)>=0)o.visible=false}
    if(m.transparent)n.alphaTest=.4;
    o.material=n;o.castShadow=true;o.frustumCulled=false;if(!first)first=o});
  var B={},rest={};mg.traverse(function(o){if(o.isBone){var k=o.name.replace(/^mixamorig:?/,"");B[k]=o}});
  Object.keys(B).forEach(function(k){rest[k]=relQ(B[k],mg)});
  var rdir={};mg.updateMatrixWorld(true);
  function pw(k){var v=new THREE.Vector3();B[k].getWorldPosition(v);return mg.worldToLocal(v)}
  [["LeftArm","LeftForeArm"],["LeftForeArm","LeftHand"],["RightArm","RightForeArm"],["RightForeArm","RightHand"]].forEach(function(a){rdir[a[0]]=pw(a[1]).sub(pw(a[0])).normalize()});
  var legL=new THREE.Group(),legR=new THREE.Group(),shinL=new THREE.Group(),shinR=new THREE.Group(),armL=new THREE.Group(),armR=new THREE.Group(),head=new THREE.Group();
  var stumps=new THREE.Group();[-1,1].forEach(function(sd){var m=new THREE.Mesh(new THREE.SphereGeometry(.12,8,6),L(0x6a1010));m.position.set(sd*.12,1.0,0);stumps.add(m)});stumps.visible=false;bob.add(stumps);
  var w={hipH:pw("Hips").y*1.12,root:root,bob:bob,legL:legL,legR:legR,shinL:shinL,shinR:shinR,stumps:stumps,armL:armL,armR:armR,head:head,shadow:sh,prop:null,jan:true,_fr:-1};
  var qa=new THREE.Quaternion(),qb=new THREE.Quaternion(),qc=new THREE.Quaternion(),ex=new THREE.Euler(),ax=new THREE.Vector3(1,0,0),az=new THREE.Vector3(0,0,1),tmp=new THREE.Vector3();
  function Q(pr,out){ex.set(pr.rotation.x,pr.rotation.y,pr.rotation.z,"XYZ");return out.setFromEuler(ex)}
  function setB(k,D){var b=B[k];if(!b)return;var P=relQ(b.parent,mg).invert();b.quaternion.copy(P).multiply(D).multiply(rest[k])}
  function limb(side,leg,shin,arm,fore){ /* side: 'Right' = old left (-x) */
    var hip=Q(leg,new THREE.Quaternion());setB(side+"UpLeg",hip);
    var kn=Q(shin,new THREE.Quaternion()).multiply(hip);setB(side+"Leg",kn);
    setB(side+"Foot",new THREE.Quaternion());
    var vis=leg.visible?1:.001;B[side+"UpLeg"].scale.setScalar(vis)}
  var V3=THREE.Vector3;
  function poseT(kind,sd,e){
    if(kind==="cross")return[new V3(.12*sd,-.95,.28),new V3(-.9*sd,sd>0?.28:.18,.4)];
    if(kind==="lap")return[new V3(.1*sd,-.95,.25),new V3(-.35*sd,-.3,.9)];
    if(kind==="smoke"){if(sd<0)return[new V3(-.1,-.95,.25),new V3(.95,.1,.35)];
      return[new V3(.15+.3*e,-.85+.5*e,.4+.4*e),new V3(-.3-.15*e,-.25+1.1*e,.9-.55*e)]}
    return null}
  var alen={};["Right","Left"].forEach(function(sd){alen[sd]=[pw(sd+"ForeArm").distanceTo(pw(sd+"Arm")),pw(sd+"Hand").distanceTo(pw(sd+"ForeArm"))]});
  function mp(k){var v=new THREE.Vector3();B[k].getWorldPosition(v);return mg.worldToLocal(v)}
  /* two-bone IK in model space: directions for upper arm and forearm so the wrist lands on P */
  function ik(side,P,pole){
    var S=mp(side+"Arm"),l1=alen[side][0],l2=alen[side][1],d=P.clone().sub(S),dist=clamp(d.length(),.05,(l1+l2)*.995);d.normalize();
    var ca=clamp((l1*l1+dist*dist-l2*l2)/(2*l1*dist),-1,1),hgt=l1*Math.sqrt(1-ca*ca),pp=pole.clone().addScaledVector(d,-pole.dot(d)).normalize();
    var E=S.clone().addScaledVector(d,l1*ca).addScaledVector(pp,hgt);
    return[E.clone().sub(S).normalize(),S.clone().addScaledVector(d,dist).sub(E).normalize()]}
  /* The arm bones and the visible arm mesh disagree in this model (its bind pose is not its rest pose),
     so the seated poses aim the *mesh*: vertex groups give where the hand, fingers and face really are,
     and the IK target is shifted by the measured mesh-vs-bone wrist offset. */
  var skin=null,VG={};
  mg.traverse(function(o){if(o.isSkinnedMesh&&/Body/.test(o.name))skin=o});
  if(skin){var sI=skin.geometry.attributes.skinIndex,sW=skin.geometry.attributes.skinWeight,bl=skin.skeleton.bones;
    [["LW",["LeftHand"]],["RW",["RightHand"]],["LG",["LeftHandIndex2","LeftHandMiddle2"]],["LI",["LeftHandIndex1"]],["LP",["LeftHandPinky1","LeftHandRing1"]],["HD",["Head"]]].forEach(function(g){
      var ids=g[1].map(function(k){return bl.indexOf(B[k])}),out=[];
      for(var vi=0;vi<sI.count;vi++){var wt=0;for(var c=0;c<4;c++)if(ids.indexOf(sI.getComponent(vi,c))>=0)wt+=sW.getComponent(vi,c);if(wt>.5)out.push(vi)}
      if(g[0]==="HD")out=out.filter(function(v,k){return k%12===0});VG[g[0]]=out})}
  var _vp=new THREE.Vector3();
  function meshPt(k){var l=VG[k],acc=new THREE.Vector3();if(!l||!l.length)return null;
    for(var n=0;n<l.length;n++){skin.getVertexPosition(l[n],_vp);skin.localToWorld(_vp);acc.add(mg.worldToLocal(_vp))}return acc.multiplyScalar(1/l.length)}
  var corr={Right:new THREE.Vector3(),Left:new THREE.Vector3()},gripOff=new THREE.Vector3(0,.05,.1),headC=null;
  function ikTargets(){
    var pz=w.pose;w._ik=null;if(!pz||pz.m<.001||(pz.kind!=="smoke"&&pz.kind!=="lap"))return;
    var kR=mp("RightLeg"),kL=mp("LeftLeg"),out={};
    /* right hand rests on top of the right knee; the left one too unless it is busy with the cigarette */
    out.Right=ik("Right",kR.clone().add(new V3(-.05,.09,-.06)).sub(corr.Right),new V3(-1,-.4,-.5));
    var restL=kL.clone().add(new V3(.05,.09,-.07)),e=pz.e||0,tgt=restL;
    if(pz.kind==="smoke"&&headC){var mouth=headC.clone().add(new V3(0,-.11,.13));tgt=restL.clone().lerp(mouth.sub(gripOff),e)}
    out.Left=ik("Left",tgt.sub(corr.Left),new V3(.8,-1,-.3));
    w._ik=out}
  function measure(){
    if(!skin||!w.pose||w.pose.m<.001)return;
    ["Right","Left"].forEach(function(sd){var mw=meshPt(sd==="Right"?"RW":"LW");if(mw)corr[sd].lerp(mw.sub(mp(sd+"Hand")),.35)});
    var lw=meshPt("LW"),lg=meshPt("LG");if(lw&&lg)gripOff.lerp(lg.sub(lw),.35);
    if(w.pose.kind==="smoke"){var hc=meshPt("HD");if(hc)headC=headC?headC.lerp(hc,.5):hc}}
  function arm(sideName,pr,hang,sd){
    var Dp=Q(pr,new THREE.Quaternion()).multiply(qa.setFromAxisAngle(az,hang)).clone(),Df=qb.setFromAxisAngle(ax,-.3).clone().multiply(Dp),pz=w.pose,m=pz?pz.m:0;
    if(m>0.001){var T=w._ik?w._ik[sideName]:poseT(pz.kind,sd,pz.e||0);
      if(T){Dp.slerp(new THREE.Quaternion().setFromUnitVectors(rdir[sideName+"Arm"],T[0].normalize()),m);Df.slerp(new THREE.Quaternion().setFromUnitVectors(rdir[sideName+"ForeArm"],T[1].normalize()),m)}}
    setB(sideName+"Arm",Dp);setB(sideName+"ForeArm",Df)}
  function sync(){
    limb("Right",legL,shinL);limb("Left",legR,shinR);
    B.Hips.updateMatrixWorld(true);ikTargets();
    arm("Right",armL,.72,-1);arm("Left",armR,-.72,1);
    setB("Head",qc.setFromAxisAngle(ax,.15+(w.pose?w.pose.m*.22:0)).clone());
    B.Hips.updateMatrixWorld(true);
    var hq=relQ(B.Head,mg),hp=new THREE.Vector3().setFromMatrixPosition(B.Head.matrixWorld);bob.worldToLocal(hp);
    if(w.hat){w.hat.position.copy(hp).add(new THREE.Vector3(0,.12,.01).applyQuaternion(hq));w.hat.quaternion.copy(hq)}
    measure();
    if(w.cig&&skin){
      /* pinched between the (visible) index and middle fingers, lying across the knuckles, lit end out past the index */
      var g=meshPt("LG"),li=meshPt("LI"),lp=meshPt("LP");
      if(g&&li&&lp){var tw=function(v){return root.worldToLocal(mg.localToWorld(v))};g=tw(g);var dir=tw(li).sub(tw(lp)).normalize();
        w.cig.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),dir);w.cig.position.copy(g).addScaledVector(dir,.045)}}}
  w.sync=sync;
  if(first)first.onBeforeRender=function(r){var f=r.info.render.frame;if(w._fr===f)return;w._fr=f;sync()};
  w.attachCig=function(c){root.add(c);w.cig=c};
  if(num){var np=new THREE.Mesh(new THREE.PlaneGeometry(.3,.2),new THREE.MeshBasicMaterial({map:numTex(num),transparent:true,alphaTest:.3,color:0xb8b098}));np.position.set(0,1.3,-.17);np.rotation.y=Math.PI;bob.add(np)}
  var hd=buildHat(hat);hd.scale.setScalar(.4);bob.add(hd);w.hat=hd;w.prop=hd.userData.prop||null;
  sync();
  return w}
export function buildWorker(col,hat,num,bio){if(JAN)return buildJan(col,hat,num,bio);return buildWorkerProc(col,hat,num)}
function buildWorkerProc(col,hat,num){
  var root=new THREE.Group(),bob=new THREE.Group();root.add(bob);
  var cc=parseInt(BODY[col%BODY.length].slice(1),16),cr=((cc>>16)&255)*.8,cg=((cc>>8)&255)*.8,cb=(cc&255)*.8;
  var body=LS((cr<<16)|(cg<<8)|cb),dark=LS(0x24201c),skin=LS(0xb89c82),boot=LS(0x0b0907),shirt=LS(0x1a1714),hair=LS(0x15110e);
  function sph(r,mat,x,y,z,par,sx,sy,sz){var m=new THREE.Mesh(new THREE.SphereGeometry(r,12,9),mat);m.position.set(x,y,z);m.scale.set(sx||1,sy||1,sz||1);m.castShadow=true;par.add(m);return m}
  function cap(r,len,mat,x,y,z,par,sx,sz){var m=new THREE.Mesh(new THREE.CapsuleGeometry(r,len,4,10),mat);m.position.set(x,y,z);m.scale.set(sx||1,1,sz||1);m.castShadow=true;par.add(m);return m}
  var sh=new THREE.Mesh(new THREE.CircleGeometry(.5,12),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.3,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=.03;root.add(sh);
  function leg(x){var lg=new THREE.Group();lg.position.set(x,.62,0);cap(.1,.2,dark,0,-.17,0,lg);sph(.1,dark,0,-.32,.01,lg);
    var sn=new THREE.Group();sn.position.set(0,-.32,0);cap(.085,.2,dark,0,-.15,0,sn);
    var bt=cap(.11,.14,boot,0,-.28,.08,sn,1,1.1);bt.rotation.x=Math.PI/2;sph(.1,boot,0,-.27,-.03,sn,1,1.1,1);bx(.2,.04,.4,LS(0x2a2620),0,-.37,.07,sn);lg.add(sn);bob.add(lg);return{lg:lg,sn:sn}}
  var LL=leg(-.15),LR=leg(.15);
  var stumps=new THREE.Group();sph(.11,L(0x6a1010),-.15,.56,0,stumps);sph(.11,L(0x6a1010),.15,.56,0,stumps);stumps.visible=false;bob.add(stumps);
  /* jacket: tapered torso, shirt panel, belt, shoulders */
  var tor=new THREE.Mesh(new THREE.CylinderGeometry(.31,.26,.76,12),body);tor.position.set(0,1.0,0);tor.scale.set(1,1,.68);tor.castShadow=true;bob.add(tor);
  var pan=new THREE.Mesh(new THREE.CylinderGeometry(.1,.07,.66,8,1,false,-1,2),shirt);pan.position.set(0,1.0,.17);pan.scale.set(1,1,.5);bob.add(pan);
  var belt=new THREE.Mesh(new THREE.CylinderGeometry(.27,.27,.07,12),LS(0x15120f));belt.position.set(0,.65,0);belt.scale.set(1,1,.7);bob.add(belt);bx(.1,.08,.04,L(0x8a8478),0,.65,.19,bob);
  sph(.15,body,-.3,1.32,0,bob,1,.9,1);sph(.15,body,.3,1.32,0,bob,1,.9,1);
  if(num){var np=new THREE.Mesh(new THREE.PlaneGeometry(.34,.24),new THREE.MeshBasicMaterial({map:numTex(num),transparent:true,alphaTest:.3,color:0xb8b098}));np.position.set(0,1.05,-.2);np.rotation.y=Math.PI;bob.add(np)}
  var armL=new THREE.Group(),armR=new THREE.Group();armL.position.set(-.4,1.3,0);armR.position.set(.4,1.3,0);
  [armL,armR].forEach(function(a){cap(.085,.42,body,0,-.3,0,a);sph(.085,skin,0,-.7,.01,a,1,1.15,1)});bob.add(armL,armR);
  /* neck, chain, hunched head with a shadowed face */
  var nk=new THREE.Mesh(new THREE.CylinderGeometry(.09,.11,.16,8),skin);nk.position.set(0,1.42,.02);bob.add(nk);
  var ch=new THREE.Mesh(new THREE.TorusGeometry(.17,.016,6,16),L(0x9aa0a4));ch.rotation.x=Math.PI/2-.35;ch.position.set(0,1.36,.08);bob.add(ch);
  var head=new THREE.Mesh(new THREE.SphereGeometry(.27,14,10),skin);head.position.set(0,1.62,.05);head.scale.set(.92,1.1,1);head.castShadow=true;head.rotation.x=.2;bob.add(head);
  var cp=new THREE.Mesh(new THREE.SphereGeometry(.275,14,8,0,6.2832,0,1.25),hair);cp.position.set(0,1.64,.04);cp.scale.set(.93,1.08,1.01);bob.add(cp);
  sph(.2,LS(0x0c0a08),0,1.64,.12,bob,1.05,.34,.8);
  sph(.03,B(0xd8d2c0),-.1,1.64,.31,bob);sph(.03,B(0xd8d2c0),.1,1.64,.31,bob);
  sph(.19,LS(0x1b1612),0,1.5,.1,bob,1,.62,.95);
  sph(.028,skin,0,1.57,.3,bob,1,1.4,1);
  var hd=buildHat(hat);hd.position.set(0,1.88,.05);hd.rotation.x=.12;bob.add(hd);
  outline(bob);
  return{root:root,bob:bob,legL:LL.lg,legR:LR.lg,shinL:LL.sn,shinR:LR.sn,stumps:stumps,armL:armL,armR:armR,head:head,shadow:sh,prop:hd.userData.prop||null};
}
/* walk, run, idle, jump and crawl */
export function animWorker(gm,p,w,z,dt){
  var A,ph=p.walk,st=p.stage|0,k=Math.min(1,dt*12);
  p.amp+=((p.mv?1:0)-p.amp)*Math.min(1,dt*10);p.mv=false;A=p.amp;
  var step=Math.floor(ph/Math.PI);
  if(st>=1){
    w.legL.visible=w.legR.visible=false;w.stumps.visible=true;
    var cs=Math.sin(ph*.6);
    w.bob.rotation.x+=(1.22-w.bob.rotation.x)*k;w.bob.position.z+=(-.78-w.bob.position.z)*k;
    w.bob.position.y=.3+Math.abs(Math.cos(ph*.6))*.05*A;w.bob.rotation.z=cs*.09*A;w.bob.rotation.y=-cs*.1*A;
    w.armL.rotation.x=-2.75+cs*.75*(.3+A);w.armR.rotation.x=-2.75-cs*.75*(.3+A);w.armL.rotation.z=.1;w.armR.rotation.z=-.1;
    w.head.position.y=1.62+Math.sin(gm.anim*2.2)*.01;
    if(A>.4&&step!==p.lastStep){p.lastStep=step;stepSfx(gm,p,true);gm.decals.push({k:"blood",r:.32,x:p.x,y:p.y})}
    return;
  }
  w.legL.visible=w.legR.visible=true;w.stumps.visible=false;
  w.bob.position.z+=(0-w.bob.position.z)*k;
  if(z>.05){
    w.legL.rotation.x=-.55;w.legR.rotation.x=.25;w.shinL.rotation.x=.9;w.shinR.rotation.x=.4;
    w.armL.rotation.x=-2.5;w.armR.rotation.x=-2.5;w.armL.rotation.z=.3;w.armR.rotation.z=-.3;
    w.bob.rotation.x+=(-.12-w.bob.rotation.x)*k;w.bob.position.y=0;w.bob.rotation.y=0;w.bob.rotation.z=0;
  }else{
    var s=Math.sin(ph)*.95*A,c=Math.cos(ph);
    w.legL.rotation.x=s;w.legR.rotation.x=-s;
    w.shinL.rotation.x=Math.max(0,-c)*1.15*A;w.shinR.rotation.x=Math.max(0,c)*1.15*A;
    var bs=Math.sin(gm.anim*2.2+p.id)*.05*(1-A);
    w.armL.rotation.x=-s*1.1+bs;w.armR.rotation.x=s*1.1-bs;w.armL.rotation.z=.07+A*.1;w.armR.rotation.z=-.07-A*.1;
    w.bob.rotation.x+=(.13*A+.1*(1-A)-w.bob.rotation.x)*k;
    w.bob.rotation.y=-Math.sin(ph)*.16*A;w.bob.rotation.z=Math.sin(ph)*.05*A;
    w.bob.position.y=Math.abs(c)*.1*A;
    w.bob.scale.y=1+Math.sin(gm.anim*2.2+p.id)*.014*(1-A)+(Math.abs(c)<.2?-.03*A:0);
    w.head.position.y=1.62+Math.abs(c)*.03*A;
    if(A>.55&&step!==p.lastStep){p.lastStep=step;stepSfx(gm,p,false);
      for(var i=0;i<2;i++)gm.parts.push({k:"spark",c:gm.dustCol||0x8a8070,s:2.4,x:p.x+(Math.random()-.5)*10,y:p.y+4,z:2,vx:(Math.random()-.5)*50,vy:(Math.random()-.5)*30,vz:55,life:.4,max:.4,r:0,vr:0})}
  }
}
