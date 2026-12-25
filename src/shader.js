// Room coordinates are in metres. Diffuse maps are supplied in display space.
export const vertex=`
varying vec3 P,N;
varying vec2 U;
void main(){
 P=(modelMatrix*vec4(position,1.)).xyz;
 N=normalize(mat3(modelMatrix)*normal);
 U=uv;
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
export const fragment=`
varying vec3 P,N;
varying vec2 U;
uniform sampler2D tex;
uniform vec3 tint,ambient,sky;
uniform vec2 repeatUV;
uniform float metal,kind,glow,finish;
uniform int count,blocks,room;
uniform vec4 lp[16],lc[16],ld[16],weather;
uniform mat4 caster[3];
uniform sampler2D depth0,depth1,depth2;
uniform vec3 center[12],radius[12];
float sat(float f){return clamp(f,0.,1.);}
float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))))-.5;}
float contact(vec2 p,vec2 size,float width){
 vec2 q=abs(p)-size;
 return 1.-smoothstep(0.,width,length(max(q,0.)));
}
float penumbra(sampler2D map,vec4 q){
 if(q.w<=0.)return 1.;
 vec3 uv=q.xyz/q.w*.5+.5;
 float edge=smoothstep(.417,.50,max(abs(uv.x-.5),abs(uv.y-.5)));
 if(edge>=1.)return 1.;
 float sum=0.;
 for(int i=0;i<14;i++){
 float a=float(i)*2.39996;
 vec2 offset=vec2(cos(a),sin(a))*sqrt(float(i))*.00116;
 float occ=texture2D(map,uv.xy+offset).x;
 sum+=smoothstep(.00004,.0007,(uv.z-occ));
 }
 return 1.-(1.-edge)*sum*.063;
}
vec3 exterior(vec3 raw){
 float dusk=weather.z,day=weather.y,morning=weather.x,night=weather.w;
 float star=smoothstep(.15,.43,raw.r-raw.b)*smoothstep(.42,.52,raw.r)*(1.-smoothstep(.48,.54,U.y));
 float horizon=smoothstep(.39,.71,U.y);
 vec3 lightBlue=mix(vec3(.77,.85,.85),vec3(.27,.58,.88),smoothstep(.54,1.,U.y));
 float town=smoothstep(.03,.24,raw.r-raw.b)*(1.-smoothstep(.425,.51,U.y));
 vec3 shaded=vec3(.035,.12,.17)+vec3(.63,.91,.93)*raw.b;
 vec3 noon=mix(shaded,lightBlue,horizon);
 noon=mix(noon,vec3(.31,.44,.49),town);
 vec3 dawn=mix(raw*vec3(1.13,1.15,1.05)+vec3(.09,.066,.055),vec3(1.,.72,.47),horizon*.54);
 vec3 late=raw*vec3(.24,.34,.58)+vec3(.01,.023,.066);
 vec3 evening=raw*vec3(.68,.75,.84)+vec3(.01,.012,.02);
 vec3 col=morning*dawn+noon*day+dusk*evening+late*night;
 col+=vec3(1.,.676,.29)*star*(night*1.1+dusk*.76);
 col*=mix(.19,1.,smoothstep(.02,.24,raw.b+raw.g));
 return col;
}
void main(){
 vec3 n=normalize(N),v=normalize(cameraPosition-P);
 if(!gl_FrontFacing)n=-n;
 vec3 albedo=tint;
 float grit=grain(gl_FragCoord.xy);
 if(kind==2.){gl_FragColor=vec4(exterior(pow(texture2D(tex,U).rgb,vec3(.45455))),1.);return;}
 if(kind==3.){gl_FragColor=vec4(tint,1.);return;}
 if(kind==4.){
  float facing=sat(dot(v,n));
  float rim=pow(1.-facing,1.6);
  vec3 glass=tint*(.91+.14*facing+.025*n.y)-rim*vec3(.078,.173,.224);
  glass+=.08*smoothstep(.93,1.,rim);
  gl_FragColor=vec4(glass+grit*.007,1.);return;
 }
 vec2 uv=U*repeatUV;
 if(finish==1.){
   uv=abs(n.y)>.58?P.zx*vec2(.94,.33):vec2(P.x+P.z,P.y)*vec2(.86,.29);
   if(P.x<1.88&&P.z>-.25)uv=vec2(P.y+P.z*.7,P.x+P.z)*vec2(.73,.41);
   if(metal>.18)uv=P.xz*vec2(1.88,.75)+floor((P.x+2.54)/.21167)*.368;
 }
 if(finish==2.)uv=vec2(P.x+P.z*.7,P.y+P.z*.48)*1.62;
 if(kind>0.){
  vec3 sampleColor=texture2D(tex,uv).rgb;
  if(finish==2.)sampleColor=max(vec3(.21),(sampleColor-.71)*1.74+.71);
  if(finish==1.)sampleColor=max(vec3(.055),sampleColor*1.28-.088);
  if(finish==3.)sampleColor=max(vec3(.2),sampleColor*1.43-.34+grit*.13);
  albedo*=sampleColor;
 }
 vec3 pos=P+n*.012;
 float ao=1.;
 float wall=min(2.42-P.x,P.z+2.065);
 ao*=.53+.47*smoothstep(-.05,.34,wall);
 if(P.x>2.32||P.z< -1.96)ao=1.;
 ao*=.65+.35*smoothstep(-.11,.16,P.y);
 if(P.y<.065){
  ao*=.43+.57*smoothstep(-.07,.42,wall);
  if(room==0){
   ao*=1.-.85*contact(P.xz-vec2(-.41,-1.11),vec2(1.52,.46),.23);
   ao*=1.-.83*contact(P.xz-vec2(-.03,.30),vec2(.756,.38),.11);
   ao*=1.-.89*(1.-smoothstep(.235,.34,length(P.xz-vec2(.27,1.55))));
   ao*=1.-.73*contact(abs(P.xz-vec2(1.263,1.115))-vec2(.39,.386),vec2(.026),.089);
  }
  if(room==1)ao*=1.-.77*contact(vec2(abs(P.x)-.90,P.z),vec2(.192),.167);
  if(room==2)ao*=1.-.72*contact(P.xz-vec2(0.,-.43),vec2(1.14,1.2),.23);
 }
 if(room==0&&abs(P.y-.413)<.008&&n.y>.95){
  ao*=1.-.85*contact(P.xz-vec2(-.44,.344),vec2(.195,.133),.06);
  ao*=1.-.88*(1.-smoothstep(.062,.193,length(P.xz-vec2(.31,.381))));
  ao*=1.-.84*(1.-smoothstep(.062,.16,length(P.xz-vec2(-.107,.138))));
 }
 if(P.x>1.8&&P.x<2.35&&P.y>.76&&P.y<.79){
  ao*=1.-.62*contact(P.xz-vec2(2.05,-1.45),vec2(.1,.25),.11);
  ao*=1.-.71*contact(P.xz-vec2(2.05,.96),vec2(.13,.185),.12);
 }
 for(int j=0;j<12;j++){
  if(j>=blocks)break;
  vec3 q=abs(pos-center[j])-radius[j];
  float d=length(max(q,0.));
  // Ignore the receiving primitive's own proxy.
  float outward=dot(n,normalize((pos-center[j])/radius[j]+.0001));
  float adjacent=1.-smoothstep(.05,.70,outward);
  ao*=1.-.60*adjacent*exp(-d*7.);
 }
 vec3 illumination=ambient*(.84+.16*n.y+.14*n.z)*ao;
 illumination+=ambient*(max(-n.z,0.)+.4)*.52*exp(-max(0.,P.z+2.)*.63)*ao;
 float sun=weather.x+weather.y;
 float pane=P.x+mix(-.65,.42,weather.y)*(P.z+2.);
 float bar=abs(fract((pane+2.4)/.99)-.5);
 float shafts=(1.-smoothstep(.402,.494,bar))*smoothstep(-2.01,-1.88,pane)*(1.-smoothstep(1.05,1.15,pane));
 float low=P.y+(P.z+2.)*mix(.38,.84,weather.y);
 illumination+=sun*vec3(.84,.72,.48)*shafts*ao*(1.-smoothstep(2.57,2.7,low))*sat(dot(n,normalize(vec3(.24,.63,-.9))));
 vec3 refl=vec3(0.);
 float leather=step(.51,metal)*step(metal,.89);
 for(int i=0;i<16;i++){
  if(i>=count)break;
  vec3 diff=lp[i].xyz-pos;
  float dd=dot(diff,diff);
  vec3 light=normalize(diff);
  float ca=dot(-light,ld[i].xyz);
  float lobe=pow(sat(ca),ld[i].w);
  if(lc[i].w<2.){
    float pool=pow(sat(ca),9.)*(1.-smoothstep(.10,.36,P.y));
    lobe+=pool*.84;
  }
  float base=.023;
  float diffuse=max(0.,dot(n,light));
  float atten=(base+lobe)/(dd+.19);
  if(lc[i].w==4.)atten=(.012+.52*smoothstep(.45,.98,abs(ca)+.071))/(dd+.05);
  float vis=1.;
  vec3 inv=1./(diff+.00001);
  for(int j=0;j<12;j++){
   if(j>=blocks)break;
   vec3 mid=(center[j]-pos)*inv,r=radius[j]*abs(inv);
   vec3 a=mid-r,b=mid+r;
   float t0=max(max(a.x,a.y),max(a.z,.008));
   float t1=min(min(b.x,b.y),min(b.z,.99));
   if(t1>t0)vis=min(vis,1.-.90*smoothstep(0.,.125,t1-t0));
  }
  if(i<3&&lc[i].w<4.){
   vec4 q=caster[i]*vec4(P+n*.019,1.);
   float shadow=i==0?penumbra(depth0,q):i==1?penumbra(depth1,q):penumbra(depth2,q);
   vis=min(vis,shadow);
  }
  vec3 energy=lc[i].rgb*lp[i].w*atten*vis*(.045+.955*ao);
  illumination+=energy*(.054+diffuse*.946);
  if(P.y<.10&&lc[i].w<2.){
   vec3 landing=lp[i].xyz-ld[i].xyz*(lp[i].y/min(-.1,ld[i].y));
   float spill=exp(-dot(P.xz-landing.xz,P.xz-landing.xz)*1.44)*lp[i].w*.28;
   illumination+=vec3(1.,.52,.164)*spill*ao*(.42+.58*vis);
  }
  // Diffuse return off the lit rug, stone and upholstery, strongest near the floor.
  float bounce=exp(-.82*dd)*lp[i].w*sat(ca+.2)*ao;
  illumination+=vec3(1.,.63,.32)*bounce*.084*vis;
  vec3 H=normalize(light+v);
  float gloss=pow(sat(dot(n,H)),12.+metal*25.);
  refl+=energy*(.028+metal*.78-leather*.22)*gloss;
  if(n.y>.9&&P.y<.03){
   vec3 mirror=reflect(-v,n);
   refl+=energy*pow(sat(dot(light,mirror)),7.)*.28;
  }
  if(lc[i].w==3.&&P.y<.06)illumination*=.2+.8*smoothstep(.161,.237,length(P.xz-lp[i].xz+vec2(.38,-.09)));
 }
 vec3 env=reflect(-v,n);
 float e=pow(sat(env.z),5.)*.41+pow(sat(env.x*.9+env.z*.35),18.)*.56+pow(sat(-env.x*.7+env.z*.7),45.)*.9;
 float fresnel=pow(1.-sat(dot(v,n)),3.);
 if(P.y>=0.&&P.y<.06)illumination*=1.24;
 vec3 col=albedo*(1.-leather*.14)*pow(max(vec3(.001),illumination),vec3(.55))+refl*.64+metal*albedo*(e+.04)+glow*albedo;
 if(metal>.9){
  float h=env.x*.74-env.z*.67;
  vec3 bands=vec3(.08+e*.28+pow(abs(h),19.)*.8+smoothstep(.94,.99,h)*.6);
  col=albedo*(bands+.35*sqrt(illumination))+.13*refl+vec3(1.,.8,.46)*(.22*fresnel+.55*pow(sat(env.z*.45-env.x*.89),86.));
 }
 if(leather>.5)col*=vec3(.93,.92,.89);
 if(finish==4.)col+=vec3(.99,.78,.62)*(.11+leather*.12)*fresnel*sqrt(illumination)*ao;
 if(leather>.5)col+=vec3(1.,.62,.26)*(.18*pow(sat(dot(n,normalize(vec3(-.5,.9,.16)))),5.)+.27*fresnel)*sqrt(illumination);
 if(finish==1.&&P.y<.013&&n.y>.9)col+=vec3(.29,.38,.54)*ao*(.07+.14*weather.y)*smoothstep(.82,1.,-P.z+.2);
 if(finish==3.)col*=1.+grit*.19;
 if(finish==1.&&P.y<.012&&n.y>.95)col+=vec3(1.,.66,.35)*pow(sat(illumination.r*.93),1.6)*.52;
 col=pow(max(col,vec3(0.)),vec3(1.054));
 col=mix(col,vec3(.79)+.229*(1.-exp(-max(col-.79,0.)*4.4)),step(.79,col));
 gl_FragColor=vec4(col+grit*.028,1.);
}`