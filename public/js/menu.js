/* ================= menu views ================= */
import * as THREE from "three";
import {BODY,NHAT} from "./constants.js";
import {$,h} from "./helpers.js";
import {ac,musicMode,SFX} from "./sound.js";
import {st,S,HATN,COLN,ACH,SAVE,saveNow,hatOpen,colOpen,award,takeUnlocks,bump} from "./state.js";
import {tx,toast} from "./net.js";
import {hatDraw,avatar} from "./draw2d.js";
import {startBG,stopBG} from "./menubg.js";
import {leaveGame} from "./runtime.js";
import {HAIRC,SKINC,HAIRN,SKINN,buildWorker,animWorker} from "./workers3d.js";
function brand(small){return h("div",{class:"brand"+(small?" small":"")},h("div",{class:"mt",text:"Death"}),h("div",{class:"mt",text:"Party"}),h("div",{class:"msub",text:"A multiplayer mini-game massacre"}))}
export function render(){
  var app=$("app");app.textContent="";
  $("stage").classList.add("hide");$("mute").classList.add("hide");$("stick").classList.add("hide");$("tact").classList.add("hide");
  document.body.style.overflow="";
  if(S.view==="home"&&!S.seen&&/^[A-Za-z]{4}$/.test((location.hash||"").replace("#","")))S.view="intake";
  S.seen=true;
  var f={home:vHome,intake:vIntake,lobby:vLobby,final:vFinal,wait:vWait,custom:vCustom}[S.view]||vHome;
  document.body.classList.toggle("custom",S.view==="custom");
  if(S.view!=="custom")stopPreview();
  if(S.view==="custom"){app.appendChild(f());stopBG()}
  else{app.appendChild(h("div",{class:"col"},brand(S.view!=="home"),f()));startBG()}musicMode("menu");
}
function vHome(){
  if(SAVE.pend.length){var nu=takeUnlocks();setTimeout(function(){toast("UNLOCKED: "+nu.map(function(u){return u.reward}).join(", ")+" - see Customize");SFX.achv()},600)}
  var info=h("div",{class:"minfo",text:"Open a room, or join your friends."}),panel=h("div",{class:"hide"});
  function item(label,hint,fn,cls){return h("button",{class:"mi"+(cls||""),type:"button",text:label,onmouseenter:function(){info.textContent=hint},onfocus:function(){info.textContent=hint},onclick:fn})}
  function show(nodes){panel.textContent="";nodes.forEach(function(n){panel.appendChild(n)});panel.className="mpanel"}
  var how=function(){show([
    h("p",{},h("b",{text:"GOAL  "}),"Outlast everyone. Points = players you outlasted."),
    h("p",{},h("b",{text:"GAMES  "}),"Press Panic, Shredder Belt, Spin Cycle, Hot Barrel, Sniper Alley, Dead Ground, Chug Off, Sort-O-Matic."),
    h("p",{},h("b",{text:"MOVE  "}),"WASD or arrows. SPACE to act. Mouse for the sniper."),
    h("p",{},h("b",{text:"2-5 PLAYERS  "}),"Share the room code.")])};
  var cr=function(){show([h("p",{text:"Death Party. Made with Claude Code."}),h("p",{text:"Inspired by a certain gloomy indie party game. Go play that one too."})])};
  return h("div",{},
    h("div",{class:"menu"},
      item("Start","Open a room, or join your friends.",function(){S.view="intake";render()}),
      item("Customize","Name, hat and colour ("+Object.keys(SAVE.got).length+"/"+ACH.length+" unlocked).",function(){S.view="custom";render()}),
      item("How to play","Eight ways to die.",how),
      item("Credits","Who is responsible.",cr)),
    h("div",{style:"margin-top:26px"},info),h("div",{style:"margin-top:14px"},panel));
}
var PV=null;
function stopPreview(){if(!PV)return;cancelAnimationFrame(PV.raf);try{PV.r.dispose();PV.r.forceContextLoss()}catch(e){}PV=null}
function startPreview(){
  if(PV)return PV.cv;
  var cv=document.createElement("canvas"),r;
  try{r=new THREE.WebGLRenderer({canvas:cv,antialias:false})}catch(e){return cv}
  r.setPixelRatio(1);r.setSize(420,420,false);r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.1;r.setClearColor(0x040605);
  var sc=new THREE.Scene();sc.fog=new THREE.Fog(0x040605,4,9);
  sc.add(new THREE.AmbientLight(0x7a8a7e,.9));
  var key=new THREE.DirectionalLight(0xffe8cc,2.4);key.position.set(-1.5,3,5);sc.add(key);
  var rim=new THREE.PointLight(0x7affb0,40,12,2);rim.position.set(2,2.4,-1.6);sc.add(rim);
  var cam=new THREE.PerspectiveCamera(30,1,.1,30);cam.position.set(0,1.2,4.7);cam.lookAt(0,0.98,0);
  var fk={anim:0,parts:[],decals:[],dustCol:0},pp={walk:0,amp:0,mv:false,stage:0,id:0,x:0,y:0,lastStep:0};
  PV={cv:cv,r:r,sc:sc,cam:cam,w:null,key:"",raf:0,t:0,last:0};
  function loop(now){
    if(!PV)return;PV.raf=requestAnimationFrame(loop);
    var dt=Math.min(.05,(now-PV.last)/1000);PV.last=now;PV.t+=dt;
    var k=S.hat+","+S.col+","+S.bio;
    if(PV.key!==k){if(PV.w){sc.remove(PV.w.root);PV.w.root.traverse(function(o){if(o.geometry)o.geometry.dispose()})}PV.w=buildWorker(S.col,S.hat,0,S.bio);sc.add(PV.w.root);PV.key=k;PV.bump=1}
    PV.bump=Math.max(0,PV.bump-dt*3);
    fk.anim=PV.t;animWorker(fk,pp,PV.w,0,dt);
    PV.w.root.rotation.y=Math.sin(PV.t*.45)*.55+PV.bump*.8;PV.w.root.position.y=-.02;
    r.render(sc,cam)}
  PV.raf=requestAnimationFrame(loop);
  return cv}
function hatIcon(cv,k){var c=cv.getContext("2d");cv.width=120;cv.height=120;c.clearRect(0,0,120,120);c.save();c.translate(60,84);c.scale(3.6,3.6);try{hatDraw(c,k,0,0,0)}catch(e){}c.restore()}
function vCustom(){
  var rd=h("div",{class:"rdout"}),msg="";
  function refresh(){
    var un=ACH.filter(function(a){return SAVE.got[a.id]}).length;
    rd.textContent="";
    [["DP_NAME",S.name||"-"],["DP_HAT",HATN[S.hat].toUpperCase()],["DP_COLOUR",COLN[S.col].toUpperCase()],["DP_HAIR",HAIRN[S.bio%8].toUpperCase()+" / "+SKINN[(S.bio>>3)%4].toUpperCase()],["DP_UNLOCKS",un?String(un):"--"]].forEach(function(r){rd.appendChild(h("div",{},h("span",{text:r[0]+": "}),h("span",{class:"v",text:r[1]})))});
    if(msg)rd.appendChild(h("div",{class:"warn",text:msg}))}
  function sel(){
    Array.prototype.forEach.call(hats.children,function(t,i){t.classList.toggle("sel",i===S.hat)});
    Array.prototype.forEach.call(cols.children,function(t,i){t.classList.toggle("sel",i===S.col)});
    Array.prototype.forEach.call(hairs.children,function(t,i){t.classList.toggle("sel",i===S.bio%8)});Array.prototype.forEach.call(skins.children,function(t,i){t.classList.toggle("sel",i===(S.bio>>3)%4)});refresh()}
  function pickHat(k){if(!hatOpen(k)){msg="LOCKED. KEEP PLAYING.";refresh();SFX.bad();return}msg="";S.hat=SAVE.hat=k;saveNow();sel()}
  function pickCol(k){if(!colOpen(k)){msg="LOCKED. KEEP PLAYING.";refresh();SFX.bad();return}msg="";S.col=SAVE.col=k;saveNow();sel()}
  var hats=h("div",{class:"cgrid"}),cols=h("div",{class:"cstrip"}),hairs=h("div",{class:"cstrip tight"}),skins=h("div",{class:"cstrip tight"}),i;
  for(i=0;i<NHAT;i++)(function(k){var ok=hatOpen(k),cv=h("canvas"),t=h("button",{class:"ctile"+(ok?"":" lock"),type:"button",title:ok?HATN[k]:"Locked",onclick:function(){pickHat(k)}},cv);
    if(ok)hatIcon(cv,k);else{cv.width=cv.height=120;var c=cv.getContext("2d");c.strokeStyle="#4a4d48";c.lineWidth=7;c.strokeRect(38,58,44,34);c.beginPath();c.arc(60,58,15,Math.PI,0);c.stroke()}
    hats.appendChild(t)})(i);
  for(i=0;i<BODY.length;i++)(function(k){var ok=colOpen(k);cols.appendChild(h("button",{class:"csw"+(ok?"":" lock"),type:"button",title:ok?COLN[k]:"Locked",style:ok?"background:"+BODY[k]:"",onclick:function(){pickCol(k)}}))})(i);
  function setBio(hi,si){S.bio=SAVE.bio=si*8+hi;saveNow();sel()}
  HAIRC.forEach(function(c,k){hairs.appendChild(h("button",{class:"csw",type:"button",title:HAIRN[k]+" hair",style:"background:#"+("000000"+c.toString(16)).slice(-6),onclick:function(){setBio(k,(S.bio>>3)%4)}}))});
  SKINC.forEach(function(c,k){skins.appendChild(h("button",{class:"csw",type:"button",title:SKINN[k]+" skin",style:"background:#"+("000000"+(k?c:0xe0bfa0).toString(16)).slice(-6),onclick:function(){setBio(S.bio%8,k)}}))});
  var name=h("input",{class:"cname",maxlength:14,value:S.name,placeholder:"NAME",spellcheck:false,"aria-label":"Name"});
  name.addEventListener("input",function(){var v=name.value.trim();S.name=v;if(v){try{localStorage.setItem("mp-name",v)}catch(e){}}refresh()});
  var reroll=h("button",{class:"cbtn",type:"button",title:"Random look","aria-label":"Random look",onclick:function(){var hs=[],cs=[],j;for(j=0;j<NHAT;j++)if(hatOpen(j))hs.push(j);for(j=0;j<BODY.length;j++)if(colOpen(j))cs.push(j);S.hat=SAVE.hat=hs[Math.floor(Math.random()*hs.length)];S.col=SAVE.col=cs[Math.floor(Math.random()*cs.length)];S.bio=SAVE.bio=Math.floor(Math.random()*6)+8*Math.floor(Math.random()*4);msg="";saveNow();sel()}},
    h("span",{html:'<svg viewBox="0 0 48 48" width="34" height="34" fill="none" stroke="currentColor" stroke-width="5"><path d="M38 24a14 14 0 1 1-5-10.7"/><path d="M34 5v10H24" stroke-linejoin="miter"/></svg>'}));
  var ok=h("button",{class:"cbtn",type:"button",title:"Done","aria-label":"Done",onclick:function(){var v=name.value.trim();if(v)S.name=v;S.view="home";render()}},
    h("span",{html:'<svg viewBox="0 0 48 48" width="34" height="34" fill="none" stroke="currentColor" stroke-width="5.5"><path d="M10 25l9 9 19-21"/></svg>'}));
  var rec=ACH.filter(function(a){return SAVE.got[a.id]});
  var recBox=rec.length?h("div",{class:"crec"},h("div",{class:"cap",text:"RECORD"}),rec.map(function(a){return h("div",{text:"+ "+a.name+" ("+(a.hat!=null?HATN[a.hat]+" hat":COLN[a.col]+" colour")+")"})})):null;
  var pv=startPreview();
  var el=h("div",{class:"cust"},
    h("div",{class:"cleft"},h("div",{class:"cframe"},pv,h("div",{class:"scan"})),h("div",{class:"cnamebox"},h("span",{text:"NAME:"}),name)),
    h("div",{class:"cright"},hats,cols,hairs,skins,rd,recBox,h("div",{class:"cbtns"},reroll,ok)));
  sel();return el}
function vIntake(){
  var hash=(location.hash||"").replace("#","").toUpperCase().slice(0,4);
  var name=h("input",{class:"mfield",id:"name",maxlength:14,placeholder:"Your name",value:S.name,autocomplete:"nickname"});
  var code=h("input",{class:"mfield code",id:"code",maxlength:4,placeholder:"CODE",value:hash,autocapitalize:"characters","aria-label":"Room code"});
  var err=h("div",{class:"err",role:"alert",text:S.err});
  function nm(){var v=name.value.trim();if(!v){err.textContent="Type a name first.";name.focus();return null}S.name=v;try{localStorage.setItem("mp-name",v)}catch(e){}ac();return v}
  var create=h("button",{class:"boxbtn go",type:"button",text:"Set up lobby",onclick:function(){var v=nm();if(v){st.session=null;tx({t:"create",name:v,hat:S.hat,col:S.col,bio:S.bio})}}});
  var join=h("button",{class:"boxbtn",type:"button",text:"Join room",onclick:function(){var v=nm();if(!v)return;if(code.value.trim().length<4){err.textContent="Room codes are four letters.";code.focus();return}st.session=null;tx({t:"join",code:code.value,name:v,hat:S.hat,col:S.col,bio:S.bio})}});
  code.addEventListener("keydown",function(e){if(e.key==="Enter")join.click()});
  name.addEventListener("keydown",function(e){if(e.key==="Enter")(code.value?join:create).click()});
  return h("div",{style:"display:grid;gap:18px;max-width:440px;margin-top:6px"},err,
    h("div",{},h("label",{class:"mlbl",for:"name",text:"Name badge"}),name),
    create,
    h("button",{class:"boxbtn",type:"button",text:"Play alone with bots",onclick:function(){var v=nm();if(v){st.session=null;tx({t:"create",name:v,hat:S.hat,col:S.col,bio:S.bio,bots:3})}}}),
    h("div",{},h("label",{class:"mlbl",for:"code",text:"Friend's room code"}),code),
    join,
    h("button",{class:"mi",type:"button",text:"Back",onclick:function(){S.view="home";S.err="";render()}}));
}
function vWait(){return h("div",{class:"card"},h("h2",{text:"Back on the floor"}),h("p",{text:"The match is between games. You will drop into the next one in a moment."}),h("button",{class:"btn alt sm",type:"button",text:"Leave",onclick:leave}))}
function vLobby(){
  var r=S.room,isHost=r.players.some(function(p){return p.id===S.me&&p.host});
  var link=location.origin+"/#"+r.code;
  function flash(btn,txt,orig){btn.textContent=txt;setTimeout(function(){btn.textContent=orig},1400)}
  var copyId=h("button",{class:"boxbtn",type:"button",text:"Copy room ID",onclick:function(){try{navigator.clipboard.writeText(r.code).then(function(){flash(copyId,"Copied","Copy room ID")})}catch(e){flash(copyId,r.code,"Copy room ID")}}});
  var inv=h("button",{class:"boxbtn",type:"button",text:"Invite",onclick:function(){try{navigator.clipboard.writeText(link).then(function(){flash(inv,"Link copied","Invite")},function(){flash(inv,link,"Invite")})}catch(e){flash(inv,link,"Invite")}}});
  var ready=r.players.filter(function(p){return p.connected}).length;
  var nbots=r.players.filter(function(p){return p.bot}).length;
  var dock=h("div",{class:"dock"},h("button",{class:"boxbtn",type:"button",text:"Leave",onclick:leave}),copyId,inv,
    isHost&&r.players.length<r.max?h("button",{class:"boxbtn",type:"button",text:"Add bot",onclick:function(){tx({type:0,t:"addbot"})}}):null,
    isHost&&nbots?h("button",{class:"boxbtn",type:"button",text:"Remove bot",onclick:function(){tx({t:"kickbot"})}}):null,
    isHost?h("button",{class:"boxbtn go",type:"button",text:"Start",disabled:ready<r.min,onclick:function(){ac();tx({t:"start"})}}):null);
  return h("div",{style:"display:grid;gap:10px;margin-top:4px"},
    h("span",{class:"mlbl",text:"Room code"}),h("div",{class:"code4",text:r.code}),
    h("div",{class:"minfo",text:isHost?(ready<r.min?"Waiting for "+(r.min-ready)+" more. Send them the code, or add a bot.":"You're the boss. Start when ready."):"Waiting for the boss to start."}),
    h("div",{class:"minfo",text:ready+" / "+r.max+" on the floor"}),dock);
}
function leave(){tx({t:"leave"});st.session=null;try{sessionStorage.removeItem("mp-session")}catch(e){}history.replaceState(null,"","#");S.view="home";S.room=null;leaveGame();render()}
function vFinal(){
  var rows=S.final.rows,ul=h("ul",{class:"rank"}),isHost=S.room&&S.room.players.some(function(p){return p.id===S.me&&p.host});
  rows.forEach(function(r){var cv=h("canvas");avatar(cv,r.hat,r.col);ul.appendChild(h("li",{},cv,h("span",{text:r.name}),h("span",{class:"pts",text:r.total+(r.total===1?" pt":" pts")})))});
  var top=rows[0],tie=rows.length>1&&rows[1].total===top.total;
  return h("div",{class:"card"},
    h("div",{class:"award",text:tie?"Shared champion of the night":"Champion of the night"}),
    h("h2",{text:tie?"Management cannot decide":top.name+" survived the most"}),
    ul,
    (S.newUnlocks&&S.newUnlocks.length)?h("div",{class:"unlocks"},h("b",{text:"NEW UNLOCKS"}),S.newUnlocks.map(function(u){return h("div",{},h("span",{text:u.name+": "}),h("span",{class:"rw",text:u.reward+" now available in Customize"}))})):null,
    h("div",{class:"row"},isHost?h("button",{class:"btn haz",type:"button",text:"Another round",onclick:function(){tx({t:"again"})}}):h("span",{class:"lbl",text:"The host can start another round"}),
      h("button",{class:"btn alt sm",type:"button",text:"Leave",onclick:leave})));
}
export function endGame(m){
  bump("matches");award("shift");
  try{var rw=m.rows;if(rw[0]&&rw[0].name===S.name&&(rw.length<2||rw[0].total>rw[1].total))award("eom")}catch(e){}
  S.newUnlocks=takeUnlocks();S.final=m;S.view="final";leaveGame();render();SFX.win();if(S.newUnlocks.length)setTimeout(SFX.achv,1200);
}
