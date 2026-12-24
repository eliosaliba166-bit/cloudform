(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.CloudGamepad=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function step(pads,previous,seconds){
    const pad=Array.from(pads||[]).find(p=>p&&p.connected!==false&&p.mapping==='standard');
    if(!pad)return {state:null,delta:0,action:false,hint:false,back:false};
    const held=Array.from(pad.buttons||[],b=>!!(b&&(b.pressed||b.value>.5)));
    const same=previous&&previous.index===pad.index;
    const edge=i=>!!(same&&held[i]&&!previous.held[i]);
    const raw=Math.max(-1,Math.min(1,Number(pad.axes?.[0])||0)),dead=.18;
    const stick=Math.abs(raw)<=dead?0:Math.sign(raw)*(Math.abs(raw)-dead)/(1-dead);
    const dpad=(held[15]?1:0)-(held[14]?1:0);
    const direction=dpad||stick,rate=held[4]||held[5]?45:135;
    const dt=Math.max(0,Math.min(.05,Number(seconds)||0));
    return {state:{index:pad.index,held},delta:same?direction*rate*dt:0,
      action:edge(0)||edge(9),hint:edge(3),back:edge(1)};
  }
  return {step};
});
