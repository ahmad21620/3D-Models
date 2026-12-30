import {fittedShader,fittedUniforms} from './buildingLight'
import {cafeCommon,cafeFloor,cafeInterior,cafeBounce,cafeSpec,floorLight,localCapture,gridLight} from './cafeLighting'
import {roomVolume} from './roomVolume'
import * as T from 'three'
import {glazing,rearPlane,hasWindow} from './enclosure'
import {solar} from './solar'
import {bounce,sources} from './bounce'
import {start,index,width,height,pitch,pad,chart} from './transport'

let pending
const field={value:new T.DataTexture(new Uint8Array([75,91,225,255]),1,1)}
field.value.needsUpdate=true
export function prepareTransport(){
 return pending??=new Promise(resolve=>{
   const map=new T.TextureLoader().load('/finishes/transport.png',()=>{
     if(map.image.width!==width||map.image.height!==height){map.dispose();resolve(false);return}
     field.value.dispose()
     field.value=map
     window.dispatchEvent(new Event('vesper:finish-ready'))
     resolve(true)
   },undefined,()=>resolve(false))
   map.generateMipmaps=false
   map.minFilter=map.magFilter=T.LinearFilter
   map.flipY=false
 })
}

const common=`
 uniform mat2 roomTurn;
 uniform vec2 roomOrigin,roomSpan,opening,chartOrigin;
 varying vec3 localPos;
 varying vec2 uvShell;
 vec2 zoneUV(float face,vec2 p){
   vec2 offset=vec2(mod(face,4.),floor(face*.25))*${pitch}.;
   return (chartOrigin+offset+${pad}.+clamp(p,0.,1.)*${chart}.)/vec2(${width}.,${height}.);
 }
`
const vertex=`
 #include <project_vertex>
 #ifdef USE_INSTANCING
   vec3 worldP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
 #else
   vec3 worldP=(modelMatrix*vec4(transformed,1.)).xyz;
 #endif
 vec2 floorP=roomTurn*(worldP.xz-roomOrigin);
 localPos=vec3(floorP.x,worldP.y,floorP.y);
 #ifndef MOVEABLE
   vec3 n=inverseTransformDirection(transformedNormal,viewMatrix);
   n.xz=roomTurn*n.xz;
   vec3 an=abs(n);
   float rear=opening.x+opening.y*floorP.x;
   float u=floorP.x/roomSpan.x+.5;
   float v=(floorP.y-rear)/(.5*roomSpan.y-rear);
   float y=worldP.y/3.24;
   if(an.y>max(an.x,an.z))uvShell=zoneUV(n.y>0.?0.:1.,vec2(u,v));
   else if(an.x>an.z)uvShell=zoneUV(n.x>0.?2.:3.,vec2(v,y));
   else uvShell=zoneUV(n.z>0.?4.:5.,vec2(u,y));
 #endif
`
const frag=`
 ${fittedShader}
 uniform sampler2D transferAtlas,lampBounce,desktopShade;
 uniform vec4 pictureRail,shades[2];
 uniform float exhibition,sconces;
 uniform vec3 localSun,throughGlass,skyRadiance,beamRadiance,roomFill,skyReturn;
 uniform vec2 bay;
 uniform vec4 cut;
 uniform float activeBeam,hasGlass;
 uniform int ceilingPlan;
 uniform highp sampler3D solids;
 uniform vec3 fieldOrigin,fieldScale;
 // Intersect the actual sloping facade plane in room space. Its
 // apparent size, frame occlusion and blur vary with the reflected ray.
 float reflectedOpening(vec3 r,float depth,float rough){
   float cosine=opening.y*r.x-r.z;
   if(cosine<=.015||depth<=0.)return 0.;
   float t=depth/cosine;
   vec2 hit=localPos.xy+t*r.xy;
   // Integrate the footprint over the frame, keeping the projected
   // area of a narrow mullion even when its edges overlap.
   float radius=.007+min(2.,t*rough*rough*.255);
   float rim=min(roomSpan.x*.5-abs(hit.x)-.115,min(hit.y-.38,3.01-hit.y));
   float pane=smoothstep(-radius,radius,rim);
   float post=abs(fract((hit.x+roomSpan.x*.5)*bay.y+.5)-.5)*bay.x;
   float rail=abs(hit.y-${glazing.transom});
   vec2 centre=vec2(post,rail);
   vec2 halfBar=vec2(.036,.028);
   vec2 coverage=clamp((halfBar+radius-centre)*(.5/radius),vec2(0.),min(vec2(1.),halfBar/radius));
   // Low rays see the ground and tree line. The upper panes see sky.
   float horizon=smoothstep(-.07,.26,r.y);
   return pane*(1.-coverage.x)*(1.-coverage.y)*(.24+.76*horizon);
 }

 uniform vec4 bulbs[32],aim[32],tint[32];
 uniform int lampCount;
 vec3 probe(float f,vec2 uv){return texture2D(transferAtlas,zoneUV(f,uv)).rgb;}
 // The projection of a view segment onto the glazing along the sun
 // vector is affine. Intersect that segment with the clear opening.
 // A single integral replaces marching the air at screen resolution.
 float windowAir(vec3 p,float depth){
   vec3 eye=cameraPosition;
   eye.xz=roomTurn*(eye.xz-roomOrigin);
   float d=eye.z-opening.x-opening.y*eye.x;
   float inside=min(min(d,roomSpan.y*.5-eye.z),roomSpan.x*.5-abs(eye.x));
   if(inside<=0.||depth<0.||cut.w<=cut.z)return 0.;
   vec2 start=eye.xy+d*throughGlass.xy;
   vec2 span=p.xy+depth*throughGlass.xy-start;
   vec2 inv=1./(mix(vec2(-1.),vec2(1.),step(vec2(0.),span))*max(abs(span),vec2(.0001)));
   vec2 lo=(vec2(.134-roomSpan.x*.5,cut.z)-start)*inv;
   vec2 hi=(vec2(roomSpan.x*.5-.134,cut.w)-start)*inv;
   vec2 a=min(lo,hi),b=max(lo,hi);
   float path=max(0.,min(1.,min(b.x,b.y))-max(0.,max(a.x,a.y)));
   vec3 v=p-eye;
   float len=max(.01,length(v));
   float sun=max(0.,dot(localSun,v)/len);
   return smoothstep(.0,.37,inside)*path*min(6.,len)*(.0029+.0078*sun*sun);
 }
 vec3 specularZone(vec3 r,float rough){
   r/=dot(abs(r),vec3(1.));
   vec2 uv=.5+.5*(r.z<0.?(1.-abs(r.yx))*sign(r.xy):r.xy);
   float t=clamp(rough*2.85-.37,0.,1.999);
   float i=9.+floor(t);
   vec3 w=mix(probe(i,uv),probe(i+1.,uv),fract(t));
   w*=w;
   return w.r*skyRadiance*1.35+roomFill*(.57+w.b*.58+vec3(.31,.18,.09)*w.g);
 }
`
const interior=`
 vec3 worldN=inverseTransformDirection(normal,viewMatrix);
 vec3 N=worldN;
 N.xz=roomTurn*N.xz;
 vec2 floorUV=localPos.xz/roomSpan+.5;
 float depth=localPos.z-opening.x-opening.y*localPos.x;
 #ifdef MOVEABLE
   float layer=clamp((localPos.y-.27)*.8,0.,1.999);
   float level=6.+floor(layer);
   vec3 coeff=mix(probe(level,floorUV),probe(level+1.,floorUV),fract(layer));
   coeff*=coeff;
   coeff.r*=clamp(1.-N.z+.48*N.y,.16,1.9);
 #else
   vec3 coeff=texture2D(transferAtlas,uvShell).rgb;
   coeff*=coeff;
 #endif
 // Wider taps integrate nearby solid angle and shadow under overhangs.
 // Sample on the AIR side of the geometric normal. A normal map must
 // never drag the irradiance into the receiving surface.
 vec3 roomUV=(localPos-fieldOrigin)*fieldScale;
 vec3 geomN=nonPerturbedNormal*mat3(viewMatrix);
 geomN.xz=roomTurn*geomN.xz;
 vec3 offsetN=geomN*fieldScale;
 float corner,nearby,ao,access,topShade=1.;
 float outsideWall=smoothstep(.477,.498,max(abs(roomUV.x-.5),abs(roomUV.z-.5)))*
    smoothstep(.19,.4,dot(N.xz,roomUV.xz-.5));
 #if defined(FITTED) && !defined(MOVEABLE)
 // Exact silhouettes of chair frames, table legs, planters and cabinetry.
 // R/G/B encode occlusion of the hemisphere, glazing and ceiling emitters.
 if(localPos.y<.043&&geomN.y>.72){
   vec2 st=vec2(floorUV.x,(localPos.z-floorDomain.y)*floorDomain.z);
   vec3 occ=texture(floorMask,vec3(st,floorDomain.x)).rgb;
   vec2 wall=min(st,1.-st)*roomSpan;
   float edgeFade=smoothstep(0.,.26,min(wall.x,wall.y));
   ao=max(.14,1.-.94*occ.r)*mix(.77,1.,edgeFade);
   access=1.-.74*occ.g;
   topShade=1.-.72*occ.b;
 }else
 #endif
 {
   corner=textureLod(solids,roomUV+.175*offsetN,1.).r;
   nearby=textureLod(solids,roomUV+.36*offsetN,2.).r;
   #ifdef FITTED
     ao=1./(1.+2.24*corner+2.32*nearby);
   #else
     float broad=textureLod(solids,roomUV+.61*offsetN,3.).r;
     ao=1./(1.+2.08*corner+1.54*nearby+1.49*broad);
   #endif
   ao=mix(ao,1.,outsideWall);
   #ifdef MOVEABLE
     if(kind==1.&&geomN.y>.64&&
       (abs(localPos.y-.799)<.009||abs(localPos.y-.439)<.004||abs(localPos.y-.5645)<.004)){
       ao*=1.-texture2D(desktopShade,roomUV.xz).r;
     }
   #endif
   #ifdef FITTED
     // The preintegrated field already includes glazing visibility.
     // Use the nearby hemisphere for the penumbra of movable objects.
     access=1.-.52*nearby*hasGlass;
   #else
     vec3 toWindow=normalize(vec3(-.085*localPos.x,.59,-1.));
     float screen=textureLod(solids,roomUV+.17*offsetN+fieldScale*toWindow*.65,2.).r;
     access=1.-.91*screen;
   #endif
 }
 vec3 cool=skyRadiance*coeff.r;
 vec3 returnLight=skyReturn*coeff.g;
 // The daylit perimeter illuminates the lower half of the back wall.
 returnLight+=hasGlass*vec3(.115,.087,.058)*skyRadiance*
    smoothstep(0.,2.2,depth)*(.86-.46*N.y)*(1.-smoothstep(.25,3.25,localPos.y));
 // The floor is warmer than the sky. Light returning from below
 // tints soffits and the underside of worktops.
 vec3 bounceTint=mix(vec3(1.),vec3(1.09,.92,.78),max(0.,-N.y));
 vec3 irr=(roomFill*coeff.b*(.85+.22*N.y)*topShade+returnLight*bounceTint)*ao+cool*ao*access;
 #ifdef FITTED
   // The sky-facing side of furnishings picks up a broad cool window
   // lobe. Deeper in the room, let warm fixture light take over from
   // the uniform fill. Scale by measured visibility and glazing depth.
   float skyEdge=hasGlass*(1.-smoothstep(.15,roomSpan.y+.8,depth));
   float facing=max(-N.z,0.);
   float softSky=skyEdge*access*(.048+.173*facing+.051*max(N.y,0.));
   irr*=1.-hasGlass*(.23-.12*skyEdge);
   irr+=skyRadiance*ao*softSky;
   // Bounce from the luminous ceiling and the warm timber lining.
   float upper=smoothstep(1.86,3.19,localPos.y);
   float lift=.44+.56*max(N.y,0.);
   irr+=roomFill*ao*(.34*lift*topShade+vec3(.39,.30,.21)*upper*(1.-abs(N.y)));
   // Grazing light below the perimeter return, with a cooler edge
   // towards the glazing. Keep contact shadows in the reveal.
   vec2 rim=roomSpan*.5-abs(localPos.xz);
   float fall=3.127-localPos.y;
   float gap=max(.0,min(rim.x,rim.y)-.107);
   float band=1./(1.+19.*fall*fall+22.*gap*gap);
   irr+=vec3(.39,.267,.154)*ao*band*(.94-.48*N.y);
   // Floor contact and the ceiling reveal block grazing skylight on
   // upright surfaces. Use the geometric normal to keep the edge stable.
   float clearance=min(localPos.y-.039,3.24-localPos.y);
   float occluded=(1.-abs(geomN.y))*(1.-smoothstep(0.,.26,clearance));
   // Adjacent room faces remove incident solid angle near a corner.
   // Exclude the receiver and the glazing from the two side tests.
   vec2 jamb=max(vec2(0.),vec2(rim.x,roomSpan.y*.5-localPos.z)-.075);
   vec2 sideAO=(1.-abs(geomN.xz))/(1.+54.*jamb*jamb);
   irr*=(1.-.33*occluded)*(1.-.23*sideAO.x)*(1.-.21*sideAO.y);
 #endif
`
const lighting=`
 // Reduce the diffuse pedestal deep in the room. Keep skylight cool,
 // and keep direct sun and the lamps separate from indirect exposure.
 #ifdef WALK_LIGHT
   float skyView=hasGlass*(1.-smoothstep(.0,roomSpan.y+.3,depth));
   float windowFacing=max(.0,dot(N,vec3(0.,.42,-.9)));
   float diffuseLift=.46+.22*skyView+.19*skyView*windowFacing;
   irr*=mix(vec3(.91,.97,1.08),vec3(.83,.96,1.15),skyView)*diffuseLift;
   irr*=mix(.48+.52*ao,1.,outsideWall);
 #endif
 #ifdef WALK_LIGHT
 if(ceilingPlan==1){
   // Pendant rails over both seating groups. Integrate the four
   // return channels in the hanging frames as long area lights.
   vec2 under=vec2(localPos.x-(localPos.x>0.?3.8:-4.117),abs(localPos.z)-1.76);
   float horizontal=max(0.,abs(under.x)-2.55);
   vec3 path=vec3(-sign(under.x)*horizontal,2.55-localPos.y,-sign(localPos.z)*under.y);
   float dist=dot(path,path);
   float railFacing=max(.0,dot(N,path))*inversesqrt(.025+dist);
   float area=(.29+railFacing)/(1.+.41*dist);
   irr+=ao*(vec3(.91,.692,.48)*area+vec3(.084,.127,.177)*(.63+.45*N.y));
 }else if(ceilingPlan==2){
   vec2 panel=abs(vec2(abs(localPos.x)-4.6,localPos.z-.9));
   float distanceBelow=max(.13,3.033-localPos.y);
   float rim=max(panel.x-3.18,panel.y-2.15);
   float fill=(1.-smoothstep(-.32,1.58,rim))/(1.+distanceBelow*distanceBelow*.24);
   irr+=ao*vec3(.76,.70,.57)*fill*(.52+.48*N.y);
 }
 #endif
 float directWeight=0.;
 if(activeBeam>.5&&depth>=0.){
   vec2 hit=localPos.xy+throughGlass.xy*depth;
   float u=hit.x+roomSpan.x*.5;
   float gap=abs(fract(u*bay.y+.5)-.5)*bay.x-cut.x;
   float rail=abs(hit.y-${glazing.transom})-cut.y;
   float side=min(u,roomSpan.x-u)-.134;
   float sill=min(hit.y-cut.z,cut.w-hit.y);
   // The solar disc subtends about 0.53 degrees. Its penumbra
   // stretches along the projected light direction at grazing angles.
   float radius=.00465*depth*length(throughGlass);
   vec2 blur=.004+radius*sqrt(1.+throughGlass.xy*throughGlass.xy);
   vec2 penumbra=smoothstep(-blur,blur,min(vec2(gap,rail),vec2(side,sill)));
   float light=penumbra.x*penumbra.y;
   float cosine=max(0.,dot(localSun,N));
   if(light*cosine>0.){
     // The projected facade gives crisp, distance-dependent penumbrae.
     // The floor's cached sun depth adds the actual furniture silhouettes.
     #if defined(WALK_LIGHT) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
       const int i=0;
       DirectionalLightShadow shadow=directionalLightShadows[0];
       float visible=getShadow( directionalShadowMap[ i ], shadow.shadowMapSize, shadow.shadowIntensity, shadow.shadowBias, shadow.shadowRadius, vDirectionalShadowCoord[0] );
     #else
       float visible=1.-textureLod(solids,roomUV+.15*offsetN+fieldScale*localSun*.72,1.).r;
     #endif
     directWeight=visible*light*cosine;
     irr+=beamRadiance*directWeight;
   }
 }
 // A broad warm pool above and below each pleated diffuser, with
 // a softer horizontal lobe transmitted through the linen. Reuse
 // the contact field and stay within the existing lighting pass.
 for(int i=0;i<2;i++){
   vec4 lamp=shades[i];
   if(lamp.w<=0.)break;
   vec3 delta=lamp.xyz-localPos;
   float r2=dot(delta,delta);
   float inv=inversesqrt(.069+r2);
   float axial=delta.y*inv;
   float wrap=.24+.76*max(0.,dot(N,delta)*inv);
   float power=lamp.w*wrap*(.35+.83*axial*axial);
   irr+=ao*vec3(1.,.616,.281)*power*(1.-smoothstep(2.56,6.25,r2))/(.115+r2);
 }
 // Track lights above gallery easels. Follow the measured 1.8 m
 // rail spacing and keep the warm cone on the wall behind the work.
 if(exhibition>.5&&localPos.z<1.6-.5*roomSpan.y){
   float side=localPos.x+roomSpan.x*.5-1.;
   float x=side-1.8*floor(side/1.8+.5);
   float h=localPos.y-1.74;
   float fall=dot(vec2(x,h),vec2(x,h)*vec2(1.37,.64));
   float nearBack=1.-smoothstep(.65,1.56,localPos.z+.5*roomSpan.y);
   irr+=ao*vec3(.87,.72,.56)*nearBack*max(N.z,0.)/(.71+fall);
 }
 // Indirect light from the actual fixture plan returns to ceilings and
 // wall heads. Each picture light shares its mounting point with wallFit.
 irr+=texture2D(lampBounce,floorUV).rgb*(.48-.32*N.y)*ao;
 if(pictureRail.z!=0.){
   float d=(localPos.z-pictureRail.y)*pictureRail.z;
   if(d>0.&&d<.61){
     float x=localPos.x-pictureRail.x;
     if(sconces>0.){
       float edge=abs(x)-sconces;
       float height=max(abs(localPos.y-1.77)-.244,0.);
       float width=.174+.45*height;
       float pool=1./(1.+6.2*height*height+edge*edge/(width*width));
       irr+=vec3(1.7,1.01,.44)*pool*ao*max(N.z,0.)*(1.-smoothstep(.07,.46,d));
     }
     float y=2.58-localPos.y;
     x-=2.19*clamp(floor(x/2.19+.5),-pictureRail.w,pictureRail.w);
     float reach=max(0.,abs(x)-.27)/(.44+.61*max(0.,y));
     float spot=smoothstep(-.04,.21,y)/(1.+1.45*y*y+2.6*reach*reach);
     float rail=1./(1.+17.*(y+.39)*(y+.39));
     irr+=ao*(1.-smoothstep(.15,.61,d))*vec3(1.,.72,.42)*(spot*1.14+rail*.68);
   }
 }
 #ifndef MOVEABLE
   // Reflected strip light above the reveal, plus cool return off stone.
   float high=exp(-abs(3.13-localPos.y)*2.65);
   vec3 hallLight=roomFill*.69+vec3(.075,.067,.062)+
     vec3(.34,.226,.13)*high+.086*skyRadiance;
   irr=mix(irr,hallLight,outsideWall);
 #endif
 #if defined(CAFE) && !defined(BAKED_FLOOR)
 ${cafeBounce}
 #endif
 vec3 V=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
 float f=1.-clamp(dot(normal,V),0.,1.);
 float edge=f*f*f*f*f;
 // Schlick interface response. Varnished walnut has a clear dielectric
 // surface; the metal substrate carries the conductor colour.
 vec3 f0Room=mix(vec3(kind==1.?.036:.04),diffuseColor.rgb,finishMetal);
 vec3 F=mix(f0Room,vec3(1.),edge);
 // Reflect actual emitters on fixed joinery and editable fittings alike.
 vec3 R=reflect(-V,normal)*mat3(viewMatrix);
 R.xz=roomTurn*R.xz;
 vec3 highlights=vec3(0.);
 #ifdef WALK_LIGHT
   bool stone=kind==6.&&localPos.y<.045&&N.y>.91;
   if(stone)finishRough=max(.16,finishRough-.072);
 #endif
 float alpha=finishRough*finishRough;
 #ifdef CAFE
   alpha=max(.042,alpha);
 #endif
 for(int i=0;i<lampCount;i++){
   vec3 delta=bulbs[i].xyz-localPos;
   float d2=dot(delta,delta);
   vec3 L=delta*inversesqrt(max(d2,.00001));
   float cone=smoothstep(aim[i].w,tint[i].w,dot(-L,aim[i].xyz));
   if(cone<=0.||dot(N,L)<=0.)continue;
   float inv=1./(d2+bulbs[i].w);
   vec3 flux=tint[i].rgb*(max(0.,dot(N,L))*cone*inv);
   // Only the part of the emitter visible from the surface contributes
   // to the direct highlight, including under table edge overhangs.
   flux*=mix(ao,1.,.16)*(1.-outsideWall);
   #ifdef WALK_LIGHT
     // The diffuse shade rolls off around the pool below the pendant.
     flux*=.64+.58*cone*cone*L.y*L.y;
   #endif
   #ifdef BAKED_FLOOR
     irr+=flux*.47;
   #else
     irr+=flux;
   #endif
     // Broaden the lobe by the apparent angular radius of the diffuser.
     float width=.009+alpha*alpha+bulbs[i].w*inv;
     float denom=width+max(0.,1.-dot(L,R));
     highlights+=flux*(width/(denom*denom));
 }
 // Rough fabric and matte plaster use the already-integrated hemisphere.
 // They need neither an octahedral lookup nor a projected window.
 float polished=1.-smoothstep(.285,.71,finishRough);
 vec3 spec=roomFill*.48;
 #ifdef ROOM_CAPTURE
 if(polished>0.){
   vec3 returned=roomReturn(R,finishRough);
   if(hasGlass>.5&&R.z<.02){
     float pane=reflectedOpening(R,depth,finishRough);
     returned=mix(returned,skyRadiance*(.65+.37*polished),pane*access);
   }
   spec=mix(spec,returned,polished);
 }
 #elif defined(CAFE)
   ${cafeSpec}
   #ifdef BAKED_FLOOR
     irr*=.83*ao;
   #else
     irr*=.8;
   #endif
 #else
 if(polished>0.){
   float windowShape=hasGlass>.5?reflectedOpening(R,depth,finishRough):0.;
   // The atlas already includes skylight. Replace the sky lobe inside
   // the actual opening rather than adding the same radiance twice.
   vec3 indirect=specularZone(R,finishRough)*(.53+.33*finishMetal);
   float visibility=access;
   if(windowShape>.01){
     vec3 nearHit=roomUV+.09*offsetN+fieldScale*R*.46;
     visibility*=1.-.86*textureLod(solids,nearHit,1.).r;
   }
   vec3 pane=skyRadiance*visibility*(.56+.31*polished);
   spec=mix(spec,mix(indirect,pane,windowShape),polished);
 }
 #endif
 #ifdef WALK_LIGHT
   if(stone){
     // A honed finish retains the grazing image of the far wall.
     // Filter the lamp image by its actual solid angle at the receiver.
     spec*=1.57;
     spec+=highlights*.62;
     if(ceilingPlan!=0&&R.y>.04){
       // Intersect the reflected ray with the actual light rails.
       // Broaden the nearest finite segment by the projected roughness
       // footprint. The two orthogonal layouts share one distance test.
       bool garden=ceilingPlan==1;
       float travel=((garden?2.558:3.033)-localPos.y)/R.y;
       vec2 point=localPos.xz+R.xz*travel;
       vec2 panel=abs(vec2(abs(point.x)-4.6,point.y-.9));
       float dx=min(abs(panel.x-.72),abs(panel.x-2.32));
       vec2 gap=garden?
          vec2(abs(abs(point.y)-1.76),max(0.,abs(point.x-(point.x>0.?3.8:-4.117))-2.585)):
          vec2(dx,max(.0,abs(panel.y-.96)-.728));
       float radius=.038+travel*alpha*.47;
       float weight=radius/(radius*radius+dot(gap,gap));
       // Nearby furniture blocks the reflected lobe at ground level.
       float barrier=textureLod(solids,roomUV+R*fieldScale*.49,1.).r;
       spec+=vec3(.944,.721,.462)*weight*max(0.,1.-1.61*barrier);
     }
   }else
 #endif
 spec+=.119*(1.-alpha)*highlights;
 #ifdef WALK_LIGHT
   if(directWeight>0.&&polished>0.){
     // GGX sunlight on hardwood and burnished stone, with the same
     // visibility and roughness as the diffuse beam.
     float a2=max(.014,alpha*alpha);
     float sunHalf=1.-max(0.,dot(localSun,R));
     float width=a2+.48*sunHalf;
     spec+=beamRadiance*(.29*directWeight*polished*a2/(width*width));
   }
 #endif
 // A rough coat scatters grazing energy out of the mirror direction.
 float mirrorWeight=1.-.85*finishRough;
 #ifdef BAKED_FLOOR
   mirrorWeight*=1.33;
 #endif
 F=mix(F,f0Room,alpha*(1.-finishMetal));
 vec3 outgoingLight=diffuseColor.rgb*irr*(1.-finishMetal)*(1.-mirrorWeight*F)
    +spec*F*mirrorWeight*ao;
 #ifdef WINDOW_LINEN
   // Diffuse transmission on the window side, without a transparent
   // pass or alpha sorting through the facade.
   outgoingLight+=diffuseColor.rgb*(.18*skyRadiance+.07*beamRadiance*max(0.,-dot(localSun,N)));
 #endif
 if(activeBeam>.5){
   outgoingLight+=beamRadiance*windowAir(localPos,depth);
   if(kind==9.)outgoingLight+=diffuseColor.rgb*beamRadiance*(.09*max(0.,-dot(localSun,N)))*coeff.r;
 }
 #ifdef WALK_LIGHT
 if(kind==9.){
   // Diffuse transmission through thin tissue. A soft wax reflection
   // traces the curled edge even on leaves facing away from the room.
   vec3 canopy=vec3(.21,.245,.295)+.164*skyRadiance;
   float scatter=.12+.34*abs(N.y)+.23*f;
   outgoingLight+=diffuseColor.rgb*canopy*vec3(1.38,1.21,.69)*scatter;
   outgoingLight+=canopy*(.003+.042*f*f)*smoothstep(.19,.62,R.y);
 }
 #endif
 if(kind==2.||kind==3.){
   // Broad fibre sheen takes on the illuminant at oblique angles.
   vec3 fibre=mix(diffuseColor.rgb,sqrt(max(diffuseColor.rgb,vec3(0.))),.58);
   outgoingLight+=fibre*irr*(kind==3.?.285:.117)*f*f;
 }
`
function uniforms(q,time,walking,lights,weather,old){
 const {h,local,step,incidence,visible,slope,center}=solar(q,time,weather)
 const origin=walking?new T.Vector2(q.x,q.z):new T.Vector2()
 const cs=walking?Math.cos(q.a):1,sn=walking?Math.sin(q.a):0
 const span=q.w/(rearPlane(q)?.bays||1)
 const emit=sources(lights),bulbs=[],aim=[],tint=[]
 // The immutable Walk book needs space for only its actual emitters.
 // Keep the full editable budget for Studio and custom high-count rooms.
 const capacity=walking&&emit.length<=4?4:32
 for(let i=0;i<capacity;i++){
   const a=emit[i],v=()=>new T.Vector4()
   bulbs.push(a?v().set(...a.pos,a.radius*a.radius):v())
   aim.push(a?v().set(...a.dir,a.lo):v())
   tint.push(a?v().set(...a.rgb.clone().multiplyScalar(a.intensity/290),a.hi):v())
 }
 const glow=new T.Color(h.sky).multiplyScalar(h.diffuse)
 const beam=h.sunlight.clone().multiplyScalar(h.direct*(walking&&!weather?1.14:.51))
 const roomFill=new T.Color(.126,.116,.107).add(glow.clone().multiplyScalar(q.i===0?0:q.open?.254:.132))
 // Strip lighting reflected by the concrete soffit of the below-grade rooms.
 if(q.i>0&&walking&&q.key!=='1-0'){
   const work=q.type==='office'||q.type==='service'||q.type==='bike'
   const publicHall=q.type==='gallery'||q.type==='lounge'||q.open
   roomFill.add(work?new T.Color(.146,.151,.152):publicHall?new T.Color(.272,.216,.164):new T.Color(.172,.137,.097))
 }
 if(q.i===0&&walking)roomFill.add(new T.Color(.438,.478,.525))
 // 1 is the pair of planted frames, 2 the rafts in liftCeiling.
 const ceilingPlan=walking?(q.type==='garden'?1:q.key==='1-13'?2:0):0
 const values={roomOrigin:origin,ceilingPlan,
   cut:new T.Vector4(glazing.post/2+.102*Math.abs(step.x),.028+.073*step.y,
     glazing.sill+.024+.096*step.y,glazing.head-.145*step.y),roomTurn:new T.Matrix2(cs,-sn,sn,cs),
   chartOrigin:new T.Vector2(...start(index[q.key])),roomSpan:new T.Vector2(q.w,q.d),
   bay:new T.Vector2(span,1/span),opening:new T.Vector2(center,slope),
   hasGlass:+hasWindow(q),skyRadiance:glow.clone().multiplyScalar(1.76),beamRadiance:beam,localSun:local,throughGlass:step,
   skyReturn:glow.clone().multiplyScalar(.82).add(beam.clone().multiplyScalar(Math.max(0,incidence)*1.3)),
   roomFill,activeBeam:+visible,lampCount:emit.length,
   bulbs,aim,tint,lampBounce:bounce(q,emit,old?.lampBounce.value)}
 const out=old||{transferAtlas:field}
 for(const [k,v] of Object.entries(values)){
   if(old)out[k].value=v
   else out[k]={value:v}
 }
 return out
}
const states=new WeakMap()
export function daylight(root,q,time,walking=false,lights=[],moving=false,weather=0,volume){
 const previous=states.get(root)
 if(previous&&previous.time===time&&previous.lights===lights&&previous.weather===weather)return
 const u=uniforms(q,time,walking,lights,weather,previous?.u)
 states.set(root,{u,time,lights,weather})
 if(previous)return
 u.sconces={value:root.userData.sconces||0}
 u.pictureRail={value:root.userData.pictureRail||new T.Vector4(0,0,0,0)}
 const field=volume||roomVolume(q)
 if(!volume)field.update(root)
 u.solids={value:field.field}
 u.desktopShade={value:field.desktop}
 u.shades={value:field.shades}
 u.exhibition={value:q.type==='gallery'&&!q.open?1:0}
 u.fieldOrigin={value:field.origin}
 u.fieldScale={value:field.scale}
 const cafe=q.key==='1-0',furnished=root.userData.furnished
 const fitted=root.userData.fitted
 const probes=fitted&&fittedUniforms(q,u,time)
 const mode=(walking&&q.i>0?'#define WALK_LIGHT\n':'')+(probes?'#define FITTED\n#define ROOM_CAPTURE\n':fitted?'#define FITTED\n':'')
 // Time and fixtures are fixed for the lifetime of a Walk world.
 // Let the driver remove the solar volume and window projection when
 // there is no direct beam. The common pair of pendant lamps also has
 // a fixed loop bound. Studio keeps the dynamic branches for live edits.
 const noBeam=walking&&!u.activeBeam.value
 const pair=walking&&u.lampCount.value===2
 const variant=(noBeam?'-indirect':'')+(pair?'-pair':'')
 const program=(noBeam?lighting.replaceAll('activeBeam>.5','false'):lighting)
   .replace('i<lampCount',pair?'i<2':'i<lampCount')
 const captureOwner=cafe&&new T.EventDispatcher()
 const capture=cafe&&localCapture(captureOwner,furnished)
 const release=()=>{if(captureOwner)captureOwner.dispatchEvent({type:'dispose'});u.lampBounce.value.dispose();if(!volume)field.dispose()}
 let retained=0
 root.traverse(mesh=>{
   const mat=mesh.material
   if(mesh.userData.grid){gridLight(mat,u);return}
   if(!mat?.isMeshStandardMaterial)return
   const dynamic=moving||mesh.userData.interiorContents||mesh.parent?.userData.luminaires
   const capacity=u.bulbs.value.length
   retained++
   mat.addEventListener('dispose',()=>{if(!--retained)release()})
   const prior=mat.onBeforeCompile,key=mat.customProgramCacheKey()
   const tile=cafe&&furnished&&mesh.userData.marble
   const transfer=tile&&floorLight(mat)
   mat.customProgramCacheKey=()=>key+(dynamic?'-probe':'-chart')+capacity+mode+variant+(tile?'-stone':cafe?'-cafe':'')
   mat.userData.probe=!!dynamic
   mat.onBeforeCompile=function(s,r){
     prior.call(this,s,r)
     Object.assign(s.uniforms,u)
     const head=(dynamic?'#define MOVEABLE\n':'')+common
     s.vertexShader=head+s.vertexShader.replace('#include <project_vertex>',vertex)
     const first=s.fragmentShader.indexOf('#include <lights_physical_fragment>')
     const last=s.fragmentShader.indexOf('#include <tonemapping_fragment>',first)
     if(first<0||last<0)throw Error('Room lighting shader changed')
     const direct=cafe?(tile?'#define BAKED_FLOOR\n':'')+'#define CAFE\n'+cafeCommon:''
     if(cafe){
       s.uniforms.captureRoom=capture
       s.uniforms.captureEye={value:new T.Vector3(0,1.62,furnished?0:3)}
       s.uniforms.captureGain={get value(){
         return mat.userData.baking?0:Math.min(1.13,.46+.24*u.skyRadiance.value.g)
       }}
       if(tile)s.uniforms.cafeTransfer=transfer
     }
     const light=(cafe?(tile?cafeFloor:cafeInterior):interior)+program
     s.fragmentShader=head+mode+direct+frag.replaceAll('[32]','['+capacity+']')+s.fragmentShader.slice(0,first)+light+'\n#include <opaque_fragment>\n'+s.fragmentShader.slice(last)
   }
   mat.needsUpdate=true
 })
 if(!retained)release()
}
