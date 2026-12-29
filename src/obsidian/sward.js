import {perennialBed,plantShade} from './perennials'
import {plantVisibility,plantPixels} from './plantVisibility'
import * as T from 'three'
import {cutout,wind,uniforms} from './foliage'

// Local coordinates relative to the stem. The first row never bends.
// 0 fine blades, 1 seed spikes, 2 rosette, 3 fallen leaf, 4 clump.
export function plantShape(kind){
 const positions=[],samples=[],faces=[]
 function vertex(x,y,z,u,v,flex,tone){
   positions.push(x,y,z)
   samples.push(u,v,flex,tone)
   return positions.length/3-1
 }
 function pair(l,r,a,b){faces.push(l,r,a,r,b,a)}
 function stem(a,rows,edge){
   const X=Math.cos(a),Z=Math.sin(a)
   for(const [d,h,w,flex,tone] of rows){
     const left=vertex(d*X-w*Z,h,d*Z+w*X,0,h,flex,tone)
     if(!w){faces.push(edge,edge+1,left);return edge}
     vertex(d*X+w*Z,h,d*Z-w*X,1,h,flex,tone*.86)
     if(edge!=null)pair(edge,edge+1,left,left+1)
     edge=left
   }
 }
 if(kind===0){
   for(let j=0;j<8;j++){
     const a=j*2.39996,r=.081+.038*(j%4),h=.28+.101*j,s=.683-.076*j
     const w=.012+.006*(j%3)
     // The shorter, stiff basal blades taper directly. Match their
     // projected area by carrying more width at the sheath.
     if(j<4)stem(a,[[r,-.016,w*1.6,0,.47],[r+s,h,0,1,1.32]])
     else stem(a,[[r,-.016,w,0,.33],[r+s*.27,h*.74,w*.86,.32,.94],[r+s,h,0,1,1.32]])
   }
 }else if(kind===1){
   for(let j=0;j<4;j++){
     const a=j*2.4,s=.15+.041*j,h=.68+.097*j
     const joint=stem(a,[[.02,-.01,.006,0,.4],[s*.55,h*.7,.005,.48,.9],[s,h,0,1,1.1]])
     for(const sign of [-1,1])stem(a,[[s*.83+sign*.012,h*.86,.009,.78,1.28],[s+sign*.014,h,0,1,1.32]],joint)
   }
 }else if(kind===2||kind===3){
   // Fold each leaf about its vein, taper the base and curl the tip.
   const fallen=kind===3
   for(let j=0;j<(fallen?1:4);j++){
     const a=j*2.4,X=Math.cos(a),Z=Math.sin(a)
     const len=fallen?.93:.93-.082*j,lift=fallen?.09:.29+.093*j
     let prev
     for(const [t,w] of [[0,.004],[.33,.109],[.62,.152],[.82,.102],[1,.002]]){
       const h=fallen?.046+.043*Math.sin(t*7):lift*(1.46*t+.31*Math.sin(t*4.3))
       const d=fallen?(t-.42)*len:t*len
       const bend=fallen?0:t*.18
       if(t===1){
         const tip=vertex(X*d,h,Z*d,.5,t,bend,1.1)
         faces.push(prev,prev+1,tip,prev+1,prev+2,tip)
         break
       }
       const next=vertex(X*d+Z*w,h+w*.52,Z*d-X*w,0,t,bend,.79)
       vertex(X*d,h,Z*d,.5,t,bend,1.12)
       vertex(X*d-Z*w,h+w*.62,Z*d+X*w,1,t,bend,.93)
       if(prev!=null){pair(prev,prev+1,next,next+1);pair(prev+1,prev+2,next+1,next+2)}
       prev=next
     }
   }
 }else{
   // Clipped shoulders remove the transparent corners above the clump.
   for(const a of [.23,1.87]){
     const x=Math.cos(a),z=Math.sin(a)
     let prev
     for(const [y,w] of [[0,.52],[.49,.62],[1,.36]]){
       const l=vertex(-x*w*1.41-z*y*y*.22,y*.69-.012,-z*w*1.41+x*y*y*.22,.5-w*.8,y,y*y,.55+.6*y)
       vertex(x*w*1.41-z*y*y*.22,y*.69-.012,z*w*1.41+x*y*y*.22,.5+w*.8,y,y*y,.48+.68*y)
       if(prev!=null)pair(prev,prev+1,l,l+1)
       prev=l
     }
   }
 }
 return {positions,samples,faces}
}

function material(env,stems,card,perennial=false){
 const shadow=env.canopyShadow
 const sun=shadow?{canopyVP:{value:shadow.matrix},
   canopyDepth:{get value(){return shadow.map.depthTexture}}}:{}
 const mat=new T.ShaderMaterial({
   side:T.DoubleSide,alphaToCoverage:card,
   defines:perennial?{CARD:1,HERBS:1}:card?{CARD:1}:{},
   uniforms:{...uniforms(env),...sun,blades:{value:stems}},
   vertexShader:wind+`
    ${shadow?'uniform mat4 canopyVP; uniform highp sampler2DShadow canopyDepth;':''}
    attribute vec4 record,plant,samplePoint;
    attribute vec4 rootAndSin;
    attribute float species;
    uniform float crownFocal;
    const float minimumPixels[5]=float[5](${plantPixels.map(n=>n.toFixed(3)).join(',')});
    uniform vec3 leafSun,leafBeam,leafSky,leafEarth;
    varying vec2 coord;
    flat varying float leaf;
    varying vec3 colour;
    void main(){
      vec3 anchor=vec3(record.x,0.,record.y);
      float pixels=crownFocal*record.z/max(.001,length(cameraPosition-anchor));
      float cutoff=minimumPixels[int(species)];
      float area=smoothstep(cutoff,cutoff*1.82,pixels);
      float c=record.w,s=rootAndSin.w;
      vec2 offset=mat2(c,s,-s,c)*position.xz;
      float y=position.y;
      #ifdef HERBS
        offset*=.742;
        y*=1.17;
      #endif
      if(species==0.){
        y*=.73+.59*plant.x+dot(position.xz,vec2(.34,-.13));
        offset.x+=.094*y*y;
      }
      vec3 p=vec3(record.x,0.,record.y)+vec3(offset.x,y,offset.y)*record.z;
      float flex=samplePoint.z;
      if(flex>0.)p+=gust(p,flex,1.)*min(1.,record.z*5.);
      // Fade to the matching textured ground before individual stems
      // alias. The gust and the leaf fold contract with the plant.
      p=mix(anchor,p,area);
      vec3 blade=mix(vec3(.052,.086,.029),vec3(.158,.194,.058),plant.x);
      if(species==2.)blade=mix(vec3(.027,.059,.013),vec3(.084,.153,.045),plant.x);
      if(plant.y>.5||species==1.)blade=vec3(.28,.183,.068)*(.66+plant.x*.7);
      if(species==3.)blade=mix(vec3(.127,.058,.021),vec3(.41,.218,.048),plant.x);
      #ifdef CARD
        blade=mix(vec3(.06,.099,.042),vec3(.146,.172,.072),plant.x);
        if(plant.y>.5)blade=vec3(.225,.151,.078);
        blade*=mix(vec3(.81,.93,1.12),vec3(1.13,1.,.79),fract(s*2.7+plant.x));
      #endif
      vec3 base=mix(rootAndSin.rgb,blade,smoothstep(.0,.56,samplePoint.y));
      if(species==0.)base*=.74+.63*fract(17.39*position.x+8.54*position.z+plant.x);
      float side=dot(offset,leafSun.xz);
      float access=(1.-plant.z*.61)*(.57+.76*plant.x);
      access*=.73+.33*smoothstep(.0,.62,samplePoint.y);
      float back=max(0.,dot(normalize(p-cameraPosition),leafSun));
      float tip=smoothstep(.02,.84,samplePoint.y);
      float direct=1.-.33*plant.z;
      ${shadow?`
      // Evaluate the clump at its stationary root. Individual blades
      // retain their own backlight and tip response as they sway.
      vec3 rest=vec3(record.x,.46*record.z,record.y)+.11*leafSun;
      vec3 sunCoord=(canopyVP*vec4(rest,1.)).xyz;
      direct*=.16+.84*textureLod(canopyDepth,sunCoord,0.);
      `:''}
      vec3 light=mix(leafEarth,leafSky,.58+.36*tip)
        +leafBeam*(.11+.63*max(0.,leafSun.y+side*.8)+.46*back*back*tip)*direct;
      vec3 tone=mix(vec3(.78,.84,.83),vec3(1.09,.98,.91),tip);
      #ifdef HERBS
        // Unlike the monochrome grass atlas these leaves and flowers
        // supply their own albedo. Occlusion increases down the stem.
        colour=light*access*(.23+1.03*tip)*(.81+.42*plant.x);
      #else
        colour=base*tone*samplePoint.w*light*access;
      #endif
      leaf=species;
      #ifdef CARD
        coord=vec2((plant.w+samplePoint.x)*.25,1.-samplePoint.y);
      #else
        coord=samplePoint.xy;
      #endif
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
   fragmentShader:`
    varying vec2 coord;
    flat varying float leaf;
    varying vec3 colour;
    uniform sampler2D blades;
    uniform bool leafMSAA;
    void main(){
      vec4 c=vec4(colour,1.);
      #ifdef CARD
        vec4 bladesSample=texture2D(blades,coord);
        float a=bladesSample.a;
        if(leafMSAA){
          c.a=clamp((a-.12)*1.58,0.,1.);
          if(c.a<.08)discard;
        }else if(a<.37)discard;
        #ifdef HERBS
          c.rgb*=bladesSample.rgb;
        #else
          c.rgb*=bladesSample.rgb*2.08;
        #endif
        c.a*=smoothstep(.0,.175,1.-coord.y);
      #else
        if(leaf>=2.){
          float t=abs(coord.x-.5);
          float phase=coord.y*8.-t*3.;
          float rib=abs(fract(phase)-.5);
          float vein=(1.-smoothstep(.005,.04,t))*(1.-smoothstep(.03,.16,fwidth(coord.x)));
          float veins=(1.-smoothstep(.02,.09,rib))*(1.-smoothstep(.1,.55,fwidth(phase)));
          c.rgb*=.78+.38*vein+.11*veins+.29*t;
        }
      #endif
      gl_FragColor=c;
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 })
 return mat
}
export function grow(root,env,{cells,stems}){
 const solid=material(env,stems,false),card=material(env,stems,true)
 // Each species shares four static buffers across the whole district.
 // Each spatial batch adds one interleaved buffer. The district owns all of
 // its geometries together and retires them in a single traversal.
 const shapes=[0,1,2,3,4].map(id=>{
   const shape=plantShape(id)
   return {
     position:new T.Float32BufferAttribute(shape.positions,3),
     uvFlex:new T.Float32BufferAttribute(shape.samples,4),
     species:new T.Float32BufferAttribute(new Float32Array(shape.positions.length/3).fill(id),1),
     index:new T.Uint16BufferAttribute(shape.faces,1)
   }
 })
 const beds=[]
 const groups=Array.from(cells.values())
 if(env.valley){
   const border=perennialBed()
   plantShade(env.cover.value,border.records)
   groups.push(border)
   const texture=new T.TextureLoader().load('/finishes/perennials.webp',()=>window.dispatchEvent(new Event('vesper:finish-ready')))
   texture.colorSpace=T.SRGBColorSpace
   texture.flipY=false
   border.material=material(env,texture,true,true)
   border.material.addEventListener('dispose',()=>texture.dispose())
 }
 for(const {records,id,bounds,material:custom} of groups){
   const shape=shapes[id],g=new T.InstancedBufferGeometry()
   g.setAttribute('position',shape.position)
   g.setAttribute('samplePoint',shape.uvFlex)
   g.setAttribute('species',shape.species)
   const data=new T.InstancedInterleavedBuffer(records.slice(),12).setUsage(T.DynamicDrawUsage)
   g.setAttribute('record',new T.InterleavedBufferAttribute(data,4,0))
   g.setAttribute('plant',new T.InterleavedBufferAttribute(data,4,4))
   g.setAttribute('rootAndSin',new T.InterleavedBufferAttribute(data,4,8))
   g.setIndex(shape.index)
   g.instanceCount=data.count
   g.boundingBox=bounds
   g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere())
   const mesh=new T.Mesh(g,custom||(id===4?card:solid))
   if(id===4)cutout(mesh,env)
   mesh.userData.vegetation=true
   mesh.userData.kind=id
   const select=plantVisibility(bounds,records,data)
   const lens=uniforms(env)
   mesh.userData.selectPlants=frustum=>{
     g.instanceCount=select(frustum,lens.plantEye.value,lens.crownFocal.value/plantPixels[id])
   }
   mesh.userData.skipMirror=true
   mesh.name='sward'
   root.add(mesh)
   beds.push(mesh)
 }
 return beds
}
