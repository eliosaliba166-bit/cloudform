const test=require('node:test'),assert=require('node:assert/strict');
const {createRasterizer,resolve2x,renderer}=require('./software.js');
const G=require('./geometry.js'),Surface=require('./surface.js');

test('supersampling preserves edge coverage without dark transparent fringes',()=>{
  const source=new Uint8ClampedArray([240,120,60,255, 0,0,0,0, 240,120,60,255, 0,0,0,0]);
  assert.deepEqual([...resolve2x(source,1,1)],[240,120,60,128]);
  assert.deepEqual([...resolve2x(new Uint8ClampedArray(16),1,1)],[0,0,0,0]);
  assert.throws(()=>resolve2x(source,2,1));
});
test('software rasterizer fills triangles and keeps the nearest surface',()=>{
  const r=createRasterizer(68,49);
  const positions=new Float32Array([-0.7,-0.5,0, .7,-.5,0, 0,.7,0,
    -.7,-.5,.3, .7,-.5,.3, 0,.7,.3]);
  const normals=new Float32Array(Array.from({length:6},()=>[0,0,1]).flat());
  const mesh={positions,normals,indices:new Uint16Array([0,1,2,3,4,5])};
  const pixels=r.draw(mesh,0,['#224466','#55aacc','#eeffff'],0);
  assert.ok(pixels.some((v,i)=>i%4===3&&v===255));
  assert.equal(pixels[3],0);
  const reversed=r.draw({...mesh,indices:new Uint16Array([3,4,5,0,1,2])},0,['#224466','#55aacc','#eeffff'],0);
  const expected=Uint8ClampedArray.from(reversed);
  const forward=r.draw(mesh,0,['#224466','#55aacc','#eeffff'],0);
  assert.deepEqual(forward,expected);
  const alpha=Uint8Array.from(forward.filter((_,i)=>i%4===3));
  const silhouette=r.draw(mesh,0,['#224466','#55aacc','#eeffff'],0,true);
  assert.deepEqual(Uint8Array.from(silhouette.filter((_,i)=>i%4===3)),alpha);
});
test('reduced resolution canvas preserves both certified silhouette views',()=>{
  for(const id of [0,4,8]){
    const pair=G.silhouettes(id),mesh=Surface.build(pair.front,pair.side,1),r=createRasterizer();
    for(const [angle,mask] of [[0,pair.front],[90,pair.side]]){
      const pixels=r.draw(mesh,angle,['#224466','#55aacc','#eeffff'],0,true);
      let intersection=0,union=0;
      for(let y=0;y<G.N;y++)for(let x=0;x<G.N;x++){
        const actual=pixels[((y*6)*r.width+60+x*6)*4+3]>0,expected=!!mask[y*G.N+x];
        if(actual&&expected)intersection++;if(actual||expected)union++;
      }
      assert.ok(intersection/union>.85,`silhouette ${id} at ${angle}: ${intersection/union}`);
    }
  }
});

test('moving Canvas nets stay close to the settled surface across the collection',()=>{
  const raster=createRasterizer(204,147),palette=['#224466','#55aacc','#eeffff'];
  for(let id=0;id<9;id++){
    const pair=G.silhouettes(id),fine=Surface.build(pair.front,pair.side,1),moving=Surface.build(pair.front,pair.side,1.5);
    assert.ok(moving.indices.length<fine.indices.length*.5);
    for(const angle of [0,27,54,90,135,223]){
      const a=raster.draw(fine,angle,palette,0,true).slice(),b=raster.draw(moving,angle,palette,0,true);
      let intersection=0,union=0;
      for(let i=3;i<a.length;i+=4){if(a[i]&&b[i])intersection++;if(a[i]||b[i])union++;}
      assert.ok(intersection/union>.94,`moving silhouette ${id} at ${angle}: ${intersection/union}`);
    }
  }
});

test('the moving sculpture can retain a finer shadow mesh',()=>{
  const pair=G.silhouettes(2),fine=Surface.build(pair.front,pair.side,1),moving=Surface.build(pair.front,pair.side,1.5);
  let uploaded;
  const previous=global.document;
  global.document={createElement(){return {getContext(){return {
    createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};},
    putImageData(image){uploaded=image.data.slice();},clearRect(){},drawImage(){}
  };}};}};
  try{
    const display=renderer({width:204,height:147}),raster=createRasterizer(204,147),palette=['#224466','#55aacc','#eeffff'];
    display.upload(moving,fine);display.draw(90,palette,204,147,1,0);
    assert.deepEqual(uploaded,raster.draw(fine,90,palette,0,true));
    display.draw(90,palette,204,147,1,.24);
    assert.deepEqual(uploaded,raster.draw(moving,90,palette,.24));
  }finally{global.document=previous;}
});
