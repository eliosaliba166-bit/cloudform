const test=require('node:test'),assert=require('node:assert/strict');
const S=require('./share.js'),qr=require('./qrcode.js');
const spec={name:'Harbor ☁',cloudShift:-5,spireShift:4,cloudStyle:2,cityStyle:1,palette:8,
  edits:[{x:2,y:5,view:0,add:true},{x:46,y:39,view:1,add:false}]};
test('original and custom challenge codes round trip',()=>{
  for(let id=0;id<9;id++)assert.deepEqual(S.decode(S.encode(id)),{id});
  assert.deepEqual(S.decode(S.encode(spec)),{spec});
  assert.deepEqual(S.decode(S.encode({...spec,cityStyle:3})),{spec:{...spec,cityStyle:3}});
  for(const cityStyle of [4,5])assert.deepEqual(S.decode(S.encode({...spec,cityStyle})),{spec:{...spec,cityStyle}});
  assert.deepEqual(S.decode('  '+S.encode(spec)+'  '),{spec});
});
test('rejects malformed or out of bounds challenge data',()=>{
  for(const code of ['', 'cf1.o.9','cf1.c.!!','cf1.c.a','x'.repeat(10001)])assert.equal(S.decode(code),null);
  assert.throws(()=>S.encode({...spec,edits:[{x:1,y:5,view:0,add:true}]}));
  assert.throws(()=>S.encode({...spec,name:'bad\nname'}));
});
test('links are hosted HTTPS, omit unrelated URL data and can be pasted',()=>{
  const code=S.encode(spec),link=S.hostedLink('https://example.com/game/?token=private#other',code);
  assert.equal(new URL(link).search,'');assert.deepEqual(S.decode(link),{spec});
  for(const url of ['file:///game/index.html','http://example.com/','https://localhost/','https://127.0.0.1/','https://192.168.1.2/'])assert.equal(S.hostedLink(url,code),null);
});
test('bundled QR generator encodes a hosted challenge',()=>{
  const link=S.hostedLink('https://example.com/game/',S.encode(4)),code=qr(0,'M');
  code.addData(link,'Byte');code.make();assert.ok(code.getModuleCount()>=21);assert.equal(code.isDark(0,0),true);
});
