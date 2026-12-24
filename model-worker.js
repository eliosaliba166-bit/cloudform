// Generate the validated STL away from the game interface.
if(typeof CloudMesh==='undefined')importScripts('geometry.js','surface.js','mesh.js','model-export.js');
self.onmessage=event=>{
  try{
    const {front,side}=event.data;
    const {data,method}=CloudModelExport.encodeSurface(front,side,CloudMesh.build);
    self.postMessage({data,method},[data]);
  }catch(error){self.postMessage({error:String(error.message||error)});}
};
