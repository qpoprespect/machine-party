/* ================= sound ================= */
import {clamp} from "./helpers.js";
import {st} from "./state.js";
var AC=null;
try{st.muted=localStorage.getItem("mp-muted")==="1"}catch(e){}
export function ac(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(AC&&AC.state==="suspended")AC.resume();if(AC&&typeof musicApply==="function"&&MU.want&&!MU.mode)musicApply();return AC}
var MG=null,SV=1;
function master(){var a=ac();if(!a)return null;if(!MG){MG=a.createGain();MG.gain.value=.5;var cm=a.createDynamicsCompressor();cm.threshold.value=-20;cm.ratio.value=6;MG.connect(cm);cm.connect(a.destination)}return MG}
export function tone(f,d,type,v,to,delay){var a=ac(),m=master();if(!a||!m||st.muted)return;var o=a.createOscillator(),g=a.createGain(),t=a.currentTime+(delay||0);
  o.type=type||"sine";o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+d);
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime((v||.05)*SV,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(m);o.start(t);o.stop(t+d+.03)}
export function noise(d,v,fc,type,q,sweep){var a=ac(),m=master();if(!a||!m||st.muted)return;var n=Math.floor(a.sampleRate*d),b=a.createBuffer(1,n,a.sampleRate),x=b.getChannelData(0);
  for(var i=0;i<n;i++)x[i]=(Math.random()*2-1)*Math.pow(1-i/n,1.6);
  var s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain(),t=a.currentTime;s.buffer=b;f.type=type||"lowpass";f.frequency.setValueAtTime(fc||800,t);f.Q.value=q||.7;
  if(sweep)f.frequency.exponentialRampToValueAtTime(sweep,t+d);g.gain.value=(v||.15)*SV;
  s.connect(f);f.connect(g);g.connect(m);s.start()}
var NBUF=null;
function nbuf(){if(!NBUF){var a=AC,n=a.sampleRate*3,b=a.createBuffer(1,n,a.sampleRate),x=b.getChannelData(0);for(var i=0;i<n;i++)x[i]=Math.random()*2-1;NBUF=b}return NBUF}
/* ---- procedural music (all original, nothing to license) ---- */
export var MU={want:"",mode:"",nodes:[],timer:0,next:0,step:0,bar:0,bus:null,dl:null,audio:null,fileOK:false,sw:0};
try{fetch("/music/theme.mp3",{method:"HEAD"}).then(function(r){MU.fileOK=r.ok}).catch(function(){})}catch(e){}
window.__mu=function(){return{MU:MU,ENG:!!ENG}};
function musicBus(){
  if(MU.bus)return;var a=AC,bus=a.createGain();bus.gain.value=0;bus.connect(master());
  var dl=a.createDelay(1.5);dl.delayTime.value=.36;var fb=a.createGain();fb.gain.value=.4;var lp=a.createBiquadFilter();lp.type="lowpass";lp.frequency.value=1700;var wet=a.createGain();wet.gain.value=.5;
  dl.connect(lp);lp.connect(fb);fb.connect(dl);lp.connect(wet);wet.connect(bus);MU.bus=bus;MU.dl=dl}
function mnote(f,t,d,type,v,send,cut,att){
  var a=AC,o=a.createOscillator(),g=a.createGain(),src=o;o.type=type;o.frequency.setValueAtTime(f,t);
  if(cut){var fl=a.createBiquadFilter();fl.type="lowpass";fl.frequency.value=cut;o.connect(fl);src=fl}
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+(att||Math.min(.02,d*.3)));g.gain.exponentialRampToValueAtTime(.0001,t+d);
  src.connect(g);g.connect(MU.bus);if(send){var s=a.createGain();s.gain.value=send;g.connect(s);s.connect(MU.dl)}
  o.start(t);o.stop(t+d+.05);return o}
function mnoise(t,d,v,fc,type,q){
  var a=AC,s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();s.buffer=nbuf();s.loop=true;f.type=type;f.frequency.value=fc;f.Q.value=q||.7;
  g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(f);f.connect(g);g.connect(MU.bus);s.start(t,Math.random()*2);s.stop(t+d+.02)}
function musicTick(){
  var a=AC;if(!a||!MU.mode)return;
  while(MU.next<a.currentTime+.35){
    var t=MU.next;
    if(MU.mode==="menu"){
      MU.next+=.5;MU.step++;
      if(MU.step%16===1){var ch=[[220,233.1,329.6],[196,207.7,293.7],[174.6,185,261.6]][MU.bar++%3];ch.forEach(function(f,i){mnote(f*(i?1:.5),t,7,"sine",.03,.4,700,3)})}
      if(Math.random()<.45){var sc=[440,523.3,622.3,659.3,784,880,932.3,1046.5];mnote(sc[Math.floor(Math.random()*sc.length)],t,2.4,"triangle",.03,.8,2600)}
      if(MU.step%12===5)mnote(55,t,.5,"sine",.16,0);
      if(MU.step%12===5)mnote(55,t+.28,.5,"sine",.11,0);
    }else if(MU.mode==="game"){
      var st=MU.step%16,bar=MU.bar,roots=[55,55,58.27,49],root=roots[bar%4];
      MU.next+=60/132/4;MU.step++;if(MU.step%16===0)MU.bar++;
      if(st%4===0){var k=a.createOscillator(),kg=a.createGain();k.frequency.setValueAtTime(140,t);k.frequency.exponentialRampToValueAtTime(42,t+.16);kg.gain.setValueAtTime(.3,t);kg.gain.exponentialRampToValueAtTime(.0001,t+.2);k.connect(kg);kg.connect(MU.bus);k.start(t);k.stop(t+.22)}
      if(st===4||st===12)mnoise(t,.14,.1,1800,"bandpass",.8);
      if(st%4===2)mnoise(t,.05,.06,7500,"highpass");
      if(st%2===0){var semi=[0,0,12,0,3,0,12,10][(st/2)|0];mnote(root*Math.pow(2,semi/12),t,.17,"sawtooth",.13,0,520)}
      if(st===0||(st===10&&bar%2))[4,4*1.189,4*1.5].forEach(function(m){mnote(root*m,t,.22,"square",.03,.35,1400)});
      if(bar%4>=2)mnote(root*[8,9.51,12,9.51][st%4],t,.1,"triangle",.02,.5,3000);
      if(bar%8===7&&st===0)mnoise(t,1.6,.05,400,"bandpass",3);
      if(Math.random()<.01)mnote(1800,t,.1,"sine",.03,.7);
    }else MU.next+=.5;
  }
}
function musicHalt(){clearInterval(MU.timer);MU.timer=0;MU.nodes.forEach(function(n){try{n.stop()}catch(e){}});MU.nodes=[];if(MU.audio)try{MU.audio.pause()}catch(e){}}
function musicBegin(mode){
  var a=AC,t=a.currentTime;musicBus();MU.bus.gain.cancelScheduledValues(t);MU.bus.gain.setValueAtTime(0,t);MU.bus.gain.linearRampToValueAtTime(.8,t+1.5);
  MU.next=t+.1;MU.step=0;MU.bar=0;
  if(mode==="menu"&&MU.fileOK){if(!MU.audio){MU.audio=new Audio("/music/theme.mp3");MU.audio.loop=true;MU.audio.volume=.45}MU.audio.muted=st.muted;MU.audio.play().catch(function(){});return}
  if(mode==="menu"){
    [[55,"sawtooth"],[55.45,"sawtooth"],[82.4,"sine"]].forEach(function(d,i){var o=a.createOscillator(),f=a.createBiquadFilter(),g=a.createGain();o.type=d[1];o.frequency.value=d[0];f.type="lowpass";f.frequency.value=150+i*30;g.gain.value=i===2?.08:.045;o.connect(f);f.connect(g);g.connect(MU.bus);o.start();MU.nodes.push(o)});
    var w=a.createBufferSource(),wf=a.createBiquadFilter(),wg=a.createGain(),lf=a.createOscillator(),lg=a.createGain();w.buffer=nbuf();w.loop=true;wf.type="bandpass";wf.frequency.value=500;wf.Q.value=2;wg.gain.value=.05;
    lf.frequency.value=.08;lg.gain.value=300;lf.connect(lg);lg.connect(wf.frequency);w.connect(wf);wf.connect(wg);wg.connect(MU.bus);w.start();lf.start();MU.nodes.push(w,lf);
  }
  MU.timer=setInterval(musicTick,100);
}
function musicStop(){MU.mode="";clearTimeout(MU.sw);musicHalt();if(MU.bus)MU.bus.gain.value=0}
export function musicApply(){
  if(!AC||st.muted){if(MU.mode)musicStop();return}
  if(!MU.want||MU.mode===MU.want)return;
  MU.mode=MU.want;musicBus();var t=AC.currentTime;
  MU.bus.gain.cancelScheduledValues(t);MU.bus.gain.setValueAtTime(MU.bus.gain.value,t);MU.bus.gain.linearRampToValueAtTime(0,t+.4);
  clearTimeout(MU.sw);MU.sw=setTimeout(function(){musicHalt();if(!MU.mode||st.muted)return;musicBegin(MU.mode)},450)}
export function musicMode(m){MU.want=m;musicApply()}
/* ---- engine loop (tractor / grinder) ---- */
var ENG=null;
export function engineSet(on,vol,pitch){
  var a=AC;if(!a||st.muted){engineKill();return}
  if(on&&!ENG){var m=master(),out=a.createGain(),p=pitch||1,nodes=[];out.gain.value=0;out.connect(m);
    var lp=a.createBiquadFilter();lp.type="lowpass";lp.frequency.value=230*p;var base=a.createGain();base.gain.value=.5;lp.connect(base);base.connect(out);
    [40*p,43.7*p,80*p].forEach(function(f,i){var o=a.createOscillator();o.type=i<2?"sawtooth":"square";o.frequency.value=f;var g=a.createGain();g.gain.value=i<2?.5:.12;o.connect(g);g.connect(lp);o.start();nodes.push(o)});
    var lf=a.createOscillator(),lg=a.createGain();lf.frequency.value=8.5*p;lg.gain.value=.4;lf.connect(lg);lg.connect(base.gain);lf.start();nodes.push(lf);
    var ns=a.createBufferSource(),nf=a.createBiquadFilter(),ng=a.createGain();ns.buffer=nbuf();ns.loop=true;nf.type="bandpass";nf.frequency.value=1100*p;nf.Q.value=1.4;ng.gain.value=.12;ns.connect(nf);nf.connect(ng);ng.connect(out);ns.start();nodes.push(ns);
    ENG={out:out,nodes:nodes}}
  if(ENG)ENG.out.gain.setTargetAtTime(on?vol:0,a.currentTime,.15)}
export function engineKill(){if(ENG){var e=ENG;ENG=null;try{e.out.gain.setTargetAtTime(0,AC.currentTime,.05);setTimeout(function(){e.nodes.forEach(function(n){try{n.stop()}catch(x){}})},300)}catch(x){}}}
export function spatial(fn,x,y){var s=st.G&&st.G.self;SV=s&&x!=null?clamp(1.2-Math.hypot(s.x-x,s.y-y)/650,.25,1):1;try{fn()}finally{SV=1}}
export function stepSfx(gm,p,crawl){var s=gm.self;if(!s||!AC||p.alive===false)return;var me=p===s,d=me?0:Math.hypot(s.x-p.x,s.y-p.y),v=me?1:clamp(1-d/420,0,1);if(v<.06)return;SV=v*(me?.8:.6);try{SFX.step(crawl)}finally{SV=1}}
export var SFX={
  jump:function(){noise(.14,.06,1200,"bandpass",1,350);tone(200,.12,"sine",.05,320)},
  slam:function(){noise(.4,.28,240,"lowpass");tone(90,.4,"sine",.32,32)},
  boom:function(){noise(.9,.34,420,"lowpass",.7,90);tone(62,.8,"sine",.36,24);noise(.18,.1,2600,"highpass")},
  shred:function(){noise(.55,.13,1800,"bandpass",2,650);tone(95,.5,"sawtooth",.035,52)},
  zap:function(){noise(.2,.1,3500,"bandpass",3,900);tone(700,.22,"triangle",.05,120)},
  shove:function(){noise(.12,.2,320,"lowpass");tone(110,.12,"sine",.12,60)},
  warn:function(){tone(420,.1,"triangle",.03)},
  tick:function(k){tone(700+(k||0)*800,.045,"triangle",.03);noise(.025,.05,3200,"highpass")},
  go:function(){tone(196,1,"triangle",.09);tone(294,1,"sine",.045,292)},
  count:function(){tone(330,.2,"triangle",.045)},
  ok:function(){tone(523,.14,"triangle",.045);tone(784,.2,"triangle",.04,null,.07)},
  bad:function(){tone(150,.3,"triangle",.07,80)},
  pop:function(){tone(400,.08,"sine",.045,700)},
  shot:function(){noise(.12,.28,6000,"highpass");noise(.55,.25,700,"lowpass",.7,150);tone(140,.3,"sine",.25,40)},
  key:function(){tone(1700+Math.random()*300,.02,"square",.008);noise(.02,.03,2500,"bandpass",2)},
  beep:function(){tone(1050,.09,"sine",.04);tone(1575,.07,"sine",.02,null,.06)},
  crt:function(){noise(.5,.1,200,"lowpass",.7,60);tone(55,.5,"sine",.15,40);tone(2800,.3,"sine",.01,1200)},
  whoosh:function(){noise(.6,.1,400,"bandpass",1.5,2400);tone(80,.5,"sine",.12,40)},
  step:function(crawl){if(crawl){noise(.2,.07,420,"lowpass",.7,200)}else{noise(.06,.09,320+Math.random()*260,"lowpass");tone(80+Math.random()*30,.07,"sine",.05,48)}},
  ui:function(){tone(1500,.025,"square",.012);noise(.03,.06,2400,"bandpass",1.5)},
  hover:function(){noise(.02,.03,3000,"highpass")},
  join:function(){noise(.35,.06,500,"bandpass",3,200);tone(70,.12,"sine",.12,45,.28)},
  leave:function(){tone(180,.3,"triangle",.05,90)},
  achv:function(){[659,830,988,1319].forEach(function(f,i){tone(f,.9,"sine",.05,null,i*.09);tone(f*2.01,.6,"sine",.012,null,i*.09)})},
  thud:function(){noise(.18,.2,200,"lowpass");tone(70,.2,"sine",.2,35)},
  shower:function(){noise(2.8,.07,3200,"highpass",.6,800);noise(2.8,.05,1800,"bandpass",.8,400)},
  sting:function(){tone(70,1.4,"sawtooth",.06,40);tone(74,1.4,"square",.03,42)},
  maim:function(){noise(.28,.2,900,"lowpass",.7,200);tone(120,.2,"sawtooth",.05,50);tone(1100,.5,"sine",.02,700,.05)},
  bolt:function(){tone(1900,.03,"square",.012);noise(.04,.1,2600,"bandpass",2);tone(1200,.03,"square",.012,null,.16);noise(.05,.12,1800,"bandpass",2,null)},
  scope:function(on){noise(.12,.06,on?800:1600,"bandpass",2,on?2000:700)},
  door:function(){noise(.5,.08,600,"bandpass",4,250);tone(65,.25,"sine",.16,40,.45)},
  pass:function(){noise(.1,.1,1200,"bandpass",1,500);tone(320,.1,"triangle",.04,180)},
  burp:function(){tone(110,.5,"sawtooth",.05,60);noise(.45,.07,500,"lowpass",.7,150)},
  win:function(){[392,494,587,784].forEach(function(f,i){tone(f,.45,"triangle",.04,null,i*.13)})}
};
