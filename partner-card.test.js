const test=require('node:test'),assert=require('node:assert/strict'),Card=require('./partner-card.js');
const proof=(firstTry=true)=>({firstTry,masks:[Array(81).fill(1),Array(81).fill(1)]});
test('team cards require one to three bounded completed proofs',()=>{
  for(const good of [[proof()],[proof(),proof(false)],[proof(),proof(false),proof()]])assert.equal(Card.valid(good),true);
  for(const bad of [[],Array(2),[proof(),proof(),proof(),proof()],[proof(),proof(),{...proof(),firstTry:1}],
    [proof(),proof(),{firstTry:true,masks:[Array(81).fill(1),Array(81).fill(0)]}],
    [proof(),proof(),{firstTry:true,masks:[Array(80).fill(0),Array(81).fill(0)]}]]){
    assert.equal(Card.valid(bad),false);assert.throws(()=>Card.render({},bad));
  }
});
test('cards print the actual score and only the completed shadow grids',()=>{
  for(let n=1;n<=3;n++){
    const labels=[],rects=[],ctx={fillRect(...a){rects.push(a);},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},closePath(){},fill(){},
      fillText(s){labels.push(s);},createLinearGradient(){return {addColorStop(){}};}};
    const canvas={getContext(){return ctx;}},proofs=Array.from({length:n},(_,i)=>proof(i!==1));Card.render(canvas,proofs);
    assert.deepEqual([canvas.width,canvas.height],[556+(n-1)*422,900]);assert.ok(labels.includes((n-(n>1?1:0))+' / '+n));
    assert.equal(labels.filter(s=>s==='First-try solve').length,n-(n>1?1:0));
    assert.equal(labels.filter(s=>s==='Practice solve').length,n>1?1:0);
    assert.equal(rects.filter(r=>r[2]===16&&r[3]===16).length,162*n);
  }
});
