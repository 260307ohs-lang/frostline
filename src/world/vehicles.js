const charcoal=0x1c2228, rubber=0x14171b, trim=0x98a5ab, lens=0x3a4c58;
const part=(k,x,y,z,w,h,d,color,metal=.35,options={})=>
  k.box('plain',x,y,z,w,h,d,{color,metal,snow:false,col:false,detail:Math.max(w,h,d)<1.23&&Math.min(w,h,d)<.09,...options});
function axle(k,x,y,z,r){
  for(const s of [-1,1]){
    const disc=(factor,offset,depth,color,metal,seg=14)=>k.cyl('plain',x,y,s*(z+offset),r*factor,depth,
      {rx:s*Math.PI/2,seg,detail:factor<.75,center:true,color,metal,bottom:false,snow:false,col:false});
    disc(1,-.105,.22,rubber,.04,18);
    disc(.71,.008,.023,charcoal,.25);
    disc(.61,.023,.018,trim,.68,12);
    disc(.48,.032,.016,charcoal,.44,12);
    for(let j=0;j<5;j++){
      const a=2*Math.PI*j/5;
      part(k,x+Math.cos(a)*r*.34,y+Math.sin(a)*r*.34-.018,s*(z+.046),r*.50,.036,.02,trim,.69,{rz:a,skip:'bn'});
    }
    disc(.18,.046,.022,0x667988,.61,8);
  }
}
function lamps(k,x,y,s,width,front){
  const sign=front?1:-1;
  part(k,x,y-.032,s*width,.052,.191,.46,charcoal,.4,{bev:.015});
  k.box('glow',x+sign*.031,y,s*width,.024,.114,.357,{color:front?0xffe9bd:0xcd281b,glow:front?.26:.38,snow:false,col:false});
  k.box('glow',x+sign*.035,y,s*(width+.193),.019,.103,.061,{color:0xff9623,glow:.28,snow:false,col:false});
  part(k,x+sign*.045,y+.022,s*width,.011,.014,.35,trim);
  for(const d of [-.084,.084])part(k,x+sign*.046,y,s*(width+d),.012,.108,.014,charcoal);
}

export function sedan(k,color){
  // Profile of the rocker panel, belt line and bonnet at each station.
  const rows=[[-2.15,.746,.739],[-2.04,.838,.816],[-1.65,.87,.902],[-1.36,.89,.926],
    [-.72,.902,.952],[.39,.904,.93],[1.01,.892,.892],[1.57,.874,.858],[2.03,.829,.798],[2.15,.752,.705]];
  const paint={color,metal:.49,snow:false},dark={color:charcoal,metal:.36,snow:false};
  const glass={color:lens,snow:false,metal:.46};
  const panel=(points,opt=paint,mat='plain')=>k.poly(mat,points,opt);
  const sideFace=(s,points,opt=paint,mat='plain')=>panel(s>0?points:points.reverse(),opt,mat);
  for(let j=1;j<rows.length;j++){
    const [x,a,y]=rows[j-1], [X,b,Y]=rows[j];
    for(const s of [-1,1]){
      sideFace(s,[[x,.28,s*(a-.065)],[X,.28,s*(b-.065)],[X,.48,s*b],[x,.48,s*a]],dark);
      sideFace(s,[[x,.47,s*a],[X,.47,s*b],[X,Y-.077,s*b],[x,y-.077,s*a]]);
      sideFace(s,[[x,y-.077,s*a],[X,Y-.077,s*b],[X,Y,s*(b-.096)],[x,y,s*(a-.096)]]);
    }
    panel([[x,y,a-.096],[X,Y,b-.096],[X,Y,-b+.096],[x,y,-a+.096]]);
  }
  for(const s of [-1,1]){
    const x=s*2.146;
    sideFace(s,[[x,.29,.726],[x,.29,-.726],[x,.746,-.726],[x,.746,.726]]);
    part(k,x,.306,0,.116,.164,1.633,charcoal,.24,{bev:.036});
    part(k,x+s*.058,.422,0,.02,.022,1.57,trim,.63);
    part(k,x+s*.069,.374,0,.021,.128,.45,0xd9dfda,.11);
    for(let j=0;j<6;j++)part(k,x+s*.082,.402,.135-j*.053,.008,.056,.024,0x283037,.12);
    lamps(k,2.137,.581,s,.571,true);
    lamps(k,-2.137,.602,s,.549,false);
    part(k,0,.432,s*.901,2.10,.07,.054,charcoal);
    part(k,0,.803,s*.902,2.02,.018,.019,trim,.56);
    for(const cut of [-.96,-.18,.87]){
      part(k,cut,.485,s*.906,.018,.328,.012,charcoal);
      if(cut<0)part(k,cut+.21,.737,s*.913,.154,.035,.035,trim,.69);
    }
    for(const center of [-1.35,1.35]){
      for(let i=0;i<8;i++){
        const t=(i+.5)*Math.PI/8;
        part(k,center+.381*Math.cos(t),.314+.381*Math.sin(t),s*.896,.17,.054,.064,charcoal,.2,{rz:t-Math.PI/2,skip:'b'});
      }
    }
    sideFace(s,[[-1.47,.885,s*.814],[1.015,.877,s*.804],[.418,1.468,s*.657],[-.963,1.467,s*.678]]);
    sideFace(s,[[-1.324,.936,s*.828],[-.22,.934,s*.83],[-.223,1.415,s*.69],[-.881,1.414,s*.699]],glass,'ice');
    sideFace(s,[[-.145,.934,s*.83],[.889,.924,s*.816],[.366,1.412,s*.695],[-.144,1.415,s*.69]],glass,'ice');
    part(k,-.203,.914,s*.823,2.251,.022,.024,trim,.69);
    part(k,.716,.944,s*.884,.171,.082,.193,charcoal,.36,{bev:.024});
    part(k,.732,1.013,s*.902,.168,.042,.148,color,.42,{bev:.018});
  }
  part(k,.0,.237,0,3.93,.17,1.57,rubber,.15,{bev:.045});
  part(k,2.158,.517,0,.032,.215,.702,rubber);
  for(let j=0;j<4;j++)part(k,2.181,.53+j*.055,0,.02,.014,.671,trim,.66);
  part(k,2.194,.575,0,.018,.092,.125,0x566875,.65);
  panel([[1.021,.877,.82],[1.021,.877,-.82],[.417,1.469,-.666],[.417,1.469,.666]],glass,'ice');
  panel([[-1.476,.879,-.82],[-1.476,.879,.82],[-.961,1.471,.675],[-.961,1.471,-.675]],glass,'ice');
  part(k,-.263,1.425,0,1.477,.09,1.402,color,.44,{bev:.04});
  for(const s of [-1,1]){
    sideFace(s,[[.922,.891,s*.817],[1.034,.874,s*.832],[.447,1.474,s*.685],[.367,1.466,s*.675]]);
    sideFace(s,[[1.03,.874,s*.828],[1.034,.87,s*.746],[.424,1.476,s*.604],[.447,1.474,s*.685]]);
    sideFace(s,[[-1.486,.875,s*.827],[-1.336,.886,s*.812],[-.866,1.47,s*.675],[-.975,1.477,s*.684]]);
    sideFace(s,[[-1.49,.875,s*.73],[-1.486,.875,s*.827],[-.975,1.477,s*.684],[-.973,1.477,s*.574]]);
    part(k,.984,.948,s*.32,.039,.024,.627,charcoal,.26,{yaw:.092});
    axle(k,1.35*s,.331,.926,.357);
  }
  k.snowTop(-.26,1.503,0,1.48,1.379,.182);
  k.snowTop(1.49,.889,0,1.052,1.538,.114,{rz:-.071});
  k.snowTop(-1.773,.895,0,.579,1.51,.105,{rz:.11});
}

export function freightDetail(k,canvas){
  for(const s of [-1,1]){
    part(k,1.728,1.48,s*1.084,.537,.043,.055,charcoal);
    part(k,1.644,1.055,s*1.082,1.22,.075,.058,trim);
    for(const x of [1.235,2.177])part(k,x,.961,s*1.084,.031,.799,.022,charcoal);
    for(const x of [-1.3,-2.4,2.1])part(k,x,.96,s*1.055,1.1,.079,.273,charcoal);
    if(canvas)for(let x=-3.33;x<.52;x+=.864){
      part(k,x,1.065,s*1.123,.08,.683,.069,charcoal);
      part(k,x,1.41,s*1.17,.103,.088,.044,trim);
      part(k,x,1.731,s*1.106,.041,.064,.059,0x614731);
    }
  }
  for(const x of [2.1,-1.3,-2.4])axle(k,x,.48,1.137,.497);
  part(k,3.109,.925,0,.031,.694,1.117,charcoal);
  for(let y=1;y<1.62;y+=.092)part(k,3.141,y,0,.039,.029,1.062,0x82908f,.56);
  part(k,2.365,1.759,0,.047,.842,.061,0x606960);
}
export function busDetail(k){
  for(const s of [-1,1]){
    for(const h of [.691,1.313,2.43])part(k,0,h,s*1.256,10.232,.056,.037,0xded9be,.24);
    for(let i=0;i<5;i++)part(k,-4.341,.82+.071*i,s*1.264,.782,.033,.034,charcoal);
    part(k,5.24,1.375,s*.549,.035,.028,.816,charcoal,.26,{rx:s*.131});
    part(k,5.25,1.375,s*.371,.034,.124,.036,charcoal);
    part(k,5.14,2.26,s*1.311,.115,.046,.368,charcoal);
    part(k,5.175,1.966,s*1.49,.121,.344,.093,charcoal,.4,{bev:.021});
    part(k,5.11,2.012,s*1.49,.011,.262,.078,trim,.58);
    part(k,5.22,1.309,s*1.076,.05,1.154,.075,charcoal);
    for(let i=0;i<6;i++){
      const x=-4.28+i*1.7;
      part(k,x,2.139,s*1.238,1.57,.038,.031,charcoal);
      part(k,x,2.328,s*1.237,1.57,.036,.023,trim);
    }
    for(const x of [-1.72,3.36]){
      part(k,x,.499,s*1.282,.071,1.964,.048,charcoal);
      part(k,x,.568,s*1.31,.018,1.78,.032,trim);
    }
    lamps(k,5.19,.846,s,.935,true);
    lamps(k,-5.19,.882,s,.935,false);
  }
  part(k,5.24,1.304,0,.071,.061,2.188,charcoal);
  part(k,5.244,2.411,0,.1,.063,2.25,charcoal);
  part(k,5.24,1.349,0,.043,1.069,.038,charcoal);
  part(k,5.215,.456,0,.094,.113,2.28,charcoal,.33,{bev:.035});
  for(const x of [-3.2,3.3])axle(k,x,.48,1.27,.481);
  for(let j=0;j<4;j++)part(k,5.209,.64+.106*j,0,.034,.047,1.196,charcoal);
}
