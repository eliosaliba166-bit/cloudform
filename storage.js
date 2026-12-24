(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.CloudStorage=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  // The first three originals are unchanged. Keep their times and all custom
  // designs when upgrading, and leave the old collection intact for reference.
  const compatibleKey=key=>typeof key==='string'&&(/^(b:[0-2]|c:.+)$/.test(key));
  function upgrade(storage){
    const read=key=>{try{return JSON.parse(storage.getItem(key)||'null');}catch(_){return null;}};
    const write=(key,value)=>storage.setItem(key,JSON.stringify(value));
    let changed=false;
    try{
      for(const kind of ['gallery','records','board']){
        if(storage.getItem('cloudform-'+kind+'-v2')!==null)continue;
        const old=read('cloudform-'+kind+'-v1');
        if(!Array.isArray(old))continue;
        const kept=old.filter(row=>kind==='gallery'?Number.isInteger(row)&&row>=0&&row<3:compatibleKey(row?.key));
        if(kept.length!==old.length)changed=true;
        write('cloudform-'+kind+'-v2',kept);
      }
      if(changed)write('cloudform-update-notice-v2',true);
      return read('cloudform-update-notice-v2')===true;
    }catch(_){return false;}
  }
  return {upgrade,compatibleKey};
});
