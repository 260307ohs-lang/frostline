import * as THREE from 'three';

// Bake only the playable rectangle. RG stores signed road offset and axis,
// B stores soft contact shadows and A contains a mask for the wide lanes.
export function groundAtlas({kit,world,def}) {
  const half=def.half, size=1024, step=half*2/size;
  const data=new Uint8Array(size*size*4);
  const pixel=x=>Math.max(0,Math.min(size-1, Math.floor((x+half)/step)));
  const worldAt=i=>(i+.5)*step-half;
  const visit=(x,z,hx,hz,fn)=>{
    const endI=pixel(x+hx), endJ=pixel(z+hz);
    for(let j=pixel(z-hz);j<=endJ;j++){
      const dz=worldAt(j)-z;
      for(let i=pixel(x-hx);i<=endI;i++)fn((i+j*size)*4,worldAt(i)-x,dz);
    }
  };
  for(const b of world.cols){
    if(!(b.mask&1)||b.glass||b.barrel||b.prop||b.hy<.095||b.hx*b.hz>170)continue;
    const above=b.cy-b.hy-world.height(b.cx,b.cz);
    if(above>.73 || above+b.hy*2<.14)continue;
    const cos=b.m?.[0]??1, sin=b.m?.[2]??0;
    const blur=.38+Math.max(0,above)*.78+Math.min(b.hy,.9)*.48;
    const car=b.matName==='thinmetal'&&Math.abs(b.hx-2.15)<.01;
    const deep=car?1:Math.max(.18,1-Math.max(0,above)*.69);
    visit(b.cx,b.cz,Math.abs(cos)*b.hx+Math.abs(sin)*b.hz+blur,
      Math.abs(sin)*b.hx+Math.abs(cos)*b.hz+blur,(i,x,z)=>{
      const u=Math.max(0,Math.abs(x*cos+z*sin)-b.hx);
      const v=Math.max(0,Math.abs(z*cos-x*sin)-b.hz);
      const weight=Math.max(0,1-Math.sqrt(u*u+v*v)/blur);
      data[i+2]=Math.max(data[i+2],255*weight*weight*deep);
    });
  }
  for(const road of kit.roads){
    if(road.w<2.7)continue;
    const width=Math.min(5.7,road.w/2);
    for(let j=1;j<road.pts.length;j++){
      const [x,z]=road.pts[j-1], [X,Z]=road.pts[j];
      const dx=X-x,dz=Z-z,len=Math.hypot(dx,dz);
      if(len<1)continue;
      const ux=dx/len,uz=dz/len;
      const vertical=Math.abs(uz)>Math.abs(ux);
      visit((X+x)/2,(Z+z)/2,Math.abs(dx)/2+width,Math.abs(dz)/2+width,(i,a,b)=>{
        const t=Math.abs(a*ux+b*uz);
        const h=(b*ux-a*uz)*(vertical?-Math.sign(uz):Math.sign(ux));
        if(Math.abs(h)>width||t>len/2+.25)return;
        const d=Math.round(128+h*21);
        if(data[i] && Math.abs(data[i]-128)<Math.abs(d-128))return;
        data[i]=d;
        data[i+1]=vertical?255:0;
        data[i+3]=road.w>8?255:125;
      });
    }
  }
  const map=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
  map.minFilter=map.magFilter=THREE.LinearFilter;
  map.needsUpdate=true;
  return map;
}
