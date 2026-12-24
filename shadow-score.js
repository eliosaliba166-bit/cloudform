// Bounded, shareable choreography for an eight-second shadow performance.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./geometry.js'));
  else root.CloudShadowScore=factory(root.Cloudform);
})(globalThis,function(G){
  'use strict';
  const ids=[0,3,7],duration=8000,step=500,frames=17;
  const quantize=a=>Math.round(G.normalize(a)/5)%72;
  const delta=(a,b)=>((b-a+540)%360)-180;
  function clean(raw){
    if(!raw||!ids.includes(raw.id)||!Array.isArray(raw.angles)||raw.angles.length!==frames)return null;
    const a=raw.angles;if(a.some(n=>!Number.isInteger(n)||n<0||n>=72))return null;
    let travel=0;for(let i=1;i<a.length;i++){const d=Math.abs(delta(a[i-1]*5,a[i]*5));if(d>90)return null;travel+=d;}
    return travel>=45?{id:raw.id,angles:[...a]}:null;
  }
  function sample(score,time){
    const t=Math.max(0,Math.min(duration,Number.isFinite(time)?time:0))/step,i=Math.min(frames-2,Math.floor(t));
    const a=score.angles[i]*5,b=score.angles[i+1]*5;return G.normalize(a+delta(a,b)*(t-i));
  }
  function encode(raw){const s=clean(raw);return s?'cfm1.'+btoa(JSON.stringify([s.id,...s.angles])).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''):null;}
  function decode(code){
    if(typeof code!=='string'||code.length>160||!/^cfm1\.[A-Za-z0-9_-]+$/.test(code.trim()))return null;
    try{const a=JSON.parse(atob(code.trim().slice(5).replace(/-/g,'+').replace(/_/g,'/')));return clean({id:a[0],angles:a.slice(1)});}catch(_){return null;}
  }
  function record(samples,id,angle){
    if(!ids.includes(id)||!Number.isFinite(angle)||samples.length>=frames)return samples;
    let n=quantize(angle);if(samples.length){const prev=samples.at(-1),d=delta(prev*5,n*5);n=quantize(prev*5+Math.max(-90,Math.min(90,d)));}
    return [...samples,n];
  }
  function match(a,b){
    if(a===b)return 1;
    let both=0,union=Math.max(a.outside||0,b.outside||0);
    for(let i=0;i<a.length;i++){if(a[i]&&b[i])both++;if(a[i]||b[i])union++;}
    return union?both/union:1;
  }
  const examples=[{id:0,angles:[4,8,16,24,32,40,48,56,64,70,64,56,48,40,32,24,16]},
    {id:3,angles:[8,18,30,42,54,66,4,16,28,40,52,64,2,14,26,38,50]},
    {id:7,angles:[12,20,28,36,44,52,60,68,60,52,44,36,28,20,12,4,68]}];
  return {ids,duration,step,frames,quantize,delta,clean,sample,encode,decode,record,match,examples};
});
