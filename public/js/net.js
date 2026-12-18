/* ================= network ================= */
import {$} from "./helpers.js";
import {SFX} from "./sound.js";
import {st,S} from "./state.js";
import {render,endGame} from "./menu.js";
import {leaveGame,startMini} from "./runtime.js";
var ws=null,retry=0,bestRtt=1e9;
export function connect(){
  ws=new WebSocket((location.protocol==="https:"?"wss://":"ws://")+location.host+"/ws");
  ws.onopen=function(){
    retry=0;$("status").classList.add("hide");bestRtt=1e9;
    if(st.session)tx({t:"rejoin",code:st.session.code,token:st.session.token});
    else if(S.pending){tx(S.pending);S.pending=null}
    for(var i=0;i<5;i++)setTimeout(ping,i*250);
  };
  ws.onmessage=function(e){var m;try{m=JSON.parse(e.data)}catch(x){return}onMsg(m)};
  ws.onclose=function(){
    if(st.session||S.view!=="home"){$("status").textContent="Reconnecting…";$("status").classList.remove("hide")}
    setTimeout(connect,Math.min(5000,500+retry++*700));
  };
}
function ping(){tx({t:"ping",c:Date.now()})}
setInterval(function(){if(ws&&ws.readyState===1)ping()},10000);
export function tx(o){
  if(ws&&ws.readyState===1)ws.send(JSON.stringify(o));
  else{S.pending=o;$("status").textContent="Connecting…";$("status").classList.remove("hide")}
}
export function toast(t){var s=$("status");s.textContent=t;s.classList.remove("hide");setTimeout(function(){s.classList.add("hide")},3000)}

function onMsg(m){
  switch(m.t){
  case "pong":{var rtt=Date.now()-m.c;if(rtt<bestRtt){bestRtt=rtt;S.offset=m.s+rtt/2-Date.now()}break}
  case "error":S.err=m.msg;if(S.view==="home"||S.view==="intake")render();else toast(m.msg);break;
  case "gone":st.session=null;try{sessionStorage.removeItem("mp-session")}catch(e){}S.view="home";S.room=null;S.err="That match has ended.";leaveGame();render();break;
  case "joined":
    st.session={code:m.code,token:m.token};try{sessionStorage.setItem("mp-session",JSON.stringify(st.session))}catch(e){}
    try{history.replaceState(null,"","#"+m.code)}catch(e){}
    S.me=m.me;S.err="";break;
  case "room":
    var prevN=S.room?S.room.players.length:0;S.room=m;S.me=m.me;if(m.phase==="lobby"&&prevN&&m.players.length!==prevN)(m.players.length>prevN?SFX.join:SFX.leave)();
    if(m.phase==="lobby"){leaveGame();S.view="lobby";render()}
    else if(st.G)st.G.syncPlayers();
    else if(S.view==="home"&&st.session){S.view="wait";render()}
    break;
  case "mini":startMini(m);break;
  case "ready":if(st.G)st.G.onReady(m.ids);break;
  case "go":if(st.G)st.G.onGo(m);break;
  case "snap":if(st.G)st.G.onSnap(m);break;
  case "died":if(st.G)st.G.onDied(m);break;
  case "ev":if(st.G)st.G.onEv(m);break;
  case "results":if(st.G)st.G.onResults(m);break;
  case "final":endGame(m);break;
  }
}
