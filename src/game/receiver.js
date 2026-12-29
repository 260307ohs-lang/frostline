// Extra hardware is included in the first-person and armory meshes only.
// All dimensions are in metres relative to the original receiver.
const parkerized = [0x484e55,.47,.61,0,1];
const steel = [0x838b91,.34,.78,0,0];
const blued = [0x282d35,.43,.64,0,0];
const recess = [0x12151b,.74,.16,0,0];
const sightPaint = [0xeae5c9,.61,0,.16,0];
const stamp = [0xb0b3ae,.61,.18,0,0];

function fastener(g,x,y,z,r,side){
  g.cyl(recess,z,y,x,x+side*.0008,r*1.24,{ax:'x',n:12});
  g.cyl(steel,z,y,x+side*.0008,x+side*.0014,r,{ax:'x',n:12});
  g.cyl(blued,z,y,x+side*.0014,x+side*.0017,r*.72,{ax:'x',n:8});
  g.box(recess,x+side*.0017,y,z,.0003,r*.34,r*1.25,{rx:z*37,b:0});
}

export function rearHardware(g,y,z){
  for(const side of [-1,1]){
    g.cyl(sightPaint,side*.0082,y-.003,z+.003,z+.00335,.00105,{n:12});
    g.cyl(blued,z,y-.012,side*.008,side*.013,.0056,{ax:'x',n:16});
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      g.box(parkerized,side*.0115,y-.012+Math.sin(a)*.0056,z+Math.cos(a)*.0056,.003,.001,.001,{rx:-a,b:0});
    }
    fastener(g,side*.013,y-.012,z,.0027,side);
  }
  g.box(blued,0,y-.013,z+.006,.015,.007,.002,{b:.0006});
  for(let i=-3;i<=3;i++)g.box(stamp,i*.0017,y-.012,z+.0071,.00033,i===0?.003:.0014,.0002,{b:0});
}

export function akReceiver(g){
  for (const s of [-1,1]){
    g.box(blued,s*.0165,.031,-.073,.003,.006,.23,{b:.001});
    g.box(parkerized,s*.0177,.032,-.074,.0014,.0018,.224,{b:.0005});
    g.box(blued,s*.0182,-.012,-.066,.0014,.002,.227,{b:.0005});
    g.box(blued,s*.0182,.003,-.1,.0018,.017,.053,{b:.0008});
    g.box(parkerized,s*.019,.003,-.1,.0014,.012,.046,{b:.0006});
    for (const [z,y,r] of [[.038,.015,.0037],[.019,.011,.0035],[-.041,.01,.0031],[-.144,.016,.0034],[-.169,.001,.0032],[-.177,.021,.0035]]){
      fastener(g,s*.018,y,z,r,s);
    }
    g.box(blued,s*.0182,.009,.048,.003,.041,.009,{b:.001});
    g.box(parkerized,s*.016,.003,.059,.005,.039,.015,{b:.0016});
    g.cyl(parkerized,.064,.011,s*.014,s*.02,.007,{n:12,ax:'x'});
    fastener(g,s*.02,.011,.064,.004,s);
    for(let i=0;i<5;i++)g.box(blued,s*.02,.004,-.22-i*.032,.004,.019,.007,{rx:-.21,b:.001});
  }
  g.box(blued,0,.024,.05,.029,.018,.012,{b:.002});
  g.box(parkerized,0,.027,.057,.021,.009,.01,{b:.002});
  for(let i=-2;i<=2;i++)g.box(steel,i*.0035,.027,.062,.0006,.0045,.0005,{b:0});
  g.box(blued,-.018,.021,-.081,.002,.004,.118,{b:.0006});
  g.box(parkerized,-.019,.021,-.082,.002,.003,.084,{b:.0006});
  g.box(blued,-.0185,.006,-.013,.002,.016,.037,{b:.0006});
  // Inset serial panel and engraved witness marks.
  const digits=['111101101101111','010010010010010','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001001001001','111101111101111','111101111001111'];
  for(const [i,value] of Array.from('120724').entries()){
    for(let k=0;k<15;k++){
      if(digits[Number(value)][k]==='1')g.box(stamp,-.01955,.009-Math.floor(k/3)*.001,-.025+(i*4+k%3)*.001,.00018,.00094,.00094,{b:0});
    }
  }
  for(let i=0;i<6;i++)g.box(blued,0,.0425,.172-i*.011,.024,.002,.002,{b:.0007});
}
