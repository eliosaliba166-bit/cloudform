// One audience display can design the next sculpture from bounded silhouettes.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.CloudAudiencePick=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const key='cloudform-audience-pick-v1';
  const motifs=['Trophy','Controller','Medal'];
  function clean(raw,revision){
    if(!raw||!Number.isSafeInteger(revision)||raw.revision!==revision||
      !Number.isInteger(raw.cloudStyle)||raw.cloudStyle<0||raw.cloudStyle>2||
      !Number.isInteger(raw.cityStyle)||raw.cityStyle<3||raw.cityStyle>5)return null;
    return {revision,cloudStyle:raw.cloudStyle,cityStyle:raw.cityStyle};
  }
  function spec(pick){
    if(!clean(pick,pick?.revision))throw Error('Invalid audience design');
    const {cloudStyle,cityStyle}=pick;
    return {name:'Cloud '+(cloudStyle+1)+' / '+motifs[cityStyle-3],cloudShift:0,spireShift:0,
      cloudStyle,cityStyle,palette:[2,5,7][cityStyle-3],edits:[]};
  }
  return {key,motifs,clean,spec};
});
