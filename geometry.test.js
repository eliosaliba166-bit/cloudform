const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('./geometry.js');

test('gallery families have distinct cloud and skyline profiles', () => {
  assert.equal(new Set(Array.from({length:9},(_,i)=>G.pieceName(i))).size,9);
  for (const [a,b] of [[0,3],[0,6],[3,6]]) {
    const first=G.silhouettes(a), second=G.silhouettes(b);
    assert.ok(G.similarity(first.front,second.front)<0.9);
    assert.ok(G.similarity(first.side,second.side)<0.75);
  }
});

test('all nine original sculptures reproduce both target silhouettes exactly', () => {
  for (let id = 0; id < 9; id++) {
    const model = G.createModel(id);
    assert.equal(G.similarity(G.project(model.surface, 0), model.front), 1);
    assert.equal(G.similarity(G.project(model.surface, 90), model.side), 1);
    assert.ok(G.similarity(G.project(model.surface, 0), model.side) < 0.85);
  }
});
test('incompatible silhouette rows are rejected', () => {
  const a = G.emptyMask(), b = G.emptyMask();
  a[5 * G.N + 10] = 1;
  assert.throws(() => G.buildHull(a, b), /row/i);
});
test('asymmetric side coordinates preserve orientation', () => {
  const a = G.emptyMask(), b = G.emptyMask();
  a[10 * G.N + 8] = 1; b[10 * G.N + 35] = 1;
  const hull = G.buildHull(a, b);
  assert.equal(G.project(hull.surface, 90)[10 * G.N + 35], 1);
  assert.equal(G.project(hull.surface, 90)[10 * G.N + 13], 0);
});
test('angles wrap and pin separation is enforced', () => {
  assert.equal(G.normalize(365), 5);
  assert.equal(G.distance(359, 1), 2);
  assert.equal(G.canPin(0.95, 90, 0), true);
  assert.equal(G.canPin(0.95, 10, 0), false);
  assert.equal(G.canPin(0.5, 90, 0), false);
});
test('orientation cap preserves a distinct twelve-degree window around each pose', () => {
  for (let view=0;view<2;view++) {
    const center=view*90;
    for (let d=-12;d<=12;d++) {
      const angle=G.normalize(center+d);
      assert.equal(G.canPin(G.alignment(angle,view),angle,view?0:null),true);
    }
    for (const d of [-20,-13,13,20]) {
      const angle=G.normalize(center+d);
      assert.equal(G.canPin(G.alignment(angle,view),angle,view?0:null),false);
    }
  }
});
test('each sculpture has two distinct certified orientations', () => {
  const orientations=new Set();
  for(let id=0;id<9;id++){
    const [front,side]=G.certifiedViews(id);
    orientations.add(front);
    assert.equal(G.distance(front,side),90);
    assert.equal(G.normalize(front+90),side,'The second view is a right quarter-turn from the first');
    assert.equal(G.normalize(front+G.orientationOffset(id)),0);
    assert.equal(G.normalize(side+G.orientationOffset(id)),90);
    assert.equal(G.alignment(front,0,id),1);
    assert.equal(G.alignment(side,1,id),1);
  }
  assert.equal(orientations.size,9);
});
test('custom forms remain compatible and distinct',()=>{
  const keys=new Set();
  for(let cloudStyle=0;cloudStyle<3;cloudStyle++)for(let cityStyle=0;cityStyle<3;cityStyle++){
    for(const shift of [-5,0,5]){
      const m=G.customSilhouettes({cloudStyle,cityStyle,cloudShift:shift,spireShift:-shift});
      const hull=G.buildHull(m.front,m.side);
      assert.equal(G.similarity(G.project(hull.surface,0),m.front),1);
      assert.equal(G.similarity(G.project(hull.surface,90),m.side),1);
      keys.add(Buffer.from(m.front).toString('base64')+'/'+Buffer.from(m.side).toString('base64'));
    }
  }
  assert.equal(keys.size,27);
});

test('soft shadow matching distinguishes target shapes and tolerates rotation',()=>{
  const m=G.createModel(0);
  assert.equal(G.softShadowSimilarity(m.front,m.front),1);
  assert.ok(G.softShadowSimilarity(G.project(m.surface,6),m.front)>.9);
  assert.ok(G.softShadowSimilarity(m.side,m.front)<.9);
});

test('brush edits change a custom silhouette and preserve compatible rows',()=>{
  const original=G.customSilhouettes({});
  const edited=G.customSilhouettes({edits:[{view:0,x:4,y:20,add:true},{view:1,x:12,y:30,add:false}]});
  assert.notDeepEqual(edited.front,original.front);
  assert.notDeepEqual(edited.side,original.side);
  const hull=G.buildHull(edited.front,edited.side);
  assert.equal(G.similarity(G.project(hull.surface,0),edited.front),1);
  assert.equal(G.similarity(G.project(hull.surface,90),edited.side),1);
  const repaired=G.customSilhouettes({edits:[{view:0,x:24,y:5,add:false}]});
  assert.ok(repaired.restoredRows>0);
});

test('matchday trophy pairs remain compatible at every shape shift',()=>{
  assert.equal(G.secondViewName({cityStyle:3}),'Trophy');
  assert.equal(G.secondViewName({cityStyle:2}),'Skyline');
  for(let shift=-5;shift<=5;shift++){
    const masks=G.customSilhouettes({cityStyle:3,spireShift:shift}),hull=G.buildHull(masks.front,masks.side);
    assert.equal(G.similarity(G.project(hull.surface,0),masks.front),1);
    assert.equal(G.similarity(G.project(hull.surface,90),masks.side),1);
    assert.ok(G.softShadowSimilarity(masks.front,masks.side)<.9);
  }
});
test('controller and medal pairs retain distinct, constructible views',()=>{
  for(const [cityStyle,label] of [[4,'Controller'],[5,'Medal']]){
    assert.equal(G.secondViewName({cityStyle}),label);
    for(let cloudStyle=0;cloudStyle<=2;cloudStyle++)for(const spireShift of [-5,0,5]){
      const masks=G.customSilhouettes({cityStyle,cloudStyle,spireShift}),hull=G.buildHull(masks.front,masks.side);
      assert.equal(G.similarity(G.project(hull.surface,0),masks.front),1);
      assert.equal(G.similarity(G.project(hull.surface,90),masks.side),1);
      assert.ok(G.softShadowSimilarity(masks.front,masks.side)<.9);
    }
  }
});
