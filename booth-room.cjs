// An opt-in, in-memory room for a trusted local event network.
const crypto=require('node:crypto'),Circuit=require('./circuit.js'),Pick=require('./audience-pick.js');
const Ballot=require('./booth-ballot.cjs');
const {createPartnerRooms}=require('./booth-partner.cjs');
const net=require('node:net');
function privateHost(host){
  if(typeof host!=='string')return false;
  const h=host.toLowerCase().replace(/:\d+$/,'');
  if(h==='localhost'||h==='127.0.0.1'||h==='[::1]')return true;
  if(net.isIPv4(h)!==true)return false;
  const [a,b]=h.split('.').map(Number);
  return a===10||(a===172&&b>=16&&b<=31)||(a===192&&b===168)||a===127;
}
function privatePeer(address){
  if(typeof address!=='string')return false;
  const ip=address.replace(/^::ffff:/i,'');
  return ip==='::1'||(net.isIPv4(ip)&&privateHost(ip));
}
function createRoom({now=()=>performance.now(),random=()=>crypto.randomBytes(18).toString('base64url'),lanAddresses=[]}={}){
  const partners=createPartnerRooms({now});
  const runs=new Map(),best=new Map(),completed=new Map(),limits=new Map(),crowdHistory=[],wall=Array(9).fill(0);let sequence=0;
  const ttl=50000;
  function prune(t){
    for(const [id,r] of runs)if(t-r.started>ttl)runs.delete(id);
    for(const [id,r] of completed)if(t-r.at>60000)completed.delete(id);
    for(const [ip,l] of limits)if(t-l.at>60000)limits.delete(ip);
  }
  function json(res,status,value){
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff','X-Frame-Options':'SAMEORIGIN'});
    res.end(JSON.stringify(value));
  }
  async function body(req){
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw Error('JSON required');
    if(Number(req.headers['content-length']||0)>1024)throw Error('Request too large');
    let bytes=0,parts=[];
    for await(const chunk of req){bytes+=chunk.length;if(bytes>1024)throw Error('Request too large');parts.push(chunk);}
    return JSON.parse(Buffer.concat(parts).toString('utf8'));
  }
  async function handle(req,res,url){
    const t=now();prune(t);
    const host=req.headers.host||'',origin=req.headers.origin,site=req.headers['sec-fetch-site'];
    if(!privatePeer(req.socket.remoteAddress)||!privateHost(host)||(origin&&origin!=='http://'+host)||(site&&site!=='same-origin'&&site!=='none')){
      json(res,403,{error:'Use the local booth address.'});return;
    }
    const ip=req.socket.remoteAddress||'',limit=limits.get(ip)||{at:t,count:0};
    if(t-limit.at>=60000){limit.at=t;limit.count=0;}
    limit.count++;limits.set(ip,limit);
    if(limits.size>256||limit.count>120){json(res,429,{error:'Too many requests. Try again shortly.'});return;}
    const route=url.pathname.slice('/booth-api/'.length);
    if(req.method==='GET'&&route==='status'){
      json(res,200,{enabled:true,version:1,lanUrls:lanAddresses.filter(a=>privateHost(a)&&!a.startsWith('127.'))
        .map(a=>'http://'+a+':'+req.socket.localPort+'/')});return;
    }
    if(req.method==='GET'&&route==='state'){
      const ranked=[...best.values()].sort((a,b)=>a.ms-b.ms);
      json(res,200,{active:[...runs.values()].filter(r=>t-r.started<=45000).map(r=>({id:r.id,label:r.label,elapsed:Math.max(0,t-r.started),picked:!!r.pick,ballot:Ballot.summary(r.ballots,r.id),stage:r.firstPin===null?'cloud':'second'})),
        standings:ranked.slice(0,20),witnessedStandings:ranked.filter(r=>r.witnessed).slice(0,20),crowdHistory,wall});return;
    }
    if(req.method==='GET'&&route==='run'){
      const r=[...runs.values()].find(r=>req.headers.authorization==='Bearer '+r.secret);
      json(res,r?200:404,r?{pick:r.pick||null}:{error:'Run expired.'});return;
    }
    if(req.method!=='POST'){json(res,404,{error:'Unknown booth action.'});return;}
    let data;try{data=await body(req);}catch(_){req.resume();json(res,400,{error:'Invalid request.'});return;}
    if(!data||typeof data!=='object'||Array.isArray(data)){json(res,400,{error:'Invalid request.'});return;}
    if(route.startsWith('partner-')){
      const secret=(req.headers.authorization||'').replace(/^Bearer /,'');
      const result=partners.handle(route.slice(8),data,secret);
      json(res,result.status,result.body);return;
    }
    if(route==='start'){
      if(runs.size>=64){json(res,503,{error:'The booth is full. Try again shortly.'});return;}
      const id=random(),secret=random(),label='Run '+String(++sequence).padStart(2,'0');
      const leader=[...best.values()].filter(r=>r.witnessed).sort((a,b)=>a.ms-b.ms)[0];
      runs.set(id,{id,secret,label,started:t,pick:null,firstPin:null,ballots:new Map()});
      json(res,200,{id,secret,label,benchmark:leader?{label:leader.label,ms:leader.ms}:null});return;
    }
    if(route==='pick'){
      const r=runs.get(data.id),pick=Pick.clean({revision:1,cloudStyle:data.cloudStyle,cityStyle:data.cityStyle},1);
      if(!r||r.pick||r.ballots.size||!pick||t-r.started>45000){json(res,409,{error:'This run cannot accept a design.'});return;}
      r.pick={cloudStyle:pick.cloudStyle,cityStyle:pick.cityStyle};
      json(res,200,{ok:true});return;
    }
    if(route==='vote'){
      const r=runs.get(data.id);
      if(!r||r.pick||t-r.started>45000){json(res,409,{error:'This ballot is closed.'});return;}
      const token=Ballot.cast(r.ballots,data);
      if(!token){json(res,409,{error:'Invalid or full ballot.'});return;}
      json(res,200,{token,ballot:Ballot.summary(r.ballots,r.id)});return;
    }
    const prior=completed.get(data.id);
    if(route==='finish'&&prior&&req.headers.authorization==='Bearer '+prior.secret){
      if(data.assisted!==false||!Array.isArray(data.pins)||data.pins.length!==2||data.pins.some((n,i)=>n!==prior.pins[i])){
        json(res,409,{error:'Completed run does not match.'});return;
      }
      json(res,200,{ok:true,ms:prior.ms,pick:prior.pick,...(prior.ballot?{ballot:prior.ballot}:{})});return;
    }
    const r=runs.get(data.id);
    if(!r||req.headers.authorization!=='Bearer '+r.secret){json(res,404,{error:'Run expired.'});return;}
    if(route==='cancel'){runs.delete(r.id);json(res,200,{ok:true});return;}
    if(route==='progress'){
      const n=data.pin;
      if(!Number.isInteger(n)||n<0||n>=36000||t-r.started>45000||Circuit.pinAngle(n/100,0,0)===null){
        json(res,422,{error:'Invalid first pin.'});return;
      }
      if(r.firstPin!==null&&r.firstPin!==n){json(res,409,{error:'First pin already recorded.'});return;}
      if(r.firstPin===null){r.firstPin=n;r.firstPinAt=t;}
      json(res,200,{ok:true});return;
    }
    if(route==='finish'){
      const ms=Math.round(t-r.started),pins=data.pins;
      if(data.assisted!==false||ms<1000||ms>45000||r.firstPin===null||t<r.firstPinAt||!Array.isArray(pins)||pins.length!==2||pins[0]!==r.firstPin||
        !pins.every(n=>Number.isInteger(n)&&n>=0&&n<36000)||pins.some((n,i)=>Circuit.pinAngle(n/100,0,i)===null)){
        runs.delete(r.id);json(res,422,{error:'This run did not meet the booth rules.'});return;
      }
      const summary=Ballot.summary(r.ballots,r.id),ballot=summary.votes?summary:null,pick=r.pick||summary.leader;
        if(pick){const index=pick.cloudStyle*3+pick.cityStyle-3;wall[index]=Math.min(999,wall[index]+1);}
      if(ballot){crowdHistory.unshift({label:r.label,pick,votes:ballot.votes,tied:ballot.tied});if(crowdHistory.length>10)crowdHistory.pop();}
      const entry={label:r.label,ms,witnessed:false};best.set(r.id,entry);
      if(best.size>200){
        const candidates=[...best.entries()].sort((a,b)=>Number(a[1].witnessed)-Number(b[1].witnessed)||b[1].ms-a[1].ms);
        best.delete(candidates[0][0]);
      }
      completed.set(r.id,{secret:r.secret,ms,pick,ballot,pins:[...pins],at:t});
      if(completed.size>200)completed.delete(completed.keys().next().value);
      runs.delete(r.id);json(res,200,{ok:true,ms,pick,...(ballot?{ballot}:{})});return;
    }
    json(res,404,{error:'Unknown booth action.'});
  }
  // Available to the host process only. No HTTP route can change this attestation.
  function attest(label,witnessed){
    const entry=[...best.values()].find(r=>r.label===label);
    if(!entry)return false;
    entry.witnessed=!!witnessed;return true;
  }
  return {handle,attest};
}
module.exports={createRoom,privateHost,privatePeer};
