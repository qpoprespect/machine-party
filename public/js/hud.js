/* ================= HUD & overlays ================= */
import {W,H,BODY} from "./constants.js";
import {rng,clamp} from "./helpers.js";
import {SFX} from "./sound.js";
import {worker} from "./draw2d.js";
import {wx,wz,proj} from "./gl.js";
export function hud(c,gm){
  var t=gm.t;
  /* no scoreboard, title, timer or captions while playing: just the arena */
  /* the one message kept: you got out, you are safe, you are just watching now */
  if(gm.phase==="play"&&gm.self.out&&gm.self.alive){c.textAlign="center";c.font="30px 'Black Ops One',Impact,sans-serif";c.fillStyle="#7dd36a";c.strokeStyle="#000";c.lineWidth=5;var em="YOU MADE IT OUT. WATCH THE REST SWEAT.";c.strokeText(em,W/2,H-24);c.fillText(em,W/2,H-24)}
  /* intro: CRT briefing terminal -> round card -> countdown with a YOU marker */
  if(gm.phase==="intro")introDraw(c,gm);
  if((gm.phase==="intro"&&gm.t>=-3.2)||(gm.phase==="play"&&gm.t<2.6))youMark(c,gm);
  /* results: green CRT scoreboard */
  if(gm.phase==="results"&&gm.results)resultsDraw(c,gm);
}
function pad4(n){n=String(Math.max(0,n|0));while(n.length<4)n="0"+n;return n}
function resultsDraw(c,gm){
  var rs=gm.results,el=(Date.now()-gm.resultsAt)/1000,i,k;
  c.fillStyle="#020a03";c.fillRect(0,0,W,H);
  c.fillStyle="rgba(40,140,50,.10)";for(i=0;i<8;i++)for(k=0;k<6;k++)if((i+k)%2)c.fillRect(i*120,k*90,120,90);
  c.save();c.textAlign="left";c.textBaseline="alphabetic";
  glowText(c,"DISTRIBUTE NEURAL NETWORK MONITOR DATA POINTS",44,40,"24px "+PXF,PH,8);
  glowText(c,"REF. "+pad4(rs.idx+1)+" - INTERNAL USE ONLY",W-290,32,"18px "+PXF,PHD,4);
  /* left: your score */
  var mine=rs.rows.filter(function(r){return r.id===gm.self.id})[0]||{gain:0,total:0};
  glowText(c,"GENE",44,120,"34px "+PXF,PH,8);glowText(c,"MUTATION SCORE",44,152,"34px "+PXF,PH,8);
  var shown=Math.round((mine.total-mine.gain)+mine.gain*Math.min(1,Math.max(0,(el-.6)/1.4)));
  glowText(c,pad4(shown),36,330,"150px "+PXF,PH,16);
  c.strokeStyle=PH;c.lineWidth=4;c.shadowColor=PH;c.shadowBlur=8;
  for(i=0;i<3;i++){var yy=372+i*26;c.beginPath();c.ellipse(130,yy,92,20,0,0,6.3);c.stroke()}
  c.shadowBlur=0;
  glowText(c,mine.gain>0?"+"+mine.gain+" THIS ROUND":"+0 - YOU PLACED LAST",44,470,"26px "+PXF,mine.gain>0?PH:"#ff6a5a",6);
  /* right: leaderboard */
  var rows=rs.rows.slice().sort(function(a,b){return b.total-a.total});
  for(k=0;k<rows.length;k++){
    var r=rows[k],p=gm.P[r.id],y=104+k*50,rank=1;
    for(i=0;i<k;i++)if(rows[i].total>r.total)rank++;
    if(el<.15*k)continue;
    c.strokeStyle=PH;c.lineWidth=3;c.shadowColor=PH;c.shadowBlur=6;
    c.strokeRect(430,y-22,22,22);c.strokeRect(500,y-22,22,22);c.beginPath();c.moveTo(452,y-11);c.lineTo(500,y-11);c.stroke();
    if(r.alive){c.fillStyle=PH;c.fillRect(506,y-16,10,10)}
    c.shadowBlur=0;
    var isMe=r.id===gm.self.id,col=r.alive?PH:PHD;
    glowText(c,rank+".",548,y,"40px "+PXF,col,6);
    glowText(c,pad4(r.total),594,y,"40px "+PXF,col,6);
    glowText(c,(p?p.name:"?").slice(0,12),690,y,"40px "+PXF,isMe?"#eaffea":col,isMe?12:6);
    if(r.gain>0)glowText(c,"+"+r.gain,W-100,y-2,"22px "+PXF,PHD,4);
  }
  /* bottom right: intermission block */
  var bx=470,by=330,bw=450,bh=150;
  c.strokeStyle=PH;c.lineWidth=3;c.shadowColor=PH;c.shadowBlur=6;c.strokeRect(bx,by,bw,bh);
  c.beginPath();c.moveTo(bx,by+30);c.lineTo(bx+bw,by+30);c.stroke();c.shadowBlur=0;
  glowText(c,"INTERMISSION SYSTEM BLOCK PROCESS FW",bx+10,by+23,"20px "+PXF,PH,4);
  var left=Math.max(0,Math.ceil((rs.nextIn-(Date.now()-gm.resultsAt))/1000)),fin=gm.idx+1>=gm.total;
  glowText(c,(fin?"FINAL RESULTS IN ":"NEXT SIMULATION IN ")+left,bx+14,by+78,"34px "+PXF,PH,8);
  glowText(c,rs.title.toUpperCase()+" COMPLETE",bx+14,by+108,"22px "+PXF,PHD,4);
  var bits="";for(i=0;i<16;i++)bits+=((Math.floor(el*3)*7+i*5+left*3)%3?"1":"0");
  glowText(c,bits,bx+14,by+136,"20px "+PXF,PHD,3);
  c.restore();
  crtGlass(c,.9);
}
var PXF="'VT323','Share Tech Mono',monospace",PH="#a6ffa6",PHD="#4fae55",TAGLINE={press:"STAY OFF THE RED TILES.",belt:"KEEP MOVING. SHOVE IF YOU MUST.",laser:"JUMP THE BEAM.",barrel:"DO NOT BE HOLDING IT.",sniper:"KEEP LOW. MAKE THE DOOR.",mines:"SCAN AHEAD. WATCH YOUR STEP.",chug:"FINISH FIRST. REGRET IT LATER.",sort:"MATCH THE CHUTES.",dark:"STAND IN THE LIGHT."};
var _grime=null;
function grime(){
  if(_grime)return _grime;var o=document.createElement("canvas");o.width=W;o.height=H;var c=o.getContext("2d"),r=rng(7),i;
  for(i=0;i<5000;i++){c.fillStyle="rgba(0,"+(r()<.5?20:0)+",0,"+(r()*.5)+")";c.fillRect(r()*W,r()*H,1+r()*2,1+r()*2)}
  for(i=0;i<40;i++){var x=r()*W,y=r()*H,g=c.createRadialGradient(x,y,2,x,y,30+r()*60);g.addColorStop(0,"rgba(0,8,0,.5)");g.addColorStop(1,"rgba(0,8,0,0)");c.fillStyle=g;c.fillRect(0,0,W,H)}
  for(i=0;i<H;i+=3){c.fillStyle="rgba(0,0,0,.28)";c.fillRect(0,i,W,1)}
  return _grime=o}
function crtGlass(c,a){
  c.save();c.globalAlpha=a;c.drawImage(grime(),0,0);c.drawImage(VIG(),0,0);
  c.fillStyle="#000";c.beginPath();c.rect(0,0,W,H);var r=36,m=8;c.moveTo(m+r,m);c.arcTo(W-m,m,W-m,H-m,r);c.arcTo(W-m,H-m,m,H-m,r);c.arcTo(m,H-m,m,m,r);c.arcTo(m,m,W-m,m,r);c.closePath();c.fill("evenodd");c.restore()}
function glowText(c,txt,x,y,font,col,blur){c.font=font;c.fillStyle=col||PH;c.shadowColor=PH;c.shadowBlur=blur==null?10:blur;c.fillText(txt,x,y);c.shadowBlur=0}
function typed(txt,ts,cps){return txt.slice(0,Math.max(0,Math.min(txt.length,Math.floor(ts*cps))))}
function icon(c,g,x,y){
  c.save();c.translate(x,y);c.strokeStyle=PH;c.fillStyle=PH;c.lineWidth=4;c.lineCap="round";c.lineJoin="round";
  function fig(fx,fy,k){c.beginPath();c.arc(fx,fy-24,6,0,6.3);c.fill();c.beginPath();c.moveTo(fx,fy-17);c.lineTo(fx+k*4,fy+4);c.moveTo(fx,fy-12);c.lineTo(fx-12,fy-2);c.moveTo(fx,fy-12);c.lineTo(fx+12,fy-6);c.moveTo(fx+k*4,fy+4);c.lineTo(fx-8,fy+22);c.moveTo(fx+k*4,fy+4);c.lineTo(fx+16,fy+18);c.stroke()}
  if(g==="mines"){fig(-8,0,-1);for(var i=0;i<8;i++){var a=i/8*6.28;c.beginPath();c.moveTo(14+Math.cos(a)*6,26+Math.sin(a)*6);c.lineTo(14+Math.cos(a)*14,26+Math.sin(a)*14);c.stroke()}}
  else if(g==="press"){c.strokeRect(-22,-34,44,14);c.beginPath();c.moveTo(-10,-18);c.lineTo(-10,-6);c.moveTo(10,-18);c.lineTo(10,-6);c.stroke();fig(0,10,0)}
  else if(g==="belt"){c.beginPath();c.moveTo(-32,26);c.lineTo(32,26);c.moveTo(18,16);c.lineTo(32,26);c.lineTo(18,36);c.stroke();fig(-4,2,1)}
  else if(g==="laser"){c.beginPath();c.arc(0,0,26,0,6.3);c.stroke();c.beginPath();c.moveTo(-34,0);c.lineTo(34,0);c.stroke();c.beginPath();c.arc(0,0,4,0,6.3);c.fill()}
  else if(g==="barrel"){c.strokeRect(-14,-18,28,40);c.beginPath();c.moveTo(-14,-6);c.lineTo(14,-6);c.moveTo(-14,10);c.lineTo(14,10);c.moveTo(0,-18);c.quadraticCurveTo(6,-30,14,-28);c.stroke();c.beginPath();c.arc(16,-30,4,0,6.3);c.fill()}
  else if(g==="sniper"){c.beginPath();c.arc(0,0,24,0,6.3);c.moveTo(-34,0);c.lineTo(-8,0);c.moveTo(8,0);c.lineTo(34,0);c.moveTo(0,-34);c.lineTo(0,-8);c.moveTo(0,8);c.lineTo(0,34);c.stroke()}
  else if(g==="chug"){c.beginPath();c.moveTo(-6,-34);c.lineTo(6,-34);c.lineTo(6,-14);c.lineTo(14,-2);c.lineTo(14,30);c.lineTo(-14,30);c.lineTo(-14,-2);c.lineTo(-6,-14);c.closePath();c.stroke();c.beginPath();c.moveTo(-14,8);c.lineTo(14,8);c.stroke()}
  else if(g==="dark"){c.beginPath();c.moveTo(0,-34);c.lineTo(0,-20);c.stroke();c.beginPath();c.arc(0,-10,10,0,6.3);c.stroke();c.beginPath();c.ellipse(0,26,26,7,0,0,6.3);c.stroke()}
  else{c.beginPath();c.moveTo(-26,12);c.lineTo(-14,-10);c.lineTo(-2,12);c.closePath();c.stroke();c.strokeRect(6,-8,18,18);c.beginPath();c.arc(-4,30,0,0,0);c.stroke()}
  c.restore()}
function introDraw(c,gm){
  var T0=12.5,tT=6.3,tR=3.0,ts=gm.briefing?Math.min(gm.anim,tT-.001):gm.t+T0;
  c.save();c.textAlign="left";
  if(ts<tT){
    /* --- briefing terminal --- */
    if(!gm._s1){gm._s1=1;SFX.crt()}
    var fade=Math.min(1,ts/.35);c.globalAlpha=fade;
    var bg=c.createRadialGradient(W/2,H/2,60,W/2,H/2,H);bg.addColorStop(0,"#0c2a0f");bg.addColorStop(1,"#020802");c.fillStyle=bg;c.fillRect(0,0,W,H);
    glowText(c,typed("Simulation bootstrapper completed. Waiting for subjects ...",ts,45),150,46,"16px "+PXF,PHD,4);
    c.strokeStyle=PH;c.lineWidth=2;[[70,52,1,1],[160,52,-1,1],[70,148,1,-1],[160,148,-1,-1]].forEach(function(k){c.beginPath();c.moveTo(k[0],k[1]+k[3]*18);c.lineTo(k[0],k[1]);c.lineTo(k[0]+k[2]*18,k[1]);c.stroke()});
    icon(c,gm.g,115,100);
    glowText(c,typed("NEXT SIMULATION: "+gm.title.toUpperCase(),ts-.3,38),170,84,"40px "+PXF,PH,12);
    c.fillStyle=PH;c.fillRect(150,96,560,3);
    c.lineWidth=3;c.strokeStyle=PH;c.strokeRect(210,112,300,66);
    for(var vx=214;vx<506;vx+=6)c.fillRect(vx,113,2,8);
    glowText(c,"BRIEFING",224,166,"44px "+PXF,PH,12);
    c.strokeRect(136,178,376,330);
    var lines=[],txt=("> "+gm.rule.replace(/\. /g,".|> ")+"|> "+gm.hint).split("|"),ly=212,cc0=Math.floor(Math.max(0,ts-.8)*38);
    c.font="21px "+PXF;
    txt.forEach(function(ln){
      var words=ln.split(" "),row="",out=[];words.forEach(function(w){var tt=row?row+" "+w:w;if(c.measureText(tt).width>340&&row){out.push(row);row="  "+w}else row=tt});out.push(row);
      out.forEach(function(r){var seg=r.slice(0,Math.max(0,cc0));cc0-=r.length;glowText(c,seg,146,ly,"21px "+PXF,PH,5);ly+=24});ly+=12});
    if(Math.floor(ts*38)%7===0&&gm._lk!==Math.floor(ts*5)){gm._lk=Math.floor(ts*5);if(ts>.8&&ts<4)SFX.key()}
    glowText(c,"Page 1/1",146,498,"20px "+PXF,PH,4);
    c.strokeRect(416,478,44,26);c.strokeRect(462,478,44,26);glowText(c,"◀",428,498,"18px "+PXF,PH,3);glowText(c,"▶",474,498,"18px "+PXF,PH,3);
    /* subjects */
    var ids=Object.keys(gm.P),all=true;
    ids.forEach(function(k,i){var q=gm.P[k],y=152+i*44,on=gm.isReady(q.id)&&(gm.anim>1+i*.25||q.id===gm.self.id);if(!on)all=false;
      c.lineWidth=3;c.strokeStyle=PH;c.strokeRect(548,y-16,20,20);if(on){c.fillStyle=PH;c.fillRect(552,y-12,12,12)}
      glowText(c,(i+1)+".",592,y+2,"32px "+PXF,PH,6);glowText(c,String(q.total).padStart(4,"0"),640,y+2,"32px "+PXF,PH,6);
      c.save();c.beginPath();c.rect(718,y-26,170,40);c.clip();glowText(c,q.name,722,y+2,"30px "+PXF,q.id===gm.self.id?"#ffffff":PH,6);c.restore()});
    /* READY is a button: it pulses until you press it, then fills while the others catch up */
    var mine=gm.isReady(gm.self.id),pulse=.12+.14*(.5+.5*Math.sin(gm.anim*6));
    c.lineWidth=3;c.strokeStyle=PH;c.fillStyle=mine?"rgba(166,255,166,.85)":"rgba(166,255,166,"+pulse+")";c.fillRect(548,384,340,66);c.strokeRect(548,384,340,66);
    c.save();if(c.letterSpacing!==undefined)c.letterSpacing="18px";glowText(c,"READY",592,430,"46px "+PXF,mine?"#062a08":PH,mine?0:12);c.restore();
    glowText(c,mine?(all?"ALL SUBJECTS READY":"WAITING FOR OTHER SUBJECTS ..."):"CLICK READY OR PRESS SPACE",548,372,"18px "+PXF,PHD,4);
    c.strokeStyle=PH;c.lineWidth=2;c.beginPath();c.moveTo(548,478);c.lineTo(888,478);c.moveTo(548,468);c.lineTo(548,488);c.moveTo(888,468);c.lineTo(888,488);c.stroke();
    var pr=gm.briefing?gm.readyIds.length/Math.max(1,ids.length):1,mx=548+pr*340;c.fillStyle=PH;c.beginPath();c.moveTo(mx-7,452);c.lineTo(mx+7,452);c.lineTo(mx,464);c.closePath();c.fill();
    c.strokeRect(548,498,340,22);c.fillRect(552,502,Math.max(4,pr*332),14);
    c.globalAlpha=1;crtGlass(c,.75);
  }else if(ts<tT+tR){
    /* --- round card --- */
    var rs=ts-tT;if(!gm._s2){gm._s2=1;SFX.whoosh()}
    c.fillStyle="#000";c.fillRect(0,0,W,H);
    var al=rs>tR-.4?Math.max(0,(tR-rs)/.4):1;c.globalAlpha=al;
    c.textAlign="center";c.save();if(c.letterSpacing!==undefined)c.letterSpacing="2px";
    glowText(c,"ROUND "+(gm.ri+1)+" OF "+gm.rounds,W/2,H/2-86,"34px "+PXF,PHD,8);
    glowText(c,"Game "+(gm.gi+1)+"/"+gm.games,W/2,H/2-6,"96px "+PXF,PH,16);
    var tg=(TAGLINE[gm.g]||"").toUpperCase(),tt2=typed(tg,rs-.5,24);
    if(c.letterSpacing!==undefined)c.letterSpacing="5px";
    glowText(c,tt2+(Math.floor(rs*2.5)%2===0||tt2.length<tg.length?"_":""),W/2,H/2+46,"34px "+PXF,PH,8);
    if(gm.M&&gm.M.role&&rs>1.4){glowText(c,gm.M.role,W/2,H/2+100,"34px "+PXF,gm.M.role.indexOf("SNIPER")>0?"#ff6a5a":PH,8)}
    c.restore();c.globalAlpha=1;crtGlass(c,.5);
  }else{
    /* --- countdown over the live scene --- */
    if(gm.M&&gm.M.role){c.textAlign="center";c.font="40px 'Black Ops One',Impact,sans-serif";c.fillStyle=gm.M.role.indexOf("SNIPER")>0?"#e0302a":"#f2c230";c.strokeStyle="#000";c.lineWidth=6;c.strokeText(gm.M.role,W/2,H-90);c.fillText(gm.M.role,W/2,H-90)}
    var q=gm.t;if(q>-3){ /* no 3-2-1: a short line of code types out, then a pause until the round starts */
      var ts2=q+3,l1=typed(">> LOADING SUBJECTS ...",ts2,16),l2=ts2>1.3?typed(">> SIMULATION ARMED",ts2-1.3,16):"",blink=Math.floor(gm.anim*3)%2===0?"_":" ";
      c.save();c.textAlign="left";if(c.letterSpacing!==undefined)c.letterSpacing="3px";
      c.fillStyle="rgba(8,6,4,.6)";c.fillRect(W/2-190,H/2-52,380,84);c.fillStyle="#f2c230";c.fillRect(W/2-190,H/2-52,4,84);
      c.font="700 28px 'Barlow Condensed',sans-serif";c.fillStyle="#d9d2bd";c.shadowBlur=0;
      c.fillText(l1+(l2?"":blink),W/2-172,H/2-14);
      if(l2){c.fillStyle="#f2c230";c.fillText(l2+blink,W/2-172,H/2+20)}
      c.restore()}
  }
  c.restore()}
function youMark(c,gm){
  var me=gm.self;if(!me||!me.alive||(gm.g==="sniper"&&gm.sniper===me.id))return;
  var a=gm.phase==="intro"?clamp((gm.t+3.2)/.4,0,1):clamp((2.6-gm.t)/.6,0,1);if(a<=0)return;
  var P=proj(wx(me.x),1.0,wz(me.y));if(!P.ok)return;
  var k=1+Math.sin(gm.anim*5)*.06,sz=34*k;
  c.save();c.globalAlpha=a;c.strokeStyle="#fff";c.fillStyle="#fff";c.lineWidth=2.5;c.shadowColor="#000";c.shadowBlur=4;
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function(q){var x=P.x+q[0]*sz,y=P.y+q[1]*sz;c.beginPath();c.moveTo(x,y-q[1]*14);c.lineTo(x,y);c.lineTo(x-q[0]*14,y);c.stroke()});
  c.beginPath();c.moveTo(P.x-sz,P.y+sz);c.lineTo(P.x-sz-22,P.y+sz+22);c.lineTo(P.x-sz-50,P.y+sz+22);c.stroke();
  c.textAlign="right";c.font="26px "+PXF;c.fillText("YOU",P.x-sz-54,P.y+sz+30);c.restore()}
function stripe(c,x,y,w,hh){c.save();c.beginPath();c.rect(x,y,w,hh);c.clip();c.fillStyle="#f2c230";c.fillRect(x,y,w,hh);c.fillStyle="#16130e";
  for(var i=-hh;i<w+hh;i+=32){c.beginPath();c.moveTo(x+i,y+hh);c.lineTo(x+i+16,y+hh);c.lineTo(x+i+16+hh,y);c.lineTo(x+i+hh,y);c.closePath();c.fill()}c.restore()}
function wrap(c,txt,x,y,maxW,lh){var words=txt.split(" "),line="",yy=y;
  words.forEach(function(w){var test=line?line+" "+w:w;if(c.measureText(test).width>maxW&&line){c.fillText(line,x,yy);line=w;yy+=lh}else line=test});c.fillText(line,x,yy)}

export function VIG(){
  if(_vig)return _vig;
  var o=document.createElement("canvas");o.width=W;o.height=H;var c=o.getContext("2d");
  var g=c.createRadialGradient(W/2,H/2,H*.4,W/2,H/2,H*.98);g.addColorStop(0,"rgba(0,0,0,0)");g.addColorStop(1,"rgba(0,0,0,.55)");
  c.fillStyle=g;c.fillRect(0,0,W,H);
  for(var i=0;i<H;i+=3){c.fillStyle="rgba(0,0,0,.06)";c.fillRect(0,i,W,1)}
  _vig=o;return o;
}
var _vig=null;
