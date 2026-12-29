// Shared by the outdoor terrain and asphalt slabs, including road bridges.
export const winterLibrary = `
uniform sampler2D tGround;
vec4 roadAt(vec2 p){
  return texture(tGround,p/(2.0*occHalf)+0.5);
}
void winterRoad(in vec2 p, in vec4 lane, in float density, in float salt,
                inout vec3 albedo, inout vec2 slope, inout float rough){
  float road=abs(lane.a-.5)<.16 ? 0.0:1.0;
  vec2 axes=mix(p.xy,p.yx,step(.5,lane.g));
  float lateral=(lane.r*255.-128.)/21.;
  float waver=.135*sin(axes.x*.24)+.11*sin(axes.x*.47+1.4);
  float center=lateral+waver;
  float crossLane=mix(center,abs(center)-2.27,road);
  float grit=vn(p*9.2)*.45+salt*.55;
  vec2 path=vec2(crossLane/2.24+.5, axes.x*.435);
  float tread=(1.-smoothstep(1.02,1.25,abs(crossLane)))*smoothstep(.24,.44,lane.a);
  vec3 churn=texture(tAlb,vec3(p*.57,25.)).rgb;
  vec4 tracks=texture(tAlb,vec3(path,26.));
  vec4 trackNormal=texture(tNrm,vec3(path,26.));
  float groove=clamp((.79-tracks.r)*1.38,0.,1.)*tread;
  float ice=smoothstep(.4,.72,grit+groove*.24);
  float puddle=ice*density;
  float verge=smoothstep(.43,.73,grit+abs(lateral)*.052-.067)*density;
  vec3 melt=mix(vec3(.14,.16,.18),vec3(.45,.50,.54),churn.r);
  albedo=mix(albedo,albedo*vec3(.34,.39,.46),puddle*.86);
  albedo=mix(albedo,churn*vec3(.83,.87,.96),verge*.88);
  albedo=mix(albedo,melt*.54,groove*(.54+.25*salt)*(1.-density));
  albedo=mix(albedo,albedo*.36,groove*density);
  vec2 bump=(trackNormal.xy-.5)*vec2(1.,-1.);
  slope+=mix(bump.yx,bump,step(.5,lane.g))*tread*.95;
  slope*=1.-puddle*.43;
  rough=mix(rough,.19,puddle*.85);
  rough=mix(rough,.32,groove*.8);
  if(road>.5 && density>.2){
    float line=abs(lateral);
    float paint=(1.-smoothstep(.047,.09,abs(line-.112)))*smoothstep(.10,.55,grit)*step(.8,lane.a);
    vec3 stripe=vec3(.85,.54,.13);
    if(abs(line-4.48)<.075){paint=.67;stripe=vec3(.77,.78,.74);}
    albedo=mix(albedo,stripe,paint*density*(1.-verge)*.65);
  }
}
vec3 wetLight(vec3 position, vec3 n, float r){
  vec3 look=normalize(position-cameraPosition);
  vec3 reflected=reflect(look,normalize(mix(vec3(0,1,0),n,.58)));
  vec3 ray=position+reflected*clamp(3.2/max(.24,reflected.y),2.,12.);
  vec3 light=lightVol(ray,vec3(0.,1.,0.)).rgb;
  float fresnel=pow(1.-clamp(-dot(look,n),0.,1.),2.);
  return (.14+fresnel)*(.92-r)*(.92-r)*light*light*lampK*1.9;
}
`;

export const groundFinish = `
 vec4 lane = roadAt(P);
 float asphalt=clamp(w.w*(1.-iceK)*(1.-pit),0.,1.);
 if(w.x+asphalt>.04 && pit<.05 && iceK<.1 && vd<67.){
   winterRoad(P,lane,asphalt,nz,col,nm,ro);
 }
 float contact=lane.b*(1.-pit);
 col*=mix(vec3(1.),vec3(.18,.23,.29),min(1.,contact*1.22));
 vec2 winds=vec2(P.x*.9+P.y*.2,P.y*.52-P.x*.31)+drift*.86;
 vec4 crust=texture(tNrm,vec3(winds,0.));
 float softSnow=sn*(1.-w.x)*(1.-iceK);
 nm+=(crust.xy-.5)*softSnow*.61;
 col*=1.+softSnow*((vn(winds*1.35)-.5)*.14+(crust.a-.5)*.15);
`;

export const wallFinish = `
 float wear=vn(vWP.xz*1.15+vWP.y*.21);
 float edgeSnow=clamp((tN.a-.45)*2.,0.,1.);
 float streak=vn(vec2((vWP.x+vWP.z)*5.,vWP.y*.52));
 float oxide=(.36*streak+.64*wear);
 float weathering=1.-smoothstep(.06,.63,oxide);
 if(vA.x>4.5 && vA.x<16.5){
   diffuseColor.rgb*=1.-vec3(.28,.25,.19)*weathering;
   diffuseColor.rgb*=1.+.16*(tN.a-.5);
   if(abs(vA.x-10.)<.5){
     float grout=smoothstep(.55,.87,tA.g)*.54;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.34,.32),grout);
   }
 }
 if(vA.x==8. || vA.x==9.){
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.145,.061,.025),weathering*(1.-edgeSnow)*.47);
 }
 float surfaceRough=tN.b;
 if(vA.x==4. && gN.y>.8){
   vec2 bumpRoad=nmx;
   winterRoad(vWP.xz,roadAt(vWP.xz),1.,nz,diffuseColor.rgb,bumpRoad,surfaceRough);
   wN=normalize(gN+vec3(bumpRoad.x,0.,-bumpRoad.y));
 }
 if(vA.x==3. && gN.y<.7)surfaceRough=.15+.13*weathering;
 if(vA.x==3.&&vA.w>.39&&vA.w<.49){
   diffuseColor.rgb=tint*tint*.43;
   wN=normalize(mix(gN,wN,.034));
   surfaceRough=.116+.04*streak;
 }
 if(vA.x==19. && vA.w>.1)surfaceRough=mix(.56,.24,clamp(vA.w+.12*streak,0.,1.));
`;

export const wallLight = `
 if(vA.x==4. && gN.y>.8)totalEmissiveRadiance+=wetLight(vWP,wN,surfaceRough);
 if((vA.x==3. || (vA.x==19. && vA.w>.4)) && sk<.7){
   vec3 eye=normalize(vWP-cameraPosition);
   vec3 refl=reflect(eye,wN);
   float skyLine=smoothstep(-.12,.46,refl.y);
   float rim=pow(1.-max(0.,dot(-eye,wN)),3.);
   vec3 amb=mix(vec3(.022,.029,.036),vec3(.084,.119,.153),skyLine);
   if(vA.x==3.&&vA.w>.39&&vA.w<.49){
     float height=refl.y+.09*vn(refl.xz*12.)+.12*vn(refl.xz*5.);
     float band=smoothstep(.47,.59,height);
     vec3 reflection=mix(vec3(.012,.023,.035),vec3(.087,.142,.19),band);
     reflection+=lightVol(vWP+refl*3.7,vec3(0.,1.,0.)).rgb*.31;
     amb=reflection;
   }
   totalEmissiveRadiance+=(1.-sk)*amb*(.21+rim*.73+skyLine*.36);
 }
`;
