/* ================= state ================= */
/* mutable values that several modules reassign live here: an imported binding is read-only */
import {SFX} from "./sound.js";
export const st={muted:false,G:null,session:null};
export var S={view:"home",room:null,me:-1,name:"",err:"",pending:null,offset:0,final:null};
try{sessionStorage.removeItem("mp-session")}catch(e){} /* a fresh page load always starts at the menu; reconnects within a visit still rejoin */
try{S.name=localStorage.getItem("mp-name")||""}catch(e){}
export var HATN=["Cone","Cowboy","Hard hat","Pot","Beanie","Top hat","Propeller","Chef","Fez","Bucket","Crown","Headband","Horns","Halo","Beer can"];
export var COLN=["Maroon","Olive","Mustard","Steel","Teal","Rust","Grey","Plum","Bone","Black ops","Hot pink","Gold"];
export var ACH=[
 {id:"shift",name:"Fresh meat",desc:"Finish a match.",hat:9},
 {id:"survivor",name:"Survivor",desc:"Survive a mini-game.",hat:11},
 {id:"eom",name:"Champion of the Night",desc:"Win a match.",hat:10},
 {id:"chug",name:"Regrettable champion",desc:"Win Chug Off.",hat:14},
 {id:"escape",name:"Escape artist",desc:"Reach the door in Sniper Alley.",hat:13},
 {id:"witness",name:"Seen it all",desc:"Watch 50 deaths.",hat:12,of:"deaths",n:50},
 {id:"regular",name:"Regular",desc:"Finish 5 matches.",col:8,of:"matches",n:5},
 {id:"veteran",name:"Veteran",desc:"Survive 10 mini-games.",col:9,of:"survived",n:10},
 {id:"legless",name:"Legless",desc:"Lose your legs in Dead Ground.",col:10},
 {id:"barrel",name:"Hot potato",desc:"Survive Hot Barrel.",col:11}];
export var SAVE={got:{},pend:[],stats:{matches:0,survived:0,deaths:0},hat:-1,col:-1,bio:-1};
try{var sv=JSON.parse(localStorage.getItem("dp-save")||"null");if(sv){SAVE.got=sv.got||{};SAVE.pend=sv.pend||[];SAVE.stats=Object.assign(SAVE.stats,sv.stats||{});SAVE.hat=sv.hat;SAVE.col=sv.col;SAVE.bio=sv.bio}}catch(e){}
export function saveNow(){try{localStorage.setItem("dp-save",JSON.stringify(SAVE))}catch(e){}}
export function hatOpen(k){return k<9||ACH.some(function(a){return a.hat===k&&SAVE.got[a.id]})}
export function colOpen(k){return k<8||ACH.some(function(a){return a.col===k&&SAVE.got[a.id]})}
if(!(SAVE.hat>=0&&hatOpen(SAVE.hat)))SAVE.hat=Math.floor(Math.random()*9);
if(!(SAVE.col>=0&&colOpen(SAVE.col)))SAVE.col=Math.floor(Math.random()*8);
if(!(SAVE.bio>=0&&SAVE.bio<32))SAVE.bio=Math.floor(Math.random()*6)+8*Math.floor(Math.random()*4);
saveNow();S.hat=SAVE.hat;S.col=SAVE.col;S.bio=SAVE.bio;
export function award(id){
  if(SAVE.got[id])return;var a=ACH.filter(function(x){return x.id===id})[0];if(!a)return;
  SAVE.got[id]=true;SAVE.pend.push(id);saveNow();
  /* say it in the game right away; the full list still shows on the final screen */
  if(st.G&&!st.G.dead){(st.G.achv=st.G.achv||[]).push({name:a.name,reward:a.hat!=null?HATN[a.hat]+" hat":COLN[a.col]+" colour",life:5});try{SFX.achv()}catch(e){}}
}
export function takeUnlocks(){var l=SAVE.pend.map(function(id){var a=ACH.filter(function(x){return x.id===id})[0];return{name:a.name,desc:a.desc,reward:a.hat!=null?HATN[a.hat]+" hat":COLN[a.col]+" colour"}});SAVE.pend=[];saveNow();return l}
export function bump(stat){SAVE.stats[stat]=(SAVE.stats[stat]|0)+1;saveNow();ACH.forEach(function(a){if(a.of===stat&&SAVE.stats[stat]>=a.n)award(a.id)})}
export function serverNow(){return Date.now()+S.offset}
