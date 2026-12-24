const test=require('node:test'),assert=require('node:assert/strict'),P=require('./gamepad.js');
function pad(){return {index:0,connected:true,mapping:'standard',axes:[0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))};}
test('controller buttons fire on rising edges after connection',()=>{
  const p=pad();p.buttons[0].pressed=true;
  let s=P.step([p],null,.016);assert.equal(s.action,false);
  s=P.step([p],s.state,.016);assert.equal(s.action,false);
  p.buttons[0].pressed=false;s=P.step([p],s.state,.016);
  p.buttons[0].pressed=true;p.buttons[3].pressed=true;p.buttons[1].pressed=true;
  s=P.step([p],s.state,.016);assert.equal(s.action,true);assert.equal(s.hint,true);assert.equal(s.back,true);
  assert.equal(P.step([null],s.state,.016).state,null);
});
test('stick dead zone, precision, d-pad and time cap work',()=>{
  const p=pad();let s=P.step([p],null,1);
  p.axes[0]=.1;assert.equal(P.step([p],s.state,1).delta,0);
  p.axes[0]=1;assert.equal(P.step([p],s.state,1).delta,6.75);
  p.buttons[4].pressed=true;assert.equal(P.step([p],s.state,.05).delta,2.25);
  p.buttons[14].pressed=true;assert.equal(P.step([p],s.state,.05).delta,-2.25);
  assert.equal(P.step([{...p,mapping:''}],s.state,.05).state,null);
});
