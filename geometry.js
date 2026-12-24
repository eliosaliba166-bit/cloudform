(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Cloudform = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const N = 49, MID = 24, THRESHOLD = 0.90;
  const emptyMask = () => new Uint8Array(N * N);
  const ellipse = (x,y,cx,cy,rx,ry) => ((x-cx)/rx)**2 + ((y-cy)/ry)**2 <= 1.000001;
  function silhouettes(id) {
    const front = emptyMask(), side = emptyMask();
    const v = ((id % 9) + 9) % 9;
    for (let y = 5; y <= 39; y++) for (let x = 0; x < N; x++) {
      const crown=24+(Math.floor(v/3)-1)*3;
      const standardCloud = ellipse(x,y,crown,17,9+(v%3),12) ||
        ellipse(x,y,14+(v%3)-1,25,10+Math.floor(v/3),10) ||
        ellipse(x,y,35+(v%3)-1,24,10,9+Math.floor(v/3)) ||
        ellipse(x,y,24,32,20,7);
      // Three cloud profiles give the finished gallery a varied silhouette.
      const variant=v%3;
      const cloud = v<3 ? standardCloud : v<6 ?
        ellipse(x,y,18+variant*2,17,8,12) || ellipse(x,y,12,27,9,9) ||
        ellipse(x,y,31+variant,24,11,10) || ellipse(x,y,25,32,21,7) :
        ellipse(x,y,28+variant,16,8,11) || ellipse(x,y,14+variant,24,9,10) ||
        ellipse(x,y,38,26,9,9) || ellipse(x,y,24,32,19,7);
      if (cloud) front[y*N+x] = 1;
      const leftTop = 23 - (v%3)*2-Math.floor(v/3), rightTop = 16 + (v%3)*2+Math.floor(v/3);
      const center=24+(Math.floor(v/3)-1)*2;
      const tower = (y>=5&&y<15&&Math.abs(x-center)<=Math.floor((y-5)/3)) ||
        (x >= center-2 && x <= center+2 && y >= 10) ||
        (x >= center-4 && x <= center+4 && y >= 15) ||
        (x >= 7 && x <= 16 && y >= leftTop) ||
        (x >= 31 && x <= 41 && y >= rightTop) || y >= 36;
      const twin = (y>=5 && Math.abs(x-(16+variant))<=Math.min(4,Math.floor((y-5)/3))) ||
        (y>=10 && Math.abs(x-(33-variant))<=Math.min(4,Math.floor((y-10)/2))) ||
        (y>=17 && x>=12+variant && x<=20+variant) || (y>=20 && x>=29-variant && x<=37-variant) ||
        (y>=28 && x>=6 && x<=43) || y>=36;
      const terraces = (y>=5 && Math.abs(x-(24+variant-1))<=Math.min(2,Math.floor((y-5)/3))) ||
        (y>=13 && Math.abs(x-(24+variant-1))<=4) || (y>=21 && Math.abs(x-(24+variant-1))<=7) ||
        (y>=26 && x>=7 && x<=15) || (y>=19 && x>=35 && x<=40) || y>=34;
      const city = v<3 ? tower : v<6 ? twin : terraces;
      const window = y < 35 && y >= 20 && (y+Math.floor(v/3))%5 < 2 &&
        ((x===9||x===10||x===13||x===14)||(x===33||x===34||x===37||x===38));
      if (city && !window) side[y*N+x] = 1;
    }
    return { front, side };
  }
  function customSilhouettes(spec={}) {
    const clamp=(n,a,b)=>Math.max(a,Math.min(b,Math.round(Number(n)||0)));
    const shift=clamp(spec.cloudShift,-5,5),spire=24+clamp(spec.spireShift,-5,5);
    const cloudStyle=clamp(spec.cloudStyle,0,2),cityStyle=clamp(spec.cityStyle,0,5);
    const front=emptyMask(),side=emptyMask();
    for(let y=5;y<=39;y++) for(let x=0;x<N;x++){
      const cloud=cloudStyle===1?
        ellipse(x,y,24+shift,17,8,12)||ellipse(x,y,13+shift*.4,27,11,8)||ellipse(x,y,35,28,12,7)||ellipse(x,y,24,33,21,6):
        cloudStyle===2?ellipse(x,y,24+shift,18,11,13)||ellipse(x,y,15,26,10,9)||ellipse(x,y,34+shift*.4,23,9,10)||ellipse(x,y,24,32,18,7):
        ellipse(x,y,24+shift,17,9,12)||ellipse(x,y,13+shift*.4,25,10,10)||ellipse(x,y,35+shift*.4,24,10,9)||ellipse(x,y,24,32,20,7);
      if(cloud)front[y*N+x]=1;
      const classic=(x===spire&&y>=5)||(x>=spire-2&&x<=spire+2&&y>=10)||
        (x>=spire-4&&x<=spire+4&&y>=15)||(x>=7&&x<=16&&y>=23)||
        (x>=32&&x<=41&&y>=16)||y>=36;
      const tower=cityStyle===1?
        (y>=5&&Math.abs(x-spire)<=Math.min(7,Math.floor((y-5)/4)))||(x>=6&&x<=19&&y>=28)||(x>=31&&x<=42&&y>=22)||y>=36:
        cityStyle===2?
        (x===spire&&y>=5)||(Math.abs(x-spire)<=3&&y>=11)||(x>=34&&x<=38&&y>=9)||(x>=31&&x<=41&&y>=17)||(x>=7&&x<=16&&y>=26)||y>=36:classic;
      const cupCenter=24+Math.round((spire-24)*.6),dx=x-cupCenter;
      const handle=(ellipse(dx,y,-12,15,7,9)||ellipse(dx,y,12,15,7,9))&&
        !ellipse(dx,y,-12,15,3.5,5)&&!ellipse(dx,y,12,15,3.5,5);
      const cup=(y<=7&&Math.abs(dx)<=12)||(y>=8&&y<=24&&Math.abs(dx)<=12-(y-8)*.47)||handle||
        (y>=23&&y<=31&&Math.abs(dx)<=2)||(y>=31&&y<=34&&Math.abs(dx)<=7)||
        (y>=35&&Math.abs(dx)<=11);
      const controllerCord=y<=17&&Math.abs(dx-2*Math.sin((y-5)*.45))<=1.4;
      const controllerBody=ellipse(dx,y,0,22,16,9)||ellipse(dx,y,-12,30,6,9)||ellipse(dx,y,12,30,6,9);
      const dpad=(Math.abs(dx+8)<=1.4&&Math.abs(y-22)<=3.5)||(Math.abs(dx+8)<=3.5&&Math.abs(y-22)<=1.4);
      const buttons=ellipse(dx,y,8,19,1.5,1.5)||ellipse(dx,y,5,22,1.5,1.5)||
        ellipse(dx,y,11,22,1.5,1.5)||ellipse(dx,y,8,25,1.5,1.5);
      const controller=controllerCord||(controllerBody&&!dpad&&!buttons);
      const ribbon=y<=22&&(Math.abs(dx-(-8+(y-5)*.42))<=2.5||Math.abs(dx-(8-(y-5)*.42))<=2.5);
      const medalDisk=ellipse(dx,y,0,29,11,10);
      const starRadius=3.1+1.4*Math.cos(5*(Math.atan2(y-29,dx)+Math.PI/2));
      const medal=ribbon||(medalDisk&&Math.hypot(dx,y-29)>starRadius);
      const window=y<36&&y>=20&&y%4===0&&((x>=9&&x<=14&&x%3===0)||(x>=33&&x<=39&&x%3===0));
      if(cityStyle===3?cup:cityStyle===4?controller:cityStyle===5?medal:tower&&!window) side[y*N+x]=1;
    }
    const bases=[front.slice(),side.slice()],masks=[front,side];
    for(const edit of (Array.isArray(spec.edits)?spec.edits:[]).slice(0,600)){
      if(!edit||!Number.isInteger(edit.x)||!Number.isInteger(edit.y)||![0,1].includes(edit.view))continue;
      const mask=masks[edit.view];
      for(let y=Math.max(5,edit.y-1);y<=Math.min(39,edit.y+1);y++)
        for(let x=Math.max(2,edit.x-1);x<=Math.min(46,edit.x+1);x++)
          if((x-edit.x)**2+(y-edit.y)**2<=2)mask[y*N+x]=edit.add?1:0;
    }
    // Keep at least one pixel in every row so both views remain constructible.
    let restoredRows=0;
    for(let view=0;view<2;view++)for(let y=5;y<=39;y++){
      const start=y*N;
      if(!masks[view].subarray(start,start+N).some(Boolean)){
        masks[view].set(bases[view].subarray(start,start+N),start);
        restoredRows++;
      }
    }
    return {front,side,restoredRows};
  }
  function buildHull(front, side) {
    if (front.length !== N*N || side.length !== N*N) throw Error('Invalid mask size');
    const voxels = new Uint8Array(N*N*N);
    const at = (x,y,z) => x + N*(z+N*y);
    for (let y = 0; y < N; y++) {
      const xs = [], zs = [];
      for (let x = 0; x < N; x++) {
        if (front[y*N+x]) xs.push(x);
        if (side[y*N+x]) zs.push(x);
      }
      if (!!xs.length !== !!zs.length) throw Error('Incompatible silhouette row ' + y);
      for (const x of xs) for (const z of zs) voxels[at(x,y,z)] = 1;
    }
    const surface = [];
    for (let y = 0; y < N; y++) for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      if (!voxels[at(x,y,z)]) continue;
      if (x === 0 || x === N-1 || y === 0 || y === N-1 || z === 0 || z === N-1 ||
        !voxels[at(x-1,y,z)] || !voxels[at(x+1,y,z)] ||
        !voxels[at(x,y-1,z)] || !voxels[at(x,y+1,z)] ||
        !voxels[at(x,y,z-1)] || !voxels[at(x,y,z+1)]) {
        let nx=0, ny=0, nz=0;
        const occupied=(a,b,c)=>a>=0&&a<N&&b>=0&&b<N&&c>=0&&c<N ? voxels[at(a,b,c)] : 0;
        for(let u=-1;u<=1;u++) for(let v=-1;v<=1;v++){
          nx+=occupied(x-2,y+u,z+v)-occupied(x+2,y+u,z+v);
          ny+=occupied(x+u,y-2,z+v)-occupied(x+u,y+2,z+v);
          nz+=occupied(x+u,y+v,z-2)-occupied(x+u,y+v,z+2);
        }
        const length=Math.hypot(nx,ny,nz)||1;
        surface.push([x,y,z,nx/length,ny/length,nz/length]);
      }
    }
    return { surface };
  }
  function project(surface, degrees) {
    const a = degrees * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const radius = (Math.abs(c) + Math.abs(s)) / 2;
    const mask = emptyMask(), outside = new Set();
    for (const [x,y,z] of surface) {
      const px = MID + (x-MID)*c + (z-MID)*s;
      const lo = Math.ceil(px-radius-1e-8), hi = Math.floor(px+radius+1e-8);
      for (let q = lo; q <= hi; q++) {
        if (q >= 0 && q < N) mask[y*N+q] = 1;
        else outside.add(y*200+q);
      }
    }
    mask.outside = outside.size;
    return mask;
  }
  function similarity(projection, target) {
    let both = 0, union = projection.outside || 0;
    for (let i = 0; i < N*N; i++) {
      if (projection[i] && target[i]) both++;
      if (projection[i] || target[i]) union++;
    }
    return union ? both/union : 1;
  }
  // A small blur tolerates rasterization differences between the hull and its target.
  function softShadowSimilarity(projection,target) {
    const blur=mask=>{
      const tmp=new Float32Array(N*N),out=new Float32Array(N*N);
      for(let y=0;y<N;y++)for(let x=0;x<N;x++){
        let v=0;for(let d=-2;d<=2;d++)if(x+d>=0&&x+d<N)v+=mask[y*N+x+d];
        tmp[y*N+x]=v;
      }
      for(let y=0;y<N;y++)for(let x=0;x<N;x++){
        let v=0;for(let d=-2;d<=2;d++)if(y+d>=0&&y+d<N)v+=tmp[(y+d)*N+x];
        out[y*N+x]=v;
      }
      return out;
    };
    const a=blur(projection),b=blur(target);let dot=0,aa=0,bb=0;
    for(let i=0;i<a.length;i++){dot+=a[i]*b[i];aa+=a[i]*a[i];bb+=b[i]*b[i];}
    return aa&&bb?dot/Math.sqrt(aa*bb)/(1+(projection.outside||0)/Math.max(1,bb/25/25)):0;
  }
  const normalize = a => ((a % 360) + 360) % 360;
  function distance(a,b) { const d = Math.abs(normalize(a)-normalize(b)); return Math.min(d,360-d); }
  // Each sculpture has its own starting orientation around the vertical axis.
  const offsets=[0,137,255,68,190,312,115,224,42];
  const pieceNames=['Cumulus Quay','Harbor Mist','Evening Port','Twin Spires','Spire District',
    'Towers at Dusk','City Steps','Art Deco Heights','Crown District'];
  const pieceName=id=>pieceNames[((id%9)+9)%9];
  const secondViewName=spec=>({3:'Trophy',4:'Controller',5:'Medal'}[spec?.cityStyle]||'Skyline');
  function certifiedViews(id=0) {
    const offset=offsets[((id%9)+9)%9];
    return [normalize(-offset),normalize(90-offset)];
  }
  const orientationOffset = id => offsets[((id%9)+9)%9];
  // The orientation cap keeps two visually similar opposite views distinct.
  const orientationScore=(angle,center)=>Math.max(0,1-distance(angle,center)/120);
  const alignment = (angle, view, id=0) => orientationScore(angle,certifiedViews(id)[view]);
  function canPin(score, angle, previous) {
    return score >= THRESHOLD-1e-9 && (previous == null || distance(angle, previous) >= 55);
  }
  function createModel(id) {
    const masks = silhouettes(id);
    return { ...masks, ...buildHull(masks.front, masks.side), id };
  }
  return { N, MID, THRESHOLD, emptyMask, silhouettes, customSilhouettes, buildHull, project, similarity,softShadowSimilarity,
    normalize, distance, certifiedViews, orientationOffset, orientationScore,alignment, canPin, createModel, pieceName,secondViewName };
});
