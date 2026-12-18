/* ================= helpers ================= */
export var $=function(id){return document.getElementById(id)};
export function h(tag,props){
  var el=document.createElement(tag);props=props||{};
  Object.keys(props).forEach(function(k){var v=props[k];
    if(k==="class")el.className=v;else if(k==="text")el.textContent=v;else if(k==="html")el.innerHTML=v;
    else if(k.slice(0,2)==="on")el.addEventListener(k.slice(2),v);
    else if(v===true)el.setAttribute(k,"");else if(v!==false&&v!=null)el.setAttribute(k,v)});
  (function add(list){for(var i=0;i<list.length;i++){var c=list[i];if(c==null)continue;if(Array.isArray(c))add(c);else el.appendChild(typeof c==="string"?document.createTextNode(c):c)}})(Array.prototype.slice.call(arguments,2));
  return el;
}
export function rng(seed){var a=seed>>>0;return function(){a=(a+0x6D2B79F5)>>>0;var t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
export function clamp(v,a,b){return v<a?a:v>b?b:v}
export function pick(a){return a[Math.floor(Math.random()*a.length)]}
