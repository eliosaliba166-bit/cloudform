(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory;
  else root.CloudBoothClient=factory(root.fetch.bind(root));
})(typeof globalThis!=='undefined'?globalThis:this,function(fetcher){
  'use strict';
  async function request(route,{data,secret}={}){
    const headers={};
    if(data!==undefined)headers['Content-Type']='application/json';
    if(secret)headers.Authorization='Bearer '+secret;
    const attempts=route==='progress'||route==='finish'?2:1;
    for(let i=0;i<attempts;i++){
      try{
        const response=await fetcher('/booth-api/'+route,{method:data===undefined?'GET':'POST',headers,
          ...(data===undefined?{}:{body:JSON.stringify(data)}),signal:AbortSignal.timeout(5000),cache:'no-store'});
        if(!response.ok){
          const error=Error('Shared booth unavailable or request rejected.');error.status=response.status;throw error;
        }
        return await response.json();
      }catch(error){
        if(i+1===attempts||!['TypeError','TimeoutError','AbortError'].includes(error.name))throw error;
        await new Promise(resolve=>setTimeout(resolve,150));
      }
    }
  }
  function localHost(h){
    if(h==='localhost'||h==='127.0.0.1'||h==='[::1]')return true;
    if(!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(h))return false;
    const [a,b,c,d]=h.split('.').map(Number);
    return [a,b,c,d].every(n=>n>=0&&n<=255)&&(a===10||a===127||(a===172&&b>=16&&b<=31)||(a===192&&b===168));
  }
  return {request,localHost,async available(){
    try{const s=await request('status');return s.enabled===true&&s.version===1;}catch(_){return false;}
  }};
});
