import * as THREE from 'three';

// One shared, tileable microdetail map. Channels store stipple, abrasion,
// diagonal twill and a soft long-grain pattern. Mipmaps suppress shimmer.
let detail;
export function finishMap() {
  if (detail) return detail;
  const size = 256;
  const data = new Uint8Array(size*size*4);
  let seed = 719;
  const rand = () => ((seed = Math.imul(seed,1664525)+1013904223) >>> 0)/4294967296;
  for(let y=0;y<size;y++) {
    const line = rand();
    for(let x=0;x<size;x++){
      const i=(y*size+x)*4;
      data[i]=rand()*255;
      data[i+2]=128 + 62*Math.cos((x+y)*Math.PI/4) + 54*Math.sin(y*Math.PI/2);
      data[i+3]=255*(.55*line+.45*rand());
    }
  }
  for(let i=0;i<315;i++) {
    const x=rand()*size, y=rand()*size, len=3+rand()**4*47;
    const slope=(rand()-.5)*(i%5===0?2:.36);
    for(let u=0;u<len;u++){
      const k=(((Math.floor(y+u*slope)&255)*size)+(Math.floor(x+u)&255))*4;
      data[k+1]=255*Math.sin(Math.PI*u/len)*(.35+.65*rand());
    }
  }
  detail = new THREE.DataTexture(data,size,size);
  detail.wrapS=detail.wrapT=THREE.RepeatWrapping;
  detail.generateMipmaps=true;
  detail.minFilter=THREE.LinearMipmapLinearFilter;
  detail.magFilter=THREE.LinearFilter;
  detail.needsUpdate=true;
  return detail;
}

export const finishColor = `
  float edge=step(1.5,vA.w);
  float paint=vA.w-2.0*edge;
  float metal=step(.08,vA.y)*step(.18,vA.x);
  float cloth=step(.79,vA.x)*(1.0-step(.05,vA.y));
  vec2 coord=vec2(vOP.z+vOP.x*.68,vOP.y+vOP.x*.48);
  vec4 grain=texture(tFinish,coord*vec2(6.0,9.0));
  float fz=vn(coord*56.0);
  float cloud=vn(coord*17.0+vOP.xy*15.);
  float soft=vn(coord*106.);
  float brushed=grain.a-.5;
  float grit=grain.r-.5;
  float wear=clamp(edge*(.12+smoothstep(.42,.87,soft)*.59)+grain.g*.61,0.,1.);
  float cm=step(.5,paint)*step(.5,uCamo);
  vec3 baseColor=diffuseColor.rgb;
  diffuseColor.rgb=mix(baseColor,camoCol(baseColor,uCamo,vOP),cm);
  float weave=grain.b-.5;
  float mottling=(cloud-.5)*.31+(fz-.5)*.16;
  float thread=1.0+weave*.27+grit*.26+mottling;
  float canvas=vn(vOP.xy*28.+vOP.z*15.);
  thread*=1.0-.095*smoothstep(.6,.68,canvas)-.085*smoothstep(.65,.72,cloud);
  float panel=1.0+brushed*.19+grit*.16+mottling*.5;
  diffuseColor.rgb*=mix(panel,thread,cloth);
  float wood=(1.-metal)*(1.-cloth)*step(.48,vA.x)*step(vA.x,.54)*step(baseColor.b*2.5,baseColor.r);
  diffuseColor.rgb*=1.0+wood*(.23*sin(vOP.y*1200.+cloud*9.)+.29*brushed);
  float blackSteel=metal*(1.-cm)*(1.-smoothstep(.045,.23,baseColor.r));
  diffuseColor.rgb+=blackSteel*vec3(.037,.042,.047)*(.8+fz*.4);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.37,.395,.41),wear*(.33*metal+.046)*(1.-.64*cm));
  float sn=uSnow*smoothstep(.35,.8,normalize(vWN).y+(fz-.5)*.9);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.95,.98),sn);
`;
export const armWeave = `
  if(cloth>.5 && vOP.y<-.025 && baseColor.r>.14){
    // Reinforced seams follow the length of the rotating sleeve.
    float section=abs(vOP.x*.98-vOP.z*.2);
    float seam=1.-smoothstep(.00045,.0014,section);
    float topStitch=(1.-smoothstep(.00022,.00068,abs(section-.0021)))
                   *smoothstep(-.32,.08,sin(vOP.y*1340.));
    diffuseColor.rgb*=1.-seam*.48+topStitch*.26;
    float tape=smoothstep(.004,.005,section)*(1.-smoothstep(.007,.008,section));
    diffuseColor.rgb*=1.-tape*.13;
    float crease=sin(vOP.y*222.+vOP.x*43.+cloud*6.);
    diffuseColor.rgb*=1.-.22*pow(max(0.,crease),6.);
  }
`;
export const finishRough = `
  roughnessFactor=clamp(vA.x + .12*(fz-.5)+.11*brushed-.12*wear,.10,1.);
  metalnessFactor=vA.y*(1.-sn);
  if(uCamo>4.5 && paint>.5){
    metalnessFactor=.92;
    roughnessFactor=.20+fz*.16;
  }
`;
export const finishNormal = `
  normal=normalize(normal+vec3(grit,brushed,weave)*(.029+cloth*.059+metal*.026));
`;
export const weaponLight = `
  // Cool sky and snow bounce are intentionally broad at grazing angles.
  vec3 eye=normalize(vViewPosition);
  vec3 bounce=reflect(-eye,normal);
  float upper=smoothstep(-.1,.55,bounce.y);
  float side=pow(max(0.,dot(bounce,normalize(vec3(-.85,.32,-.41)))),5.);
  float fresnel=pow(1.-clamp(dot(normal,eye),0.,1.),3.);
  float spill=.45+.55*uLv.a;
  vec3 skyTint=mix(vec3(.79,.85,.92),vec3(.70,.85,1.),upper);
  vec3 softbox=skyTint*(.014+.042*upper+.08*side);
  totalEmissiveRadiance+=spill*(
    softbox*(.20+metal*.59+fresnel*.65)*(1.12-.6*roughnessFactor)
    + diffuseColor.rgb*(.115+.16*max(0.,dot(normal,normalize(vec3(-.81,.58,.5)))))
    + vec3(.16,.17,.18)*wear*(.19+.55*metal)*(.48+.52*upper)
  );
`;
export const soldierLight = `
  float rim = 1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
  totalEmissiveRadiance+=(diffuseColor.rgb*.5+vec3(.018,.021,.026))*(.15+rim*rim*rim*.64);
  totalEmissiveRadiance+=cloth*(vec3(.007,.009,.012)+.12*diffuseColor.rgb)*(.45+.55*normal.y);
  if(vA.x < .1 && vA.y>.65){
    vec3 reflected=reflect(-normalize(vViewPosition),normal);
    float horizon=smoothstep(-.26,.15,reflected.y);
    float stripe=1.0-smoothstep(.03,.15,abs(reflected.y-.16));
    totalEmissiveRadiance+=vColor.rgb*(.24*horizon+.34*stripe)+vec3(.09,.12,.15)*stripe;
  }
`;
