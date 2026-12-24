const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const files={
  'index.html':'text/html','display.html':'text/html','spotter.html':'text/html','style.css':'text/css','display.css':'text/css','stage.svg':'image/svg+xml','welcome-study.svg':'image/svg+xml',
  'atkinson-next.woff2':'font/woff2',
  'geometry.js':'text/javascript','surface.js':'text/javascript','mesh.js':'text/javascript','software.js':'text/javascript',
  'session.js':'text/javascript','records.js':'text/javascript','circuit.js':'text/javascript','replay.js':'text/javascript','kiosk.js':'text/javascript','model-export.js':'text/javascript','commission.js':'text/javascript','audience-pick.js':'text/javascript','storage.js':'text/javascript','gamepad.js':'text/javascript','app.js':'text/javascript','display.js':'text/javascript','installation.js':'text/javascript','installation-worker.js':'text/javascript','spotter.js':'text/javascript','postcard.js':'text/javascript',
 'share.js':'text/javascript','qrcode.js':'text/javascript','model-worker.js':'text/javascript','duel.js':'text/javascript','counterturn.js':'text/javascript','counterturn-ui.js':'text/javascript','fold-card.js':'text/javascript','shadow-stand.js':'text/javascript','shadow-carve.js':'text/javascript','shadow-workshop.js':'text/javascript',
  'shadow-repair.js':'text/javascript','shadow-repair-ui.js':'text/javascript',
  'spectator-call.js':'text/javascript','spectator-display.js':'text/javascript',
  'partner-repair.js':'text/javascript','partner-repair-ui.js':'text/javascript',
 'partner-network-ui.js':'text/javascript','partner-card.js':'text/javascript',
'shadow-cross-section.js':'text/javascript','light-card.js':'text/javascript','welcome-diagram.js':'text/javascript',
  'booth-client.js':'text/javascript','booth.html':'text/html','booth-board.js':'text/javascript','booth-preview.js':'text/javascript','booth-wall.js':'text/javascript','booth.css':'text/css',
 'shadow-score.html':'text/html','shadow-score.css':'text/css','shadow-score.js':'text/javascript','shadow-score-ui.js':'text/javascript'
};
function start(port=4173,{booth=false,host=booth?'0.0.0.0':'127.0.0.1'}={}){
  return new Promise((resolve,reject)=>{
    const roomModule=booth?require('./booth-room.cjs'):null;
    const lanAddresses=booth&&['0.0.0.0','::'].includes(host)?[...new Set(Object.values(require('node:os').networkInterfaces())
      .flat().filter(a=>a&&a.family==='IPv4'&&!a.internal&&roomModule.privateHost(a.address)).map(a=>a.address))]:[];
    const room=booth?roomModule.createRoom({lanAddresses}):null;
    const server=http.createServer(async(req,res)=>{
      let url;try{url=new URL(req.url,'http://localhost');}catch(_){res.writeHead(400);return res.end();}
      if(url.pathname.startsWith('/booth-api/')){
        if(!room){res.writeHead(404);return res.end();}
        try{await room.handle(req,res,url);}catch(_){if(!res.headersSent)res.writeHead(500);res.end();}
        return;
      }
      let name;
      try{name=decodeURIComponent(url.pathname.slice(1))||'index.html';}
      catch(_){res.writeHead(400);return res.end();}
      if(!['GET','HEAD'].includes(req.method)||!Object.hasOwn(files,name)){res.writeHead(404);return res.end();}
      fs.readFile(path.join(__dirname,name),(err,data)=>{
        if(err){res.writeHead(500);return res.end();}
        res.writeHead(200,{'Content-Type':files[name]+(files[name]==='font/woff2'?'':'; charset=utf-8'),'Cache-Control':'no-cache',
          'X-Content-Type-Options':'nosniff','X-Frame-Options':'SAMEORIGIN'});
        res.end(req.method==='HEAD'?undefined:data);
      });
    });
    server.once('error',reject);
    server.requestTimeout=10000;server.headersTimeout=10000;
    server.listen(port,host,()=>resolve({server,room,url:'http://127.0.0.1:'+server.address().port+'/'}));
  });
}
if(require.main===module){
  const booth=process.argv.includes('--booth');
  start(4173,{booth}).then(({url,room})=>{
    process.stdout.write('Cloudform is running at '+url+'\n');
    if(booth){
      process.stdout.write('Shared booth enabled on your local network. Use a trusted private network only.\n');
      for(const group of Object.values(require('node:os').networkInterfaces()))for(const addr of group||[])
        if(addr.family==='IPv4'&&!addr.internal&&require('./booth-room.cjs').privateHost(addr.address))
          process.stdout.write('Booth address: http://'+addr.address+':4173/\n');
      if(process.stdin.isTTY&&process.stdout.isTTY)require('./booth-operator.cjs').attach(room);
    }
  })
    .catch(e=>{process.stderr.write(String(e.message)+'\n');process.exitCode=1;});
}
module.exports={start};
