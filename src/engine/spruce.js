// One evergreen bough atlas. Draw at texture creation, not per tree or frame.
export function spruce(A,B,S,layer){
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=S;
  const ctx=sheet.getContext('2d',{willReadFrequently:true});
  let seed=565378;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const stroke=(x,y,a,b,w,c)=>{
    ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke();
  };
  ctx.lineCap='round';
  const leaf=['#172c2b','#2a4940','#465e51','#385549','#18382e','#71867a'];
  const branch=(x,y,X,Y,w)=>{
    stroke(x,y,X,Y,6*w,leaf[0]);
    for(let j=0;j<35;j++){
      const t=j/35,dx=(X-x),dy=Y-y;
      const a=x+dx*t,b=y+dy*t,s=j%2===0?1:-1;
      const h=(.2+rand()*.24)*(1-.55*t);
      stroke(a,b,a+(dx+s*dy)*h,b+(dy-s*dx)*h,w*(1.1+rand()*2.5),leaf[Math.floor(rand()*6)]);
    }
  };
  stroke(256,1,256,484,16,leaf[0]);
  const limbs=[];
  for(let j=0;j<32;j++){
    const y=j*13.65-42, x=256+rand()*15-7;
    const f=y/512, side=(j%2?1:-1), len=(.86+rand()*.27)*(1-f*.89);
    const X=x+side*(104+76*Math.sin(f*3.14))*len, Y=y+98*len+rand()*41;
    stroke(x,y,X,Y,12*len+5,leaf[1]);
    limbs.push([x,y,X,Y,len]);
    for(let k=0;k<10;k++){
      const t=k*.1,a=x+(X-x)*t,b=y+(Y-y)*t;
      branch(a,b,a+side*len*(10+75*rand()),b+len*(24+rand()*60),.54+.71*len);
    }
  }
  branch(256,412,255,502,.71);
  const mounds=(x,y,w,h,a)=>{
    const g=ctx.createRadialGradient(x-w*.17,y-h*.28,1,x,y,w);
    g.addColorStop(0,'#fcfeff');g.addColorStop(.61,'#dfe8ee');g.addColorStop(1,'#9aaec0');
    ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(x,y,w,h,a,0,6.284);ctx.fill();
  };
  for(let j=limbs.length-1;j>=0;j--){
    const [x,y,X,Y,len]=limbs[j], a=Math.atan2(Y-y,X-x);
    const extent=.39+rand()*.54;
    stroke(x,y,X*extent+x*(1-extent),Y*extent+y*(1-extent)+7,33*len,'#768f9d');
    for(let k=9;k>=0;k--){
      const t=extent*k*.1, radius=(18+rand()*17)*(.39+len*.7);
      mounds(x+(X-x)*t,y+(Y-y)*t+rand()*12-6,radius,radius*(.53+rand()*.32),a);
    }
  }
  const src=ctx.getImageData(0,0,S,S).data, start=S*S*4*layer;
  for(let i=0;i<src.length;i+=4){
    const q=start+i,grain=.89+.16*rand();
    A[q]=Math.min(255,grain*src[i]);A[q+1]=Math.min(255,grain*src[i+1]);
    A[q+2]=Math.min(255,grain*src[i+2]);A[q+3]=src[i+3];
    B[q]=121+14*rand();B[q+1]=117+19*rand();B[q+2]=221;B[q+3]=128;
  }
}
