// Poly Haven CC0 surface pairs, packed side by side. Credits in licenses.
import powder from './surfaces/snow_floor.jpg';
import footprints from './surfaces/snow_01.jpg';
import churned from './surfaces/snow_03.jpg';
import tracks from './surfaces/snow_05.jpg';
import rock from './surfaces/rock_face_03.jpg';
import asphalt from './surfaces/asphalt_02.jpg';
import concrete from './surfaces/concrete_wall_007.jpg';
import planks from './surfaces/wood_planks_dirt.jpg';
import log from './surfaces/rough_wood.jpg';
import brick from './surfaces/red_brick_03.jpg';
import boards from './surfaces/wood_floor_deck.jpg';
import roof from './surfaces/roof_tiles_14.jpg';
import plaster from './surfaces/plastered_wall_02.jpg';
import bark from './surfaces/bark_willow_02.jpg';
import rust from './surfaces/rusty_metal_02.jpg';
import { LAYER } from '../world/layers.js';

// Mean brightnesses are sRGB. Subtle color variation is retained under
// each map's existing vertex tints. Last column swaps wood grain direction.
const profiles = {
  snow:     [powder,     232, .38, .08, .60, .86],
  packed:   [footprints, 211, 1.3, .24, 1.35, .64],
  slush:    [churned,    177, .79, .28, .87, .51],
  tread:    [tracks,     193, .94, .32, 1.24, .52],
  rock:     [rock,       175, 1.3, .37, 1.23, .77],
  asphalt:  [asphalt,     91, 1.12,.42, .94, .52],
  concrete: [concrete,   200, 1.65,.43, 1.43, .78],
  planks:   [planks,     200, 1.31,.34, 1.12, .69, true],
  logs:     [log,        203, 1.52,.32, 1.07, .76, true],
  brick:    [brick,      204, 1.34,.53, 1.40, .78],
  woodfloor:[boards,     198, 1.0, .31, 1.04, .46],
  shingle:  [roof,       186, 1.22,.33, 1.0, .69],
  plaster:  [plaster,    222, 2.2, .34, 1.42, .8],
  bark:     [bark,       174, 1.1, .45, 1.19, .86],
  rust:     [rust,       178, .79, .35, 1.19, .68]
};
export const hasScan = name => Object.hasOwn(profiles,name);
const byte = x => Math.min(255,Math.max(0,x));
export async function fillSurfaces(A,B,S) {
  const canvas=document.createElement('canvas');
  canvas.width=S*2;
  canvas.height=S;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  await Promise.all(Object.entries(profiles).map(async ([name,profile])=>{
    const [url,level,contrast,color,relief,rough,rotate]=profile;
    const img=new Image();
    img.src=url;
    await img.decode();
    ctx.drawImage(img,0,0);
    const pix=ctx.getImageData(0,0,S*2,S).data;
    let mean=0;
    const offset=LAYER[name]*S*S*4;
    for(let y=0;y<S;y++) for(let x=0;x<S;x++) {
      const p=4*(2*y*S+x);
      mean+=.27*pix[p]+.61*pix[p+1]+.12*pix[p+2];
    }
    mean/=S*S;
    for(let y=0;y<S;y++) for(let x=0;x<S;x++){
      const p=4*(rotate?2*x*S+y:2*(S-y-1)*S+x);
      const n=p+S*4;
      const q=offset+4*(y*S+x);
      const l=.27*pix[p]+.61*pix[p+1]+.12*pix[p+2];
      let value=level+(l-mean)*contrast;
      let nx=(pix[n]-128)*relief, ny=(pix[n+1]-128)*relief;
      if(rotate){const t=nx;nx=-ny;ny=t;}
      if(name==='logs'){
        const t=(y%64)/32-1;
        value*=1-.16*t*t-.37*Math.abs(t)**16;
        ny+=t*61;
      }
      for(let k=0;k<3;k++)A[q+k]=byte(value+(pix[p+k]-l)*color);
      A[q+3]=255;
      B[q]=byte(128+nx);
      B[q+1]=byte(128+ny);
      B[q+2]=byte(255*rough-(l-mean)*.5);
      B[q+3]=byte(128+(value-level)*1.25);
    }
  }));
}
