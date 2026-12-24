// Cross-check every built-in sculpture with the independent Python STL auditor.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const G=require('./geometry.js'),mesh=require('./mesh.js');
const exporter=require('./model-export.js'),{specs}=require('./circuit.js');
const audience=require('./audience-pick.js');

function main(){
  const python=path.resolve(process.argv[2]||'');
  if(!process.argv[2]||!fs.existsSync(python))throw Error('Pass the Python executable path.');
  const root=path.resolve(__dirname),stage=fs.mkdtempSync(path.join(root,'stl-corpus-'));
  const file=path.join(stage,'sample.stl'),results=[];
  const cases=[...Array.from({length:9},(_,i)=>({name:G.pieceName(i),masks:G.silhouettes(i)})),
    ...specs.map(s=>({name:s.name,masks:G.customSilhouettes(s)}))];
  for(let cloudStyle=0;cloudStyle<3;cloudStyle++)for(let cityStyle=3;cityStyle<=5;cityStyle++){
    const spec=audience.spec({revision:1,cloudStyle,cityStyle});
    cases.push({name:'Audience / '+spec.name,masks:G.customSilhouettes(spec)});
  }
  try{
    for(const {name,masks} of cases){
      try{
        const {data,method}=exporter.encodeSurface(masks.front,masks.side,mesh.build);
        fs.writeFileSync(file,Buffer.from(data));
        const run=spawnSync(python,['-B',path.join(root,'verify_stl.py'),file],
          {encoding:'utf8',windowsHide:true,timeout:60000,maxBuffer:1024*1024});
        if(run.error||run.status!==0)throw Error(run.error?.message||run.stderr.trim());
        const audit=JSON.parse(run.stdout);
        if(audit.status!=='pass'||Math.abs(Math.max(...audit.boundsMm.map(([a,b])=>b-a))-80)>.01)
          throw Error('Unexpected audit result.');
        results.push({name,method,triangles:audit.triangles,closedEdges:audit.closedEdges,status:'pass'});
      }catch(error){results.push({name,status:'fail',error:error.message});}
    }
    const report={scope:'Built-in and bounded audience STL corpus, independent Python topology audit',results};
    const json=JSON.stringify(report,null,2)+'\n';
    if(process.argv[3])fs.writeFileSync(path.resolve(process.argv[3]),json);
    console.log(json.trimEnd());
    if(results.some(r=>r.status!=='pass'))process.exitCode=1;
  }finally{
    if(path.dirname(stage)===root&&/^stl-corpus-[A-Za-z0-9]+$/.test(path.basename(stage)))
      fs.rmSync(stage,{recursive:true,force:true});
    else throw Error('Unexpected temporary directory.');
  }
}
try{main();}catch(error){console.error(error.stack);process.exitCode=1;}
