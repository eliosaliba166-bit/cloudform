// Anonymous, per-run votes for the next sculpture. Tokens identify ballots only.
const Pick=require('./audience-pick.js');
const crypto=require('node:crypto');
const LIMIT=64;
function cast(ballots,raw){
  const pick=Pick.clean({...raw,revision:1},1);
  if(!pick)return null;
  const token=raw.token;
  if(typeof token!=='string'||!/^[a-f0-9]{32}$/.test(token)||(!ballots.has(token)&&ballots.size>=LIMIT))return null;
  ballots.set(token,{cloudStyle:pick.cloudStyle,cityStyle:pick.cityStyle});
  return token;
}
function summary(ballots,seed=''){
  const counts=new Array(9).fill(0);
  for(const pick of ballots.values())counts[pick.cloudStyle*3+pick.cityStyle-3]++;
  const votes=ballots.size;if(!votes)return {votes:0,leader:null,tied:false};
  const max=Math.max(...counts),leaders=counts.map((n,i)=>n===max?i:-1).filter(i=>i>=0);
  // The run's random ID gives each tied pair a stable draw without favoring the first option.
  const rank=i=>crypto.createHash('sha256').update(seed+':'+i).digest('hex');
  const index=leaders.length===1?leaders[0]:leaders.map(i=>[i,rank(i)]).sort((a,b)=>a[1].localeCompare(b[1]))[0][0];
  return {votes,leader:votes?{cloudStyle:Math.floor(index/3),cityStyle:index%3+3}:null,
    tied:votes>0&&leaders.length>1};
}
module.exports={LIMIT,cast,summary};
