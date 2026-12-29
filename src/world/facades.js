// Cladding and joinery live in each existing facade's local frame.
// The opening list, collision geometry and map generator RNG stay independent.
const iron=0x394651, zinc=0x8f9d9f, timber=0x76503b, ivory=0xe8d5af;
const trim=(k,mat,x,y,z,w,h,d,color,extra={})=>k.box(mat,x,y,z,w,h,d,
  {color,snow:false,skip:'n',detail:mat!=='glow'&&Math.max(w,h,d)<1.9&&Math.min(w,h,d)<.08,...extra,col:false});
function plate(k,x,y,z,w,h,color,glow=0){
  k.poly(glow?'glow':'plain',[[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z]],
    {color,glow,snow:false});
}
function sconce(k,x,y,z,wide=false){
  trim(k,'plain',x,y-.08,z,.14,.42,.085,iron);
  trim(k,'plain',x,y+.29,z+.115,.07,.055,.24,iron);
  trim(k,'glow',x,y,z+.19,.158,.26,.16,wide?0xc7efff:0xffc27a,{glow:1.85});
  for(const h of [y-.035,y+.25])trim(k,'plain',x,h,z+.19,.216,.042,.21,iron);
  for(const s of [-1,1])trim(k,'plain',x+s*.072,y,z+.268,.018,.25,.025,iron);
  k.detailLamp(x,y+.09,z+.49,wide?0xb2dfff:0xffb569,.55,4.6);
}
export function facade(k,L,H,t,out,windows,pieces,o) {
  if(L<2.8||H<1.85||k.def.indoor)return;
  const z=t/2;
  const cabin=['logs','planks','bark'].includes(out);
  const urban=['city','capital','fest'].includes(k.def.id);
  const chalet=cabin&&['village','xmas','resort','fest'].includes(k.def.id);
  const beam=cabin?'planks':'concrete';
  const frame=cabin?0x633e2a:0x737d83;
  const cap=windows.every(q=>(q.y||0)+q.h < H-.15);
  if(cap){
    trim(k,beam,0,H-.145,z+.042,L+.03,.145,.12,frame);
    if(chalet||urban)trim(k,'plain',0,H-.042,z+.102,L+.07,.043,.155,chalet?ivory:zinc);
  }
  for(const [a,b,y0,y1] of pieces){
    const span=b-a,x=(a+b)/2;
    if(y0>.02||span<.32)continue;
    if(y1>.38){
      trim(k,cabin?'planks':'concrete',x,.01,z+.021,span,.20,.07,cabin?0x543d33:0x687177);
      trim(k,'plain',x,.213,z+.04,span,.025,.086,cabin?0xb69971:zinc,{metal:.38});
    }
    if(y1<H-.01)continue;
    for(const side of [-1,1]){
      const corner=side<0?a:b;
      if(Math.abs(corner)<L/2-.03)continue;
      const X=corner-side*.098;
      trim(k,beam,X,0,z+.04,.195,H,.14,frame,{vert:true});
      for(const h of [.08,H-.32])trim(k,'plain',X,h,z+.102,.215,.095,.08,iron,{metal:.46});
      if(chalet){
        trim(k,'planks',X-side*.36,H-.54,z+.059,.93,.104,.106,0xaa7e54,{rz:side*.82});
        trim(k,'plain',X,H*.5-.06,z+.119,.089,.089,.035,ivory,{rz:.785});
      }
    }
    if(chalet&&span>1.85){
      const n=Math.round(span/1.75);
      for(let i=1;i<n;i++)trim(k,'planks',a+span*i/n,.21,z+.048,.085,H-.31,.077,0x543929,{vert:true});
    }
    if(!cabin&&span>1.18&&H>2.5){
      const X=a+.28;
      trim(k,'plain',X,0,z+.049,.068,H,.074,zinc,{metal:.48});
      for(let h=.44;h<H;h+=1.3)trim(k,'plain',X,h,z+.052,.10,.043,.087,iron);
      if(span>2.25){
        trim(k,'panel',a+.54,H-.94,z+.088,.56,.52,.17,0x909690);
        for(let i=0;i<6;i++)plate(k,a+.54,H-.87+i*.051,z+.178,.41,.022,iron);
      }
    }
  }
  for(const q of windows){
    if(q.type==='hole'||q.w<.6)continue;
    const y=q.y||0, top=y+q.h, x=q.at;
    const tint=chalet?ivory:cabin?0xc29c70:0xb4b6b2;
    if(top<H-.1){
      trim(k,beam,x,top+.005,z+.066,q.w+.28,.088,.162,tint);
      trim(k,'plain',x,top+.095,z+.09,q.w+.35,.035,.235,iron,{metal:.45});
      if(q.w>1.)k.snowTop(x,top+.13,z+.1,q.w+.33,.175,.055,{over:0});
    }
    for(const side of [-1,1]){
      const edge=x+side*(q.w/2+.044);
      trim(k,beam,edge,y,z+.056,.085,q.h,.106,tint,{vert:true});
      if(chalet&&q.shut){
        const X=x+side*.735*q.w;
        for(const h of [.12,q.h-.16]){
          trim(k,'planks',X,y+h,z+.068,q.w*.439,.07,.048,0x593b29);
          trim(k,'plain',edge+side*.085,y+h+.012,z+.099,.18,.044,.017,iron);
        }
      }
    }
    if(q.type==='win'){
      trim(k,beam,x,y-.09,z+.09,q.w+.3,.09,.205,frame);
      if(chalet){
        for(const side of [-1,1])trim(k,'planks',x+side*q.w*.37,y-.224,z+.085,.075,.16,.14,timber);
        if(q.shut)trim(k,'glow',x,top-.1,z-.045,q.w-.18,.018,.016,0xffc881,{glow:.4});
      }
    }
    if(q.type==='door'&&q.w<3.2&&(chalet||urban)&&H>2.55){
      const edge=x-q.w/2-.245;
      if(edge>-.5*L+.15&&pieces.some(([a,b,bottom,end])=>edge>a+.1&&edge<b-.1&&bottom===0&&end>=2.3))
        sconce(k,edge,1.86,z+.08,urban);
    }
  }
}

export function roofDetail(k,w,d,y,rise,over,W,hd,angle,eave) {
  if(w<3||rise<.5)return;
  const chalet=['village','xmas','resort','fest'].includes(k.def.id);
  const n=Math.max(3,Math.floor(W/1.47));
  for(const s of [-1,1]){
    k.push(0,eave,s*hd,s>0?0:Math.PI);
    trim(k,'planks',0,-.20,-.096,W,.215,.194,timber);
    trim(k,'plain',0,-.06,.028,W+.035,.074,.10,iron,{metal:.56});
    trim(k,'snow',0,.009,.04,W,.048,.119,0xe7f0ff);
    for(let i=0;i<=n;i++){
      const X=(i/n-.5)*(W-.46);
      trim(k,'planks',X,-.24,-over*.45,.137,.22,over+.23,0x936848,{rx:angle});
      trim(k,'plain',X,-.205,.10,.141,.114,.043,chalet?ivory:iron);
      if(chalet&&i%2===1)trim(k,'glow',X,-.223,-.162,.085,.054,.091,0xffbe72,{glow:1.5});
    }
    if(chalet)trim(k,'glow',0,-.163,.009,W-.12,.021,.026,0xffb665,{glow:.43});
    k.pop();
    k.push(s*(w/2+.018),y,0,s*Math.PI/2);
    trim(k,'planks',0,0,.003,d,.161,.163,timber);
    for(let i=-2;i<=2;i++){
      const X=d*i/6;
      const h=rise*(1-Math.abs(i)/3);
      trim(k,'planks',X,0,.024,.136,h,.134,timber,{vert:true});
    }
    if(rise>1.5){
      trim(k,'plain',0,.47,.108,.71,.74,.09,iron);
      for(let j=0;j<6;j++)trim(k,'planks',0,.54+.104*j,.166,.63,.054,.094,0xba916e,{rx:.32});
    }
    k.pop();
  }
}

export function cityBlock(k,L,H,g0,fh,gap,n){
  if(L<4)return;
  for(let i=0;i<=n;i+=2){
    const x=(i-n/2)*gap;
    trim(k,'concrete',x,g0-.75,.057,.25,H-g0+.71,.193,0x879198);
    trim(k,'plain',x,g0-.65,.154,.063,H-g0+.6,.036,iron);
  }
  for(let y=g0-.55;y<H-.92;y+=fh){
    trim(k,'concrete',0,y,.057,L+.04,.21,.18,0x98a0a3);
    trim(k,'plain',0,y+.2,.108,L+.04,.048,.18,iron,{metal:.58});
    if((y-g0+1)%9<2)trim(k,'snow',0,y+.242,.135,L,.042,.13,0xc1d1df);
  }
  trim(k,'plain',0,H-.28,.102,L,.147,.256,iron);
  if(k.def.id==='city')trim(k,'glow',0,H-.31,.221,L,.04,.033,0x9bdcff,{glow:.59});
}
export function bridgeSteel(k,s){
  for(const side of [-1,1]){
    const length=side===s?21:16.4;
    k.push(side*1.415,5.2,0,side*Math.PI/2);
    for(const y of [-.32,-.047,.92]){
      trim(k,'plain',0,y,.031,length,.092,.14,0x586d76,{metal:.48});
    }
    trim(k,'glow',0,-.26,.106,length,.036,.025,0x93d7ff,{glow:.94});
    trim(k,'snow',0,1.093,0,length,.082,.18,0xdde8f4);
    const n=Math.floor(length/1.12);
    for(let i=0;i<=n;i++){
      const x=length*(i/n-.5);
      if(Math.abs(x)>2.34)trim(k,'plain',x,.01,.046,.072,.94,.094,zinc,{metal:.52});
      if(i<n && (x>=2.33||x+length/n<=-2.33))trim(k,'plain',x+length/n*.5,.452,.064,Math.hypot(length/n,.94),.068,.061,0x7994a1,{rz:(i%2?1:-1)*Math.atan2(.9,length/n)});
    }
    for(const y of [-.06,.929])trim(k,'plain',0,y,.064,4.78,.061,.034,0xe7e9e3);
    for(const x of [-2.35,2.35])trim(k,'plain',x,0,.064,.062,.942,.034,0xe7e9e3);
    k.pop();
  }
  for(let z=-9;z<=9;z+=1.5){
    trim(k,'panel',0,4.74,z,2.75,.18,.094,0x536674);
    if(z%3===0)trim(k,'glow',0,4.72,z,1.42,.03,.12,0xffe2a8,{glow:1.6});
  }
  for(const z of [-9.4,9.4])for(const x of [-1.1,1.1]){
    trim(k,'concrete',x,0,z,.51,.56,.65,0x72777a,{bev:.037});
    for(let j=0;j<3;j++)trim(k,'plain',x,.65+.22*j,z,.378,.095,.516,0xe09f32);
    trim(k,'panel',x,4.41,z,.47,.34,.73,0x567383);
  }
}

export function storefront(k,w){
  trim(k,'plain',0,2.62,.28,w+.04,.11,.57,iron);
  trim(k,'glow',0,2.59,.481,w-.12,.026,.069,0xffce88,{glow:.91});
  trim(k,'plain',0,.16,.188,w,.264,.135,iron);
  const n=Math.max(3,Math.round(w/1.52));
  for(let i=0;i<=n;i++){
    const x=(w-.16)*(i/n-.5);
    trim(k,'plain',x,.38,.27,.066,2.23,.13,iron);
    trim(k,'plain',x,.41,.343,.022,2.16,.025,zinc);
  }
  trim(k,'plain',0,2.1,.26,w,.054,.118,iron);
  k.snowTop(0,2.73,.433,w,.219,.107,{over:0});
}
