/* ================= HUD & overlays ================= */
import {W,H,BODY} from "./constants.js";
import {rng,clamp} from "./helpers.js";
import {SFX} from "./sound.js";
import {worker} from "./draw2d.js";
import {wx,wz,proj} from "./gl.js";
export function hud(c,gm){
  var t=gm.t,alive=0,n=0;
  Object.keys(gm.P).forEach(function(k){n++;if(gm.P[k].alive)alive++});
  /* scoreboard */
  c.textAlign="left";c.font="700 18px 'Barlow Condensed',sans-serif";
  var ids=Object.keys(gm.P),i;
  for(i=0;i<ids.length;i++){var p=gm.P[ids[i]],y=22+i*21;
    c.fillStyle="rgba(0,0,0,.55)";c.fillRect(8,y-15,150,19);
    c.fillStyle=p.alive?BODY[p.col%BODY.length]:"#4a4136";c.fillRect(8,y-15,5,19);
    c.fillStyle=p.alive?(p.id===gm.self.id?"#f2c230":"#d9d2bd"):"#7a725f";
    c.fillText((p.out?"✔ ":p.alive?"":"✖ ")+(p.id===gm.sniper&&gm.g==="sniper"?"◎ ":"")+p.name.slice(0,10),18,y);
    c.textAlign="right";c.fillText(String(p.total),152,y);c.textAlign="left";
  }
  /* title + timer */
  c.textAlign="center";c.font="22px 'Black Ops One',Impact,sans-serif";c.fillStyle="#f2c230";c.lineWidth=5;c.strokeStyle="#000";
  c.strokeText(gm.title.toUpperCase(),W/2,30);c.fillText(gm.title.toUpperCase(),W/2,30);
  if(gm.phase==="play"){var left=Math.max(0,Math.ceil(gm.dur-gm.t));
    c.font="700 26px 'Barlow Condensed',sans-serif";c.fillStyle=left<=5?"#e0302a":"#d9d2bd";c.strokeText(left+"s",W/2,58);c.fillText(left+"s",W/2,58)}
  c.textAlign="right";c.font="700 18px 'Barlow Condensed',sans-serif";c.fillStyle="#a9a28a";
  c.fillText("GAME "+(gm.idx+1)+" OF "+gm.total,W-12,24);c.fillText(alive+" STANDING",W-12,44);
  /* ticker */
  c.textAlign="center";c.font="700 22px 'Barlow Condensed',sans-serif";
  gm.ticker.forEach(function(k,i){c.globalAlpha=Math.min(1,k.life*1.5);c.lineWidth=5;c.strokeStyle="#000";c.strokeText(k.txt,W/2,90+i*26);c.fillStyle="#ffcf5a";c.fillText(k.txt,W/2,90+i*26)});c.globalAlpha=1;
  /* dead banner */
  if(gm.self.out&&gm.self.alive&&gm.phase==="play"){c.font="30px 'Black Ops One',Impact,sans-serif";c.fillStyle="rgba(125,211,106,.95)";c.strokeText("YOU MADE IT. WATCH THE REST SWEAT.",W/2,H-24);c.fillText("YOU MADE IT. WATCH THE REST SWEAT.",W/2,H-24)}
  if(!gm.self.alive&&gm.phase==="play"){c.font="30px 'Black Ops One',Impact,sans-serif";c.fillStyle="rgba(224,48,42,.9)";c.strokeText("YOU'RE DEAD. ENJOY THE SHOW.",W/2,H-24);c.fillText("YOU'RE DEAD. ENJOY THE SHOW.",W/2,H-24)}
  /* intro: CRT briefing terminal -> round card -> countdown with a YOU marker */
  if(gm.phase==="intro")introDraw(c,gm);
  if((gm.phase==="intro"&&gm.t>=-3.2)||(gm.phase==="play"&&gm.t<2.6))youMark(c,gm);
  if(gm.phase==="play"&&gm.t<0.9){c.textAlign="center";c.font="110px 'Black Ops One',Impact,sans-serif";c.globalAlpha=1-gm.t/.9;c.fillStyle="#f2c230";c.strokeStyle="#000";c.lineWidth=8;c.strokeText("GO!",W/2,H/2+30);c.fillText("GO!",W/2,H/2+30);c.globalAlpha=1}
  /* results */
  if(gm.phase==="results"&&gm.results){
    c.fillStyle="rgba(8,6,4,.82)";c.fillRect(0,0,W,H);
    c.textAlign="center";c.font="46px 'Black Ops One',Impact,sans-serif";c.fillStyle="#f2c230";c.fillText("SHIFT REPORT",W/2,86);
    var rows=gm.results.rows.slice().sort(function(a,b){return b.total-a.total}),k;
    for(k=0;k<rows.length;k++){
      var r=rows[k],p=gm.P[r.id],y=140+k*44;
      c.fillStyle=k===0?"rgba(242,194,48,.18)":"rgba(255,255,255,.06)";c.fillRect(250,y-28,460,38);
      c.save();c.translate(282,y+8);c.scale(.6,.6);worker(c,0,0,{col:p.col,hat:p.hat,face:1,walk:0,alpha:r.alive?1:.45});c.restore();
      c.textAlign="left";c.font="700 26px 'Barlow Condensed',sans-serif";c.fillStyle=r.alive?"#d9d2bd":"#7a725f";c.fillText(p.name,314,y+2);
      c.textAlign="right";c.fillStyle=r.gain>0?"#7dd36a":"#7a725f";c.fillText("+"+r.gain,610,y+2);c.fillStyle="#f2c230";c.font="30px 'Black Ops One',Impact,sans-serif";c.fillText(String(r.total),696,y+3);
    }
    var left=Math.max(0,Math.ceil((gm.results.nextIn-(Date.now()-gm.resultsAt))/1000));
    c.textAlign="center";c.font="700 22px 'Barlow Condensed',sans-serif";c.fillStyle="#a9a28a";
    c.fillText(gm.idx+1>=gm.total?"FINAL RESULTS IN "+left:"NEXT GAME IN "+left,W/2,H-34);
  }
}
var PXF="'VT323','Share Tech Mono',monospace",PH="#a6ffa6",PHD="#4fae55",TAGLINE={press:"STAY OFF THE RED TILES.",belt:"KEEP MOVING. SHOVE IF YOU MUST.",laser:"JUMP THE BEAM.",barrel:"DO NOT BE HOLDING IT.",sniper:"STAY IN COVER. FIND THE DOOR.",mines:"SCAN AHEAD. WATCH YOUR STEP.",chug:"FINISH FIRST. REGRET IT LATER.",sort:"MATCH THE CHUTES.",dark:"STAND IN THE LIGHT."};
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
  var T0=gm.introLen||12.5,tT=6.3,tR=3.0,ts=gm.briefing?Math.min(gm.anim,tT-.001):gm.t+T0;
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
    glowText(c,"Round "+(gm.idx+1)+"/"+gm.total,W/2,H/2-6,"96px "+PXF,PH,16);
    var tg=(TAGLINE[gm.g]||"").toUpperCase(),tt2=typed(tg,rs-.5,24);
    if(c.letterSpacing!==undefined)c.letterSpacing="5px";
    glowText(c,tt2+(Math.floor(rs*2.5)%2===0||tt2.length<tg.length?"_":""),W/2,H/2+46,"34px "+PXF,PH,8);
    if(gm.M&&gm.M.role&&rs>1.4){glowText(c,gm.M.role,W/2,H/2+100,"34px "+PXF,gm.M.role.indexOf("SNIPER")>0?"#ff6a5a":PH,8)}
    c.restore();c.globalAlpha=1;crtGlass(c,.5);
  }else{
    /* --- countdown over the live scene --- */
    if(gm.M&&gm.M.role){c.textAlign="center";c.font="40px 'Black Ops One',Impact,sans-serif";c.fillStyle=gm.M.role.indexOf("SNIPER")>0?"#e0302a":"#7dd36a";c.strokeStyle="#000";c.lineWidth=6;c.strokeText(gm.M.role,W/2,H-90);c.fillText(gm.M.role,W/2,H-90)}
    var q=gm.t;if(q>-3){var cnt=Math.ceil(-q);c.textAlign="center";c.font="120px 'Black Ops One',Impact,sans-serif";c.fillStyle="#e0302a";c.strokeStyle="#000";c.lineWidth=8;var tx_=String(cnt);c.strokeText(tx_,W/2,H/2+40);c.fillText(tx_,W/2,H/2+40)}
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
