const test=require('node:test'),assert=require('node:assert/strict'),P=require('./audience-pick');

test('only bounded designs for this round are accepted',()=>{
  const design={revision:42,cloudStyle:2,cityStyle:5};
  assert.deepEqual(P.clean(design,42),design);
  for(const choice of [null,{...design,revision:41},{...design,cloudStyle:3},
    {...design,cityStyle:2},{...design,cloudStyle:'2'},{...design,cityStyle:6}]){
    assert.equal(P.clean(choice,42),null);
  }
  assert.equal(P.clean(design,NaN),null);
});

test('all nine designs produce distinct named specifications',()=>{
  const names=new Set();
  for(let cloudStyle=0;cloudStyle<3;cloudStyle++)for(let cityStyle=3;cityStyle<=5;cityStyle++){
    const spec=P.spec({revision:42,cloudStyle,cityStyle});
    assert.equal(spec.cloudStyle,cloudStyle);assert.equal(spec.cityStyle,cityStyle);
    assert.deepEqual(spec.edits,[]);names.add(spec.name);
  }
  assert.equal(names.size,9);
  assert.throws(()=>P.spec({revision:42,cloudStyle:4,cityStyle:5}));
});
