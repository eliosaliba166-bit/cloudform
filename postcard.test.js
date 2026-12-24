const test=require('node:test'),assert=require('node:assert/strict');
const Postcard=require('./postcard.js');

test('print uses both silhouettes and a fixed high-resolution canvas',()=>{
  const labels=[],images=[],painted=[];
  const context={fillRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},arc(){},stroke(){},
    fillText(text){labels.push(text);},drawImage(image){images.push(image);},
    createLinearGradient(){return {addColorStop(){}};}};
  const canvas={ownerDocument:{createElement(){return {}; }},getContext(){return context;}};
  const front={},side={},palette=['a','b','c'];
  assert.equal(Postcard.render(canvas,{name:'Harbor',front,side,palette},(tile,mask,p)=>painted.push({tile,mask,p})),canvas);
  assert.deepEqual([canvas.width,canvas.height],[1400,900]);
  assert.deepEqual(painted.map(p=>p.mask),[front,side]);
  assert.ok(painted.every(p=>p.p===palette));assert.equal(images.length,2);
  assert.ok(labels.includes('Harbor'));assert.ok(labels.includes('01 / CLOUD'));assert.ok(labels.includes('02 / SKYLINE'));
});
test('hosted prints include a separate scannable tile',()=>{
  const labels=[],images=[];const context={fillRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},arc(){},stroke(){},
    fillText(t){labels.push(t);},drawImage(...args){images.push(args);},createLinearGradient(){return {addColorStop(){}};}};
  const canvas={ownerDocument:{createElement(){return {}; }},getContext(){return context;}};const qr={};
  Postcard.render(canvas,{name:'Harbor',front:{},side:{},palette:[],qr},()=>{});
  assert.deepEqual(images.at(-1),[qr,1160,700,160,160]);assert.ok(labels.includes('Scan to play this challenge'));
});
