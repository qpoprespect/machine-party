/* ================= drawing the workers ================= */
import {BODY,NHAT} from "./constants.js";
export function hatDraw(c,k,x,y,t){
  /* (x,y) = top of head, hats sit above it */
  c.save();c.translate(x,y);
  switch(k){
  case 0:c.fillStyle="#ff7a1a";c.beginPath();c.moveTo(-8,0);c.lineTo(0,-20);c.lineTo(8,0);c.closePath();c.fill();
    c.fillStyle="#fff";c.beginPath();c.moveTo(-5,-7);c.lineTo(5,-7);c.lineTo(3.5,-12);c.lineTo(-3.5,-12);c.fill();
    c.fillStyle="#ff7a1a";c.fillRect(-10,-1,20,3);break;
  case 1:c.fillStyle="#3a3128";c.beginPath();c.ellipse(0,0,13,4,0,0,6.3);c.fill();c.fillRect(-7,-10,14,10);c.fillStyle="#7a2e1a";c.fillRect(-7,-4,14,2.5);break;
  case 2:c.fillStyle="#f2c230";c.beginPath();c.arc(0,0,9,3.14,6.28);c.fill();c.fillRect(-11,-1,22,3);c.fillRect(-1.5,-9,3,8);break;
  case 3:c.fillStyle="#9aa0a6";c.beginPath();c.moveTo(-8,-14);c.lineTo(8,-14);c.lineTo(10,0);c.lineTo(-10,0);c.closePath();c.fill();c.fillStyle="#6d7378";c.fillRect(-9,-8,18,2);break;
  case 4:c.fillStyle="#2a7f7a";c.beginPath();c.arc(0,0,9,3.14,6.28);c.fill();c.fillStyle="#e8e2cc";c.fillRect(-9.5,-3,19,3);c.beginPath();c.arc(0,-10,3.2,0,6.3);c.fill();break;
  case 5:c.fillStyle="#17140f";c.fillRect(-7,-20,14,20);c.fillRect(-12,-1,24,3);c.fillStyle="#a22";c.fillRect(-7,-6,14,3);break;
  case 6:c.fillStyle="#e0302a";c.beginPath();c.arc(0,0,8,3.14,6.28);c.fill();c.fillStyle="#3a86ff";c.fillRect(-1.5,-12,3,5);
    c.strokeStyle="#f2c230";c.lineWidth=2.4;var a=(t||0)*18;c.beginPath();c.moveTo(-10*Math.cos(a),-12);c.lineTo(10*Math.cos(a),-12);c.stroke();break;
  case 7:c.fillStyle="#d9d2bd";c.beginPath();c.moveTo(-8,0);c.lineTo(-5,-9);c.lineTo(5,-9);c.lineTo(8,0);c.closePath();c.fill();c.fillRect(-9,-1,18,3);break;
  case 9:c.fillStyle="#8a9096";c.beginPath();c.moveTo(-8,-14);c.lineTo(8,-14);c.lineTo(10,0);c.lineTo(-10,0);c.closePath();c.fill();c.fillStyle="#5a5f64";c.fillRect(-11,-16,22,3);break;
  case 10:c.fillStyle="#e0b020";c.beginPath();c.moveTo(-9,0);c.lineTo(-9,-12);c.lineTo(-4.5,-6);c.lineTo(0,-14);c.lineTo(4.5,-6);c.lineTo(9,-12);c.lineTo(9,0);c.closePath();c.fill();break;
  case 11:c.fillStyle="#c4261c";c.fillRect(-9,-4,18,4);c.fillRect(9,-3,6,2);c.fillRect(9,0,5,2);break;
  case 12:c.fillStyle="#8a8f94";c.beginPath();c.arc(0,0,9,3.14,6.28);c.fill();c.fillStyle="#e8e0c8";c.beginPath();c.moveTo(-9,-3);c.lineTo(-15,-14);c.lineTo(-5,-6);c.fill();c.beginPath();c.moveTo(9,-3);c.lineTo(15,-14);c.lineTo(5,-6);c.fill();break;
  case 13:c.strokeStyle="#ffe27a";c.lineWidth=2.5;c.beginPath();c.ellipse(0,-12,9,3,0,0,6.3);c.stroke();break;
  case 14:c.fillStyle="#d6a020";c.fillRect(-5,-14,10,14);c.fillStyle="#cfd3d6";c.fillRect(-5,-15,10,2);c.fillStyle="#c4261c";c.fillRect(-4,-9,8,4);break;
  default:c.fillStyle="#b5262a";c.beginPath();c.moveTo(-8,0);c.lineTo(-6,-11);c.lineTo(6,-11);c.lineTo(8,0);c.closePath();c.fill();
    c.strokeStyle="#f2c230";c.lineWidth=1.6;c.beginPath();c.moveTo(0,-11);c.lineTo(8,-6);c.lineTo(9,0);c.stroke();
  }
  c.restore();
}
/* feet at (x,y). z lifts the body (jumps). */
export function worker(c,x,y,o){
  var col=BODY[o.col%BODY.length],ph=o.walk||0,sw=Math.sin(ph)*4,f=o.face<0?-1:1,z=o.z||0,sq=o.sq||1;
  c.save();c.globalAlpha=o.alpha==null?1:o.alpha;
  c.fillStyle="rgba(0,0,0,.35)";c.beginPath();c.ellipse(x,y+3,13-z*.08,5-z*.04,0,0,6.3);c.fill();
  c.translate(x,y-z);c.scale(1,sq);
  c.fillStyle="#1c1814";c.fillRect(-7,-11+(sw>0?0:1),5,11);c.fillRect(2,-11+(sw>0?1:0),5,11);
  c.fillStyle="#0c0a08";c.fillRect(-8,-2,7,3);c.fillRect(1,-2,7,3);
  c.fillStyle=col;c.beginPath();c.moveTo(-10,-14);c.lineTo(10,-14);c.lineTo(9,-31);c.lineTo(-9,-31);c.closePath();c.fill();
  c.fillStyle="rgba(0,0,0,.22)";c.fillRect(-10,-17,20,3);
  c.fillStyle="rgba(255,255,255,.12)";c.fillRect(f>0?2:-8,-31,6,17);
  c.fillStyle=col;c.fillRect(-14,-30+sw*.5,5,13);c.fillRect(9,-30-sw*.5,5,13);
  c.fillStyle="#cdb08c";c.beginPath();c.arc(0,-38,8.5,0,6.3);c.fill();
  c.fillStyle="#2b2620";c.fillRect(-8.5,-40,17,5);
  c.fillStyle="#e8e2cc";c.fillRect(f>0?0:-6,-39.5,6,3);
  c.fillStyle="#111";c.fillRect(f>0?3:-4,-39,2,2);
  hatDraw(c,o.hat%NHAT,0,-45,o.t);
  c.restore();
}
export function label(c,x,y,txt,col){
  c.font="700 17px 'Barlow Condensed',sans-serif";c.textAlign="center";c.lineWidth=4;c.strokeStyle="rgba(0,0,0,.85)";
  c.strokeText(txt,x,y);c.fillStyle=col||"#d9d2bd";c.fillText(txt,x,y);
}
export function avatar(cv,hat,col){var c=cv.getContext("2d");cv.width=136;cv.height=160;c.clearRect(0,0,136,160);c.save();c.scale(2.4,2.4);worker(c,28,60,{col:col,hat:hat,face:1,walk:0});c.restore()}
