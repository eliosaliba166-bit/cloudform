// Build and rasterize exhibition sculptures away from the display's UI thread.
if(typeof CloudSoftware==='undefined')importScripts('geometry.js','surface.js','mesh.js','software.js');
const raster=CloudSoftware.createRasterizer(),meshes=new Map();let detailRaster=null,fineRaster=null;
self.onmessage=event=>{
  const {id,key,front,side,palette,angle,detail}=event.data;
  try{
    let mesh=meshes.get(key);
    if(mesh)meshes.delete(key);
    else mesh=CloudMesh.build(front,side,1);
    meshes.set(key,mesh);if(meshes.size>8)meshes.delete(meshes.keys().next().value);
    const active=detail==='fine'?(fineRaster||=CloudSoftware.createRasterizer(1632,1176)):
      detail?(detailRaster||=CloudSoftware.createRasterizer(816,588)):raster;
    const raw=active.draw(mesh,angle,palette,.24);
    const pixels=detail==='fine'?CloudSoftware.resolve2x(raw,816,588):raw.slice();
    self.postMessage({id,pixels:pixels.buffer},[pixels.buffer]);
  }catch(error){self.postMessage({id,error:String(error.message||error)});}
};
