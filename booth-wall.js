// A printable shared artwork assembled from completed audience designs.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./geometry.js'),require('./fold-card.js'),require('./audience-pick.js'));
  else root.CloudBoothWall=factory(root.Cloudform,root.CloudFoldCard,root.CloudAudiencePick);
})(typeof globalThis!=='undefined'?globalThis:this,function(geometry,fold,pick){
  'use strict';
  const colors=[['#72e4ed','#287b9e'],['#9ce7ca','#387d70'],['#a8baff','#5269b7']];
  let definitions;
  function defs(){
    if(definitions)return definitions;
    const shapes=[];
    for(let i=0;i<3;i++){
      const cloud=geometry.customSilhouettes({cloudStyle:i,cityStyle:3});
      const city=geometry.customSilhouettes({cloudStyle:0,cityStyle:i+3});
      shapes.push('<path id="cloud'+i+'" d="'+fold.maskPath(cloud.front)+'"/><path id="city'+i+'" d="'+fold.maskPath(city.side)+'"/>');
    }
    definitions=shapes.join('');return definitions;
  }
  function counts(raw){return Array.from({length:9},(_,i)=>Number.isSafeInteger(raw?.[i])?Math.min(999,Math.max(0,raw[i])):0);}
  function mural(values){
    const cloud='M70 191C34 191 17 172 17 145C17 119 39 99 68 98C70 65 98 42 132 44C150 15 181 5 212 14C240 0 277 12 291 40C324 35 355 56 361 87C399 87 421 110 421 141C421 173 396 191 362 191Z';
    const cells=values.map((n,i)=>`<rect x="${(i%3)*140}" y="${Math.floor(i/3)*68}" width="140" height="68" fill="${n?'url(#glass'+i%3+')':'#263952'}" stroke="#14263d" stroke-width="3"/>`).join('');
    return `<g transform="translate(230 96)">
<g clip-path="url(#cloudCut)">${cells}
<g fill="none" stroke="#e0ffff" stroke-opacity=".27" stroke-width="1.1">
<path d="M-5 142C65 90 91 165 158 105S253 56 305 94 375 124 450 68"/>
<path d="M-5 152C65 100 91 175 158 115S253 66 305 104 375 134 450 78"/>
<path d="M-5 163C65 111 91 186 158 126S253 77 305 115 375 145 450 89"/>
<path d="M-5 175C65 123 91 198 158 138S253 89 305 127 375 157 450 101"/>
</g></g><path d="${cloud}" fill="none" stroke="#95e8ed" stroke-width="1.5" stroke-opacity=".85"/>
</g>`;
  }
  function render(raw){
    const values=counts(raw),filled=values.filter(Boolean).length;
    const tiles=values.map((count,i)=>{
      const cloud=Math.floor(i/3),city=i%3,x=24+286*city,y=325+150*cloud,[bright,dark]=colors[city];
      const ink=count?bright:'#526783',line=count?bright:'#50627e';
      return `<g transform="translate(${x} ${y})">
<rect width="274" height="138" rx="12" fill="${count?'url(#tile'+city+')':'#1d2c45'}" stroke="${line}" stroke-opacity="${count?'.9':'.5'}"/>
<path d="M14 30h246" stroke="${line}" stroke-opacity=".4"/>
<text x="14" y="21" fill="${ink}" font-size="12" font-weight="700" letter-spacing="2">${String(i+1).padStart(2,'0')} / CLOUD ${cloud+1}</text>
<text x="260" y="21" fill="${ink}" font-size="11" text-anchor="end">${count?count+' placed':'OPEN'}</text>
<g fill="${ink}" fill-rule="evenodd" opacity="${count?'1':'.53'}">
<use href="#cloud${cloud}" transform="translate(40 36) scale(1.65)"/>
<use href="#city${city}" transform="translate(150 36) scale(1.65)"/>
</g>
<path d="M127 76h18m-6 -5 6 5-6 5" fill="none" stroke="${line}" stroke-width="1.6"/>
<text x="14" y="126" fill="${ink}" font-size="12" letter-spacing="1">${pick.motifs[city].toUpperCase()}</text>
</g>`;
    }).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 812" role="img" aria-label="Cloud wall, ${filled} of 9 designs placed">
<title>Cloudform · Nine-piece cloud wall</title><defs>
<linearGradient id="back" x2="1" y2="1"><stop stop-color="#263f65"/><stop offset="1" stop-color="#101e36"/></linearGradient>
<clipPath id="cloudCut"><path d="M70 191C34 191 17 172 17 145C17 119 39 99 68 98C70 65 98 42 132 44C150 15 181 5 212 14C240 0 277 12 291 40C324 35 355 56 361 87C399 87 421 110 421 141C421 173 396 191 362 191Z"/></clipPath>
${colors.map(([a,b],i)=>`<linearGradient id="glass${i}" x2=".8" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join('')}
${colors.map(([a,b],i)=>`<linearGradient id="tile${i}" x2="1" y2="1"><stop stop-color="${b}"/><stop offset="1" stop-color="#263d58"/></linearGradient>`).join('')}${defs()}</defs>
<rect width="900" height="812" rx="20" fill="url(#back)"/>
<g font-family="Arial, sans-serif"><text x="24" y="32" fill="#8ee8ee" font-size="12" font-weight="700" letter-spacing="3">CLOUDFORM / SHADOW GALLERY</text>
<text x="24" y="76" fill="#f0f6ff" font-family="Georgia, serif" font-size="38">The cloud wall</text>
<text x="874" y="73" fill="#a5e9ed" font-size="19" text-anchor="end">${filled} / 9 designs</text>
${mural(values)}<text x="24" y="185" fill="#8ee8ee" font-size="12" letter-spacing="2">COLLECTIVE</text>
<text x="24" y="207" fill="#b8cee4" font-size="12">Cloud artwork</text>
${tiles}<path d="M24 784h852" stroke="#55708e"/>
<text x="24" y="802" fill="#b8cee4" font-size="11" letter-spacing="1">A SHARED BOOTH ARTWORK · ONE TILE PER COMPLETED DESIGN</text></g></svg>`;
  }
  return {counts,render};
});
