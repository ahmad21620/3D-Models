import * as T from 'three'
import {hasWindow,rearPlane} from './enclosure'

// Building and site share north (-Z), Y up. Artistic presets, not an
// astronomical claim about the site's latitude. Night has no direct sun.
export const hours=[
 {vector:[79,27,-26],beam:0xffcf99,sky:0xd9e6ff,level:.78,exposure:1.26,haze:0xe6ccbc},
 {vector:[31,48,-71],beam:0xffedcf,sky:0xc3deff,level:1.12,exposure:1.11,haze:0xd9e4ec},
 {vector:[-53,23,-61],beam:0xffc28f,sky:0xb6d5ff,level:.77,exposure:1.23,haze:0xe9b495},
 {vector:[-37,34,-74],beam:0xadc4ff,sky:0x9caee0,level:.118,exposure:1.57,haze:0x18283a}
]
export function environment(time,cloud=0,rain=0){
 const h=hours[time],dir=new T.Vector3(...h.vector).normalize()
 // Both the metre-scale building and the miniature village use the
 // same optical distance in metres. Diffuse probes are baked at noon.
 return {...h,dir,gain:h.level/hours[1].level,
   haze:cloud&&time!==3?0x899eac:h.haze,near:18-12*rain,
   far:[310,392,292,245][time]-86*cloud-40*rain,
   // Separate low-angle warm illumination from the cooler open sky.
   // Restore the overcast and rain levels as the direct beam disappears.
   direct:time===3?0:h.level*(T.MathUtils.lerp(time===1?3.77:4.19,.42,cloud)-.25*rain),
   sunlight:new T.Color(h.beam).lerp(new T.Color(0xd7ebff),cloud),
   diffuse:h.level*(1.55+.18*cloud-.46*rain)}
}
export function illuminate(renderer,sun,sky,time,rotation=0,weather=0){
 const h=environment(time,+(weather>0),+(weather===2))
 renderer.toneMapping=T.NeutralToneMapping
 renderer.toneMappingExposure=h.exposure
 renderer.outputColorSpace=T.SRGBColorSpace
 sun.position.fromArray(h.vector).applyAxisAngle(new T.Vector3(0,1,0),-rotation).add(sun.target.position)
 sun.color.copy(h.sunlight)
 sun.intensity=h.direct
 sky.color.set(h.sky)
 sky.groundColor.set(0xaaa19a)
 sky.intensity=h.diffuse*(weather||time===3?.9:.66)
 return h
}
export function solar(q,time,weather=0){
 const h=environment(time,+(weather>0),+(weather===2))
 const local=h.dir.clone().applyAxisAngle(new T.Vector3(0,1,0),-q.a)
 const rear=rearPlane(q),slope=rear?-Math.tan(rear.yaw):0
 const incidence=slope*local.x-local.z
 const visible=!!(hasWindow(q)&&h.direct&&incidence>.0001)
 return {h,local,incidence,visible,slope,center:rear?.center??-q.d/2,step:visible?local.clone().divideScalar(incidence):new T.Vector3()}
}
