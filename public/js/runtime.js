/* ================= game runtime ================= */
import {W,H} from "./constants.js";
import {$} from "./helpers.js";
import {ac,tone,noise,MU,musicApply,musicMode,engineKill,SFX} from "./sound.js";
import {st,S} from "./state.js";
import {toast} from "./net.js";
import {stopBG} from "./menubg.js";
import {R3,initGL} from "./gl.js";
import {makeGame} from "./game.js";
export var cv=$("cv"),ctx=cv.getContext("2d");
export var keys={},touch={x:0,y:0,act:false},rafId=0;
export function leaveGame(){engineKill();if(R3&&R3.camera.parent){R3.camera.parent.remove(R3.camera);while(R3.camera.children.length)R3.camera.remove(R3.camera.children[0])}
  try{if(document.pointerLockElement&&document.exitPointerLock)document.exitPointerLock()}catch(e){}
  if(st.G){st.G.dead=true;try{st.G.scene.traverse(function(o){if(o.geometry)o.geometry.dispose()})}catch(e){}st.G=null}cancelAnimationFrame(rafId);document.removeEventListener("keydown",onKey);document.removeEventListener("keyup",onKeyUp)}

SFX.gulp=function(){noise(.1,.08,900,"bandpass",1.2,500);tone(150+Math.random()*50,.09,"sine",.04,90)};
SFX.glass=function(){noise(.5,.2,6500,"highpass");noise(.15,.14,300,"lowpass");tone(2400,.2,"triangle",.03,1300)};
SFX.ping=function(){tone(1100,.6,"sine",.03,500);tone(550,.5,"sine",.018,300)};
export var CAPTION={
  shower:["{n} should have picked a different shower.","{n} got a very final rinse.","{n} will not need a towel."],
  squish:["{n} was pressed into a nice flat shape.","{n} is now a floor tile.","{n} got laminated.","{n} has been compacted."],
  shred:["{n} was processed.","{n} went in the shredder, no returns.","{n} is now confetti."],
  laser:["{n} met the spinny thing.","{n} was sliced for lunch.","{n} got a fresh haircut. All of it."],
  boom:["{n} popped for the team.","{n} held the barrel too long.","{n} became a light show."],
  recycled:["{n} did not meet quota.","{n} was recycled.","{n} goes back in the bin."],
  shot:["{n} was shot. Rude.","{n} caught one on the lunch break.","{n} is a cautionary tale now."],
  late:["{n} was too slow. The door said no.","{n} missed last call."],
  maim:["{n} left their legs behind.","{n} is a crawler now.","{n} is on hands and... hands.","{n} is two feet shorter."],
  mow:["{n} was mulched by the tractor.","{n} met the shredder.","{n} became lawn."],
  mine:["{n} found a mine the hard way.","{n} stepped on the wrong square.","{n} was blown to bits."],
  bottle:["{n} won the chug. Everyone hit them with a bottle.","{n} won and was thanked with glass.","{n} is the champion. Was."],
  dark:["{n} was taken by something in the dark.","{n} stood in the wrong shadow.","{n} went to check the fuse box.","Something in the dark ate {n}."],
  quit:["{n} clocked out early."]
};

export function startMini(m){
  leaveGame();stopBG();musicMode("game");
  S.view="game";
  $("app").textContent="";$("stage").classList.remove("hide");$("mute").classList.remove("hide");$("mute").textContent=st.muted?"Sound off":"Sound on";
  document.body.style.overflow="hidden";
  var isTouch="ontouchstart" in window||navigator.maxTouchPoints>0;
  $("stick").classList.toggle("hide",!isTouch);$("tact").classList.toggle("hide",!isTouch||m.g==="press"||m.g==="barrel"||m.g==="sort"||m.g==="mines");
  S.offset=m.now?S.offset:S.offset;
  try{document.fonts.load("20px 'Black Ops One'");document.fonts.load("700 20px 'Barlow Condensed'")}catch(e){}
  try{initGL()}catch(e){toast("This browser can't run WebGL.");return}
  st.G=makeGame(m);
  document.addEventListener("keydown",onKey);document.addEventListener("keyup",onKeyUp);
  var last=performance.now();
  (function loop(nowT){
    if(!st.G||st.G.dead)return;
    var dt=Math.min(0.05,(nowT-last)/1000);last=nowT;
    st.G.update(dt);st.G.draw();rafId=requestAnimationFrame(loop);
  })(last);
}
function onKey(e){
  var k=e.key.length===1?e.key.toLowerCase():e.key;
  if(k===" "||k.indexOf("Arrow")===0)e.preventDefault();
  if(e.repeat)return;
  keys[k]=true;
  if(st.G&&st.G.briefing){if(k===" "||k==="Enter")st.G.readyUp();return}
  if(st.G){
    if(k===" ")st.G.action();
    var si={a:0,j:0,"1":0,z:0,s:1,k:1,"2":1,x:1,d:2,l:2,"3":2,c:2}[k];
    if(si!=null&&st.G.g==="sort")st.G.sortPress(si);
  }
  if(k==="m")toggleMute();
}
function onKeyUp(e){var k=e.key.length===1?e.key.toLowerCase():e.key;keys[k]=false}
function toggleMute(){st.muted=!st.muted;try{localStorage.setItem("mp-muted",st.muted?"1":"0")}catch(e){}$("mute").textContent=st.muted?"Sound off":"Sound on";if(MU.audio)MU.audio.muted=st.muted;if(st.muted)engineKill();musicApply()}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("button");if(b&&b.id!=="mute")SFX.ui()},true);
document.addEventListener("mouseover",function(e){var b=e.target.closest&&e.target.closest(".mi,.boxbtn,.tile");if(b&&b!==window.__lh){window.__lh=b;SFX.hover()}});
window.addEventListener("pointerdown",function(){ac()});window.addEventListener("keydown",function(){ac()});
$("mute").addEventListener("click",function(){toggleMute();this.blur()});
window.addEventListener("blur",function(){keys={}});

/* touch controls */
(function(){
  var st=$("stick"),knob=st.firstElementChild,id=null;
  function mv(e){var r=st.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),d=Math.hypot(dx,dy)||1,m=Math.min(1,d/50);
    touch.x=dx/d*m;touch.y=dy/d*m;knob.style.transform="translate("+touch.x*40+"px,"+touch.y*40+"px)"}
  st.addEventListener("pointerdown",function(e){id=e.pointerId;st.setPointerCapture(id);mv(e)});
  st.addEventListener("pointermove",function(e){if(e.pointerId===id)mv(e)});
  function up(e){if(e.pointerId===id){id=null;touch.x=touch.y=0;knob.style.transform=""}}
  st.addEventListener("pointerup",up);st.addEventListener("pointercancel",up);
  $("tact").addEventListener("pointerdown",function(e){e.preventDefault();if(st.G&&st.G.briefing)st.G.readyUp();else if(st.G)st.G.action()});
  cv.addEventListener("pointermove",function(e){if(st.G&&st.G.M&&st.G.M.pmove)st.G.M.pmove(e)});
  cv.addEventListener("pointerup",function(e){if(st.G&&st.G.M&&st.G.M.pup)st.G.M.pup(e)});
  cv.addEventListener("contextmenu",function(e){e.preventDefault()});
  cv.addEventListener("pointerdown",function(e){
    if(st.G&&st.G.briefing){var rb=cv.getBoundingClientRect(),bx_=(e.clientX-rb.left)*W/rb.width,by_=(e.clientY-rb.top)*H/rb.height;
      if(bx_>=540&&bx_<=896&&by_>=376&&by_<=458)st.G.readyUp();return}
    if(st.G&&st.G.M&&st.G.M.pdown){st.G.M.pdown(e);return}
    if(!st.G||st.G.g!=="sort")return;
    var r=cv.getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height;
    st.G.sortTap(x,y);
  });
})();
