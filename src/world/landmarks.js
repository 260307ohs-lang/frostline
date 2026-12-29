// 맵마다 하나뿐인 큰 구조물의 덧장식. 사용자가 Codex 로 만들던 다음 판(frostline3)의 모듈을 가져와 마감 맵에서만 쓴다.
// All dimensions use the local frame of existing scenery. No collision or map RNG.
const iron=0x34434b,slate=0x51616b,tin=0x92a0a6,brass=0xbc8b4e,ivory=0xede3c8,
  tar=0x20262b,oxide=0x823e2b,caution=0xf3a331;
const TAU=Math.PI*2;
function part(k,x,y,z,w,h,d,color,opts={}){
  if(!k.pass||!(w>0&&h>0&&d>0))return;
  const {mat='plain',...o}=opts;
  k.box(mat,x,y,z,w,h,d,{color,snow:false,metal:.27,detail:Math.max(w,h,d)<1.75&&!o.glow,...o,col:false});
}
function band(k,x,y,z,r,h,color,opts={}){
  k.cyl(opts.mat||'plain',x,y,z,r,h,{color,seg:16,open:true,snow:false,metal:.36,...opts,col:false});
}
function diode(k,x,y,z,w,h,d,color,p=.79){
  part(k,x,y,z,w,h,d,color,{mat:'glow',glow:p,metal:0});
}
function beam(k,x,y,z,dx,dy,thick,depth,color){
  part(k,x,y-thick/2,z,Math.hypot(dx,dy),thick,depth,color,{rz:Math.atan2(dy,dx)});
}
// Frosted metal ribs and riveted access covers follow each unbroken panel.
export function airframe(k,L,w,cy,r,skin,openEnd=false){
  if(!k.pass)return;
  const n=Math.max(2,Math.ceil(L/1.96));
  for(let j=0;j<=n;j++){
    const x=L*(j/n-.5);
    part(k,x,cy,r+.012,.035,w,.026,slate);
    part(k,x,cy,r-.168,.086,w,.055,iron);
    if(j<n)for(const f of [.13,.43,.76])part(k,x+.065,cy+f*w,r+.026,.036,.032,.015,tin);
  }
  part(k,0,cy+.026,r+.012,L,.033,.023,tin);
  if(skin && L>2.45)for(let i=0;i<n;i++){
    const x=L*((i+.5)/n-.5);
    part(k,x,cy+w*.25,r+.018,.47,w*.49,.052,iron,{bev:.025});
    part(k,x,cy+w*.28,r+.048,.36,w*.4,.04,0x263d4a,{mat:'ice',metal:.46,bev:.019});
    part(k,x,cy+w*.68,r+.069,.36,.022,.018,ivory);
  }
  if(openEnd)for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const yy=cy+w*i/4;
      const flat=r+.016,edge=s*L*.5,u=edge-s*.084;
      const P=[[u,yy,flat],[u,yy+w*.27,flat],[edge+s*(.06+.097*Math.sin(i*2.+L)),yy+w*.08,flat+.11]];
      k.poly('rust',P,{color:0x805848,snow:false,detail:true});
      k.poly('plain',P.reverse(),{color:slate,snow:false,detail:true});
    }
  }
}
export function trainCar(k,L,D,type){
  if(!k.pass)return;
  for(const s of [-1,1]){
    k.push(0,0,s*D/2,s<0?Math.PI:0);
    part(k,0,.762,.02,L-.06,.128,.15,iron);
    part(k,0,.85,.093,L-.12,.047,.03,tin);
    for(const x of [-L*.39,-L*.31,L*.31,L*.39]){
      part(k,x,.465,-.28,.53,.278,.305,tar);
      band(k,x,.49,-.112,.14,.19,slate,{rx:Math.PI/2,center:true,seg:10,open:false,detail:true});
    }
    if(type==='box'||type==='loco'||type==='open'){
      const top=type==='box'?3.68:3.14;
      for(const a of [-1,1]){
        if(type==='box'){
          for(const t of [.152,.26,.37,.49])part(k,a*L*t,.952,.068,.109,top-.947,.104,iron);
          part(k,a*L*.326,2.268,.098,4.44,.073,.06,slate,{rz:a*.588});
          for(const h of [1.1,3.46])part(k,a*L*.318,h,.119,L*.35,.083,.032,tin);
        }
        for(let j=0;j<4;j++)part(k,a*(L*.5-.32),.725+.26*j,.123,.41,.046,.092,tin);
        part(k,a*(L*.5-.55),.782,.134,.054,1.02,.047,caution);
        part(k,a*L*.42,.89,.123,.326,.12,.026,0xf5cf79);
      }
    }
    k.pop();
    for(const z of [-.86,.86]){
      band(k,s*(L/2+.054),.823,z,.126,.25,iron,{rz:Math.PI/2,center:true,open:false,detail:true,seg:8});
      part(k,s*(L/2+.175),.68,z,.053,.273,.342,tar);
    }
  }
}
export function harbor(k,L,Z){
  if(!k.pass)return;
  for(const s of [-1,1]){
    part(k,0,-.39,s*(Z+.019),L,.115,.137,tar);
    part(k,0,.258,s*(Z+.004),L,.053,.086,brass);
    for(let x=-L/2+.48;x<L/2;x+=2.95){
      part(k,x,-.88,s*(Z+.043),.213,1.19,.14,oxide,{mat:'rust'});
      part(k,x,-.27,s*(Z+.127),.219,.195,.04,caution);
      band(k,x,.015,s*(Z+.187),.382,.16,tar,{rx:s*Math.PI/2,center:true,seg:12,open:false,detail:true});
      band(k,x,.015,s*(Z+.28),.192,.056,iron,{rx:s*Math.PI/2,center:true,seg:10,open:false,detail:true});
    }
  }
}
export function buttress(k,L,H,marine=false){
  if(!k.pass||L<1.4)return;
  const n=Math.max(1,Math.floor(L/4.4));
  for(const y of [H-.29,H*.45]){
    part(k,0,y,.055,L,.127,.112,marine?0x716456:slate,{mat:'rust'});
    part(k,0,y+.13,.068,L,.045,.141,tin);
  }
  for(let i=0;i<n;i++){
    const x=L*((i+.5)/n-.5);
    part(k,x,-.065,.055,.32,H,.16,marine?0x78716a:slate,{mat:'concrete'});
    for(let j=0;j<4;j++){
      const z=.171;
      part(k,x,H-.92+j*.16,z,.30,.118,.034,j%2?tar:caution);
    }
    if(i%2===0){
      part(k,x,H-.292,.232,.38,.2,.28,iron);
      diode(k,x,H-.302,.387,.25,.103,.031,marine?0xffb468:0xb5e8ff,1.52);
      k.detailLamp(x,H-.48,.89,marine?0xffac5e:0xb8e5fb,.6,5.6);
    }
  }
}
export function fall(k,x,y,z,H,w,j){
  if(!k.pass)return;
  for(let a=0;a<3;a++){
    const f=Math.sin(a*4.2+j*1.27),radius=w*(.147+.051*f);
    band(k,x+.08*f,y+H*.22*f,z+(a-1)*w*.334,radius,H*(.97-.2*f),
      a===1?0x9bcae1:0xc5e5ed,{seg:7,r2:radius*1.38,mat:'ice',open:false,metal:0,glow:.028});
  }
  if(j%5===1)diode(k,x-.085,y+H*.92,z,.124,.073,w*.9,0xc3f1ff,.33);
}
export function towerDress(k,x,y,z,R,H,ice){
  if(!k.pass)return;
  const n=ice?12:16, accent=ice?0x9de4ff:brass;
  for(const t of [.12,.85,.975]){
    band(k,x,y+H*t,z,R+.09,.093,ice?0xbcecf7:0x776752,{seg:n,mat:ice?'ice':'plain',glow:ice?.23:0});
  }
  for(let j=0;j<n;j++){
    const a=TAU*(j+.5)/n;
    k.push(x+R*Math.sin(a),y,z+R*Math.cos(a),a);
    if(ice){
      part(k,0,.09,0,.127,H*.91,.182,0xd1eeff,{mat:'ice',glow:.133});
      band(k,0,H*.86,.114,.016,H*.138,0xc1f5ff,{r2:.11,seg:5,mat:'ice',glow:.16});
      if(j%3===0)diode(k,0,H*.42,.106,.031,H*.35,.035,0x87dfff,.8);
    }else{
      part(k,0,H-.57,.115,.304,.61,.465,0x766955,{mat:'concrete'});
      part(k,0,H-.38,.212,.365,.169,.339,accent);
      if(j%2===1){
        part(k,0,H*.55,.033,.263,.95,.091,0x403a32);
        part(k,0,H*.55+.085,.084,.103,.78,.022,0x171b1c);
        part(k,0,H*.55-.057,.084,.34,.1,.173,0xb3a186);
      }
    }
    k.pop();
  }
}
export function iceFlutes(k,x,y,z,R,H){
  if(!k.pass)return;
  for(let j=0;j<9;j++){
    const a=j*TAU/9;
    const b=R*(.984+.038*Math.sin(5*a)), dy=H*.073*Math.cos(a*4);
    const p=(t,r,yy)=>[x+Math.cos(t)*r,yy,z+Math.sin(t)*r];
    const top=y+H*.42+dy;
    const l=p(a-.29,b*.91,y),o=p(a,b*1.147,y),u=p(a+.29,b*.91,y);
    const m=p(a,.576*R,top);
    for(const P of [[l,m,o],[o,m,u]])k.poly('ice',P,{color:j%2?0xa4d3e7:0x82b9d9,glow:.072,snow:false});
    if(j%2===0)band(k,x+Math.cos(a)*b*.84,y-.09,z+Math.sin(a)*b*.84,.146,H*(.22+.068*Math.cos(a*2)),0xadd6df,{r2:.014,seg:6,mat:'ice',glow:.13});
  }
}
export function trench(k,h,e,l,j){
  if(!k.pass)return;
  const dark=k.def.id==='night',z=-e*.083;
  part(k,0,h+.1,z,l+.025,.126,.111,0x513825,{mat:'planks'});
  if(j%2===1){
    part(k,0,h*.45,z*1.6,.21,.294,.101,iron);
    for(const y of [h*.45+.05,h*.45+.216])part(k,0,y,z*2.21,.08,.042,.022,tin);
  }
  if(j%9===3){
    part(k,0,h-.21,z*2.4,.204,.35,.18,tar);
    const color=dark?0xe7713c:0xffc174;
    diode(k,0,h-.148,z*3.56,.162,.217,.093,color,.77);
    k.detailLamp(0,h-.13,z*5.8,color,dark?.49:.28,4.2);
  }
}
export function bunker(k,W,D){
  if(!k.pass)return;
  for(const side of [-1,1]){
    for(const y of [.12,2.26])part(k,0,y,side*(D/2+.042),W+.12,.134,.102,slate,{mat:'concrete'});
    for(const s of [-1,1]){
      part(k,side*(W/2-.129),0,s*(D/2+.024),.284,2.47,.154,iron);
      for(const h of [.48,.64,1.97])part(k,side*(W/2-.129),h,s*(D/2+.118),.282,.067,.051,oxide);
    }
    part(k,side*(W/2+.08),2.16,0,.22,.19,D+.014,0x5f615d,{mat:'concrete'});
  }
}
export function lift(k,x,y,z,h){
  if(!k.pass)return;
  for(const yy of [.35,1.76,h-.6]){
    band(k,x,y+yy,z,.311,.159,iron,{seg:12});
    band(k,x,y+yy+.098,z,.322,.047,caution,{seg:12});
  }
  band(k,x,y+.23,z,.445,1.72,caution,{seg:12,r2:.359,open:false});
  for(let j=0;j<4;j++)band(k,x,y+.46+j*.34,z,.444-.014*j,.138,tar,{seg:12});
  for(const s of [-1,1]){
    beam(k,x+s*.986,y+h-.23,z,2,s*1.12,.136,.21,slate);
    for(const q of [-.43,.43])part(k,x+s*2.09,y+h+.212,z+q,.42,.27,.192,iron);
    diode(k,x+s*2.32,y+h+.47,z,.164,.108,.17,0xff8734);
  }
  for(let j=0;j<h/.36;j++)part(k,x,y+.42+j*.36,z+.29,.457,.033,.1,tin,{detail:true});
}
export function colonnade(k,W,D,H){
  if(!k.pass)return;
  for(const s of [-1,1]){
    const z=s*(D/2+.104);
    for(let i=0;i<4;i++)part(k,0,H-.28+i*.106,z,W+.2+.15*i,.085,.22+.144*i,i===1?brass:ivory,{mat:'concrete'});
    for(let i=0;i<Math.floor(W/.78);i++)part(k,-W/2+.51+i*.78,H-.416,z,.21,.18,.269,0xbab099);
    diode(k,0,H-.039,z+s*.332,W+.1,.022,.032,0xffce8e,.46);
    for(const x of [-W*.477,W*.477])for(const yy of [H-.73,H-.59])part(k,x,yy,z,.7,.121,.305,brass);
  }
}
export function atrium(k,x,y,z,H,w){
  if(!k.pass)return;
  for(const s of [-1,1]){
    for(let j=-1;j<=1;j++){
      part(k,x+j*w*.338,y+.27,z+s*(w/2+.018),.052,H-.55,.062,brass);
      part(k,x+s*(w/2+.018),y+.27,z+j*w*.338,.062,H-.55,.052,brass);
    }
    diode(k,x,y+H-.551,z+s*(w/2+.059),w+.1,.052,.051,0xffd895,.69);
  }
  band(k,x,y+H-.478,z,w*.793,.245,0x916637,{r2:w*.91,open:false});
  band(k,x,y+.26,z,w*.782,.163,brass,{r2:w*.763,open:false});
}
export function chaletMarket(k,w,d,c1,c2){
  if(!k.pass)return;
  const n=Math.round(w/.29);
  for(let j=0;j<n;j++){
    const x=w*((j+.5)/n-.5);
    const P=[[x-w/n*.51,2.18,d/2+.158],[x,2.08,d/2+.158],[x+w/n*.51,2.18,d/2+.158],[x+w/n*.51,2.36,d/2+.158],[x-w/n*.51,2.36,d/2+.158]];
    k.poly('fabric',P,{color:j%2?c2:c1,snow:false});
    if(j%2===0)diode(k,x,2.129,d/2+.181,.052,.057,.057,0xffda87,1.4);
  }
  for(const s of [-1,1]){
    beam(k,s*(w/2-.348),2.013,d/2,.54,s*.52,.083,.088,0x654327);
    part(k,s*(w/2-.077),.109,d/2+.071,.161,.244,.133,brass);
  }
  part(k,0,2.341,d/2+.125,w+.11,.095,.21,0x67412f);
  k.snowTop(0,2.436,d/2+.125,w+.11,.26,.115,{over:0});
}
