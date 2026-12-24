(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.CloudShare=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
  function validSpec(s){
    return s&&typeof s.name==='string'&&s.name.length>0&&s.name.length<=30&&!/[\x00-\x1f\x7f]/.test(s.name)&&
      integer(s.cloudShift,-5,5)&&integer(s.spireShift,-5,5)&&integer(s.cloudStyle,0,2)&&integer(s.cityStyle,0,5)&&integer(s.palette,0,8)&&
      Array.isArray(s.edits)&&s.edits.length<=600&&s.edits.every(e=>e&&integer(e.x,2,46)&&integer(e.y,5,39)&&integer(e.view,0,1)&&typeof e.add==='boolean');
  }
  function encode(piece){
    if(integer(piece,0,8))return 'cf1.o.'+piece;
    if(!validSpec(piece))throw Error('Invalid sculpture');
    const edits=piece.edits.map(e=>e.x|(e.y<<6)|(e.view<<12)|(Number(e.add)<<13));
    const bytes=new TextEncoder().encode(JSON.stringify([piece.name,piece.cloudShift,piece.spireShift,piece.cloudStyle,piece.cityStyle,piece.palette,edits]));
    return 'cf1.c.'+btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  function decode(code){
    if(typeof code!=='string'||code.length>10000)return null;
    code=code.trim();
    if(code.startsWith('https://')){try{code=new URL(code).hash.slice(1);code=new URLSearchParams(code).get('challenge')||'';}catch(_){return null;}}
    if(/^cf1\.o\.[0-8]$/.test(code))return {id:Number(code.at(-1))};
    if(!/^cf1\.c\.[A-Za-z0-9_-]+$/.test(code))return null;
    try{
      const raw=atob(code.slice(6).replace(/-/g,'+').replace(/_/g,'/'));
      const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
      const a=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
      if(!Array.isArray(a)||a.length!==7||!Array.isArray(a[6])||a[6].length>600||!a[6].every(n=>integer(n,0,16383)))return null;
      const spec={name:a[0],cloudShift:a[1],spireShift:a[2],cloudStyle:a[3],cityStyle:a[4],palette:a[5],
        edits:a[6].map(n=>({x:n&63,y:(n>>6)&63,view:(n>>12)&1,add:!!(n&8192)}))};
      return validSpec(spec)?{spec}:null;
    }catch(_){return null;}
  }
  function publicBase(location){
    try{
      const url=new URL(location),host=url.hostname.toLowerCase();
      if(url.protocol!=='https:'||host==='localhost'||host.endsWith('.localhost')||host.endsWith('.local')||host.startsWith('[')||
        /^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host))return null;
      url.username='';url.password='';url.search='';url.hash='';return url;
    }catch(_){return null;}
  }
  function hostedLink(location,code){
    if(!decode(code))return null;
    const url=publicBase(location);if(!url)return null;
    url.hash='challenge='+code;return url.href;
  }
  function drawQr(canvas,link,factory){
    const qr=factory(0,'M');qr.addData(link,'Byte');qr.make();
    const n=qr.getModuleCount(),unit=6;canvas.width=canvas.height=(n+8)*unit;
    const c=canvas.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#111';
    for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))c.fillRect((x+4)*unit,(y+4)*unit,unit,unit);
    return canvas;
  }
  return {encode,decode,publicBase,hostedLink,drawQr};
});
