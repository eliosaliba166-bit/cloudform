const test=require('node:test');
const assert=require('node:assert/strict');
const {start}=require('./serve.cjs');

test('local server serves the complete browser app and rejects other requests',async t=>{
  const {server,url}=await start(0);
  t.after(()=>new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve())));
  for(const page of ['index.html','display.html','spotter.html']){
    const response=await fetch(new URL(page,url));
    assert.equal(response.status,200,page);
    assert.match(response.headers.get('content-type'),/^text\/html/);
    assert.equal(response.headers.get('x-frame-options'),'SAMEORIGIN');
    assert.equal(response.headers.get('x-content-type-options'),'nosniff');
    const html=await response.text();
    const assets=[];
    for(const match of html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>|<link\b[^>]*\bhref="([^"]+\.css)"[^>]*>/gi)){
      assets.push([match[1]||match[2],match[1]?/^text\/javascript/:/^text\/css/]);
    }
    assert.ok(assets.length>=3,'Expected browser assets in '+page);
    for(const [asset,type] of assets){
      const target=new URL(asset,url);
      assert.equal(target.origin,new URL(url).origin,'Unexpected remote asset');
      const result=await fetch(target);
      assert.equal(result.status,200,asset);
      assert.match(result.headers.get('content-type'),type,asset);
      await result.arrayBuffer();
    }
  }
  for(const [path,method] of [['missing.js','GET'],['..%2fREADME.md','GET'],['index.html','POST']]){
    const response=await fetch(new URL(path,url),{method});
    assert.equal(response.status,404,path+' '+method);
    await response.arrayBuffer();
  }
  const stage=await fetch(new URL('stage.svg',url));
  assert.equal(stage.status,200);
  assert.match(stage.headers.get('content-type'),/^image\/svg\+xml/);
  assert.equal(stage.headers.get('x-content-type-options'),'nosniff');
  await stage.arrayBuffer();
});
