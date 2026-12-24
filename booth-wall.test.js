const test=require('node:test'),assert=require('node:assert/strict');
const Wall=require('./booth-wall.js');
test('wall artwork bounds counts and displays nine distinct design positions',()=>{
  assert.deepEqual(Wall.counts([1,-1,1000,'<script>',2]),[1,0,999,0,2,0,0,0,0]);
  const svg=Wall.render([1,0,0,0,2]);
  assert.match(svg,/2 \/ 9 designs/);assert.equal((svg.match(/\/ CLOUD [123]/g)||[]).length,9);
  assert.match(svg,/2 placed/);assert.doesNotMatch(svg,/<script/);
  assert.match(Wall.render(Array(9).fill(1)),/9 \/ 9 designs/);
});
